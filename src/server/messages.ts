import { randomUUID } from "node:crypto";
import { mailEvent, when } from "./cards";
import { sha256 } from "./codes";
import { z } from "zod";
import { limits, type Plan } from "../lib/plans";
import { many, one, tx, type Db, type Runner, type Tx } from "./db";
import { addJob } from "./jobs";
import type { BulkMailer, Mail, Mailer } from "./mail";
import { needPlan, planSql } from "./plans";
import { Problem } from "./problem";

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG")}`;

const CHUNK = 100;
/** One turn of a job sends at most this many batches, then the rest gets a turn of its own. */
const TURNS = 20;

/**
 * Sends a long list in batches of 100, in order of address. If it stops halfway it goes on where it
 * was: a batch that already went out has the same key, so it isn't sent again.
 */
async function sendAll(db: Db, bulk: BulkMailer, kind: string, payload: Record<string, string>, next: (after: string) => Promise<{ mails: Mail[] }>) {
  let after = payload.after ?? "";
  for (let turn = 0; turn < TURNS; turn++) {
    const { mails } = await next(after);
    if (!mails.length) return;
    await bulk(mails, sha256(`${payload.id}:${mails[0].to}`).toString("hex"));
    if (mails.length < CHUNK) return;
    after = mails.at(-1)!.to;
  }
  await addJob(db, kind, `${payload.id}:${after}`, { ...payload, after });
}

/** Everyone with a ticket, once each. Buyers get the link to their tickets; the people they bought for are told who has theirs. */
async function holders(db: Db, eventId: string, before: string, after: string, site: string, about: Omit<Mail, "to">): Promise<{ mails: Mail[] }> {
  const rows = await many<{ email: string; name: string; reference: string | null; buyer: string | null; orders: number }>(
    db,
    `select distinct on (email) email, name, reference, buyer, orders from (
       select buyer_email as email, buyer_name as name, reference, null as buyer, count(*) over (partition by buyer_email)::int as orders, 0 as rank from orders where event_id = $1 and status = 'paid' and paid_at < $2
       union all
       select t.holder_email, t.holder_name, null, o.buyer_name, 0, 1 from tickets t join orders o on o.id = t.order_id where t.event_id = $1 and t.status = 'valid' and t.created_at < $2
     ) people where email > $3 order by email, rank limit ${CHUNK}`, [eventId, before, after]);
  return {
    mails: rows.map((row) => {
      const mail = { ...about, to: row.email, lines: [`Hi ${row.name}, ${about.lines[0]}`, ...about.lines.slice(1)] };
      return row.reference
        ? { ...mail, button: row.orders > 1 ? { label: "Find my tickets", url: `${site}/find-ticket` } : { label: "Download my ticket (PDF)", url: `${site}/api/orders/${row.reference}/ticket.pdf` } }
        : { ...mail, note: `${row.buyer} bought your ticket. Ask them for your QR code if you don’t have it yet.` };
    }),
  };
}

type Payload = Record<string, string>;
/** A message to everyone with a ticket. It stops if the event is cancelled in the meantime, because they hear about that separately. */
export async function mailHolders(db: Db, bulk: BulkMailer, payload: Payload, site: string): Promise<void> {
  const event = await one(db, "select 1 from events where id = $1 and status = 'published'", [payload.event]);
  if (!event) return;
  const { card, googleUrl } = await mailEvent(db, payload.event, site);
  const about = { subject: payload.subject, title: payload.title, lines: JSON.parse(payload.lines) as string[], event: card, more: [{ label: payload.again ? "Update my Google Calendar" : "Add to Google Calendar", url: googleUrl }] };
  await sendAll(db, bulk, "mail.holders", payload, (after) => holders(db, payload.event, payload.before, after, site, about));
}

/** Queues a reminder for each event that starts within a day, unless it was only just created. */
export async function queueReminders(db: Db): Promise<number> {
  return tx(db, async (t) => {
    const due = await many<{ id: string; title: string; starts_at: Date; venue: string; link: string | null }>(
      t,
      `update events set reminded_at = now()
       where status = 'published' and reminded_at is null and starts_at between now() + interval '1 hour' and now() + interval '25 hours'
         and created_at < starts_at - interval '24 hours' and not muted ? 'Event reminder'
       returning id, title, starts_at, details->>'venue' as venue, details->>'link' as link`);
    for (const event of due) {
      const id = `reminder:${event.id}:${event.starts_at.getTime()}`;
      await addJob(t, "mail.holders", id, {
        id, event: event.id, before: new Date().toISOString(), subject: `${event.title} is almost here`, title: "See you soon",
        lines: JSON.stringify([`${event.title} starts on ${when(event.starts_at)}.`, event.link ? `Join online here: ${event.link}` : `Where: ${event.venue}. Have your QR code ready at the entrance.`]),
      });
    }
    return due.length;
  });
}

type Told = { startsAt: string; endsAt: string; venue: string; link: string | null };
/**
 * Remembers what ticket holders knew before a change, and plans one email for ten minutes later.
 * Several changes in that time become one email, and a change that is undone sends nothing.
 */
export async function announceChange(t: Tx, eventId: string, before: Told): Promise<void> {
  const row = await one<{ at: Date }>(t, "update events set announced = $2 where id = $1 and announced is null and not muted ? 'Event updates' returning now() as at", [eventId, before]);
  if (row) await addJob(t, "mail.change", `${eventId}:${row.at.getTime()}`, { event: eventId, before: row.at.toISOString() }, 10);
}

export async function writeChange(db: Db, { event: id, before }: Payload): Promise<void> {
  await tx(db, async (t) => {
    const event = await one<{ title: string; starts_at: Date; ends_at: Date; details: { venue: string; link?: string }; announced: Told | null }>(t, "select title, starts_at, ends_at, details, announced from events where id = $1 and status = 'published' for update", [id]);
    if (!event?.announced) return;
    await t.query("update events set announced = null where id = $1", [id]);
    const { announced: was, details } = event;
    const moved = Date.parse(was.startsAt) !== event.starts_at.getTime();
    const lines = [
      ...(moved ? [`New date: ${when(event.starts_at)}. It was ${when(was.startsAt)}.`] : Date.parse(was.endsAt) !== event.ends_at.getTime() ? [`It now ends on ${when(event.ends_at)}.`] : []),
      ...(was.venue !== details.venue ? [`New place: ${details.venue}. It was ${was.venue}.`] : []),
      ...((was.link ?? "") !== (details.link ?? "") && details.link ? [`New link to join online: ${details.link}`] : []),
    ];
    if (!lines.length) return;
    const key = `change:${id}:${Date.parse(before)}`;
    await addJob(t, "mail.holders", key, { id: key, event: id, before, subject: `${event.title}: please note the change`, title: "Please note the change", again: "yes", lines: JSON.stringify([`the organizer changed ${event.title}.`, ...lines, "Your ticket still works."]) });
  });
}

/** Plans an email about new sales: the first one within minutes, then at most one an hour. */
export async function announceSale(t: Tx, eventId: string): Promise<void> {
  const event = await one<{ last: Date | null; wait: number }>(
    t, "select sold_mailed_at as last, greatest(2, coalesce(ceil(extract(epoch from sold_mailed_at + interval '1 hour' - now()) / 60), 2))::float8 as wait from events where id = $1", [eventId]);
  // The key changes with every email, so all sales until the next one share a job.
  await addJob(t, "email.sales", `${eventId}:${event!.last?.getTime() ?? 0}`, { event: eventId }, event!.wait);
}

export async function emailSales(db: Db, mail: Mailer, eventId: string, site: string): Promise<void> {
  const row = await one<{ now: Date; title: string; slug: string; muted: boolean; last: Date | null; email: string; name: string; tickets: number; net: number; sold: number; total: number }>(
    db,
    `select now() as now, e.title, e.slug, e.muted ? 'Ticket sold' as muted, e.sold_mailed_at as last, u.email, u.name, new.tickets, new.net, stock.sold, stock.total
     from events e join members m on m.organization_id = e.organization_id and m.role = 'owner' join users u on u.id = m.user_id
     cross join lateral (select coalesce(sum(quantity), 0)::int as tickets, coalesce(sum(subtotal - discount), 0)::bigint as net from orders where event_id = e.id and status = 'paid' and paid_at > coalesce(e.sold_mailed_at, '-infinity') and paid_at <= now()) new
     cross join lateral (select coalesce(sum(sold), 0)::int as sold, coalesce(sum(total), 0)::int as total from ticket_types where event_id = e.id) stock
     where e.id = $1 limit 1`, [eventId]);
  if (!row) return;
  if (row.tickets && !row.muted) {
    const { card } = await mailEvent(db, eventId, site);
    const what = `${row.tickets.toLocaleString("en-NG")} new ${row.tickets === 1 ? "ticket" : "tickets"}`;
    await mail({
      to: row.email, subject: `${what} for ${row.title}`, title: `${what.charAt(0).toUpperCase()}${what.slice(1)}`, event: card,
      lines: [`Hi ${row.name}, ${row.net ? `you sold ${what} for ${naira(row.net)}` : `people got ${what}`} to ${row.title}.`],
      facts: [["New", what.replace("new ", "")], ...(row.net ? [["Your sales", naira(row.net)] as [string, string]] : []), ["Sold so far", `${row.sold.toLocaleString("en-NG")} of ${row.total.toLocaleString("en-NG")}`]],
      note: "We send this at most once an hour. You can switch it off in the event’s settings.",
      button: { label: "Open my event", url: `${site}/workspace/${row.slug}` },
    }, `sales-${eventId}-${row.last?.getTime() ?? 0}`);
  }
  await db.query("update events set sold_mailed_at = $2 where id = $1", [eventId, row.now]);
}

export const guestInput = z.object({
  emails: z.array(z.email("Check the email addresses.").max(200).toLowerCase()).max(200, "Use at most 200 addresses at a time."),
  message: z.string().trim().max(500),
  /** Also everyone who bought a ticket to another event of this organizer. */
  past: z.boolean(),
});

/** Saves who to invite and plans the emails. Nobody is invited twice, and people who opted out are left alone. */
export async function inviteGuests(t: Tx, event: { id: string; ends_at: Date }, userId: string, given: z.output<typeof guestInput>): Promise<number> {
  if (event.ends_at <= new Date()) throw new Problem("This event has ended.", 409);
  if (/https?:|www\.|\.(com|ng|net|org|io|co)\b/i.test(given.message)) throw new Problem("Leave links out of your message. The invite already has a button to your event.");
  // The daily limit is for typed addresses, so nobody can use Convia to write to strangers in bulk. Past guests don’t count.
  const org = (await one<{ id: string; plan: Plan; today: number }>(
    t, `select e.organization_id as id, ${planSql} as plan, (select count(*)::int from guest_invites i join events x on x.id = i.event_id where x.organization_id = e.organization_id and not i.past and i.created_at > now() - interval '1 day') as today from events e join organizations o on o.id = e.organization_id where e.id = $1`, [event.id]))!;
  needPlan(org.plan, "invites");
  const most = limits[org.plan].invites;
  const batch = randomUUID();
  const saved = await t.query(
    `insert into guest_invites (event_id, email, batch, invited_by, past)
     select $1, email, $2, $3, bool_or(past) from (
       select unnest($4::text[]) as email, false as past
       union all select o.buyer_email, true from orders o join events e on e.id = o.event_id where $5 and e.organization_id = $6 and e.id <> $1 and o.status = 'paid'
     ) wanted
     where not exists (select 1 from mail_optouts x where x.organization_id = $6 and x.email = wanted.email)
       and not exists (select 1 from orders o where o.event_id = $1 and o.buyer_email = wanted.email and o.status = 'paid')
       and not exists (select 1 from tickets k where k.event_id = $1 and k.holder_email = wanted.email)
     group by email on conflict do nothing returning past`, [event.id, batch, userId, given.emails, given.past, org.id]);
  const count = saved.rowCount ?? 0;
  if (!count) throw new Problem("Everyone there was already invited, has a ticket, or asked not to be emailed.", 409);
  if (org.today + saved.rows.filter((row) => !row.past).length > most) throw new Problem(`You can invite up to ${most.toLocaleString("en-NG")} new people a day.`, 429);
  await addJob(t, "mail.invites", batch, { id: `invites:${batch}`, event: event.id, batch, message: given.message });
  return count;
}

export async function mailInvites(db: Db, bulk: BulkMailer, payload: Payload, site: string): Promise<void> {
  const event = await one<{ title: string; slug: string; host: string; organization_id: string }>(
    db, "select e.title, e.slug, coalesce(e.details->>'host', o.name) as host, e.organization_id from events e join organizations o on o.id = e.organization_id where e.id = $1 and e.status = 'published' and e.ends_at > now()", [payload.event]);
  if (!event) return;
  const { card } = await mailEvent(db, payload.event, site);
  await sendAll(db, bulk, "mail.invites", payload, async (after) => {
    const guests = await many<{ email: string; key: string }>(
      db, `select email, key from guest_invites i where batch = $1 and email > $2 and not exists (select 1 from mail_optouts x where x.organization_id = $3 and x.email = i.email) order by email limit ${CHUNK}`, [payload.batch, after, event.organization_id]);
    return {
      mails: guests.map(({ email, key }) => ({
        to: email, subject: `You’re invited: ${event.title}`, title: "You’re invited", event: card,
        lines: [`${event.host} invited you to ${event.title}.`, ...(payload.message ? [`“${payload.message}”`] : [])],
        button: { label: "See the event", url: `${site}/events/${event.slug}` }, unsubscribe: `${site}/unsubscribe?k=${key}`,
      })),
    };
  });
}

/** Stops invites from one organizer to one person. Asking twice is fine. */
export async function optOut(db: Runner, key: string): Promise<{ organizer: string }> {
  const row = await one<{ organizer: string }>(
    db,
    `with who as (select e.organization_id, i.email, o.name from guest_invites i join events e on e.id = i.event_id join organizations o on o.id = e.organization_id where i.key = $1),
       saved as (insert into mail_optouts (organization_id, email) select organization_id, email from who on conflict do nothing)
     select name as organizer from who`, [key]);
  if (!row) throw new Problem("This link doesn’t work. Open the one in the email.", 404);
  return row;
}
