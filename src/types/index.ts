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
  registered?: number;
  schedule?: { time: string; label: string }[];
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
};

export type OrderStatus = "paid" | "pending" | "failed";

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
};
