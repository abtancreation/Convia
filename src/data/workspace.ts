import { events } from "@/data/events";
import { transferFee } from "@/lib/payouts";
import type { BankAccount, EntryPoint, Guest, Payout, TicketType, Workspace, WorkspaceEvent } from "@/types";

/** Sample organizer data, invented for the preview. Counts follow the design: 1,024 sold and 624 checked in. */
const first = "Sarah Daniel Aisha Tobi David Mary Chinedu Funke Ibrahim Ngozi Emeka Zainab Kunle Amara Yusuf Bisi Femi Halima Ifeanyi Kemi Musa Nneka Olu Rukayat Segun Temi Uche Wale Yetunde Adaeze Bola Chioma".split(" ");
const last = "Johnson Ade Bello Martins Adewale Okafor Balogun Eze Lawal Nwosu Ogunleye Sani Obi Adeyemi Danjuma Okoro Afolabi Umar Chukwu Oladipo Mohammed Akande Ibe Fashola Abiola Udo Salami Onuoha Aliyu Bakare".split(" ");

/** Cities and sources in the shares the design shows. */
const cities = [["Lagos", 0.54], ["Abuja", 0.72], ["Ibadan", 0.84], ["Port Harcourt", 0.93], ["Other", 1]] as const;
const sources = [["Event page", 0.54], ["Direct link", 0.8], ["Campaign", 0.92], ["Other", 1]] as const;
const pick = (list: readonly (readonly [string, number])[], roll: number) => list.find(([, upTo]) => roll < upTo)![0];

/** Small seeded generator, so the sample looks the same every time. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOUR = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();

type Plan = { slug: string; prefix: string; tickets: [name: string, price: number, total: number, sold: number][]; today: number; seed: number; /** Last day with sales. */ until: number };

function build(plan: Plan): WorkspaceEvent {
  const event = events.find((item) => item.slug === plan.slug)!;
  const random = seeded(plan.seed);
  const startsAt = iso(plan.until - 28 * 24 * HOUR);
  const tickets: TicketType[] = plan.tickets.map(([name, price, total]) => ({
    id: name.toLowerCase(), name, price, total, startsAt, endsAt: event.salesEndAt, active: true, limit: 10, description: "Access to all general sessions.",
  }));
  const pool = plan.tickets.flatMap(([name, , , sold]) => Array<string>(sold).fill(name.toLowerCase()));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const midnight = Math.floor((plan.until + HOUR) / (24 * HOUR)) * 24 * HOUR - HOUR;
  const times = pool
    .map((_, i) => (i < plan.today ? midnight + random() * (plan.until - midnight) : midnight - Math.pow(random(), 1.3) * 27 * 24 * HOUR))
    .sort((a, b) => a - b);
  const prices = new Map(tickets.map((ticket) => [ticket.id, ticket.price]));
  const views: Record<string, number> = {};
  let order = 1000;
  const guests: Guest[] = pool.map((ticketId, i) => {
    const together = i > 0 && random() < 0.15;
    if (!together) order += 1;
    const name = `${first[Math.floor(random() * first.length)]} ${last[Math.floor(random() * last.length)]}`;
    const day = iso(times[i] + HOUR).slice(0, 10);
    views[day] = (views[day] ?? 0) + 11 + Math.floor(random() * 5);
    return { id: `${plan.prefix}-${1001 + i}`, order: `CV-${order}`, name, email: `${name.toLowerCase().replace(" ", ".")}${i}@example.com`, ticketId, registeredAt: iso(times[i]), paid: prices.get(ticketId)!, city: pick(cities, random()), source: pick(sources, random()) };
  });
  return { event, own: false, tickets, guests, discounts: [], entries: [], activity: [], payouts: [], views, muted: ["Payout update"], salesPaused: false };
}

function entry(id: string, name: string, status: EntryPoint["status"], openedAt: number, staff: number, ticketIds: string[] = []): EntryPoint {
  return { id, name, description: ticketIds.length ? "VIP and VVIP" : "General Admission", ticketIds, status, hours: null, openedAt: iso(openedAt), staff };
}

/** Lets `count` more guests in at one entry point, spread over the minutes given. */
function letIn(work: WorkspaceEvent, entryId: string, count: number, from: number, to: number, seed: number) {
  const random = seeded(seed);
  work.guests.filter((guest) => !guest.checkedIn).slice(0, count).forEach((guest) => {
    guest.checkedIn = { at: iso(from + random() * (to - from)), entryId };
  });
}

const account: BankAccount = { id: "gtbank", bank: "GTBank", last4: "4821", name: "Abdullahi Atanda" };

function payout(id: string, amount: number, requested: number, status: Payout["status"], reason?: string): Payout {
  return { id, amount, fee: transferFee(amount), account, status, reason, requestedAt: iso(requested), settledAt: status === "pending" ? undefined : iso(requested + 22.5 * HOUR) };
}

export function sampleWorkspace(now: number): Workspace {
  const detty = build({ slug: "detty-december-fest", prefix: "CNV-D", tickets: [["Regular", 50000, 1100, 780], ["VIP", 150000, 300, 180], ["VVIP", 300000, 100, 64]], today: 42, seed: 7, until: now });
  const opened = now - 75 * 60_000;
  detty.entries = [
    entry("main-entrance", "Main Entrance", "active", opened, 4),
    entry("male-entrance", "Male Entrance", "active", opened, 2),
    entry("female-entrance", "Female Entrance", "paused", opened, 2),
    entry("vip-entrance", "VIP Entrance", "closed", opened, 4, ["vip", "vvip"]),
  ];
  letIn(detty, "main-entrance", 428, opened, now - 60_000, 11);
  letIn(detty, "male-entrance", 68, opened, now - 3 * 60_000, 12);
  letIn(detty, "female-entrance", 128, opened, now - 20 * 60_000, 13);
  detty.discounts = [
    { id: "early20", code: "EARLY20", ticketId: "regular", percentOff: 20, quantity: 250, used: 96, startsAt: iso(now - 20 * 24 * HOUR), endsAt: detty.event.salesEndAt },
    { id: "vipnight", code: "VIPNIGHT", ticketId: "vip", percentOff: 10, quantity: 40, used: 40, startsAt: iso(now - 20 * 24 * HOUR), endsAt: detty.event.salesEndAt },
  ];
  detty.activity = [{ id: "banner", text: "Event banner updated", detail: "", at: iso(now - 3 * HOUR) }];

  detty.payouts = [
    payout("PAY-1024", 3000000, now - 2 * 60_000, "pending"),
    payout("PAY-1018", 5000000, now - 9 * 24 * HOUR, "paid"),
    payout("PAY-1007", 2500000, now - 12 * 24 * HOUR, "failed", "The destination bank account could not be verified."),
    payout("PAY-0998", 1500000, now - 17 * 24 * HOUR, "paid"),
    payout("PAY-0987", 1500000, now - 21 * 24 * HOUR, "paid"),
  ];

  const singles = build({ slug: "singles-hangout", prefix: "CNV-S", tickets: [["Regular", 5000, 500, 428]], today: 12, seed: 21, until: now });
  singles.entries = [entry("main-entrance", "Main Entrance", "closed", now, 2)];

  const ended = new Date(events.find((item) => item.slug === "last-year-show")!.salesEndAt).getTime();
  const past = build({ slug: "last-year-show", prefix: "CNV-L", tickets: [["Regular", 10000, 200, 164], ["VIP", 30000, 40, 40]], today: 6, seed: 33, until: ended });
  past.entries = [entry("main-entrance", "Main Entrance", "closed", ended + 18 * HOUR, 3)];
  letIn(past, "main-entrance", 171, ended + 18 * HOUR, ended + 20 * HOUR, 34);

  past.payouts = [payout("PAY-0412", 2840000, ended + 40 * HOUR, "paid")];

  return { events: [detty, singles, past], accounts: [account], schedule: "manual" };
}
