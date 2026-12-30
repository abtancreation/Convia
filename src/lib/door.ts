/*
  What a door phone knows and decides by itself. It answers in an instant from its own copy of the
  guest list, keeps every scan until the server has confirmed it, and catches up when the internet
  comes back. No screen code here, so it can be tested on its own.
*/
export type GuestList = {
  entry: { id: string; name: string; types: string[] };
  types: { id: string; name: string }[];
  tickets: [id: string, print: string, type: number, holder: string, valid: 0 | 1][];
  at: string;
};
export type Scan = { id: string; code: string; typed: boolean; offline: boolean; at: string };
export type Answer = "admitted" | "already_in" | "not_found" | "void" | "wrong_entry" | "closed";
type Reply = {
  results: { id: string; ticket: string; result: string }[];
  inside: [ticket: string, at: string, where: string][];
  entry: "active" | "paused" | "closed";
  at: string;
};
type Guest = { print: string; type: string; typeName: string; holder: string; valid: boolean };

export type Door = {
  guests: Map<string, Guest>;
  entry: GuestList["entry"];
  open: boolean;
  inside: Map<string, { at: string; where: string; /** Our own scan, until the server confirms it. */ scan?: string }>;
  /** Scans the server hasn't confirmed, oldest first. */
  waiting: Scan[];
  since?: string;
};

export function openDoor(list: GuestList): Door {
  const door: Door = { guests: new Map(), entry: list.entry, open: true, inside: new Map(), waiting: [] };
  updateGuests(door, list);
  return door;
}

export function updateGuests(door: Door, list: GuestList): void {
  door.entry = list.entry;
  for (const [id, print, type, holder, valid] of list.tickets) {
    const kind = list.types[type];
    door.guests.set(id, { print, type: kind.id, typeName: kind.name, holder, valid: valid === 1 });
  }
}

const bytes = new TextEncoder();
/** The first part of a QR's fingerprint, the same as the server puts in the guest list. */
export async function fingerprint(text: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.encode(text)));
  return btoa(String.fromCharCode(...hash.subarray(0, 12))).replaceAll("+", "-").replaceAll("/", "_");
}

export type Verdict = { answer: Answer; ticket: string; holder?: string; type?: string; since?: string; where?: string };

/** Decides on the spot, and puts the scan in line for the server. */
export async function judge(door: Door, code: string, options: { typed?: boolean; offline?: boolean; now?: Date; id?: string } = {}): Promise<Verdict> {
  const text = code.trim();
  const ticket = text.split(".", 1)[0].toUpperCase();
  const at = (options.now ?? new Date()).toISOString();
  const guest = door.guests.get(ticket);
  const genuine = guest !== undefined && (options.typed || (await fingerprint(text)) === guest.print);
  const already = door.inside.get(ticket);

  let answer: Answer;
  if (!genuine) answer = "not_found";
  else if (!guest.valid) answer = "void";
  else if (door.entry.types.length && !door.entry.types.includes(guest.type)) answer = "wrong_entry";
  else if (already) answer = "already_in";
  else if (!door.open) answer = "closed";
  else answer = "admitted";

  const scan: Scan = { id: options.id ?? crypto.randomUUID(), code: text.slice(0, 120), typed: Boolean(options.typed), offline: Boolean(options.offline), at };
  if (text) door.waiting.push(scan);
  if (answer === "admitted") door.inside.set(ticket, { at, where: door.entry.name, scan: scan.id });
  return genuine ? { answer, ticket, holder: guest.holder, type: guest.typeName, since: already?.at, where: already?.where } : { answer, ticket };
}

/** The next batch to send. It stays in line until `catchUp` confirms it, so a lost reply loses nothing. */
export const nextBatch = (door: Door, size = 100) => ({ since: door.since, scans: door.waiting.slice(0, size) });

/** Takes in the server's reply. Returns people this phone let in who were already inside elsewhere. */
export function catchUp(door: Door, reply: Reply): { ticket: string; where: string; at: string }[] {
  const confirmed = new Map(reply.results.map((result) => [result.id, result]));
  door.waiting = door.waiting.filter((scan) => !confirmed.has(scan.id));
  const clashes: { ticket: string; where: string; at: string }[] = [];
  const elsewhere = new Map(reply.inside.map(([ticket, at, where]) => [ticket, { at, where }]));
  for (const { id, ticket, result } of reply.results) {
    const ours = door.inside.get(ticket);
    if (ours?.scan !== id) continue;
    if (result === "admitted") door.inside.set(ticket, { at: ours.at, where: ours.where });
    else {
      // Two doors let the same ticket in while one of them had no internet.
      if (result === "already_in") clashes.push({ ticket, ...(elsewhere.get(ticket) ?? { at: ours.at, where: "" }) });
      door.inside.delete(ticket);
    }
  }
  for (const [ticket, place] of elsewhere) if (!door.inside.get(ticket)?.scan) door.inside.set(ticket, place);
  door.open = reply.entry === "active";
  door.since = reply.at;
  return clashes;
}
