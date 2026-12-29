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
};

export type CardTheme = "yellow" | "orange" | "pink" | "lime" | "purple";

export type Attendee = { name: string; email: string; phone: string };

export type Order = {
  reference: string;
  eventSlug: string;
  tierName: string;
  quantity: number;
  total: number;
  attendee: Attendee;
};
