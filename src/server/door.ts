import { z } from "zod";
import { newToken, qrPrint, qrText, readQr, sha256 } from "./codes";
import { many, one, type Db, type Runner } from "./db";
import { Problem } from "./problem";

/** How far back the change feed looks, so nothing saved at the same moment is missed. Repeats are harmless. */
const OVERLAP = "20 seconds";

/** Makes the code in a staff link. It works for a set number of phones, until half a day after the event. */
export async function invitePhone(db: Runner, input: { eventId: string; entryId: string; label: string; phones?: number }): Promise<{ code: string }> {
  const code = newToken();
  const link = await one(
    db,
    `insert into door_links (code_hash, event_id, entry_point_id, label, phones_left, expires_at)
     select $4, p.event_id, p.id, $3, $5, greatest(now() + interval '1 day', e.ends_at + interval '12 hours')
     from entry_points p join events e on e.id = p.event_id where p.id = $2 and p.event_id = $1 and p.removed_at is null returning event_id`,
    [input.eventId, input.entryId, input.label, sha256(code), input.phones ?? 1]);
  if (!link) throw new Problem("We can’t find that entry point.", 404);
  return { code };
}

/** Swaps the link's code for a key that lives on the phone. */
export async function pairPhone(db: Db, code: string): Promise<{ token: string }> {
  const token = newToken();
  const device = await one(
    db,
    `with used as (update door_links set phones_left = phones_left - 1 where code_hash = $1 and phones_left > 0 and expires_at > now() returning event_id, entry_point_id, label)
     insert into door_devices (event_id, entry_point_id, label, token_hash, last_seen_at) select event_id, entry_point_id, label, $2, now() from used returning id`, [sha256(code.trim()), sha256(token)]);
  if (!device) throw new Problem("This link doesn’t work any more. Ask the organizer for a new one.", 401);
  return { token };
}

type Device = { id: string; event_id: string; entry_point_id: string };

async function whoIs(db: Db, token: string): Promise<Device> {
  const device = await one<Device>(db, "select d.id, d.event_id, d.entry_point_id from door_devices d join events e on e.id = d.event_id where d.token_hash = $1 and d.revoked_at is null and e.ends_at > now() - interval '2 days'", [sha256(token)]);
  if (!device) throw new Problem("This phone isn’t connected any more.", 401);
  return device;
}

export type GuestList = {
  event: { title: string; startsAt: string };
  entry: { id: string; name: string; types: string[] };
  types: { id: string; name: string }[];
  /** Other open entry points, for sending people the right way. */
  others: { name: string; types: string[] }[];
  /** ID, fingerprint of its QR, ticket type, holder, and whether it still works. */
  tickets: [id: string, print: string, type: number, holder: string, valid: 0 | 1][];
  at: string;
};

/** Everything a phone needs to work without internet. About 100 KB for 2,000 guests. */
export async function guestList(db: Db, token: string, secret: string, since?: string): Promise<GuestList> {
  const device = await whoIs(db, token);
  const [event, types, others, tickets] = await Promise.all([
    one<{ title: string; starts_at: Date; entry: string; limited: string[]; now: Date }>(
      db,
      `select e.title, e.starts_at, p.name as entry, now() as now, array(select ticket_type_id::text from entry_point_types where entry_point_id = p.id) as limited
       from events e join entry_points p on p.event_id = e.id where p.id = $1`, [device.entry_point_id]),
    many<{ id: string; name: string }>(db, "select id, name from ticket_types where event_id = $1 order by name", [device.event_id]),
    many<{ name: string; types: string[] }>(
      db,
      `select name, array(select ticket_type_id::text from entry_point_types where entry_point_id = p.id) as types from entry_points p
       where event_id = $1 and id <> $2 and removed_at is null and status = 'active' and (closes_at is null or closes_at > now()) order by name`, [device.event_id, device.entry_point_id]),
    many<{ id: string; ticket_type_id: string; holder_name: string; status: string }>(
      db, `select id, ticket_type_id, holder_name, status from tickets where event_id = $1 and updated_at > coalesce($2::timestamptz, '-infinity') - interval '${OVERLAP}' order by id`, [device.event_id, since ?? null]),
  ]);
  const place = new Map(types.map((type, i) => [type.id, i]));
  return {
    event: { title: event!.title, startsAt: event!.starts_at.toISOString() },
    entry: { id: device.entry_point_id, name: event!.entry, types: event!.limited },
    types,
    others,
    tickets: tickets.map((ticket) => [ticket.id, qrPrint(qrText(ticket.id, secret)), place.get(ticket.ticket_type_id)!, ticket.holder_name, ticket.status === "valid" ? 1 : 0]),
    at: event!.now.toISOString(),
  };
}

export const syncInput = z.object({
  since: z.iso.datetime({ offset: true }).optional(),
  scans: z.array(z.object({
    /** Made by the phone, once per scan. Sending the same one again gives the same answer. */
    id: z.uuid(),
    code: z.string().min(1).max(120),
    typed: z.boolean().default(false),
    offline: z.boolean().default(false),
    at: z.iso.datetime({ offset: true }),
  })).max(200),
});

export type SyncResult = {
  results: { id: string; ticket: string; result: string; holder: string | null; type: string | null; since: string | null; where: string | null }[];
  /** People let in at any door since last time, so every phone knows about them. */
  inside: [ticket: string, at: string, where: string][];
  /** Check-ins the organizer undid since last time. */
  out: string[];
  counts: { inside: number; expected: number };
  entry: "active" | "paused" | "closed";
  /** Send this back as `since` next time. */
  at: string;
};

/**
 * The one call a door phone makes, every couple of seconds: here are my scans, what did I miss?
 * If the reply is lost, the phone sends the same scans again and nothing is counted twice.
 */
export async function sync(db: Db, token: string, secret: string, input: z.input<typeof syncInput>): Promise<SyncResult> {
  const { since, scans } = syncInput.parse(input);
  const device = await whoIs(db, token);

  const read = scans.map((scan) => {
    // A typed ID has no seal to check. Staff can see the name before letting them in, and it is recorded as typed.
    const { id, genuine } = readQr(scan.code, secret);
    return { id: scan.id, ticket: id, genuine: genuine || scan.typed, typed: scan.typed, offline: scan.offline, at: scan.at };
  });
  const answers = read.length
    ? await many<{ scan_id: string; ticket_id: string; result: string; holder: string | null; ticket_type: string | null; inside_since: Date | null; inside_at: string | null }>(
        db, "select * from record_scans($1, $2, $3, $4)", [device.id, device.event_id, device.entry_point_id, JSON.stringify(read)])
    : [];

  const [inside, out, state] = await Promise.all([
    many<{ ticket_id: string; scanned_at: Date; name: string }>(
      db,
      `select a.ticket_id, a.scanned_at, coalesce(p.name, 'the guest list') as name from admissions a left join entry_points p on p.id = a.entry_point_id
       where a.event_id = $1 and a.received_at > coalesce($2::timestamptz, '-infinity') - interval '${OVERLAP}'`, [device.event_id, since ?? null]),
    many<{ ticket_id: string }>(
      db,
      `select ticket_id from undone_admissions u where event_id = $1 and at > coalesce($2::timestamptz, 'infinity') - interval '${OVERLAP}'
         and not exists (select 1 from admissions a where a.ticket_id = u.ticket_id)`, [device.event_id, since ?? null]),
    one<{ inside: number; expected: number; status: SyncResult["entry"]; closes_at: Date | null; now: Date }>(
      db,
      `with seen as (update door_devices set last_seen_at = now() where id = $2 and last_seen_at < now() - interval '30 seconds')
       select (select count(*)::int from admissions where event_id = $1) as inside,
              (select coalesce(sum(sold), 0)::int from ticket_types where event_id = $1) as expected, status, closes_at, clock_timestamp() as now
       from entry_points where id = $3`, [device.event_id, device.id, device.entry_point_id]),
  ]);
  return {
    results: answers.map((row) => ({ id: row.scan_id, ticket: row.ticket_id, result: row.result, holder: row.holder, type: row.ticket_type, since: row.inside_since?.toISOString() ?? null, where: row.inside_at })),
    inside: inside.map((row) => [row.ticket_id, row.scanned_at.toISOString(), row.name]),
    out: out.map((row) => row.ticket_id),
    counts: { inside: state!.inside, expected: state!.expected },
    entry: state!.status === "active" && state!.closes_at && state!.closes_at <= state!.now ? "closed" : state!.status,
    at: state!.now.toISOString(),
  };
}
