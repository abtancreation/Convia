import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { confirmAccount, moneySettings, removeAccount, setSchedule, startAccount } from "./banks";
import { qrText } from "./codes";
import { hashPassword } from "./accounts";
import { connect, many, one, type Db } from "./db";
import { pairPhone, sync } from "./door";
import { eventChanges, loadWorkspace, publishEvent } from "./events";
import type { Mail } from "./mail";
import { changeEvent } from "./manage";
import { emailCancelled, emailPayout } from "./notices";
import { createOrder, settleOrder } from "./orders";
import { allowances, automaticPayouts } from "./payouts";
import type { Paystack } from "./paystack";

const url = process.env.TEST_DATABASE_URL;
const secret = "test-seal";
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const pay: Paystack = {
  async startPayment({ reference }) { return { url: `https://checkout.test/${reference}` }; },
  async findPayment() { return null; },
  async refund() { return { id: "1" }; },
  async transfer() {},
  async check() { return "ok"; },
    async banks() { return [{ code: "057", name: "Zenith Bank" }, { code: "058", name: "GTBank" }]; },
  async accountName({ number }) { return number === "0000000000" ? null : "ADA OBI"; },
  async saveAccount({ number }) { return `RCP_${number}`; },
};

const pin = "2580";
const pinHash = hashPassword(pin);

describe.skipIf(!url)("changing an event", () => {
  let db: Db;
  beforeAll(() => { db = connect(url!, 20); });
  afterAll(() => db.end());

  async function person(role = "owner", organization?: string) {
    const user = (await one<{ id: string; name: string; email: string }>(db, "insert into users (email, name, payout_pin_hash) values ($1, 'Ada', $2) returning id, name, email", [`${randomUUID()}@example.com`, await pinHash]))!;
    const org = organization ?? (await one<{ id: string }>(db, "insert into organizations (name, plan) values ('Ada Events', 'business') returning id"))!.id;
    await db.query("insert into members values ($1, $2, $3)", [org, user.id, role]);
    return { ...user, org };
  }
  /** An event 10 days from now with 20 free "Regular" tickets. */
  async function party() {
    const owner = await person();
    const day = inDays(10).slice(0, 10);
    const event = await publishEvent(db, owner, {
      name: `Party ${randomUUID().slice(0, 8)}`, format: "In-person", category: "Music", description: "A night of music.", cover: "", timeZone: "+01:00",
      startDate: day, startTime: "18:00", endDate: day, endTime: "23:00", link: "", venue: "Landmark Centre", address: "Water Corporation Drive, Lagos",
      ticketKind: "Free", ticketName: "Regular", price: "", quantity: "20", collectPhone: false, collectGender: false, detailsFrom: "buyer", questions: [], visibility: "public",
    });
    const slug = event.slug;
    const { id } = (await one<{ id: string }>(db, "select id from events where slug = $1", [slug]))!;
    const change = (what: object, user: { id: string } = owner) => changeEvent(db, user, slug, what);
    const work = async () => (await eventChanges(db, id)).work;
    const regular = (await work()).tickets[0];
    const buy = async () => createOrder(db, pay, { event: slug, ticketType: regular.id, quantity: 1, buyer: { name: "Bola", email: `${randomUUID()}@example.com` } }, "https://convia.test");
    const guests = async () => (await loadWorkspace(db, owner.id))[0].guests;
    /** Pretends the event sold this much and is over. */
    const finish = async (kobo: number) => {
      await db.query("insert into ledger (event_id, kind, amount, source_id) values ($1, 'sale', $2, gen_random_uuid())", [id, kobo]);
      await db.query("update events set starts_at = now() - interval '5 hours', ends_at = now() - interval '1 second' where id = $1", [id]);
    };
    return { owner, slug, id, change, work, regular, buy, guests, finish };
  }
  const ticket = (extra = {}) => ({ do: "ticket.save", name: "VIP", description: "Front row", price: 25_000, total: 50, startsAt: inDays(-1), endsAt: inDays(9), active: true, limit: 4, ...extra });

  it("hides an event from strangers and keeps each role to its own work", async () => {
    const p = await party();
    await expect(p.change(ticket(), await person())).rejects.toMatchObject({ status: 404 });
    const [door, finance, manager] = await Promise.all(["door", "finance", "manager"].map((role) => person(role, p.owner.org)));
    await expect(p.change(ticket(), door)).rejects.toMatchObject({ status: 403 });
    await expect(p.change(ticket(), finance)).rejects.toMatchObject({ status: 403 });
    await expect(p.change({ do: "event.cancel", reason: "No" }, manager)).rejects.toMatchObject({ status: 403 });
    await expect(p.change({ do: "payout.request", amount: 1000, accountId: randomUUID() }, manager)).rejects.toMatchObject({ status: 403 });
    await p.change(ticket(), manager);
    expect((await p.work()).tickets.map((t) => t.name)).toEqual(["Regular", "VIP"]);
  });

  it("creates and edits tickets, but never below what is sold", async () => {
    const p = await party();
    for (let i = 0; i < 3; i++) await p.buy();
    const edit = { ...ticket({ id: p.regular.id, name: "Regular", price: 0, limit: null }) };
    await expect(p.change({ ...edit, total: 2 })).rejects.toThrow("3 are already sold");
    await p.change({ ...edit, total: 3 });
    expect((await p.work()).tickets[0]).toMatchObject({ total: 3, limit: null, description: "Front row" });
    await expect(p.buy()).rejects.toThrow();
    await expect(p.change(ticket({ name: "regular" }))).rejects.toThrow("already have a ticket with that name");
    await expect(p.change(ticket({ endsAt: inDays(12) }))).rejects.toThrow("after the event has ended");
    await expect(p.change(ticket({ price: -5 }))).rejects.toThrow();
    // Someone else's ticket can't be reached through your own event.
    const other = await party();
    await expect(p.change(ticket({ id: other.regular.id }))).rejects.toThrow("can’t find that ticket");
    expect((await other.work()).tickets[0].name).toBe("Regular");
  });

  it("creates discounts for its own paid tickets only", async () => {
    const p = await party();
    const code = (extra = {}) => ({ do: "discount.save", code: "EARLY20", ticketId: p.regular.id, percentOff: 20, quantity: 5, startsAt: inDays(-1), endsAt: inDays(5), ...extra });
    await expect(p.change(code())).rejects.toThrow("one of your paid tickets");
    await p.change(ticket());
    const vip = (await p.work()).tickets.find((t) => t.name === "VIP")!;
    await p.change(code({ ticketId: vip.id }));
    await expect(p.change(code({ ticketId: vip.id }))).rejects.toThrow("already have that code");
    const [saved] = (await p.work()).discounts;
    await db.query("update discounts set used = 3 where id = $1", [saved.id]);
    await expect(p.change(code({ id: saved.id, ticketId: vip.id, quantity: 2 }))).rejects.toThrow("more often");
    const order = await createOrder(db, pay, { event: p.slug, ticketType: vip.id, quantity: 1, discount: "early20", buyer: { name: "B", email: "b@example.com" } }, "https://convia.test");
    expect(order.total).toBe((20_000 + 1_200 + 100) * 100);
  });

  it("runs entry points: link, pause, reopen, delete, and check-in by hand", async () => {
    const p = await party();
    for (let i = 0; i < 3; i++) await p.buy();
    await p.change({ do: "entry.save", name: "Main gate", description: "Everyone", ticketIds: [], hours: 6 });
    const [entry] = (await p.work()).entries;
    expect(entry).toMatchObject({ name: "Main gate", status: "active", hours: 6, staff: 0 });

    const { link } = await p.change({ do: "entry.link", id: entry.id });
    const code = link!.split("#")[1];
    // One link serves several staff phones, but not endlessly many.
    const phones = await Promise.allSettled(Array.from({ length: 12 }, () => pairPhone(db, code)));
    const tokens = phones.flatMap((phone) => (phone.status === "fulfilled" ? [phone.value.token] : []));
    expect(tokens).toHaveLength(10);

    const [a, b] = await p.guests();
    const scan = (id: string) => ({ id: randomUUID(), code: qrText(id, secret), at: new Date().toISOString() });
    const send = async (id: string) => (await sync(db, tokens[0], secret, { scans: [scan(id)] })).results[0].result;

    const start = await sync(db, tokens[1], secret, { scans: [] });
    await p.change({ do: "guest.in", id: a.id });
    await p.change({ do: "guest.in", id: a.id });
    expect((await sync(db, tokens[1], secret, { since: start.at, scans: [] })).inside).toMatchObject([[a.id, expect.any(String), "the guest list"]]);
    expect(await send(a.id)).toBe("already_in");
    expect((await p.guests()).find((g) => g.id === a.id)!.checkedIn!.entryId).toBe("manual");

    await p.change({ do: "guest.out", id: a.id });
    expect(await sync(db, tokens[1], secret, { since: start.at, scans: [] })).toMatchObject({ inside: [], out: [a.id] });
    expect((await eventChanges(db, p.id)).out).toEqual([a.id]);
    expect(await send(a.id)).toBe("admitted");
    expect((await sync(db, tokens[1], secret, { since: start.at, scans: [] })).out).toEqual([]);

    await p.change({ do: "entry.status", id: entry.id, status: "paused" });
    expect(await send(b.id)).toBe("closed");
    await p.change({ do: "entry.status", id: entry.id, status: "active" });
    expect(await send(b.id)).toBe("admitted");

    await p.change({ do: "entry.remove", id: entry.id });
    await expect(send(b.id)).rejects.toThrow("isn’t connected");
    await expect(pairPhone(db, code)).rejects.toThrow("doesn’t work");
    expect((await p.work()).entries).toEqual([]);
    expect((await p.guests()).filter((g) => g.checkedIn)).toHaveLength(2);
    // The name is free again.
    await p.change({ do: "entry.save", name: "Main gate", description: "", ticketIds: [p.regular.id], hours: null });
  });

  it("can't let in a ticket from another event", async () => {
    const [p, other] = [await party(), await party()];
    await other.buy();
    const [guest] = await other.guests();
    await expect(p.change({ do: "guest.in", id: guest.id })).rejects.toThrow("doesn’t work");
    await p.change({ do: "guest.out", id: guest.id });
    await expect(p.change({ do: "entry.save", name: "Gate", description: "", ticketIds: [other.regular.id], hours: null })).rejects.toThrow("your own ticket types");
  });

  it("saves event details, and moves ticket sales with the date", async () => {
    const p = await party();
    const start = inDays(20);
    await p.change({ do: "event.save", title: "New name", startsAt: start, endsAt: inDays(20.2), venue: "Eko Hotel, Victoria Island, Lagos", format: "In-person", host: "Bola Live" });
    const { event, tickets, activity } = await p.work();
    expect(event).toMatchObject({ title: "New name", slug: p.slug, venue: "Eko Hotel, Victoria Island, Lagos", city: "Lagos", organizer: { name: "Bola Live" }, description: "A night of music." });
    expect(Date.parse(tickets[0].endsAt)).toBe(Date.parse(start));
    expect(activity[0].text).toBe("Event details updated");
    await expect(p.change({ do: "event.save", startsAt: inDays(-1) })).rejects.toThrow("in the future");
    await expect(p.change({ do: "event.save", format: "Virtual" })).rejects.toThrow("meeting link");
    await p.change({ do: "event.save", format: "Virtual", link: "https://meet.example.com/x" });
    await expect(p.change({ do: "event.save", format: "In-person" })).rejects.toThrow("Add the venue");
  });

  it("asks buyers the organizer's questions and keeps the answers with each ticket", async () => {
    const p = await party();
    await p.change({ do: "ticket.save", name: "Paid", description: "", price: 1_000, total: 50, startsAt: inDays(-1), endsAt: inDays(9), active: true, limit: null });
    const paid = (await p.work()).tickets.find((t) => t.name === "Paid")!.id;
    const ask = (registration: object) => p.change({ do: "event.save", registration });
    const order = (people: object[], quantity = people.length) => createOrder(db, pay, { event: p.slug, ticketType: paid, quantity, buyer: people[0] as { name: string; email: string }, attendees: people as { name: string; email: string }[] }, "https://convia.test");
    const bola = { name: "Bola", email: `${randomUUID()}@example.com`, phone: "+234 801", gender: "Female", answers: { "T-shirt size?": "M", Old: "x" } };
    const kemi = { name: "Kemi", email: "kemi@example.com" };

    await ask({ collectPhone: true, collectGender: false, detailsFrom: "buyer", questions: [" T-shirt size? ", "T-shirt size?", ""] });
    expect((await p.work()).event.registration!.questions).toEqual(["T-shirt size?"]);
    await expect(order([{ ...bola, answers: {} }])).rejects.toThrow("T-shirt size?");
    await expect(order([{ ...bola, phone: undefined }])).rejects.toThrow("phone number");
    const { reference } = await order([bola, kemi], 3);
    const saved = await one<{ attendees: object[] }>(db, "select attendees from orders where reference = $1", [reference]);
    // Only what was asked is kept. The third ticket is the buyer's too.
    const mine = { name: "Bola", email: bola.email, phone: "+234 801", answers: { "T-shirt size?": "M" } };
    expect(saved!.attendees).toEqual([mine, kemi, mine]);

    await settleOrder(db, { reference, status: "success", amount: (3_000 + 480) * 100, currency: "NGN", id: "1" });
    expect((await p.guests()).filter((g) => g.answers).map((g) => [g.phone, g.answers])).toEqual([["+234 801", { "T-shirt size?": "M" }], ["+234 801", { "T-shirt size?": "M" }]]);

    await ask({ collectPhone: false, collectGender: true, detailsFrom: "each", questions: ["Team"] });
    await expect(order([bola], 2)).rejects.toThrow("details of each person");
    await expect(order([{ ...bola, answers: { Team: "A" } }, kemi])).rejects.toThrow("“Team”");
    await order([{ ...bola, answers: { Team: "A" } }, { ...kemi, answers: { Team: "B" } }]);
  });

  it("stops sales when paused", async () => {
    const p = await party();
    const sales = { do: "sales.set", startsAt: inDays(-1), endsAt: inDays(9) };
    await p.change({ ...sales, paused: true });
    await expect(p.buy()).rejects.toThrow("paused");
    await p.change({ ...sales, paused: false });
    await p.buy();
  });

  it("cancels once, tells buyers, and then refuses every change", async () => {
    const p = await party();
    const { reference } = await p.buy();
    await p.change({ do: "event.cancel", reason: "The venue flooded" });
    expect((await p.work()).cancelled).toMatchObject({ reason: "The venue flooded" });
    await expect(p.change({ do: "event.cancel", reason: "Again" })).rejects.toThrow("cancelled");
    await expect(p.change(ticket())).rejects.toThrow("cancelled");
    const order = await one<{ id: string }>(db, "select id from orders where reference = $1", [reference]);
    expect(await many(db, "select 1 from jobs where kind = 'email.cancelled' and payload->>'order' = $1", [order!.id])).toHaveLength(1);
    const sent: Mail[] = [];
    await emailCancelled(db, async (mail) => { sent.push(mail); }, order!.id, "https://convia.test");
    expect(sent[0].lines.join(" ")).toContain("The venue flooded");
  });

  describe("payouts", () => {
    async function account(user: { id: string; name: string; email: string }, number = "1000000001", replaces?: string) {
      let code = "";
      const { id, name } = await startAccount(db, pay, async (mail) => { code = mail.code!; }, user, { number, bank: "057", replaces, pin });
      return { id, name, code };
    }

    it("adds a bank account only with the emailed code, and keeps only its last digits", async () => {
      const p = await party();
      const { id, name, code } = await account(p.owner);
      expect(name).toBe("ADA OBI");
      expect((await moneySettings(db, p.owner.id)).accounts).toEqual([]);
      await expect(confirmAccount(db, p.owner.id, { id, code: code === "000000" ? "111111" : "000000" })).rejects.toThrow("isn’t right");
      await expect(confirmAccount(db, (await person()).id, { id, code })).rejects.toThrow("expired");
      await confirmAccount(db, p.owner.id, { id, code });
      const [saved] = (await moneySettings(db, p.owner.id)).accounts;
      expect(saved).toMatchObject({ bank: "Zenith Bank", last4: "0001", name: "ADA OBI" });
      await expect(account(p.owner)).rejects.toThrow("already added");

      const next = await account(p.owner, "1000000002", saved.id);
      await confirmAccount(db, p.owner.id, { id: next.id, code: next.code });
      expect((await moneySettings(db, p.owner.id)).accounts.map((a) => a.last4)).toEqual(["0002"]);
    });

    it("stops guessing the code, and refuses unknown accounts and other roles", async () => {
      const p = await party();
      const { id, code } = await account(p.owner);
      const wrong = code === "000000" ? "111111" : "000000";
      for (let i = 0; i < 6; i++) await expect(confirmAccount(db, p.owner.id, { id, code: wrong })).rejects.toThrow("isn’t right");
      await expect(confirmAccount(db, p.owner.id, { id, code })).rejects.toThrow("expired");
      await expect(account(p.owner, "0000000000")).rejects.toThrow("couldn’t find that account");
      await expect(account(await person("finance", p.owner.org))).rejects.toMatchObject({ status: 403 });
    });

    it("waits an hour before money leaves, and can be cancelled until then", async () => {
      const p = await party();
      const { id, code } = await account(p.owner);
      await confirmAccount(db, p.owner.id, { id, code });
      const [bank] = (await moneySettings(db, p.owner.id)).accounts;
      const ask = () => p.change({ do: "payout.request", amount: 5_000, accountId: bank.id, pin });
      await p.finish(8_000_00);
      await ask();
      const [payout] = (await p.work()).payouts;
      expect(payout).toMatchObject({ amount: 5_000, fee: 10, status: "pending" });
      const wait = await one<{ minutes: number }>(db, "select extract(epoch from run_at - now()) / 60 as minutes from jobs where kind = 'payout.send' and payload->>'payout' = (select id::text from payouts where reference = $1)", [payout.id]);
      expect(Number(wait!.minutes)).toBeGreaterThan(58);

      const sent: Mail[] = [];
      const row = await one<{ id: string }>(db, "select id from payouts where reference = $1", [payout.id]);
      await emailPayout(db, async (mail) => { sent.push(mail); }, row!.id, "https://convia.test");
      expect(sent[0]).toMatchObject({ to: p.owner.email });

      await expect(ask()).rejects.toThrow("up to ₦3,000");
      await p.change({ do: "payout.cancel", id: payout.id });
      expect((await p.work()).payouts[0].status).toBe("cancelled");
      await expect(p.change({ do: "event.save", startsAt: inDays(5), endsAt: inDays(6) })).rejects.toThrow("has ended");
      // Another organizer can't take money to their own account, or use this one.
      const other = await party();
      await other.finish(9_000_00);
      await expect(other.change({ do: "payout.request", amount: 5_000, accountId: bank.id, pin })).rejects.toThrow("one of your bank accounts");
      await expect(other.change({ do: "payout.cancel", id: payout.id })).rejects.toMatchObject({ status: 404 });
    });

    it("lets part of the sales go early, with a promise to pay it back", async () => {
      const p = await party();
      const { id, code } = await account(p.owner);
      await confirmAccount(db, p.owner.id, { id, code });
      const [bank] = (await moneySettings(db, p.owner.id)).accounts;
      const sell = (event: string, kobo: number, when: string) => db.query(`insert into ledger (event_id, kind, amount, source_id, created_at) values ($1, 'sale', $2, gen_random_uuid(), now() - interval '${when}')`, [event, kobo]);
      const ask = (amount: number, agreed?: boolean) => p.change({ do: "payout.request", amount, accountId: bank.id, agreed, pin });
      await sell(p.id, 100_000_00, "2 days");
      await sell(p.id, 40_000_00, "1 hour"); // Paystack hasn't handed this over yet
      expect((await p.work()).money).toEqual({ available: 50_000, later: 90_000, debt: 0 });
      await expect(ask(20_000)).rejects.toThrow("Agree to pay");
      await expect(ask(50_001, true)).rejects.toThrow("up to ₦50,000");
      const tries = await Promise.allSettled([ask(30_000, true), ask(30_000, true), ask(30_000, true)]);
      expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1);
      expect((await p.work()).money).toEqual({ available: 20_000, later: 90_000, debt: 0 });
      expect(await one(db, "select terms_version is not null as kept from payouts where event_id = $1", [p.id])).toEqual({ kept: true });

      // The money left, then the event is cancelled: the organizer's other event pays for it first.
      await db.query("update payouts set status = 'paid' where event_id = $1", [p.id]);
      await db.query("insert into ledger (event_id, kind, amount, source_id) values ($1, 'refund', -14000000, gen_random_uuid())", [p.id]);
      await db.query("update events set status = 'cancelled' where id = $1", [p.id]);
      const other = (await one<{ id: string }>(db, "insert into events (organization_id, slug, title, starts_at, ends_at, status) values ($1, $2, 'Next', now() - interval '2 days', now() - interval '1 day', 'published') returning id", [p.owner.org, randomUUID()]))!;
      await sell(other.id, 45_000_00, "2 days");
      expect(await allowances(db, [other.id])).toMatchObject([{ available: 15_000_00, debt: 30_000_00 }]);
      expect(await allowances(db, [p.id])).toMatchObject([{ available: 0, later: 0, debt: 0 }]);
    });

    it("pays out by itself when asked to, once", async () => {
      const p = await party();
      const { id, code } = await account(p.owner);
      await confirmAccount(db, p.owner.id, { id, code });
      await p.finish(8_000_50);
      const count = async () => (await p.work()).payouts.length;
      await automaticPayouts(db);
      expect(await count()).toBe(0);
      await setSchedule(db, p.owner.id, "automatic", undefined, pin);
      await Promise.all([automaticPayouts(db), automaticPayouts(db)]);
      expect((await p.work()).payouts).toMatchObject([{ amount: 8_000 }]);
      await removeAccount(db, p.owner.id, (await moneySettings(db, p.owner.id)).accounts[0].id, pin);
      expect(await moneySettings(db, p.owner.id)).toEqual({ accounts: [], schedule: "automatic" });
    });
  });
});
