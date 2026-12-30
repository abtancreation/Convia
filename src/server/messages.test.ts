import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, many, one, type Db } from "./db";
import { eventChanges, getEvent, publishEvent } from "./events";
import { html, resendMany, type Mail } from "./mail";
import { changeEvent } from "./manage";
import { emailSales, mailHolders, mailInvites, optOut, queueReminders, writeChange } from "./messages";
import { createOrder, emailTickets, showOrder } from "./orders";
import type { Paystack } from "./paystack";

const url = process.env.TEST_DATABASE_URL;
const site = "https://convia.test";
const pay = {} as Paystack;

describe("bulk email", () => {
  it("adds an unsubscribe button, and takes a used key as sent", async () => {
    const seen: { key?: string; body: { headers?: Record<string, string> }[] }[] = [];
    let answer: [number, object] = [200, {}];
    const server = createServer(async (request, response) => {
      let text = "";
      for await (const part of request) text += part;
      seen.push({ key: request.headers["idempotency-key"] as string, body: JSON.parse(text) });
      response.writeHead(answer[0], { "content-type": "application/json" }).end(JSON.stringify(answer[1]));
    });
    await new Promise<void>((done) => server.listen(0, done));
    const send = resendMany({ apiKey: "key", from: "Convia <a@b.c>", site, base: `http://localhost:${(server.address() as AddressInfo).port}` });
    const mail: Mail = { to: "a@example.com", subject: "Hi", lines: ["<b>Hi</b>"], unsubscribe: `${site}/unsubscribe?k=1` };
    await send([mail], "k1");
    expect(seen[0]).toMatchObject({ key: "k1", body: [{ headers: { "List-Unsubscribe": `<${site}/api/unsubscribe?k=1>` } }] });
    expect(html(mail, site)).not.toContain("<b>Hi</b>");
    answer = [409, { name: "invalid_idempotent_request" }];
    await send([mail], "k1");
    answer = [429, { name: "daily_quota_exceeded" }];
    await expect(send([mail], "k1")).rejects.toThrow("daily_quota_exceeded");
    server.close();
  });
});

describe.skipIf(!url)("messages", () => {
  let db: Db;
  beforeAll(() => { db = connect(url!, 20); });
  afterAll(() => db.end());

  async function owner() {
    const user = (await one<{ id: string; name: string; email: string }>(db, "insert into users (email, name) values ($1, 'Ada') returning id, name, email", [`${randomUUID()}@example.com`]))!;
    const org = (await one<{ id: string }>(db, "insert into organizations (name, plan) values ('Ada Events', 'business') returning id"))!.id;
    await db.query("insert into members values ($1, $2, 'owner')", [org, user.id]);
    return { ...user, org };
  }
  async function party(user?: Awaited<ReturnType<typeof owner>>, online = false) {
    const who = user ?? (await owner());
    const day = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const { slug } = await publishEvent(db, who, {
      name: `Party ${randomUUID().slice(0, 8)}`, format: online ? "Virtual" : "In-person", category: "Music", description: "Music.", cover: "", timeZone: "+01:00",
      startDate: day, startTime: "18:00", endDate: day, endTime: "23:00", link: online ? "https://meet.test/abc" : "", venue: online ? "" : "Landmark Centre", address: online ? "" : "Lagos",
      ticketKind: "Free", ticketName: "Regular", price: "", quantity: "500", collectPhone: false, collectGender: false, detailsFrom: "buyer", questions: [], visibility: "public",
    });
    const { id } = (await one<{ id: string }>(db, "select id from events where slug = $1", [slug]))!;
    const tier = (await one<{ id: string }>(db, "select id from ticket_types where event_id = $1", [id]))!.id;
    const change = (what: object) => changeEvent(db, who, slug, what);
    const buy = (email = `${randomUUID()}@example.com`) => createOrder(db, pay, { event: slug, ticketType: tier, quantity: 1, buyer: { name: "Bola", email } }, site);
    const work = async () => (await eventChanges(db, id)).work;
    /** Runs this event's messages now, and answers with what was sent. */
    const sent = async () => {
      const mails: Mail[] = [];
      const bulk = async (batch: Mail[]) => { expect(batch.length).toBeLessThanOrEqual(100); mails.push(...batch); };
      for (let i = 0; i < 4; i++) {
        const jobs = await many<{ id: string; kind: string; payload: Record<string, string> }>(db, "delete from jobs where payload->>'event' = $1 returning id, kind, payload", [id]);
        for (const { kind, payload } of jobs) {
          if (kind === "mail.holders") await mailHolders(db, bulk, payload, site);
          if (kind === "mail.change") await writeChange(db, payload);
          if (kind === "mail.invites") await mailInvites(db, bulk, payload, site);
          if (kind === "email.sales") await emailSales(db, async (mail) => { mails.push(mail); }, payload.event, site);
        }
      }
      return mails;
    };
    return { who, slug, id, tier, change, buy, work, sent };
  }
  /** Paid orders without tickets. One keeps the bare name; more get a number. */
  const bulkOrders = (p: { id: string; tier: string }, name: string, count: number) => db.query(
    "insert into orders (reference, event_id, ticket_type_id, quantity, status, paid_at, buyer_name, buyer_email, attendees, subtotal, fees, total, expires_at) select gen_random_uuid()::text, $1, $2, 1, 'paid', now(), 'Guest', $3 || case when $4 = 1 then '' else n::text end || '@example.com', '[]', 0, 0, 0, now() from generate_series(1, $4) n", [p.id, p.tier, name, count]);
  const startsIn = (id: string, hours: number) => db.query("update events set created_at = now() - interval '3 days', starts_at = now() + $2 * interval '1 hour', ends_at = now() + ($2 + 5) * interval '1 hour' where id = $1", [id, hours]);

  it("reminds everyone once, the day before", async () => {
    const [p, quiet, far] = [await party(), await party(), await party()];
    await p.buy("bola@example.com");
    await bulkOrders(p, "bola", 1);
    await p.buy("chi@example.com");
    await quiet.buy();
    await quiet.change({ do: "muted.set", muted: ["Event reminder"] });
    await p.sent();
    await startsIn(p.id, 20);
    await startsIn(quiet.id, 20);
    await startsIn(far.id, 40);
    await queueReminders(db);
    await queueReminders(db);
    const mails = await p.sent();
    expect(mails.map((mail) => mail.to)).toEqual(["bola@example.com", "chi@example.com"]);
    expect(mails[0]).toMatchObject({ button: { url: `${site}/find-ticket` } });
    expect(mails[1].subject).toContain("almost here");
    expect((await quiet.sent()).filter((mail) => mail.subject.includes("almost here"))).toEqual([]);
    expect(await one(db, "select reminded_at from events where id = $1", [far.id])).toEqual({ reminded_at: null });
  });

  it("sends long lists in batches of 100 without missing or repeating anyone", async () => {
    const p = await party();
    await bulkOrders(p, "guest", 250);
    await startsIn(p.id, 20);
    await queueReminders(db);
    const mails = await p.sent();
    expect(mails).toHaveLength(250);
    expect(new Set(mails.map((mail) => mail.to)).size).toBe(250);
  });

  it("tells ticket holders about a new date once, and not about one that was put back", async () => {
    const p = await party();
    await p.buy("bola@example.com");
    await p.sent();
    const { event } = await p.work();
    const later = { startsAt: new Date(Date.parse(event.startsAt) + 86_400_000).toISOString(), endsAt: new Date(Date.parse(event.endsAt!) + 86_400_000).toISOString() };
    await p.change({ do: "event.save", title: "New name" });
    expect(await p.sent()).toEqual([]);
    await p.change({ do: "event.save", ...later });
    await p.change({ do: "event.save", format: "In-person", venue: "Eko Hotel, Lagos" });
    const job = await one<{ wait: number }>(db, "select extract(epoch from run_at - now())::float8 as wait from jobs where kind = 'mail.change' and payload->>'event' = $1", [p.id]);
    expect(job!.wait).toBeGreaterThan(500);
    await p.buy("late@example.com");
    const mails = (await p.sent()).filter((mail) => mail.subject.includes("note the change"));
    expect(mails.map((mail) => mail.to)).toEqual(["bola@example.com"]);
    expect(mails[0].lines.join(" ")).toMatch(/New date: .* It was .*New place: Eko Hotel, Lagos\. It was Landmark Centre/);
    // Moved and moved back within ten minutes.
    await p.change({ do: "event.save", startsAt: event.startsAt, endsAt: event.endsAt });
    await p.change({ do: "event.save", ...later });
    expect((await p.sent()).filter((mail) => mail.subject.includes("note the change"))).toEqual([]);
  });

  it("tells the owner about sales, at most once an hour", async () => {
    const p = await party();
    await p.buy();
    await p.buy();
    const waits = () => many<{ wait: number }>(db, "select round(extract(epoch from run_at - now()) / 60)::int as wait from jobs where kind = 'email.sales' and payload->>'event' = $1", [p.id]);
    expect(await waits()).toEqual([{ wait: 2 }]);
    const first = await p.sent();
    expect(first).toMatchObject([{ to: p.who.email }]);
    expect(first[0].subject).toContain("2 new tickets");
    await p.buy();
    expect((await waits())[0].wait).toBeGreaterThan(55);
    expect((await p.sent())[0].subject).toContain("1 new ticket ");
    await p.change({ do: "muted.set", muted: ["Ticket sold"] });
    await p.buy();
    expect(await p.sent()).toEqual([]);
    await expect(p.change({ do: "muted.set", muted: ["Payout update"] })).rejects.toThrow();
  });

  it("invites people once, and leaves alone who has a ticket or opted out", async () => {
    const before = await party();
    await before.buy("past@example.com");
    const p = await party(before.who);
    await p.buy("has@example.com");
    await p.sent();
    const invite = (emails: string[], extra = {}) => p.change({ do: "guests.invite", emails, message: "Come!", past: false, ...extra });
    expect((await invite(["Chi@example.com", "has@example.com"], { past: true })).invited).toBe(2);
    const mails = await p.sent();
    expect(mails.map((mail) => mail.to)).toEqual(["chi@example.com", "past@example.com"]);
    expect(mails[0].button!.url).toBe(`${site}/events/${p.slug}`);
    await expect(invite(["chi@example.com"])).rejects.toMatchObject({ status: 409 });
    await expect(invite(["not an email"])).rejects.toThrow();
    await expect(invite(["new@example.com"], { message: "Go to https://bad.example" })).rejects.toThrow("links");
    await p.buy("chi@example.com");
    expect((await p.work()).invites).toEqual({ sent: 2, joined: 1 });

    const key = new URL(mails[1].unsubscribe!).searchParams.get("k")!;
    expect(await optOut(db, key)).toEqual({ organizer: "Ada Events" });
    await optOut(db, key);
    await expect(optOut(db, "nope")).rejects.toMatchObject({ status: 404 });
    const next = await party(before.who);
    expect((await next.change({ do: "guests.invite", emails: ["past@example.com", "dayo@example.com"], message: "", past: true })).invited).toBe(3);
    expect((await next.sent()).map((mail) => mail.to)).toEqual(["chi@example.com", "dayo@example.com", "has@example.com"]);
  });

  it("limits how many strangers can be invited in a day", async () => {
    const p = await party();
    await db.query("update organizations set plan = 'pro' where id = $1", [p.who.org]);
    const list = (from: number) => Array.from({ length: 200 }, (_, i) => `p${from + i}@example.com`);
    const invite = (emails: string[]) => p.change({ do: "guests.invite", emails, message: "", past: false });
    await invite(list(0));
    await expect(invite(list(200))).rejects.toMatchObject({ status: 429 });
    expect((await p.work()).invites!.sent).toBe(200);
  });

  it("shows hosts on the event page and keeps their photos", async () => {
    const p = await party();
    const photo = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64")}`;
    await p.change({ do: "event.save", hosts: [{ name: "Bola", photo }, { name: "Chi" }] });
    const { hosts } = (await getEvent(db, p.slug))!;
    expect(hosts).toMatchObject([{ name: "Bola", photo: expect.stringMatching(/^\/api\/images\//) }, { name: "Chi" }]);
    await p.change({ do: "event.save", hosts: [...hosts!].reverse() });
    expect((await getEvent(db, p.slug))!.hosts!.map((host) => [host.name, host.photo])).toEqual([["Chi", undefined], ["Bola", hosts![0].photo]]);
    await p.change({ do: "event.save", hosts: [] });
    expect((await getEvent(db, p.slug))!.hosts).toBeUndefined();
  });

  it("gives the online link to ticket holders only", async () => {
    const p = await party(undefined, true);
    const { reference } = await p.buy();
    expect(JSON.stringify(await getEvent(db, p.slug))).not.toContain("meet.test");
    expect((await showOrder(db, reference, "seal"))!.event.link).toBe("https://meet.test/abc");
    const mails: Mail[] = [];
    const { id } = (await one<{ id: string }>(db, "select id from orders where reference = $1", [reference]))!;
    await emailTickets(db, async (mail) => { mails.push(mail); }, id, { site, ticketSecret: "seal" });
    expect(mails[0].lines.join(" ")).toContain("https://meet.test/abc");
    expect(mails[0].files!.map((file) => file.name)).toEqual(["convia-ticket.pdf", "event.ics"]);
    expect(mails[0].files![0].content.subarray(0, 5).toString()).toBe("%PDF-");
    expect(mails[0].files![1].content.toString().replace(/\r\n /g, "")).toContain("LOCATION:https://meet.test/abc");
  });
});
