import { z } from "zod";
import type { Role } from "../lib/access";
import type { Plan } from "../lib/plans";
import { cities } from "../lib/cities";
import { TERMS_VERSION } from "../lib/terms";
import { createSteps, draftToEvent, stepError } from "../lib/eventDraft";
import type { CardTheme, ConviaEvent, EventChanges, EventDraft, EventWork, Guest, PayoutSchedule, Registration, WorkspaceEvent } from "../types";
import { many, one, tx, type Db, type Runner } from "./db";
import { imageUrl, saveImage } from "./images";
import { limit } from "./limits";
import { allowances } from "./payouts";
import { needPlan, planOf, planSql } from "./plans";
import { Problem } from "./problem";

const text = (most: number) => z.string().max(most);
const draftInput = z.object({
  name: text(120), format: z.enum(["In-person", "Virtual", "Hybrid"]), category: text(60), description: text(10_000),
  cover: text(3_000_000), timeZone: z.string().regex(/^[+-]\d\d:\d\d$/),
  startDate: z.string().regex(/^\d{4}-\d\d-\d\d$/), startTime: z.string().regex(/^\d\d:\d\d$/),
  endDate: z.string().regex(/^\d{4}-\d\d-\d\d$/), endTime: z.string().regex(/^\d\d:\d\d$/),
  link: text(500), venue: text(200), address: text(300),
  ticketKind: z.enum(["Free", "Paid"]), ticketName: text(60), price: z.string().regex(/^\d{0,9}$/), quantity: z.string().regex(/^\d{1,7}$/),
  collectPhone: z.boolean(), collectGender: z.boolean(), detailsFrom: z.enum(["buyer", "each"]), questions: z.array(text(200)).max(20),
  visibility: z.enum(["public", "private"]),
});

/** What the pages show about an event. Nothing in here decides money or entry. */
export type Details = Pick<ConviaEvent, "subtitle" | "description" | "venue" | "city" | "categories" | "endLabel" | "format" | "link" | "theme"> & {
  coverId?: string;
  /** The wide picture for computers. */
  wideId?: string;
  /** Who is hosting, when it isn't the account's own name. */
  host?: string;
  /** Who else is hosting, shown on the event page. */
  hosts?: { name: string; photoId?: string }[];
  registration?: Registration;
};

/** Answers are kept by question, so each one can only be asked once. */
export const tidyQuestions = (questions: string[]) => [...new Set(questions.map((question) => question.trim()).filter(Boolean))];

/** Pages that share an address with events in the workspace. */
const reserved = ["team", "profile", "plan"];

const themes: CardTheme[] = ["yellow", "orange", "pink", "lime", "purple"];
const themeFor = (slug: string) => themes[[...slug].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % themes.length];

/** Saves a finished draft as a live event with its first ticket type. */
export async function publishEvent(db: Db, user: { id: string; name: string }, input: unknown): Promise<ConviaEvent> {
  const draft: EventDraft = draftInput.parse(input);
  // The same checks the form makes, because the form can be skipped.
  const now = Date.now();
  for (const step of createSteps) {
    const problem = stepError(draft, step, now);
    if (problem) throw new Problem(problem);
  }
  await limit(db, `publish:${user.id}`, 30, 60);
  const org = await one<{ organization_id: string }>(db, "select organization_id from members where user_id = $1 and event_ids is null and role in ('owner', 'admin', 'manager') order by role = 'owner' desc limit 1", [user.id]);
  if (!org) throw new Problem("You can’t publish events for this organizer.", 403);

  if (tidyQuestions(draft.questions).length) needPlan(await planOf(db, org.organization_id), "questions");
  const coverId = draft.cover ? await saveImage(db, user.id, draft.cover) : undefined;
  for (let attempt = 0; attempt < 5; attempt++) {
    const base = draftToEvent(draft, user.name, cities);
    const taken = await many<{ slug: string }>(db, "select slug from events where slug = $1 or slug like $1 || '-%'", [base.slug]);
    const event = draftToEvent(draft, user.name, cities, [...reserved, ...taken.map((row) => row.slug)]);
    const details: Details = {
      subtitle: "", description: event.description, venue: event.venue, city: event.city, categories: event.categories, endLabel: event.endLabel,
      format: event.format, link: event.link, theme: themeFor(event.slug), coverId,
      registration: event.registration,
    };
    const saved = await tx(db, async (t) => {
      // One at a time, so two quick taps can't publish more events than the plan has.
      await t.query("select 1 from organizations where id = $1 for update", [org.organization_id]);
      const running = await one<{ n: number }>(t, "select count(*)::int as n from events where organization_id = $1 and status = 'published' and ends_at > now()", [org.organization_id]);
      needPlan(await planOf(t, org.organization_id), "events", running!.n);
      const row = await one<{ id: string }>(
        t, "insert into events (organization_id, slug, title, details, starts_at, ends_at, status, visibility, terms_version) values ($1, $2, $3, $4, $5, $6, 'published', $7, $8) on conflict (slug) do nothing returning id",
        [org.organization_id, event.slug, event.title, details, event.startsAt, event.endsAt, draft.visibility, TERMS_VERSION]);
      if (!row) return false; // someone took that address a moment ago
      const [tier] = event.tiers;
      await t.query("insert into ticket_types (event_id, name, price, total, sales_end) values ($1, $2, $3, $4, $5)", [row.id, tier.name, tier.price * 100, tier.remaining, event.salesEndAt]);
      return true;
    });
    if (saved) return (await getEvent(db, event.slug))!;
  }
  throw new Problem("We couldn’t publish your event. Please try again.", 503);
}

type EventRow = {
  id: string; organization_id: string; plan: Plan; payout_schedule: PayoutSchedule; slug: string; title: string; details: Details; starts_at: Date; ends_at: Date; status: string; visibility: "public" | "private"; sales_paused: boolean; muted: string[];
  cancelled_at: Date | null; cancel_reason: string | null; organizer: string; photo_id: string | null; registered: number;
  types: { id: string; name: string; description: string; price: number; total: number; held: number; sold: number; sales_start: string; sales_end: string; active: boolean; per_person: number | null }[];
};

const select = `select e.*, o.name as organizer, o.payout_schedule, ${planSql} as plan,
    (select u.photo_id from members m join users u on u.id = m.user_id where m.organization_id = o.id and m.role = 'owner' limit 1) as photo_id,
    (select coalesce(sum(sold), 0)::int from ticket_types where event_id = e.id) as registered,
    (select coalesce(json_agg(t order by t.price, t.name), '[]') from ticket_types t where t.event_id = e.id) as types
  from events e join organizations o on o.id = e.organization_id`;

/** Lagos time, the way the rest of the site writes dates. */
const lagos = (date: Date) => `${new Date(date.getTime() + 3_600_000).toISOString().slice(0, 19)}+01:00`;

function toEvent(row: EventRow, now = Date.now()): ConviaEvent {
  // The link to an online event is only for the organizer and, later, for ticket holders.
  const { subtitle, description, venue, city, categories, endLabel, format, theme, coverId, wideId, host, hosts, registration } = row.details;
  const image = coverId && imageUrl(coverId);
  const closed = row.status === "cancelled" || row.sales_paused;
  const open = closed ? [] : row.types.filter((type) => type.active && Date.parse(type.sales_start) <= now);
  return {
    subtitle, description, venue, city, categories, endLabel, format, theme, registration,
    slug: row.slug, title: row.title, startsAt: lagos(row.starts_at), endsAt: lagos(row.ends_at), visibility: row.visibility,
    salesEndAt: lagos(new Date(Math.max(row.starts_at.getTime() * Number(!open.length), ...open.map((type) => Date.parse(type.sales_end))))),
    tiers: open.map((type) => ({ id: type.id, name: type.name, price: type.price / 100, remaining: Date.parse(type.sales_end) < now ? 0 : Math.max(0, type.total - type.held - type.sold) })),
    poster: image, cover: image, wideBanner: wideId && imageUrl(wideId),
    organizer: { name: host ?? row.organizer, avatar: row.photo_id ? imageUrl(row.photo_id) : "/events/avatar-b.webp" },
    hosts: hosts?.length ? hosts.map(({ name, photoId }) => ({ name, photo: photoId && imageUrl(photoId) })) : undefined,
    registered: row.registered || undefined,
    cancelled: row.status === "cancelled" || undefined,
  };
}

/** Everything people can find by browsing, soonest first. Private events are only reached by their link. */
export async function listEvents(db: Runner): Promise<ConviaEvent[]> {
  const rows = await many<EventRow>(db, `${select} where e.status = 'published' and e.visibility = 'public' and not e.sales_paused and e.ends_at > now() order by e.starts_at limit 200`);
  return rows.map((row) => toEvent(row)).filter((event) => event.tiers.length);
}

export async function getEvent(db: Runner, slug: string): Promise<ConviaEvent | undefined> {
  const row = await one<EventRow>(db, `${select} where e.slug = $1 and e.status <> 'draft'`, [slug]);
  return row && toEvent(row);
}

type GuestRow = { event_id: string; id: string; reference: string; holder_name: string; holder_email: string; ticket_type_id: string; created_at: Date; paid: number; details: Pick<Guest, "phone" | "gender" | "answers">; scanned_at: Date | null; entry_point_id: string | null };
const guestSql = `select t.event_id, t.id, o.reference, t.holder_name, t.holder_email, t.ticket_type_id, t.created_at, t.paid, t.details, a.scanned_at, a.entry_point_id
  from tickets t join orders o on o.id = t.order_id left join admissions a on a.ticket_id = t.id`;
const toGuest = (g: GuestRow): Guest => ({
  id: g.id, order: g.reference, name: g.holder_name, email: g.holder_email, ticketId: g.ticket_type_id, registeredAt: g.created_at.toISOString(), paid: g.paid / 100, ...g.details,
  // Without an entry point, the organizer checked them in by hand.
  ...(g.scanned_at && { checkedIn: { at: g.scanned_at.toISOString(), entryId: g.entry_point_id ?? "manual" } }),
});

/** Everything about these events except their guests. */
async function describe(db: Runner, rows: EventRow[]): Promise<EventWork[]> {
  const ids = rows.map((row) => row.id);
  const [discounts, entries, payouts, activity, money, invites, clock] = await Promise.all([
    many<{ event_id: string; id: string; code: string; ticket_type_id: string; percent_off: number; quantity: number; used: number; starts_at: Date; ends_at: Date }>(db, "select * from discounts where event_id = any($1) order by code", [ids]),
    many<{ event_id: string; id: string; name: string; description: string; hours: number | null; status: "active" | "paused" | "closed"; opened_at: Date; types: string[]; staff: number }>(
      db,
      `select p.*, array(select ticket_type_id::text from entry_point_types where entry_point_id = p.id) as types,
         (select count(*)::int from door_devices where entry_point_id = p.id and revoked_at is null) as staff
       from entry_points p where event_id = any($1) and removed_at is null order by lower(name)`, [ids]),
    many<{ event_id: string; reference: string; amount: number; fee: number; status: string; reason: string | null; created_at: Date; settled_at: Date | null; account: string; bank_name: string; last4: string; account_name: string }>(
      db, "select p.*, b.id as account, b.bank_name, b.last4, b.account_name from payouts p join bank_accounts b on b.id = p.bank_account_id where p.event_id = any($1) order by p.created_at desc", [ids]),
    many<{ event_id: string; id: number; text: string; detail: string; at: Date }>(
      db, "select a.* from unnest($1::uuid[]) as e (id) cross join lateral (select * from activity where event_id = e.id order by id desc limit 10) a order by a.id desc", [ids]),
    allowances(db, ids),
    many<{ event_id: string; sent: number; joined: number }>(
      db,
      `select i.event_id, count(*)::int as sent, count(*) filter (where exists (select 1 from tickets t where t.event_id = i.event_id and t.holder_email = i.email))::int as joined
       from guest_invites i where i.event_id = any($1) group by i.event_id`, [ids]),
    one<{ now: Date }>(db, "select now() as now"),
  ]);
  const of = <T extends { event_id: string }>(list: T[], id: string) => list.filter((item) => item.event_id === id);
  return rows.map((row) => ({
    event: { ...toEvent(row), link: row.details.link },
    own: false,
    tickets: row.types.map((type) => ({ id: type.id, name: type.name, price: type.price / 100, total: type.total, startsAt: type.sales_start, endsAt: type.sales_end, active: type.active, limit: type.per_person, description: type.description })),
    discounts: of(discounts, row.id).map((d) => ({ id: d.id, code: d.code, ticketId: d.ticket_type_id, percentOff: d.percent_off, quantity: d.quantity, used: d.used, startsAt: d.starts_at.toISOString(), endsAt: d.ends_at.toISOString() })),
    entries: of(entries, row.id).map((e) => ({ id: e.id, name: e.name, description: e.description, ticketIds: e.types, status: e.status, hours: e.hours, openedAt: e.opened_at.toISOString(), staff: e.staff })),
    activity: of(activity, row.id).map((a) => ({ id: String(a.id), text: a.text, detail: a.detail, at: a.at.toISOString() })),
    payouts: of(payouts, row.id).map((p) => ({
      id: p.reference, amount: p.amount / 100, fee: p.fee / 100, account: { id: p.account, bank: p.bank_name, last4: p.last4, name: p.account_name },
      status: p.status === "sending" ? ("pending" as const) : (p.status as "paid"), sent: p.status === "sending" || undefined, requestedAt: p.created_at.toISOString(), settledAt: p.settled_at?.toISOString(), reason: p.reason ?? undefined,
    })),
    // Rounded down, so nobody is offered money that isn't there.
    money: of(money, row.id).map((m) => ({ available: Math.floor(m.available / 100), later: Math.floor(m.later / 100), debt: Math.ceil(m.debt / 100) }))[0],
    team: row.organization_id, plan: row.plan, schedule: row.payout_schedule,
    invites: of(invites, row.id).map(({ sent, joined }) => ({ sent, joined }))[0] ?? { sent: 0, joined: 0 },
    views: {}, muted: row.muted, salesPaused: row.sales_paused, at: clock!.now.toISOString(),
    // Always present, so a change also clears what it should.
    cancelled: row.cancelled_at ? { reason: row.cancel_reason ?? "", at: row.cancelled_at.toISOString() } : undefined,
  }));
}

/** Takes out what a role has no business seeing. What isn't sent can't leak. */
function forRole(role: Role, work: EventWork, guests: Guest[]): { work: EventWork; guests: Guest[] } {
  if (role === "owner" || role === "admin") return { work: { ...work, role }, guests };
  const hidden = role === "manager" ? {} : { activity: [], ...(role === "door" && { discounts: [] }) };
  const money = role === "finance" ? {} : { payouts: [], money: undefined, schedule: undefined };
  return {
    work: { ...work, ...hidden, ...money, role },
    guests: role === "manager" ? guests : guests.map(({ id, order, name, ticketId, registeredAt, paid, checkedIn }) => ({ id, order, name, email: "", ticketId, registeredAt, paid: role === "door" ? 0 : paid, ...(checkedIn && { checkedIn }) })),
  };
}

/** All events a person can open, with their guests and doors, in the shape the workspace uses. */
export async function loadWorkspace(db: Db, userId: string): Promise<WorkspaceEvent[]> {
  const access = await many<{ id: string; role: Role }>(
    db, "select e.id, m.role from events e join members m on m.organization_id = e.organization_id and m.user_id = $1 and (m.event_ids is null or e.id = any(m.event_ids)) order by e.created_at desc limit 200", [userId]);
  const roles = new Map(access.map((row) => [row.id, row.role]));
  const rows = await many<EventRow>(db, `${select} where e.id = any($1) order by e.created_at desc`, [[...roles.keys()]]);
  // The events first: their time is where the next look for changes starts, so nothing in between is missed.
  const events = await describe(db, rows);
  const guests = await many<GuestRow>(db, `${guestSql} where t.event_id = any($1) order by t.created_at desc, t.id`, [rows.map((row) => row.id)]);
  const lists = new Map<string, Guest[]>(rows.map((row) => [row.id, []]));
  for (const guest of guests) lists.get(guest.event_id)!.push(toGuest(guest));
  return events.map((event, i) => {
    const seen = forRole(roles.get(rows[i].id)!, event, lists.get(rows[i].id)!);
    return { ...seen.work, guests: seen.guests };
  });
}

/** One event as it is now, with only the guests who joined, came in or went out since `since`. */
export async function eventChanges(db: Db, eventId: string, since?: string, role: Role = "owner"): Promise<EventChanges> {
  const from = "coalesce($2::timestamptz, now()) - interval '20 seconds'";
  const [work] = await describe(db, await many<EventRow>(db, `${select} where e.id = $1`, [eventId]));
  const [guests, out] = await Promise.all([
    many<GuestRow>(
      db,
      `${guestSql} where t.id in (
         select id from tickets where event_id = $1 and updated_at > ${from}
         union select ticket_id from admissions where event_id = $1 and received_at > ${from})`, [eventId, since ?? null]),
    many<{ ticket_id: string }>(
      db, `select ticket_id from undone_admissions u where event_id = $1 and at > ${from} and not exists (select 1 from admissions a where a.ticket_id = u.ticket_id)`, [eventId, since ?? null]),
  ]);
  return { ...forRole(role, work, guests.map(toGuest)), out: out.map((row) => row.ticket_id) };
}
