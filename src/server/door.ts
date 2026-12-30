import { z } from "zod";
import { newPairCode, newToken, qrPrint, qrText, readQr, sha256 } from "./codes";
import { many, one, type Db } from "./db";
import { Problem } from "./problem";

/** How far back the change feed looks, so nothing saved at the same moment is missed. Repeats are harmless. */
const OVERLAP = "20 seconds";

/** Makes a one-time code that connects a phone to one entry point. Good for a day. */
export async function invitePhone(db: Db, input: { eventId: string; entryId: string; label: string }): Promise<{ id: string; code: string }> {
  const code = newPairCode();
  const device = await one<{ id: string }>(
    db,
    `insert into door_devices (event_id, entry_point_id, label, pair_hash, pair_expires_at)
     select event_id, id, $3, $4, now() + interval '1 day' from entry_points where id = $2 and event_id = $1 returning id`,
    [input.eventId, input.entryId, input.label, sha256(code)]);
  if (!device) throw new Problem("We can’t find that entry point.", 404);
  return { id: device.id, code };
}

/** Swaps the code for a key that lives on the phone. The code stops working straight away. */
export async function pairPhone(db: Db, code: string): Promise<{ token: string }> {
  const token = newToken();
  const device = await one(
    db, "update door_devices set token_hash = $2, pair_hash = null, last_seen_at = now() where pair_hash = $1 and pair_expires_at > now() and revoked_at is null returning id", [sha256(code.trim().toUpperCase()), sha256(token)]);
  if (!device) throw new Problem("That code doesn’t work. Ask the organizer for a new one.", 401);
  return { token };
}

type Device = { id: string; event_id: string; entry_point_id: string };

async function whoIs(db: Db, token: string): Promise<Device> {
  const device = await one<Device>(db, "select id, event_id, entry_point_id from door_devices where token_hash = $1 and revoked_at is null", [sha256(token)]);
  if (!device) throw new Problem("This phone isn’t connected any more.", 401);
  return device;
}

export type GuestList = {
  event: { title: string; startsAt: string };
  entry: { id: string; name: string; types: string[] };
  types: { id: string; name: string }[];
  /** ID, fingerprint of its QR, ticket type, holder, and whether it still works. */
  tickets: [id: string, print: string, type: number, holder: string, valid: 0 | 1][];
  at: string;
};

/** Everything a phone needs to work without internet. About 100 KB for 2,000 guests. */
export async function guestList(db: Db, token: string, secret: string, since?: string): Promise<GuestList> {
  const device = await whoIs(db, token);
  const [event, types, tickets] = await Promise.all([
    one<{ title: string; starts_at: Date; entry: string; limited: string[]; now: Date }>(
      db,
      `select e.title, e.starts_at, p.name as entry, now() as now, array(select ticket_type_id::text from entry_point_types where entry_point_id = p.id) as limited
       from events e join entry_points p on p.event_id = e.id where p.id = $1`, [device.entry_point_id]),
    many<{ id: string; name: string }>(db, "select id, name from ticket_types where event_id = $1 order by name", [device.event_id]),
    many<{ id: string; ticket_type_id: string; holder_name: string; status: string }>(
      db, `select id, ticket_type_id, holder_name, status from tickets where event_id = $1 and updated_at > coalesce($2::timestamptz, '-infinity') - interval '${OVERLAP}' order by id`, [device.event_id, since ?? null]),
  ]);
  const place = new Map(types.map((type, i) => [type.id, i]));
  return {
    event: { title: event!.title, startsAt: event!.starts_at.toISOString() },
    entry: { id: device.entry_point_id, name: event!.entry, types: event!.limited },
    types,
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

  const [inside, state] = await Promise.all([
    many<{ ticket_id: string; scanned_at: Date; name: string }>(
      db,
      `select a.ticket_id, a.scanned_at, p.name from admissions a join entry_points p on p.id = a.entry_point_id
       where a.event_id = $1 and a.received_at > coalesce($2::timestamptz, '-infinity') - interval '${OVERLAP}'`, [device.event_id, since ?? null]),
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
    counts: { inside: state!.inside, expected: state!.expected },
    entry: state!.status === "active" && state!.closes_at && state!.closes_at <= state!.now ? "closed" : state!.status,
    at: state!.now.toISOString(),
  };
}
