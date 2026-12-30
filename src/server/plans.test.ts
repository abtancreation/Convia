import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { whoIs } from "./accounts";
import { setSchedule } from "./banks";
import { connect, many, one, type Db } from "./db";
import { publishEvent } from "./events";
import type { Mail } from "./mail";
import { changeEvent } from "./manage";
import type { Payment, Paystack } from "./paystack";
import { needPin, savePin, startPin } from "./pins";
import { buyPro, checkPlan, emailPlan, queuePlanWarnings, readPlan, settlePlan } from "./plans";
import { invite } from "./team";

const url = process.env.TEST_DATABASE_URL;
const site = "https://convia.test";

describe.skipIf(!url)("plans and payout PINs", () => {
  let db: Db;
  beforeAll(() => { db = connect(url!, 10); });
  afterAll(() => db.end());

  async function owner(plan = "free") {
    const user = (await one<{ id: string; name: string; email: string }>(db, "insert into users (email, name) values ($1, 'Ada') returning id, name, email", [`${randomUUID()}@example.com`]))!;
    const org = (await one<{ id: string }>(db, "insert into organizations (name, plan) values ('Ada Events', $1) returning id", [plan]))!.id;
    await db.query("insert into members values ($1, $2, 'owner')", [org, user.id]);
    return { ...user, org };
  }
  const publish = (user: { id: string; name: string }, more = {}) => {
    const day = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    return publishEvent(db, user, {
      name: `Party ${randomUUID().slice(0, 8)}`, format: "In-person", category: "Music", description: "Music.", cover: "", timeZone: "+01:00", startDate: day, startTime: "18:00", endDate: day, endTime: "23:00", link: "", venue: "Landmark", address: "Lagos",
      ticketKind: "Paid", ticketName: "Regular", price: "5000", quantity: "100", collectPhone: false, collectGender: false, detailsFrom: "buyer", questions: [], visibility: "public", ...more,
    });
  };
  const soon = () => ({ startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 86_400_000).toISOString() });
  const noMail = async () => {};

  it("keeps Free to what the Pricing page says", async () => {
    const ada = await owner();
    await expect(publish(ada, { questions: ["Shirt size?"] })).rejects.toMatchObject({ status: 402 });
    const { slug, tiers } = await publish(ada);
    const change = (what: object) => changeEvent(db, ada, slug, what);
    const ticket = { do: "ticket.save", name: "VIP", description: "", price: 9000, total: 10, active: true, limit: null, ...soon() };
    await expect(publish(ada)).rejects.toMatchObject({ status: 402 });
    await expect(change(ticket)).rejects.toMatchObject({ status: 402 });
    await expect(change({ do: "discount.save", code: "HELLO", ticketId: tiers[0].id, percentOff: 10, quantity: 5, ...soon() })).rejects.toMatchObject({ status: 402 });
    await expect(change({ do: "guests.invite", emails: ["a@example.com"], message: "", past: false })).rejects.toMatchObject({ status: 402 });
    await expect(change({ do: "event.save", registration: { collectPhone: true, collectGender: false, detailsFrom: "buyer", questions: ["Why?"] } })).rejects.toMatchObject({ status: 402 });
    await expect(invite(db, noMail, ada, { team: ada.org, role: "door", events: null, email: "b@example.com" }, site)).rejects.toMatchObject({ status: 402 });
    // What the plan does include.
    await change({ ...ticket, id: tiers[0].id, name: "Regular" });
    await change({ do: "entry.save", name: "Main gate", description: "", ticketIds: [], hours: null });
    await expect(change({ do: "entry.save", name: "Side gate", description: "", ticketIds: [], hours: null })).rejects.toMatchObject({ status: 402 });
    await change({ do: "event.save", registration: { collectPhone: true, collectGender: false, detailsFrom: "each", questions: [] } });

    // Upgrading opens it all, and going back keeps what is there.
    await db.query("update organizations set plan = 'pro', plan_until = now() + interval '1 hour' where id = $1", [ada.org]);
    await change(ticket);
    await change({ do: "event.save", registration: { collectPhone: true, collectGender: false, detailsFrom: "buyer", questions: ["Why?"] } });
    await publish(ada);
    await expect(invite(db, noMail, ada, { team: ada.org, role: "door", events: [randomUUID()], email: "b@example.com" }, site)).rejects.toThrow("Business");
    await db.query("update organizations set plan_until = now() - interval '1 second' where id = $1", [ada.org]);
    expect(await readPlan(db, ada.id)).toMatchObject({ plan: "free", events: 2 });
    await expect(publish(ada)).rejects.toMatchObject({ status: 402 });
    await change({ do: "event.save", registration: { collectPhone: false, collectGender: false, detailsFrom: "buyer", questions: ["Why?"] } });
    await expect(change({ ...ticket, name: "Table" })).rejects.toMatchObject({ status: 402 });
  });

  it("can't publish two events at once on a plan for one", async () => {
    const ada = await owner();
    const tries = await Promise.allSettled([publish(ada), publish(ada), publish(ada)]);
    expect(tries.filter((one) => one.status === "fulfilled")).toHaveLength(1);
    const big = await owner("pro");
    await Promise.all([publish(big), publish(big), publish(big)]);
  });

  it("opens Pro for 30 days once the money is really there", async () => {
    const ada = await owner();
    let asked = { reference: "", amount: 0 };
    let paid: Payment | null = null;
    const pay = { startPayment: async (input: typeof asked) => { asked = input; return { url: "https://pay.test" }; }, findPayment: async () => paid } as unknown as Paystack;
    expect(await buyPro(db, pay, ada, site)).toEqual({ url: "https://pay.test" });
    expect(asked.amount).toBe(5_000_000);
    expect(await checkPlan(db, pay, ada.id, asked.reference)).toMatchObject({ plan: "free", paid: false });
    const payment: Payment = { reference: asked.reference, status: "success", amount: 5_000_000, currency: "NGN", id: "1" };
    await expect(settlePlan(db, { ...payment, amount: 100 })).rejects.toThrow("short");
    expect(await settlePlan(db, { ...payment, status: "failed" })).toBe(false);
    paid = payment;
    // Someone else can't use the reference, and hearing about it often adds the days once.
    expect(await checkPlan(db, pay, (await owner()).id, asked.reference)).toMatchObject({ plan: "free", paid: false });
    await Promise.all([settlePlan(db, payment), settlePlan(db, payment), checkPlan(db, pay, ada.id, asked.reference)]);
    const left = async () => Math.round((Date.parse((await readPlan(db, ada.id)).until!) - Date.now()) / 86_400_000);
    expect(await left()).toBe(30);
    await buyPro(db, pay, ada, site);
    await settlePlan(db, { ...payment, reference: asked.reference });
    expect(await left()).toBe(60);

    const mails: Mail[] = [];
    const warn = async () => { await queuePlanWarnings(db); return many<{ payload: Record<string, string> }>(db, "delete from jobs where kind = 'email.plan' and payload->>'org' = $1 and payload->>'about' = 'ending' returning payload", [ada.org]); };
    expect(await warn()).toHaveLength(0);
    await db.query("update organizations set plan_until = now() + interval '2 days' where id = $1", [ada.org]);
    const [job] = await warn();
    await emailPlan(db, async (mail) => { mails.push(mail); }, job.payload, site);
    expect(mails[0].subject).toMatch(/Pro plan ends on/);
    expect(await warn()).toHaveLength(0);
  });

  it("guards money with a PIN that locks after five wrong tries", async () => {
    const ada = await owner();
    let code = "";
    const mail = async (sent: Mail) => { code = sent.code!; };
    await expect(needPin(db, ada.id, "2580")).rejects.toThrow("Create your payout PIN");
    await startPin(db, mail, ada);
    await expect(savePin(db, ada, { code, pin: "1234" })).rejects.toThrow("easy to guess");
    await expect(savePin(db, ada, { code, pin: "7777" })).rejects.toThrow("easy to guess");
    await expect(savePin(db, ada, { code: "nope", pin: "2580" })).rejects.toThrow("isn’t right");
    await savePin(db, ada, { code, pin: "2580" });
    await expect(savePin(db, ada, { code, pin: "9182" })).rejects.toThrow("expired");
    expect(await one(db, "select payout_pin_hash like '%2580%' as plain from users where id = $1", [ada.id])).toEqual({ plain: false });
    await needPin(db, ada.id, "2580");
    await expect(setSchedule(db, ada.id, "automatic")).rejects.toThrow("4 tries left");
    await setSchedule(db, ada.id, "automatic", undefined, "2580");
    // All at once doesn't give extra tries.
    const tries = await Promise.allSettled(Array.from({ length: 12 }, () => needPin(db, ada.id, "0001")));
    expect(tries.every((one) => one.status === "rejected")).toBe(true);
    await expect(needPin(db, ada.id, "2580")).rejects.toMatchObject({ status: 429 });
    expect(await many(db, "select 1 from jobs where kind = 'email.security' and payload->>'user' = $1 and payload->>'title' like '%locked%'", [ada.id])).toHaveLength(1);
    await startPin(db, mail, ada);
    await savePin(db, ada, { code, pin: "9182" });
    await needPin(db, ada.id, "9182");
    expect(await whoIs(db, undefined)).toBeNull();
  });
});
