import { z } from "zod";
import type { Role } from "../lib/access";
import { cities } from "../lib/cities";
import { optional } from "../lib/notices";
import { formatCardTime } from "../lib/dates";
import { cityOf } from "../lib/eventDraft";
import { many, one, tx, type Db, type Tx } from "./db";
import { invitePhone } from "./door";
import { tidyQuestions, type Details } from "./events";
import { imageUrl, saveImage } from "./images";
import { announceChange, guestInput, inviteGuests } from "./messages";
import { cancelPayout, COOLING_MINUTES, requestPayout } from "./payouts";
import { needPin } from "./pins";
import { needPlan, planOfEvent } from "./plans";
import { Problem } from "./problem";
import { cancelEvent } from "./refunds";

const time = z.iso.datetime({ offset: true }).transform((iso) => new Date(iso));
const id = z.uuid();
const named = (most: number) => z.string().trim().min(1).max(most);
/** A new picture as a data URL, the address of the one already there, or nothing to take it away. */
const picture = z.string().max(3_000_000).optional();

/** Everything an organizer can change about a published event. */
const changeInput = z.discriminatedUnion("do", [
  z.object({ do: z.literal("ticket.save"), id: id.optional(), name: named(40), description: z.string().trim().max(160), price: z.int().min(0).max(100_000_000), total: z.int().min(1).max(9_999_999), startsAt: time, endsAt: time, active: z.boolean(), limit: z.int().min(1).max(9_999_999).nullable() }),
  z.object({ do: z.literal("discount.save"), id: id.optional(), code: z.string().regex(/^[A-Z0-9]{3,16}$/, "Use 3 to 16 letters or numbers for the code."), ticketId: id, percentOff: z.int().min(1).max(100), quantity: z.int().min(1).max(9_999_999), startsAt: time, endsAt: time }),
  z.object({ do: z.literal("entry.save"), id: id.optional(), name: named(40), description: z.string().trim().max(60), ticketIds: z.array(id).max(100), hours: z.int().min(1).max(72).nullable() }),
  z.object({ do: z.literal("entry.status"), id, status: z.enum(["active", "paused", "closed"]) }),
  z.object({ do: z.literal("entry.remove"), id }),
  z.object({ do: z.literal("entry.link"), id }),
  z.object({ do: z.literal("guest.in"), id: z.string().max(40) }),
  z.object({ do: z.literal("guest.out"), id: z.string().max(40) }),
  z.object({
    do: z.literal("event.save"),
    title: named(120).optional(), description: named(10_000).optional(), categories: z.array(named(60)).min(1).max(5).optional(), visibility: z.enum(["public", "private"]).optional(),
    format: z.enum(["In-person", "Virtual", "Hybrid"]).optional(), venue: z.string().trim().max(500).optional(), link: z.string().trim().max(500).optional(),
    startsAt: time.optional(), endsAt: time.optional(),
    hosts: z.array(z.object({ name: named(60), photo: picture })).max(10, "Use at most 10 hosts.").optional(),
    pictures: z.object({ wide: picture, cover: picture }).optional(), host: named(60).optional(),
    registration: z.object({ collectPhone: z.boolean(), collectGender: z.boolean(), detailsFrom: z.enum(["buyer", "each"]), questions: z.array(z.string().max(150)).max(20) }).optional(),
  }),
  z.object({ do: z.literal("sales.set"), paused: z.boolean(), startsAt: time, endsAt: time }),
  guestInput.extend({ do: z.literal("guests.invite") }),
  z.object({ do: z.literal("muted.set"), muted: z.array(z.enum(optional)).max(optional.length) }),
  z.object({ do: z.literal("event.cancel"), reason: named(140) }),
  z.object({ do: z.literal("payout.request"), amount: z.int().min(1).max(10_000_000_000), accountId: id, agreed: z.boolean().optional(), pin: z.string().max(10).optional() }),
  z.object({ do: z.literal("payout.cancel"), id: z.string().max(40) }),
]);
type Change = z.output<typeof changeInput>;
type Of<K extends Change["do"]> = Extract<Change, { do: K }>;

const editors: Role[] = ["owner", "admin", "manager"];
const rolesFor: Partial<Record<Change["do"], Role[]>> = {
  "guest.in": [...editors, "door"], "guest.out": [...editors, "door"], "entry.link": [...editors, "door"],
  "event.cancel": ["owner", "admin"],
  "payout.request": ["owner", "admin", "finance"], "payout.cancel": ["owner", "admin", "finance"],
};

type Managed = { id: string; role: Role; status: string; starts_at: Date; ends_at: Date; details: Details };

/** The event, if this person is on its team. To anyone else it doesn't exist. */
export async function managedEvent(db: Db | Tx, userId: string, slug: string, lock = false): Promise<Managed> {
  const event = await one<Managed>(
    db, `select e.id, m.role, e.status, e.starts_at, e.ends_at, e.details from events e join members m on m.organization_id = e.organization_id and m.user_id = $1 and (m.event_ids is null or e.id = any(m.event_ids)) where e.slug = $2 ${lock ? "for update of e" : ""}`, [userId, slug]);
  if (!event) throw new Problem("We can’t find that event.", 404);
  return event;
}

/** Makes one change after checking who is asking and whether it still makes sense. */
export async function changeEvent(db: Db, user: { id: string }, slug: string, given: unknown): Promise<{ eventId: string; role: Role; link?: string; invited?: number }> {
  const change = changeInput.parse(given);
  const event = await managedEvent(db, user.id, slug);
  if (!(rolesFor[change.do] ?? editors).includes(event.role)) throw new Problem("You don’t have access to do that. Ask the owner of this event.", 403);
  if (event.status !== "published") throw new Problem("This event was cancelled, so it can’t be changed.", 409);
  const done = { eventId: event.id, role: event.role };

  // Money has its own locks.
  if (change.do === "event.cancel") {
    await cancelEvent(db, event.id, change.reason, false);
    await note(db, event.id, user.id, "Event cancelled", change.reason);
    return done;
  }
  if (change.do === "payout.request") {
    await needPin(db, user.id, change.pin);
    await requestPayout(db, { eventId: event.id, bankAccountId: change.accountId, amount: change.amount * 100, userId: user.id, wait: COOLING_MINUTES, agreed: change.agreed });
    await note(db, event.id, user.id, "Withdrawal requested", `₦${change.amount.toLocaleString("en-NG")}`);
    return done;
  }
  if (change.do === "payout.cancel") {
    const payout = await one<{ id: string }>(db, "select id from payouts where reference = $1 and event_id = $2", [change.id, event.id]);
    if (!payout) throw new Problem("We can’t find that withdrawal.", 404);
    await cancelPayout(db, payout.id);
    await note(db, event.id, user.id, "Withdrawal cancelled");
    return done;
  }
  if (change.do === "entry.link") {
    const { code } = await invitePhone(db, { eventId: event.id, entryId: change.id, label: "Staff link", phones: 10 });
    // After the #, so the code never reaches a server log or a link preview.
    return { ...done, link: `/scan/${slug}#${code}` };
  }

  // Pictures are saved first, so a slow upload never holds up ticket sales.
  const pictures = change.do === "event.save" && change.pictures ? { coverId: await pictureId(db, user.id, change.pictures.cover, event.details.coverId), wideId: await pictureId(db, user.id, change.pictures.wide, event.details.wideId) } : {};
  const hosts = change.do === "event.save" && change.hosts ? await hostList(db, user.id, change.hosts, event.details.hosts) : undefined;
  let invited: number | undefined;
  await tx(db, async (t) => {
    // One change to an event at a time.
    const now = await managedEvent(t, user.id, slug, true);
    if (now.status !== "published") throw new Problem("This event was cancelled, so it can’t be changed.", 409);
    if (change.do === "guests.invite") {
      invited = await inviteGuests(t, now, user.id, change);
      return note(t, event.id, user.id, "Guests invited", `${invited.toLocaleString("en-NG")} ${invited === 1 ? "person" : "people"}`);
    }
    await checkPlan(t, now, change);
    const [text, detail] = await apply(t, now, change, { ...pictures, hosts });
    if (text) await note(t, event.id, user.id, text, detail);
  });
  return { ...done, invited };
}

const note = (db: Db | Tx, eventId: string, userId: string, text: string, detail = "") =>
  db.query("insert into activity (event_id, user_id, text, detail) values ($1, $2, $3, $4)", [eventId, userId, text, detail]);

async function pictureId(db: Db, userId: string, given: string | undefined, now: string | undefined): Promise<string | undefined> {
  if (!given) return undefined;
  if (given.startsWith("data:")) return saveImage(db, userId, given);
  return now && given === imageUrl(now) ? now : undefined;
}

/** Stops new things the organizer's plan doesn't include. What is already there can still be changed. */
async function checkPlan(t: Tx, event: Managed, change: Change): Promise<void> {
  const count = async (sql: string) => (await one<{ n: number }>(t, `select count(*)::int as n from ${sql}`, [event.id]))!.n;
  if (change.do === "ticket.save" && !change.id) needPlan(await planOfEvent(t, event.id), "ticketTypes", await count("ticket_types where event_id = $1"));
  if (change.do === "entry.save" && !change.id) needPlan(await planOfEvent(t, event.id), "entryPoints", await count("entry_points where event_id = $1 and removed_at is null"));
  if (change.do === "discount.save" && !change.id) needPlan(await planOfEvent(t, event.id), "discounts");
  if (change.do === "event.save" && change.registration) {
    const before = new Set(event.details.registration?.questions);
    if (tidyQuestions(change.registration.questions).some((question) => !before.has(question))) needPlan(await planOfEvent(t, event.id), "questions");
  }
}

type Saved = { coverId?: string; wideId?: string; hosts?: Details["hosts"] };

/** Keeps the pictures that are already there and saves the new ones. */
const hostList = (db: Db, userId: string, given: { name: string; photo?: string }[], now: Details["hosts"] = []) =>
  Promise.all(given.map(async ({ name, photo }) => {
    const old = now.find((host) => host.photoId && imageUrl(host.photoId) === photo)?.photoId;
    return { name, photoId: old ?? (await pictureId(db, userId, photo, undefined)) };
  }));

function apply(t: Tx, event: Managed, change: Change, pictures: Saved): Promise<[text: string, detail?: string]> {
  switch (change.do) {
    case "ticket.save": return saveTicket(t, event, change);
    case "discount.save": return saveDiscount(t, event, change);
    case "entry.save": return saveEntry(t, event, change);
    case "entry.status": return setEntry(t, event, change);
    case "entry.remove": return removeEntry(t, event, change.id);
    case "guest.in": return letIn(t, event, change.id);
    case "guest.out": return letOut(t, event, change.id);
    case "event.save": return saveEvent(t, event, change, pictures);
    case "sales.set": return setSales(t, event, change);
    case "muted.set": return setMuted(t, event, change.muted);
    default: throw new Problem("We don’t know that change.");
  }
}

function checkDates(event: Managed, startsAt: Date, endsAt: Date, what: string) {
  if (endsAt <= startsAt) throw new Problem(`${what} need to end after they start.`);
  if (endsAt > event.ends_at) throw new Problem(`${what} can’t go on after the event has ended.`);
}

async function saveTicket(t: Tx, event: Managed, c: Of<"ticket.save">): Promise<[string, string]> {
  checkDates(event, c.startsAt, c.endsAt, "Sales");
  if (await one(t, "select 1 from ticket_types where event_id = $1 and lower(name) = lower($2) and id is distinct from $3", [event.id, c.name, c.id ?? null])) throw new Problem("You already have a ticket with that name.", 409);
  const values = [event.id, c.name, c.description, c.price * 100, c.total, c.startsAt, c.endsAt, c.active, c.limit];
  if (!c.id) {
    if ((await many(t, "select 1 from ticket_types where event_id = $1", [event.id])).length >= 50) throw new Problem("An event can have up to 50 ticket types.");
    await t.query("insert into ticket_types (event_id, name, description, price, total, sales_start, sales_end, active, per_person) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)", values);
    return ["Ticket created", c.name];
  }
  // Taken in the same statement that changes the total, so a sale at this moment can't slip in between.
  const saved = await one(t, "update ticket_types set name = $2, description = $3, price = $4, total = $5, sales_start = $6, sales_end = $7, active = $8, per_person = $9 where event_id = $1 and id = $10 and held + sold <= $5 returning id", [...values, c.id]);
  if (!saved) {
    const type = await one<{ taken: number }>(t, "select held + sold as taken from ticket_types where id = $1 and event_id = $2", [c.id, event.id]);
    throw type ? new Problem(`${type.taken.toLocaleString("en-NG")} are already sold or being paid for, so keep at least that many.`, 409) : new Problem("We can’t find that ticket.", 404);
  }
  return ["Ticket updated", c.name];
}

async function saveDiscount(t: Tx, event: Managed, c: Of<"discount.save">): Promise<[string, string]> {
  checkDates(event, c.startsAt, c.endsAt, "Discounts");
  if (!(await one(t, "select 1 from ticket_types where id = $1 and event_id = $2 and price > 0", [c.ticketId, event.id]))) throw new Problem("Choose one of your paid tickets.");
  if (await one(t, "select 1 from discounts where event_id = $1 and code = $2 and id is distinct from $3", [event.id, c.code, c.id ?? null])) throw new Problem("You already have that code.", 409);
  const values = [event.id, c.ticketId, c.code, c.percentOff, c.quantity, c.startsAt, c.endsAt];
  if (!c.id) {
    await t.query("insert into discounts (event_id, ticket_type_id, code, percent_off, quantity, starts_at, ends_at) values ($1, $2, $3, $4, $5, $6, $7)", values);
    return ["Discount created", c.code];
  }
  const saved = await one(t, "update discounts set ticket_type_id = $2, code = $3, percent_off = $4, quantity = $5, starts_at = $6, ends_at = $7 where event_id = $1 and id = $8 and used <= $5 returning id", [...values, c.id]);
  if (!saved) throw new Problem("The code has been used more often than that. Keep at least as many as were used.", 409);
  return ["Discount updated", c.code];
}

async function saveEntry(t: Tx, event: Managed, c: Of<"entry.save">): Promise<[string, string]> {
  if (await one(t, "select 1 from entry_points where event_id = $1 and lower(name) = lower($2) and id is distinct from $3 and removed_at is null", [event.id, c.name, c.id ?? null])) throw new Problem("You already have an entry point with that name.", 409);
  const types = new Set(c.ticketIds);
  const real = await many(t, "select 1 from ticket_types where event_id = $1 and id = any($2)", [event.id, [...types]]);
  if (real.length !== types.size) throw new Problem("Choose from your own ticket types.");
  const entry = c.id
    ? await one<{ id: string }>(t, "update entry_points set name = $2, description = $3, hours = $4, closes_at = opened_at + make_interval(hours => $4) where event_id = $1 and id = $5 and removed_at is null returning id", [event.id, c.name, c.description, c.hours, c.id])
    : await one<{ id: string }>(t, "insert into entry_points (event_id, name, description, hours, closes_at) values ($1, $2, $3, $4, now() + make_interval(hours => $4)) returning id", [event.id, c.name, c.description, c.hours]);
  if (!entry) throw new Problem("We can’t find that entry point.", 404);
  await t.query("delete from entry_point_types where entry_point_id = $1", [entry.id]);
  await t.query("insert into entry_point_types (entry_point_id, ticket_type_id) select $1, unnest($2::uuid[])", [entry.id, [...types]]);
  return [c.id ? "Entry point updated" : "Entry point created", c.name];
}

async function setEntry(t: Tx, event: Managed, c: Of<"entry.status">): Promise<[string, string]> {
  // Opening or resuming starts the clock again.
  const entry = await one<{ name: string }>(
    t,
    `update entry_points set status = $3, changed_at = now(),
       opened_at = case when $3 = 'active' then now() else opened_at end,
       closes_at = case when $3 = 'active' then now() + make_interval(hours => hours) else closes_at end
     where id = $2 and event_id = $1 and removed_at is null returning name`, [event.id, c.id, c.status]);
  if (!entry) throw new Problem("We can’t find that entry point.", 404);
  return [{ active: "Check-in opened", paused: "Check-in paused", closed: "Check-in closed" }[c.status], entry.name];
}

async function removeEntry(t: Tx, event: Managed, entryId: string): Promise<[string, string]> {
  const entry = await one<{ name: string }>(t, "update entry_points set removed_at = now(), status = 'closed', changed_at = now() where id = $2 and event_id = $1 and removed_at is null returning name", [event.id, entryId]);
  if (!entry) throw new Problem("We can’t find that entry point.", 404);
  await t.query("delete from door_links where entry_point_id = $1", [entryId]);
  await t.query("update door_devices set revoked_at = now() where entry_point_id = $1 and revoked_at is null", [entryId]);
  return ["Entry point deleted", entry.name];
}

async function letIn(t: Tx, event: Managed, ticketId: string): Promise<[string]> {
  const ticket = await one<{ status: string }>(t, "select status from tickets where id = $1 and event_id = $2", [ticketId, event.id]);
  if (ticket?.status !== "valid") throw new Problem("That ticket doesn’t work any more.", 409);
  await t.query("insert into admissions (ticket_id, event_id, scan_id, scanned_at) values ($1, $2, gen_random_uuid(), now()) on conflict do nothing", [ticketId, event.id]);
  return [""]; // the list of check-ins already shows it
}

async function letOut(t: Tx, event: Managed, ticketId: string): Promise<[string, string]> {
  const gone = await one(t, "delete from admissions where ticket_id = $1 and event_id = $2 returning ticket_id", [ticketId, event.id]);
  if (!gone) return ["", ""];
  await t.query("insert into undone_admissions (ticket_id, event_id) values ($1, $2) on conflict (ticket_id) do update set at = clock_timestamp()", [ticketId, event.id]);
  const holder = await one<{ holder_name: string }>(t, "select holder_name from tickets where id = $1", [ticketId]);
  return ["Check-in undone", holder!.holder_name];
}

async function saveEvent(t: Tx, event: Managed, c: Of<"event.save">, pictures: Saved): Promise<[string]> {
  const details = { ...event.details };
  if (c.description) details.description = c.description;
  if (c.categories) details.categories = c.categories;
  if (c.pictures) Object.assign(details, { coverId: pictures.coverId, wideId: pictures.wideId });
  if (pictures.hosts) details.hosts = pictures.hosts;
  if (c.host) details.host = c.host;
  if (c.registration) details.registration = { ...c.registration, questions: tidyQuestions(c.registration.questions) };

  if (c.format || c.venue !== undefined || c.link !== undefined) {
    details.format = c.format ?? details.format;
    if (c.venue) Object.assign(details, { venue: c.venue, city: cityOf(c.venue, cities) });
    if (c.link) details.link = c.link;
    if (details.format === "Virtual") Object.assign(details, { venue: "Online", city: "Online" });
    if (details.format === "In-person") delete details.link;
    if (details.format !== "In-person" && !/^https?:\/\/\S+\.\S+/.test(details.link ?? "")) throw new Problem("Add the meeting link, starting with https://");
    if (details.format !== "Virtual" && (!details.venue || details.city === "Online")) throw new Problem("Add the venue and its address.");
  }

  const startsAt = c.startsAt ?? event.starts_at;
  const moved = startsAt.getTime() !== event.starts_at.getTime();
  const endsAt = c.endsAt ?? new Date(event.ends_at.getTime() + startsAt.getTime() - event.starts_at.getTime());
  if (moved || endsAt.getTime() !== event.ends_at.getTime()) {
    // Money can be withdrawn once an event has ended, so an ended event stays ended.
    if (event.ends_at <= new Date()) throw new Problem("This event has ended, so its date can’t change.", 409);
    if (moved && startsAt <= new Date()) throw new Problem("The start needs to be in the future.");
    if (endsAt <= startsAt) throw new Problem("The event needs to end after it starts.");
    if (endsAt <= new Date()) throw new Problem("The end needs to be in the future.");
    details.endLabel = formatCardTime(endsAt.toISOString());
    // Sales that ran until the start still do, and none go on after the end.
    await t.query("update ticket_types set sales_end = case when sales_end = $2 then $3 else least(sales_end, $4) end where event_id = $1", [event.id, event.starts_at, startsAt, endsAt]);
  }
  await t.query("update events set title = coalesce($2, title), visibility = coalesce($3, visibility), details = $4, starts_at = $5, ends_at = $6 where id = $1", [event.id, c.title ?? null, c.visibility ?? null, details, startsAt, endsAt]);
  // Someone with a ticket needs to know when or where changed. It goes out a few minutes later.
  if (moved || endsAt.getTime() !== event.ends_at.getTime() || details.venue !== event.details.venue || details.link !== event.details.link) {
    await announceChange(t, event.id, { startsAt: event.starts_at.toISOString(), endsAt: event.ends_at.toISOString(), venue: event.details.venue, link: event.details.link ?? null });
  }
  // A new date gets its own reminder.
  if (moved) await t.query("update events set reminded_at = null where id = $1 and starts_at > now() + interval '24 hours'", [event.id]);
  return ["Event details updated"];
}

async function setSales(t: Tx, event: Managed, c: Of<"sales.set">): Promise<[string]> {
  checkDates(event, c.startsAt, c.endsAt, "Sales");
  const before = await one<{ sales_paused: boolean }>(t, "select sales_paused from events where id = $1", [event.id]);
  await t.query("update events set sales_paused = $2 where id = $1", [event.id, c.paused]);
  await t.query("update ticket_types set sales_start = $2, sales_end = $3 where event_id = $1", [event.id, c.startsAt, c.endsAt]);
  return [before!.sales_paused === c.paused ? "Sales dates updated" : c.paused ? "Ticket sales paused" : "Ticket sales resumed"];
}

async function setMuted(t: Tx, event: Managed, muted: string[]): Promise<[string]> {
  await t.query("update events set muted = $2 where id = $1", [event.id, JSON.stringify([...new Set(muted)])]);
  return ["Notifications updated"];
}
