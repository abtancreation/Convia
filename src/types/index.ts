import type { Role } from "../lib/access";
import type { Plan } from "../lib/plans";

export type TicketTier = {
  id: string;
  name: string;
  /** Whole naira. Paystack expects kobo, so multiply by 100 on the server. */
  price: number;
  remaining: number;
};

export type ConviaEvent = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  venue: string;
  /** One of the cities on Explore Events, or "Online". */
  city: string;
  /** The first one is shown on the event's compact card. */
  categories: string[];
  /** ISO 8601 with offset (WAT is +01:00). */
  startsAt: string;
  salesEndAt: string;
  tiers: TicketTier[];
  poster?: string;
  /** Landscape artwork for the expanded card. Falls back to the poster. */
  banner?: string;
  theme: CardTheme;
  /** Text after the start time, for example "Dawn". */
  endLabel?: string;
  /** Square artwork for the event page and checkout. */
  cover?: string;
  /** Wide artwork (3:1) behind "Order Summary". */
  wideBanner?: string;
  organizer: { name: string; avatar: string };
  /** Others hosting the event with the organizer. */
  hosts?: { name: string; photo?: string }[];
  registered?: number;
  schedule?: { time: string; label: string }[];
  endsAt?: string;
  format?: EventFormat;
  /** Where an online event happens. Only for people with a ticket. */
  link?: string;
  visibility?: "public" | "private";
  cancelled?: boolean;
  registration?: Registration;
  /** Picture of the area around the venue. */
  map?: string;
};

export type CardTheme = "yellow" | "orange" | "pink" | "lime" | "purple";

export type Attendee = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** Always optional. */
  gender: string;
  /** Answers to the organizer's own questions, by question. */
  answers?: Record<string, string>;
};

export type OrderStatus = "paid" | "pending" | "failed" | "refunded";

export type OrderLines = { subtotal: number; discount: number; fees: number; total: number };

export type Coupon = { code: string; percentOff: number };

export type Order = OrderLines & {
  reference: string;
  eventSlug: string;
  tierName: string;
  quantity: number;
  /** The buyer comes first. Tickets without their own attendee belong to the buyer. */
  attendees: Attendee[];
  status: OrderStatus;
  purchasedAt: string;
  /** The real tickets, once the order is paid. `qr` is what the door scans. */
  tickets?: { id: string; qr: string }[];
  /** Where to finish paying, while that is still possible. */
  payAt?: string;
};

export type EventFormat = "In-person" | "Virtual" | "Hybrid";

/** What the organizer asks people at checkout, besides their name and email. */
export type Registration = Pick<EventDraft, "collectPhone" | "collectGender" | "detailsFrom" | "questions">;

/** What an organizer has filled in so far. Text stays as typed until the event is published. */
export type EventDraft = {
  name: string;
  format: EventFormat;
  category: string;
  description: string;
  /** Data URL until uploads are connected. */
  cover: string;
  /** UTC offset, for example "+01:00". */
  timeZone: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  link: string;
  venue: string;
  address: string;
  ticketKind: "Free" | "Paid";
  ticketName: string;
  /** Whole naira, digits only. */
  price: string;
  quantity: string;
  collectPhone: boolean;
  collectGender: boolean;
  detailsFrom: "buyer" | "each";
  questions: string[];
  visibility: "public" | "private";
};

export type User = { name: string; email: string; phone?: string; /** Data URL until uploads are connected. */ photo?: string; /** Signs in with Google and has no password. */ passwordless?: true; /** Has set a payout PIN. */ pin?: true; /** The plan of the events they own. */ plan?: Plan };

export type TicketType = {
  id: string;
  name: string;
  price: number;
  total: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
  /** Most tickets one person can buy, or null for no limit. */
  limit: number | null;
  description: string;
};

export type Guest = {
  /** The ticket ID, which is also what the QR code holds. */
  id: string;
  order: string;
  name: string;
  email: string;
  ticketId: string;
  registeredAt: string;
  /** What this ticket cost, after any discount and before the service fee. */
  paid: number;
  phone?: string;
  gender?: string;
  answers?: Record<string, string>;
  /** Unknown for real orders until checkout asks for it. */
  city?: string;
  source?: string;
  checkedIn?: { at: string; entryId: string };
};

export type Discount = {
  id: string;
  code: string;
  ticketId: string;
  percentOff: number;
  quantity: number;
  used: number;
  startsAt: string;
  endsAt: string;
};

export type EntryStatus = "active" | "paused" | "closed";

export type EntryPoint = {
  id: string;
  name: string;
  description: string;
  /** Empty means every ticket can enter here. */
  ticketIds: string[];
  status: EntryStatus;
  /** Closes by itself this many hours after opening, or never when null. */
  hours: number | null;
  openedAt: string;
  staff?: number;
};

export type Activity = { id: string; text: string; detail: string; at: string };

/** Only the last four digits are ever kept in the browser. */
export type BankAccount = { id: string; bank: string; last4: string; name: string; /** Whose account it is. */ team?: string };

export type PayoutStatus = "pending" | "paid" | "failed" | "cancelled";

export type Payout = {
  id: string;
  amount: number;
  fee: number;
  account: BankAccount;
  status: PayoutStatus;
  requestedAt: string;
  settledAt?: string;
  /** Already handed to the bank, so it can't be cancelled. */
  sent?: boolean;
  /** Why a payout failed. */
  reason?: string;
};

export type TeamMember = { id: string; name: string; email: string; role: Role; /** Null means every event. */ events: string[] | null; you: boolean; photo?: string };
export type Team = {
  id: string; name: string; role: Role; plan: Plan;
  members: TeamMember[];
  invites: { id: string; email: string; role: Role; events: string[] | null }[];
  /** Events someone's access can be limited to. */
  events: { id: string; title: string }[];
  /** Other teams this person belongs to. */
  others: { id: string; name: string; role: Role }[];
};

export type PayoutSchedule = "manual" | "automatic";

/** Everything an organizer manages for one event. Counts are always worked out from `guests`. */
export type WorkspaceEvent = {
  event: ConviaEvent;
  /** Published from this browser, so it has no public page yet. */
  own: boolean;
  tickets: TicketType[];
  guests: Guest[];
  discounts: Discount[];
  entries: EntryPoint[];
  activity: Activity[];
  payouts: Payout[];
  /** Event page visits per Lagos day, "2027-08-22". Empty until visits are tracked. */
  views: Record<string, number>;
  /** Messages the organizer has switched off. */
  muted: string[];
  salesPaused: boolean;
  cancelled?: { reason: string; at: string };
  /** What this person may do here, and whose event it is. Only for real events. */
  role?: Role;
  team?: string;
  /** The plan of the organizer it belongs to. */
  plan?: Plan;
  schedule?: PayoutSchedule;
  /** People invited by email, and how many of them got a ticket. */
  invites?: { sent: number; joined: number };
  /** What can be withdrawn now, what has to wait for the event to end, and what other events still owe. In naira. */
  money?: { available: number; later: number; debt: number };
  /** When the backend read this, so the next look only asks for what changed. */
  at?: string;
};

/** An event without its guest list, which can be long. */
export type EventWork = Omit<WorkspaceEvent, "guests">;
/** What the backend answers after a change: the event as it is now, and the guests that changed. */
export type EventChanges = { work: EventWork; guests: Guest[]; /** Tickets whose check-in was undone. */ out: string[]; /** A new staff link, when one was asked for. */ link?: string; /** How many people were just invited. */ invited?: number };

export type Workspace = { events: WorkspaceEvent[]; accounts: BankAccount[]; schedule: PayoutSchedule };
