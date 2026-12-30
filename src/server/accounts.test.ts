import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { emptyDraft } from "../lib/eventDraft";
import type { EventDraft } from "../types";
import { askForReset, logIn, logOut, resetPassword, saveProfile, signUp, verifySignUp, whoIs } from "./accounts";
import { connect, one, type Db } from "./db";
import { getEvent, listEvents, loadWorkspace, publishEvent } from "./events";
import type { Mail, Mailer } from "./mail";
import { html } from "./mail";
import { checkOrder, createOrder, emailMyTickets, showOrder } from "./orders";
import type { Paystack } from "./paystack";
import { isDue } from "./upkeep";

const url = process.env.TEST_DATABASE_URL;
const site = "https://convia.test";
const newEmail = () => `${randomUUID()}@example.com`;
const pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function inbox() {
  const mails: Mail[] = [];
  const mail: Mailer = async (message) => { mails.push(message); };
  return { mails, mail, last: () => mails.at(-1)! };
}

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const draft = (change: Partial<EventDraft> = {}): EventDraft => ({
  ...emptyDraft, name: `Night ${randomUUID().slice(0, 8)}`, category: "Music", description: "A night out", startDate: inDays(10), startTime: "18:00", endDate: inDays(10), endTime: "23:00",
  venue: "Eko Hall", address: "Victoria Island, Lagos", ticketName: "Regular", price: "5000", quantity: "50", ...change,
});

describe("emails", () => {
  it("never let someone's name become part of the page", () => {
    const text = html({ to: "a@b.co", subject: "", lines: ["Hi <img src=x onerror=alert(1)>"], button: { label: "Go", url: 'https://x.co/"><b>' } }, "https://convia.test");
    expect(text).not.toContain("<img src=x");
    expect(text).not.toContain('"><b>');
  });
});

describe.skipIf(!url)("accounts and events with a database", () => {
  let db: Db;
  beforeAll(() => { db = connect(url!, 20); });
  afterAll(() => db.end());

  async function newOrganizer(password = "correct horse") {
    const email = newEmail();
    const post = inbox();
    const { key } = await signUp(db, post.mail, { name: "Ada", email, password }, site, randomUUID());
    return { email, password, ...(await verifySignUp(db, key, post.last().code!)) };
  }

  it("creates an account only after the emailed code, with its organizer", async () => {
    const { user, session, email } = await newOrganizer();
    expect(await whoIs(db, session)).toMatchObject({ name: "Ada", email });
    expect(await one(db, "select role from members where user_id = $1", [user.id])).toEqual({ role: "owner" });
    await logOut(db, session);
    expect(await whoIs(db, session)).toBeNull();
    const row = await one<{ password_hash: string }>(db, "select password_hash from users where id = $1", [user.id]);
    expect(row!.password_hash).not.toContain("correct");
  });

  it("stops guessing the code, even many at once", async () => {
    const post = inbox();
    const { key } = await signUp(db, post.mail, { name: "Ada", email: newEmail(), password: "long enough" }, site, randomUUID());
    const code = post.last().code!;
    const wrong = code === "000000" ? "111111" : "000000";
    const tries = await Promise.allSettled(Array.from({ length: 20 }, () => verifySignUp(db, key, wrong)));
    expect(tries.every((t) => t.status === "rejected")).toBe(true);
    await expect(verifySignUp(db, key, code)).rejects.toThrow(/too many/);
  });

  it("answers the same for an address that already has an account, and tells only its owner", async () => {
    const { email } = await newOrganizer();
    const post = inbox();
    const { key } = await signUp(db, post.mail, { name: "Eve", email: email.toUpperCase(), password: "evil password" }, site, randomUUID());
    expect(key).toBeTruthy();
    expect(post.last().subject).toMatch(/already have/);
    expect(post.last().code).toBeUndefined();
    await expect(verifySignUp(db, key, "123456")).rejects.toThrow(/isn’t right/);
  });

  it("logs in with the right password only, and slows guessing", async () => {
    const { email, password } = await newOrganizer();
    const ip = randomUUID();
    expect((await logIn(db, { email, password }, ip)).user.email).toBe(email);
    for (let i = 0; i < 10; i++) await expect(logIn(db, { email, password: "wrong" }, ip)).rejects.toThrow(/don’t match/);
    await expect(logIn(db, { email, password }, ip)).rejects.toThrow(/too many/);
    await expect(logIn(db, { email: newEmail(), password }, ip)).rejects.toThrow(/don’t match/);
  });

  it("resets a password once and logs every device out", async () => {
    const { email, session, password } = await newOrganizer();
    const post = inbox();
    await askForReset(db, post.mail, { email: newEmail() }, site);
    expect(post.mails).toHaveLength(0);
    await askForReset(db, post.mail, { email }, site);
    const key = new URL(post.last().button!.url).searchParams.get("key")!;
    await resetPassword(db, { key, password: "a new password" });
    await expect(resetPassword(db, { key, password: "another one" })).rejects.toThrow(/already used/);
    expect(await whoIs(db, session)).toBeNull();
    await expect(logIn(db, { email, password }, "a")).rejects.toThrow();
    expect((await logIn(db, { email, password: "a new password" }, "a")).user.email).toBe(email);
  });

  it("saves a profile, checks the current password and only takes real pictures", async () => {
    const { user, session } = await newOrganizer();
    const saved = await saveProfile(db, user.id, { name: "Ada O", phone: "+234 801 234 5678", photo: pixel });
    expect(saved.user).toMatchObject({ name: "Ada O", phone: "+234 801 234 5678", photo: expect.stringMatching(/^\/api\/images\//) });
    expect((await saveProfile(db, user.id, { name: "Ada" })).user.photo).toBe(saved.user.photo);
    await expect(saveProfile(db, user.id, { name: "Ada", photo: "data:image/png;base64,PHN2Zz4=" })).rejects.toThrow(/JPG/);
    await expect(saveProfile(db, user.id, { name: "Ada", password: { current: "no", next: "brand new one" } })).rejects.toThrow(/current password/);
    const changed = await saveProfile(db, user.id, { name: "Ada", password: { current: "correct horse", next: "brand new one" } });
    expect(await whoIs(db, session)).toBeNull();
    expect(await whoIs(db, changed.session)).toMatchObject({ name: "Ada" });
  });

  it("publishes an event people can find, and keeps private ones out of the list", async () => {
    const { user } = await newOrganizer();
    await db.query("update organizations set plan = 'business' where id = (select organization_id from members where user_id = $1)", [user.id]);
    const event = await publishEvent(db, user, draft({ cover: pixel }));
    expect(event).toMatchObject({ city: "Lagos", tiers: [{ name: "Regular", price: 5000, remaining: 50 }], organizer: { name: "Ada" } });
    expect(event.poster).toMatch(/^\/api\/images\//);
    expect(event.startsAt).toBe(`${inDays(10)}T18:00:00+01:00`);
    const hidden = await publishEvent(db, user, draft({ visibility: "private", format: "Virtual", link: "https://meet.example.com/x" }));
    expect(JSON.stringify(await getEvent(db, hidden.slug))).not.toContain("meet.example.com");
    const slugs = (await listEvents(db)).map((e) => e.slug);
    expect(slugs).toContain(event.slug);
    expect(slugs).not.toContain(hidden.slug);
    expect((await loadWorkspace(db, user.id)).map((w) => w.event.slug).sort()).toEqual([event.slug, hidden.slug].sort());
    expect(await loadWorkspace(db, (await newOrganizer()).user.id)).toEqual([]);
  });

  it("gives every event its own address, also when several arrive together", async () => {
    const { user } = await newOrganizer();
    const same = draft();
    await db.query("update organizations set plan = 'business' where id = (select organization_id from members where user_id = $1)", [user.id]);
    const made = await Promise.all(Array.from({ length: 4 }, () => publishEvent(db, user, same)));
    expect(new Set(made.map((e) => e.slug)).size).toBe(4);
  });

  it("refuses drafts the form would refuse", async () => {
    const { user } = await newOrganizer();
    await expect(publishEvent(db, user, draft({ startDate: "2020-01-01" }))).rejects.toThrow(/future/);
    await expect(publishEvent(db, user, draft({ price: "0" }))).rejects.toThrow(/price/);
    await expect(publishEvent(db, user, draft({ price: "-5" }))).rejects.toThrow();
  });

  it("sells a ticket for a published event and shows it with its door code", async () => {
    const { user } = await newOrganizer();
    const event = await publishEvent(db, user, draft());
    let paid = 0;
    const pay: Paystack = {
      async startPayment({ reference }) { return { url: `https://checkout.test/${reference}` }; },
      async findPayment(reference) { return paid ? { reference, amount: paid, status: "success", currency: "NGN", id: "1" } : null; },
      async check() { return "ok"; },
    async banks() { return []; }, async accountName() { return null; }, async saveAccount() { return "RCP_x"; },
      async refund() { return { id: "1" }; }, async transfer() {},
    };
    const buyer = { name: "Tunde Bello", email: newEmail(), phone: "+234 801 234 5678" };
    const order = await createOrder(db, pay, { event: event.slug, ticketType: event.tiers[0].id, quantity: 2, buyer }, site);
    expect((await showOrder(db, order.reference, "s")).order).toMatchObject({ status: "pending", total: 10_800, payAt: `https://checkout.test/${order.reference}` });
    paid = order.total;
    await checkOrder(db, pay, order.reference);
    const open = await showOrder(db, order.reference, "s");
    expect(open.order.status).toBe("paid");
    expect(open.order.tickets).toHaveLength(2);
    expect(open.event.tiers[0].remaining).toBe(48);
    const [work] = await loadWorkspace(db, user.id);
    expect(work.guests).toHaveLength(2);
    const post = inbox();
    await emailMyTickets(db, post.mail, { email: buyer.email.toUpperCase() }, site);
    expect(JSON.stringify(post.last().more)).toContain(order.reference);
  });

  it("lets one server a minute do the background work", async () => {
    await db.query("delete from attempts where key = 'upkeep'");
    const due = await Promise.all(Array.from({ length: 10 }, () => isDue(db)));
    expect(due.filter(Boolean)).toHaveLength(1);
    expect(await isDue(db)).toBe(false);
    await db.query("update attempts set resets_at = now() - interval '1 second' where key = 'upkeep'");
    expect(await isDue(db)).toBe(true);
  });
});
