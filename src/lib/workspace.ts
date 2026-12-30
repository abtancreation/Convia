import type { ConviaEvent, Coupon, Discount, EntryPoint, EntryStatus, EventDraft, Guest, Order, TicketType, WorkspaceEvent } from "../types";

const DAY = 86_400_000;
const LAGOS = 3_600_000;
const time = (iso: string) => new Date(iso).getTime();
const lagosDay = (ms: number) => Math.floor((ms + LAGOS) / DAY);

export type TicketRow = TicketType & { sold: number; left: number; status: TicketStatus };
export type TicketStatus = "Active" | "Sold out" | "Scheduled" | "Sales ended" | "Paused" | "Inactive";

export function ticketStatus(ticket: TicketType, sold: number, now: number): TicketStatus {
  if (!ticket.active) return "Inactive";
  if (sold >= ticket.total) return "Sold out";
  if (now > time(ticket.endsAt)) return "Sales ended";
  if (now < time(ticket.startsAt)) return "Scheduled";
  return "Active";
}

/** Every number the workspace shows, counted from the guest list. */
export function summarize(work: WorkspaceEvent, now: number) {
  const soldBy = new Map<string, number>();
  let revenue = 0;
  let checkedIn = 0;
  let today = 0;
  let thisWeek = 0;
  let lastWeek = 0;
  for (const guest of work.guests) {
    soldBy.set(guest.ticketId, (soldBy.get(guest.ticketId) ?? 0) + 1);
    revenue += guest.paid;
    if (guest.checkedIn) checkedIn += 1;
    const at = time(guest.registeredAt);
    if (lagosDay(at) === lagosDay(now)) today += 1;
    if (now - at < 7 * DAY) thisWeek += 1;
    else if (now - at < 14 * DAY) lastWeek += 1;
  }
  const rows: TicketRow[] = work.tickets.map((ticket) => {
    const sold = soldBy.get(ticket.id) ?? 0;
    let status = ticketStatus(ticket, sold, now);
    if (work.cancelled) status = "Sales ended";
    else if (work.salesPaused && status === "Active") status = "Paused";
    return { ...ticket, sold, left: Math.max(0, ticket.total - sold), status };
  });
  const sold = work.guests.length;
  const capacity = rows.reduce((sum, row) => sum + row.total, 0);
  return {
    rows,
    sold,
    capacity,
    left: rows.reduce((sum, row) => sum + row.left, 0),
    revenue,
    checkedIn,
    waiting: sold - checkedIn,
    today,
    /** Change in sales against the seven days before, or null when there is nothing to compare. */
    weekChange: lastWeek ? ((thisWeek - lastWeek) / lastWeek) * 100 : null,
  };
}

/** "68.3%", or "0%" when there is nothing to divide by. */
export const percent = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1).replace(/\.0$/, "")}%` : "0%");

export type OrderRow = { id: string; buyer: string; ticket: string; amount: number; at: string };

/** Orders, newest first. The first ticket holder is the buyer. */
export function listOrders(work: WorkspaceEvent): OrderRow[] {
  const tickets = new Map(work.tickets.map((ticket) => [ticket.id, ticket]));
  const orders = new Map<string, OrderRow & { count: number }>();
  for (const guest of work.guests) {
    const ticket = tickets.get(guest.ticketId);
    const order = orders.get(guest.order);
    if (order) {
      order.count += 1;
      order.amount += guest.paid;
    } else {
      orders.set(guest.order, { id: guest.order, buyer: guest.name, ticket: ticket?.name ?? "", amount: guest.paid, at: guest.registeredAt, count: 1 });
    }
  }
  return [...orders.values()]
    .sort((a, b) => time(b.at) - time(a.at))
    .map(({ count, ...order }) => ({ ...order, ticket: count > 1 ? `${order.ticket} +${count - 1}` : order.ticket }));
}

export type Notice = { good: boolean; text: string; detail: string };

/** What the organizer should look at, most urgent first. */
export function listNotices(work: WorkspaceEvent, now: number): Notice[] {
  if (work.cancelled) return [{ good: false, text: "This event was cancelled", detail: work.cancelled.reason }];
  const { rows } = summarize(work, now);
  const over = time(work.event.startsAt) < now;
  const notices: Notice[] = [];
  if (!over) {
    if (work.salesPaused) notices.push({ good: false, text: "Ticket sales are paused", detail: "Allow them again in Settings." });
    for (const row of rows) {
      if (row.status === "Sold out") notices.push({ good: false, text: `${row.name} tickets are sold out`, detail: "Add more tickets to keep selling." });
      else if (row.status === "Active" && row.left <= row.total * 0.4 && row.sold > 0)
        notices.push({ good: false, text: `${row.name} tickets are ${row.left <= row.total * 0.1 ? "almost sold out" : "selling fast"}`, detail: `${row.left.toLocaleString("en-NG")} tickets remaining` });
    }
    if (rows.length === 0) notices.push({ good: false, text: "You have no tickets yet", detail: "Add one so people can register." });
    if (work.entries.length === 0) notices.push({ good: false, text: "You have no entry points yet", detail: "Add one before the doors open." });
  }
  notices.push(over ? { good: true, text: "This event is over", detail: "You can still export your attendees." } : { good: true, text: "Your event is published", detail: "People can now see your event." });
  return notices;
}

/** The latest sale and check-ins, mixed with changes the organizer made. */
export function listActivity(work: WorkspaceEvent) {
  const tickets = new Map(work.tickets.map((ticket) => [ticket.id, ticket.name]));
  const scans = work.guests
    .filter((guest) => guest.checkedIn)
    .sort((a, b) => time(b.checkedIn!.at) - time(a.checkedIn!.at))
    .slice(0, 2)
    .map((guest) => ({ id: `in-${guest.id}`, text: `${guest.name} checked in`, detail: tickets.get(guest.ticketId) ?? "", at: guest.checkedIn!.at }));
  const sales = listOrders(work)
    .slice(0, 2)
    .map((order) => ({ id: `sale-${order.id}`, text: `${order.buyer} got a ticket`, detail: order.ticket, at: order.at }));
  return [...scans, ...sales, ...work.activity].sort((a, b) => time(b.at) - time(a.at)).slice(0, 4);
}

export type DiscountStatus = "Active" | "Used up" | "Scheduled" | "Ended";

export function discountStatus(discount: Discount, now: number): DiscountStatus {
  if (discount.used >= discount.quantity) return "Used up";
  if (now > time(discount.endsAt)) return "Ended";
  if (now < time(discount.startsAt)) return "Scheduled";
  return "Active";
}

/** Checks a typed code against the organizer's codes. Null means the organizer has no such code. */
export function organizerDiscount(work: WorkspaceEvent, code: string, ticketName: string, now: number): Coupon | null {
  const discount = work.discounts.find((item) => item.code === code.trim().toUpperCase());
  if (!discount) return null;
  const ticket = work.tickets.find((item) => item.id === discount.ticketId);
  if (ticket?.name !== ticketName) throw new Error(`That code is for ${ticket?.name ?? "other"} tickets.`);
  const status = discountStatus(discount, now);
  if (status !== "Active") throw new Error({ "Used up": "That code has been used up.", Scheduled: "That code isn’t active yet.", Ended: "That code has ended." }[status]);
  return { code: discount.code, percentOff: discount.percentOff };
}

export const discounted = (price: number, percentOff: number) => Math.round(price * (1 - percentOff / 100));

/** An open entry point closes by itself once its time is up. */
export function entryStatus(entry: EntryPoint, now: number): EntryStatus {
  if (entry.status === "closed" || entry.hours === null) return entry.status;
  return now >= time(entry.openedAt) + entry.hours * LAGOS ? "closed" : entry.status;
}

export type GuestFilters = { query: string; ticketId: string; status: "" | "in" | "waiting"; period: "" | "today" | "week" | "month" };
export const noGuestFilters: GuestFilters = { query: "", ticketId: "", status: "", period: "" };

export function filterGuests(guests: Guest[], filters: GuestFilters, now: number): Guest[] {
  const query = filters.query.trim().toLowerCase().replace(/^#/, "");
  const days = { today: 0, week: 6, month: 29 };
  return guests.filter((guest) => {
    if (filters.ticketId && guest.ticketId !== filters.ticketId) return false;
    if (filters.status && Boolean(guest.checkedIn) !== (filters.status === "in")) return false;
    if (filters.period && lagosDay(now) - lagosDay(time(guest.registeredAt)) > days[filters.period]) return false;
    return !query || [guest.name, guest.email, guest.order, guest.id].some((text) => text.toLowerCase().includes(query));
  });
}

/** Check-ins per quarter hour, for the last five quarters that had any. */
export function checkInRate(guests: Guest[]): { at: string; count: number }[] {
  const quarter = 15 * 60_000;
  const counts = new Map<number, number>();
  for (const guest of guests) {
    if (!guest.checkedIn) continue;
    const slot = Math.floor(time(guest.checkedIn.at) / quarter) * quarter;
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => a[0] - b[0]).slice(-5).map(([slot, count]) => ({ at: new Date(slot).toISOString(), count }));
}

export type ScanResult =
  | { kind: "closed"; status: EntryStatus }
  | { kind: "invalid" | "cancelled" }
  | { kind: "already" | "wrong" | "ready"; guest: Guest };

/** Decides what a scanned or typed ticket ID means at one entry point. */
export function lookUpTicket(work: WorkspaceEvent, entry: EntryPoint, code: string, now: number): ScanResult {
  if (work.cancelled) return { kind: "cancelled" };
  const status = entryStatus(entry, now);
  if (status !== "active") return { kind: "closed", status };
  const id = code.trim().toUpperCase();
  const guest = work.guests.find((item) => item.id.toUpperCase() === id);
  if (!guest) return { kind: "invalid" };
  if (guest.checkedIn) return { kind: "already", guest };
  if (entry.ticketIds.length && !entry.ticketIds.includes(guest.ticketId)) return { kind: "wrong", guest };
  return { kind: "ready", guest };
}

export const exportFields = ["Name", "Email", "Ticket type", "Ticket ID", "Order ID", "Registration date", "Check-in status"] as const;
/** The fixed columns, then whatever this event asked people. */
export type ExportField = string;

/** What people were asked, in order: phone, gender, then the organizer's questions, old ones included. */
export function askedOf(work: WorkspaceEvent): string[] {
  const { guests, event } = work;
  const questions = new Set(event.registration?.questions);
  for (const guest of guests) for (const question of Object.keys(guest.answers ?? {})) questions.add(question);
  return [...(guests.some((guest) => guest.phone) ? ["Phone"] : []), ...(guests.some((guest) => guest.gender) ? ["Gender"] : []), ...questions];
}
export const answerOf = (guest: Guest, asked: string) => guest.answers?.[asked] ?? (asked === "Phone" ? guest.phone : asked === "Gender" ? guest.gender : undefined) ?? "";

export function exportRows(work: WorkspaceEvent, guests: Guest[], fields: readonly ExportField[], date: (iso: string) => string): string[][] {
  const tickets = new Map(work.tickets.map((ticket) => [ticket.id, ticket.name]));
  const value: Record<(typeof exportFields)[number], (guest: Guest) => string> = {
    Name: (guest) => guest.name,
    Email: (guest) => guest.email,
    "Ticket type": (guest) => tickets.get(guest.ticketId) ?? "",
    "Ticket ID": (guest) => guest.id,
    "Order ID": (guest) => guest.order,
    "Registration date": (guest) => date(guest.registeredAt),
    "Check-in status": (guest) => (guest.checkedIn ? `Checked in ${date(guest.checkedIn.at)}` : "Not checked in"),
  };
  return [[...fields], ...guests.map((guest) => fields.map((field) => value[field as keyof typeof value]?.(guest) ?? answerOf(guest, field)))];
}

/** Quotes every cell, and stops spreadsheets from running text that looks like a formula. */
export function toCsv(rows: string[][]): string {
  const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

/** A new event's workspace, before anyone has registered. */
export function newWorkspaceEvent(event: ConviaEvent, draft: EventDraft, now: number): WorkspaceEvent {
  const at = new Date(now).toISOString();
  return {
    event,
    own: true,
    tickets: event.tiers.map((tier) => ({ id: tier.id, name: tier.name, price: tier.price, total: Number(draft.quantity), startsAt: at, endsAt: event.salesEndAt, active: true, limit: null, description: "" })),
    guests: [],
    discounts: [],
    entries: [],
    activity: [{ id: `published-${now}`, text: "Event published", detail: event.title, at }],
    payouts: [],
    views: {},
    muted: ["Payout update"],
    salesPaused: false,
  };
}

/** The people on a paid order, ready to join the guest list. */
export function guestsFromOrder(order: Order, tickets: TicketType[]): Guest[] {
  const ticket = tickets.find((item) => item.name === order.tierName);
  if (!ticket) return [];
  // Shared out in whole naira, so the tickets always add up to the order.
  const spent = order.subtotal - order.discount;
  return Array.from({ length: order.quantity }, (_, i) => {
    const person = order.attendees[i] ?? order.attendees[0];
    return { phone: person.phone || undefined, gender: person.gender || undefined, answers: person.answers, id: `${order.reference}-${i + 1}`, order: order.reference, name: `${person.firstName} ${person.lastName}`, email: person.email, ticketId: ticket.id, registeredAt: order.purchasedAt, paid: Math.floor(spent / order.quantity) + (i < spent % order.quantity ? 1 : 0) };
  });
}
