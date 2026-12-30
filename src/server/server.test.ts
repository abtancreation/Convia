import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { qrText, readQr } from "./codes";
import { connect, many, one, tx, type Db } from "./db";
import { guestList, invitePhone, pairPhone, sync } from "./door";
import { runJobs } from "./jobs";
import { checkOrder, createOrder, releaseExpired, settleOrder } from "./orders";
import { balance, cancelPayout, payoutUpdated, requestPayout, sendPayout } from "./payouts";
import { isFromPaystack, type Payment, type Paystack } from "./paystack";
import { cancelEvent, refundUpdated, sendRefund } from "./refunds";
import { keepMessage, readMessages } from "./webhooks";

/* These run against a real Postgres: TEST_DATABASE_URL=postgres://... npm test */
const url = process.env.TEST_DATABASE_URL;
const secret = "test-seal";

/** Behaves like Paystack for one person's payments, and remembers what it was asked. */
function pretend() {
  const payments = new Map<string, Payment>();
  const sent: { transfers: { reference: string; amount: number }[]; refunds: { reference: string; amount: number; payment: string }[] } = { transfers: [], refunds: [] };
  const pay: Paystack = {
    async startPayment({ reference }) { return { url: `https://checkout.test/${reference}` }; },
    async findPayment(reference) { return payments.get(reference) ?? null; },
    async refund(input) { sent.refunds.push(input); return { id: "1" }; },
    async transfer(input) { sent.transfers.push(input); },
    async check() { return "ok"; },
    async banks() { return [{ code: "057", name: "Zenith Bank" }, { code: "058", name: "GTBank" }]; },
    async accountName({ number }) { return number === "0000000000" ? null : "ADA OBI"; },
    async saveAccount({ number }) { return `RCP_${number.slice(-4)}`; },
  };
  const charge = (reference: string, amount: number, extra: Partial<Payment> = {}) => {
    const payment = { reference, amount, status: "success", currency: "NGN", id: "99", ...extra };
    payments.set(reference, payment);
    return payment;
  };
  return { pay, sent, charge };
}

describe("Paystack messages", () => {
  const raw = Buffer.from('{"event":"charge.success"}');
  const now = 1_800_000_000_000;
  const signed = (time: number, key = "whsec_a") => `t=${time},v1=whk_1:${createHmac("sha512", key).update(`${time}.`).update(raw).digest("hex")}`;
  const from = (headers: Record<string, string>, keys: Parameters<typeof isFromPaystack>[2]) => isFromPaystack(raw, new Headers(headers), keys, now);

  it("accepts the new signature, also while the secret is being replaced", () => {
    expect(from({ "paystack-signature": signed(now / 1000) }, { webhookSecret: "whsec_a" })).toBe(true);
    const both = `${signed(now / 1000, "whsec_old")},${signed(now / 1000).split(",")[1]}`;
    expect(from({ "paystack-signature": both }, { webhookSecret: "whsec_a" })).toBe(true);
  });
  it("refuses a wrong, old or missing one", () => {
    expect(from({ "paystack-signature": signed(now / 1000, "whsec_b") }, { webhookSecret: "whsec_a" })).toBe(false);
    expect(from({ "paystack-signature": signed(now / 1000 - 301) }, { webhookSecret: "whsec_a" })).toBe(false);
    expect(from({}, { webhookSecret: "whsec_a" })).toBe(false);
    expect(from({}, {})).toBe(false);
  });
  it("also accepts the older signature, but only with the right key", () => {
    const old = { "x-paystack-signature": createHmac("sha512", "sk_test").update(raw).digest("hex") };
    expect(from(old, { secretKey: "sk_test" })).toBe(true);
    expect(from(old, { secretKey: "sk_test", webhookSecret: "not set up yet" })).toBe(true);
    expect(from(old, { secretKey: "sk_other", webhookSecret: "whsec_a" })).toBe(false);
    expect(from(old, { webhookSecret: "whsec_a" })).toBe(false);
  });
});

describe("ticket codes", () => {
  it("knows its own QR from a made-up one", () => {
    const text = qrText("CNV-7K2M-Q9XD", secret);
    expect(readQr(text, secret)).toEqual({ id: "CNV-7K2M-Q9XD", genuine: true });
    expect(readQr(text.replace("7K2M", "7K2N"), secret).genuine).toBe(false);
    expect(readQr("CNV-7K2M-Q9XD", secret).genuine).toBe(false);
  });
});

describe.skipIf(!url)("with a database", () => {
  let db: Db;
  beforeAll(() => { db = connect(url!, 40); });
  afterAll(() => db.end());

  async function setUp({ price = 50_000_00, total = 100, perPerson = null as number | null } = {}) {
    const slug = `event-${randomUUID()}`;
    const org = await one<{ id: string }>(db, "insert into organizations (name) values ('Test') returning id");
    const event = await one<{ id: string }>(db, "insert into events (organization_id, slug, title, starts_at, ends_at, status) values ($1, $2, 'Party', now() + interval '1 day', now() + interval '2 days', 'published') returning id", [org!.id, slug]);
    const type = await one<{ id: string }>(db, "insert into ticket_types (event_id, name, price, total, sales_end, per_person) values ($1, 'Regular', $2, $3, now() + interval '1 day', $4) returning id", [event!.id, price, total, perPerson]);
    const bank = await one<{ id: string }>(db, "insert into bank_accounts (organization_id, bank_name, account_name, last4, recipient_code) values ($1, 'GTBank', 'Ada', '1234', 'RCP_x') returning id", [org!.id]);
    return { slug, eventId: event!.id, typeId: type!.id, bankId: bank!.id };
  }
  type Setup = Awaited<ReturnType<typeof setUp>>;
  const order = (s: Setup, pay: Paystack, quantity = 1, extra = {}) =>
    createOrder(db, pay, { event: s.slug, ticketType: s.typeId, quantity, buyer: { name: "Ada Obi", email: `${randomUUID()}@Example.com` }, ...extra }, "https://convia.test");
  const stock = (s: Setup) => one<{ held: number; sold: number }>(db, "select held, sold from ticket_types where id = $1", [s.typeId]);
  const ticketsOf = (s: Setup) => many<{ id: string; paid: number; status: string }>(db, "select id, paid, status from tickets where event_id = $1 order by id", [s.eventId]);
  async function buy(s: Setup, quantity = 1) {
    const { pay, charge } = pretend();
    const made = await order(s, pay, quantity);
    if (made.total) await settleOrder(db, charge(made.reference, made.total));
    return made;
  }

  describe("selling", () => {
    it("never sells more than there are, with 60 people rushing for 10 tickets", async () => {
      const s = await setUp({ total: 10 });
      const { pay } = pretend();
      const tries = await Promise.allSettled(Array.from({ length: 60 }, () => order(s, pay)));
      expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(10);
      expect(await stock(s)).toEqual({ held: 10, sold: 0 });
    });
    it("charges 6% plus ₦100 a ticket, and nothing for free ones", async () => {
      const { pay } = pretend();
      expect((await order(await setUp(), pay, 2)).total).toBe(106_200_00);
      const free = await setUp({ price: 0 });
      expect(await order(free, pay)).toMatchObject({ status: "paid", total: 0, payAt: null });
      expect(await ticketsOf(free)).toHaveLength(1);
    });
    it("gives tickets once, however many times Paystack tells us", async () => {
      const s = await setUp();
      const { pay, charge } = pretend();
      const made = await order(s, pay, 3);
      const payment = charge(made.reference, made.total);
      await Promise.all(Array.from({ length: 12 }, () => settleOrder(db, payment)));
      expect(await ticketsOf(s)).toHaveLength(3);
      expect(await stock(s)).toEqual({ held: 0, sold: 3 });
      expect((await balance(db, s.eventId)).available).toBe(150_000_00);
    });
    it("handles a message end to end, and ignores it the second time", async () => {
      const s = await setUp();
      const { pay, charge } = pretend();
      const made = await order(s, pay);
      const raw = Buffer.from(JSON.stringify({ event: "charge.success", data: { reference: made.reference, amount: 1 } }));
      charge(made.reference, made.total);
      expect(await keepMessage(db, raw)).toBe(true);
      expect(await keepMessage(db, raw)).toBe(false);
      await readMessages(db, pay, 500);
      expect(await ticketsOf(s)).toHaveLength(1);
    });
    it("holds back tickets when the amount is wrong", async () => {
      const s = await setUp();
      const { pay, charge } = pretend();
      const made = await order(s, pay);
      expect(await settleOrder(db, charge(made.reference, 100))).toBe("review");
      expect(await ticketsOf(s)).toHaveLength(0);
      expect(await stock(s)).toEqual({ held: 0, sold: 0 });
    });
    it("puts unpaid tickets back on sale, and still honours a late payment if any are left", async () => {
      const s = await setUp({ total: 1 });
      const { pay, charge } = pretend();
      const late = await order(s, pay);
      await db.query("update orders set expires_at = now() - interval '1 minute' where reference = $1", [late.reference]);
      await releaseExpired(db, pay, 1000);
      expect(await stock(s)).toEqual({ held: 0, sold: 0 });
      expect(await settleOrder(db, charge(late.reference, late.total))).toBe("paid");
      expect(await ticketsOf(s)).toHaveLength(1);
    });
    it("refunds a late payment when someone else got the last ticket", async () => {
      const s = await setUp({ total: 1 });
      const { pay, charge, sent } = pretend();
      const late = await order(s, pay);
      await db.query("update orders set expires_at = now() - interval '1 minute' where reference = $1", [late.reference]);
      await releaseExpired(db, pay, 1000);
      await buy(s);
      expect(await settleOrder(db, charge(late.reference, late.total))).toBe("refund_due");
      const refund = await one<{ id: string }>(db, "select r.id from refunds r join orders o on o.id = r.order_id where o.reference = $1", [late.reference]);
      await sendRefund(db, pay, refund!.id);
      expect(sent.refunds).toMatchObject([{ payment: late.reference, amount: late.total }]);
    });
    it("finds a payment whose message never arrived", async () => {
      const s = await setUp();
      const { pay, charge } = pretend();
      const made = await order(s, pay);
      charge(made.reference, made.total);
      expect(await checkOrder(db, pay, made.reference)).toBe("paid");
    });
    it("keeps to the discount's limit and the limit per person", async () => {
      const s = await setUp({ perPerson: 2 });
      await db.query("insert into discounts (event_id, ticket_type_id, code, percent_off, quantity, ends_at) values ($1, $2, 'EARLY', 10, 3, now() + interval '1 day')", [s.eventId, s.typeId]);
      const { pay } = pretend();
      expect((await order(s, pay, 2, { discount: "early" })).total).toBe(95_600_00);
      await expect(order(s, pay, 2, { discount: "EARLY" })).rejects.toThrow("isn’t valid");
      const buyer = { name: "Ada", email: "same@example.com" };
      await order(s, pay, 1, { buyer });
      const more = await Promise.allSettled([order(s, pay, 1, { buyer }), order(s, pay, 1, { buyer }), order(s, pay, 1, { buyer })]);
      expect(more.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    });
    it("gives the tickets back when Paystack can't be reached", async () => {
      const s = await setUp();
      const { pay } = pretend();
      await expect(order(s, { ...pay, startPayment: async () => { throw new Error("down"); } })).rejects.toThrow("Nothing was charged");
      expect(await stock(s)).toEqual({ held: 0, sold: 0 });
    });
  });

  describe("the organizer's money", () => {
    const end = (s: Setup) => db.query("update events set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 second' where id = $1", [s.eventId]);
    it("is only part free before the event has ended, and can't be cancelled after", async () => {
      const s = await setUp();
      await buy(s, 2);
      const ask = () => requestPayout(db, { eventId: s.eventId, bankAccountId: s.bankId, amount: 60_000_00 });
      await expect(ask()).rejects.toThrow("Agree to pay");
      await expect(requestPayout(db, { eventId: s.eventId, bankAccountId: s.bankId, amount: 60_000_00, agreed: true })).rejects.toThrow("up to ₦0");
      await end(s);
      await expect(cancelEvent(db, s.eventId, "Too late", false)).rejects.toThrow("already ended");
      await ask();
    });
    it("can't be withdrawn twice by asking twice at once", async () => {
      const s = await setUp();
      await buy(s, 2);
      await end(s);
      const ask = () => requestPayout(db, { eventId: s.eventId, bankAccountId: s.bankId, amount: 60_000_00 });
      const tries = await Promise.allSettled([ask(), ask(), ask(), ask()]);
      expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1);
      expect((await balance(db, s.eventId)).available).toBe(40_000_00);
    });
    it("comes back once when the bank refuses it", async () => {
      const s = await setUp();
      await buy(s, 2);
      const { pay, sent } = pretend();
      await end(s);
      const { id, fee } = await requestPayout(db, { eventId: s.eventId, bankAccountId: s.bankId, amount: 100_000_00 });
      await sendPayout(db, pay, id);
      await sendPayout(db, pay, id); // a retry uses the same reference
      expect(new Set(sent.transfers.map((t) => t.reference)).size).toBe(1);
      expect(sent.transfers[0].amount).toBe(100_000_00 - fee);
      await expect(cancelPayout(db, id)).rejects.toThrow("already on its way");
      await Promise.all([1, 2, 3].map(() => payoutUpdated(db, sent.transfers[0].reference, "failed")));
      expect((await balance(db, s.eventId)).available).toBe(100_000_00);
    });
    it("is all returned to buyers when the event is cancelled", async () => {
      const s = await setUp();
      const bought = await buy(s, 2);
      await buy(s, 1);
      await end(s);
      await requestPayout(db, { eventId: s.eventId, bankAccountId: s.bankId, amount: 20_000_00 });
      await db.query("update events set ends_at = now() + interval '1 day' where id = $1", [s.eventId]);
      expect(await cancelEvent(db, s.eventId, "Venue closed", false)).toEqual({ orders: 2, amount: 150_000_00 });
      expect((await balance(db, s.eventId)).available).toBe(0);
      expect((await ticketsOf(s)).every((t) => t.status === "void")).toBe(true);
      await refundUpdated(db, [bought.reference], true);
      expect(await one(db, "select status from orders where reference = $1", [bought.reference])).toEqual({ status: "refunded" });
    });
    it("shows as owed when it was withdrawn before the event was cancelled", async () => {
      const s = await setUp();
      await buy(s, 2);
      const { pay, sent } = pretend();
      await end(s);
      const { id } = await requestPayout(db, { eventId: s.eventId, bankAccountId: s.bankId, amount: 80_000_00 });
      await sendPayout(db, pay, id);
      await payoutUpdated(db, sent.transfers[0].reference, "paid");
      await db.query("update events set ends_at = now() + interval '1 day' where id = $1", [s.eventId]);
      await cancelEvent(db, s.eventId, "Rain", true);
      expect((await balance(db, s.eventId)).available).toBe(-80_000_00);
    });
    it("never misses someone who pays at the very moment the event is cancelled", async () => {
      for (let i = 0; i < 8; i++) {
        const s = await setUp();
        const { pay, charge } = pretend();
        const made = await order(s, pay);
        await Promise.all([settleOrder(db, charge(made.reference, made.total)), cancelEvent(db, s.eventId, "Test", true)]);
        expect(await one(db, "select count(*)::int as n from refunds where event_id = $1", [s.eventId])).toEqual({ n: 1 });
        expect((await ticketsOf(s)).filter((t) => t.status === "valid")).toHaveLength(0);
      }
    });
    it("keeps a history the database won't let anyone rewrite", async () => {
      const s = await setUp();
      await buy(s);
      await expect(db.query("update ledger set amount = 1 where event_id = $1", [s.eventId])).rejects.toThrow("never changed");
      await expect(db.query("update ticket_types set sold = total + 1 where id = $1", [s.typeId])).rejects.toThrow("no_overselling");
    });
  });

  describe("the door", () => {
    async function doors(s: Setup, count: number, types: string[] = []) {
      return Promise.all(Array.from({ length: count }, async (_, i) => {
        const entry = await one<{ id: string }>(db, "insert into entry_points (event_id, name) values ($1, $2) returning id", [s.eventId, `Door ${randomUUID().slice(0, 6)} ${i}`]);
        for (const type of types) await db.query("insert into entry_point_types values ($1, $2)", [entry!.id, type]);
        const { code } = await invitePhone(db, { eventId: s.eventId, entryId: entry!.id, label: "Phone" });
        return { id: entry!.id, ...(await pairPhone(db, code)), code };
      }));
    }
    const scan = (code: string, extra = {}) => ({ id: randomUUID(), code, at: new Date().toISOString(), ...extra });
    const answer = async (token: string, ...scans: ReturnType<typeof scan>[]) => (await sync(db, token, secret, { scans })).results.map((r) => r.result);

    it("lets each ticket in once, even at 8 doors in the same instant", async () => {
      const s = await setUp();
      await buy(s, 5);
      const phones = await doors(s, 8);
      const codes = (await ticketsOf(s)).map((t) => qrText(t.id, secret));
      const all = await Promise.all(phones.map((phone, i) => answer(phone.token, ...(i % 2 ? codes : codes.toReversed()).map((code) => scan(code)))));
      const flat = all.flat();
      expect(flat.filter((r) => r === "admitted")).toHaveLength(5);
      expect(flat.filter((r) => r === "already_in")).toHaveLength(35);
    });
    it("gives the same answer when a phone sends a scan again", async () => {
      const s = await setUp();
      await buy(s);
      const [phone] = await doors(s, 1);
      const one = scan(qrText((await ticketsOf(s))[0].id, secret));
      const answers = await Promise.all([answer(phone.token, one), answer(phone.token, one), answer(phone.token, one)]);
      expect(answers.flat()).toEqual(["admitted", "admitted", "admitted"]);
      expect((await sync(db, phone.token, secret, { scans: [] })).counts).toEqual({ inside: 1, expected: 1 });
    });
    it("turns away copies, made-up codes, refunded tickets and the wrong door", async () => {
      const s = await setUp();
      await buy(s, 2);
      const vip = await one<{ id: string }>(db, "insert into ticket_types (event_id, name, price, total, sales_end) values ($1, 'VIP', 0, 5, now() + interval '1 day') returning id", [s.eventId]);
      const [open] = await doors(s, 1);
      const [vipOnly] = await doors(s, 1, [vip!.id]);
      const [a, b] = await ticketsOf(s);
      expect(await answer(vipOnly.token, scan(qrText(a.id, secret)))).toEqual(["wrong_entry"]);
      expect(await answer(open.token, scan(`${a.id}.aaaaaaaaaaaaaaaa`), scan("https://example.com"))).toEqual(["not_found", "not_found"]);
      await db.query("update tickets set status = 'void' where id = $1", [b.id]);
      expect(await answer(open.token, scan(qrText(b.id, secret)))).toEqual(["void"]);
      expect(await answer(open.token, scan(a.id.toLowerCase(), { typed: true }))).toEqual(["admitted"]);
    });
    it("counts people let in before the door closed, even if the phone was offline", async () => {
      const s = await setUp();
      await buy(s, 2);
      const [phone] = await doors(s, 1);
      const [a, b] = await ticketsOf(s);
      const before = scan(qrText(a.id, secret), { offline: true });
      await new Promise((done) => setTimeout(done, 15));
      await db.query("update entry_points set status = 'closed', changed_at = now() where id = $1", [phone.id]);
      await new Promise((done) => setTimeout(done, 15));
      expect(await answer(phone.token, before)).toEqual(["admitted"]);
      expect(await answer(phone.token, scan(qrText(b.id, secret)))).toEqual(["closed"]);
    });
    it("tells every phone who went in at the other doors", async () => {
      const s = await setUp();
      await buy(s, 3);
      const [one, two] = await doors(s, 2);
      const codes = (await ticketsOf(s)).map((t) => qrText(t.id, secret));
      const start = await sync(db, two.token, secret, { scans: [] });
      await answer(one.token, ...codes.map((code) => scan(code)));
      expect((await sync(db, two.token, secret, { since: start.at, scans: [] })).inside).toHaveLength(3);
      const list = await guestList(db, two.token, secret);
      expect(list.tickets).toHaveLength(3);
      expect(JSON.stringify(list)).not.toContain(codes[0].split(".")[1]);
    });
    it("connects a phone once, and forgets it when it is removed", async () => {
      const s = await setUp();
      const [phone] = await doors(s, 1);
      await expect(pairPhone(db, phone.code)).rejects.toThrow("doesn’t work");
      await db.query("update door_devices set revoked_at = now() where entry_point_id = $1", [phone.id]);
      await expect(sync(db, phone.token, secret, { scans: [] })).rejects.toThrow("isn’t connected");
    });
  });

  it("does each job once with several workers, and tries a failed one again", async () => {
    const kind = `test.${randomUUID()}`;
    await tx(db, async (t) => { for (let i = 0; i < 30; i++) await t.query("insert into jobs (kind, key, payload) values ($1, $2, '{}')", [kind, `${kind}:${i}`]); });
    let runs = 0;
    const work = { [kind]: async () => { runs += 1; if (runs === 7) throw new Error("once"); } };
    await Promise.all([1, 2, 3, 4, 5].map(() => runJobs(db, work, 10)));
    expect(runs).toBe(30);
    await db.query("update jobs set run_at = now() where kind = $1 and done_at is null", [kind]);
    expect(await runJobs(db, work)).toEqual({ done: 1, failed: 0 });
  });
});
