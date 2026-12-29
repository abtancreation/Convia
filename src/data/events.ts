import type { CardTheme, ConviaEvent, TicketTier } from "@/types";

/** Sample events, taken from the design, plus one for each checkout state. Replace with the API. */
const tiers = (stock: number, price = 50000): TicketTier[] => [
  { id: "regular", name: "Regular", price, remaining: stock },
  { id: "vip", name: "VIP", price: price * 3, remaining: stock },
  { id: "vvip", name: "VVIP", price: price * 6, remaining: stock },
];

const base = {
  subtitle: "",
  description: "A night of music to open the December season in Lagos.",
  venue: "Detty December Village, Lagos",
  city: "Lagos",
  categories: ["Music"],
  startsAt: "2027-08-22T18:00:00+01:00",
  salesEndAt: "2027-08-21T23:59:00+01:00",
  endLabel: "Dawn",
};

const event = (slug: string, title: string, theme: CardTheme, extra: Partial<ConviaEvent> = {}): ConviaEvent => ({
  ...base,
  slug,
  title,
  theme,
  tiers: tiers(100),
  ...extra,
});

export const events: ConviaEvent[] = [
  event("detty-december-fest", "Detty December Fest Grand Opening Concert ft. Wizkid", "yellow", {
    categories: ["Concerts", "Music"],
    poster: "/landing/poster-detty.webp",
    banner: "/landing/wide-detty.webp",
  }),
  event("indie-app-launchpad", "Indie App launchpad: Shipaton Lagos 2027", "orange", {
    categories: ["Technology", "Business"],
    poster: "/landing/poster-indie.webp",
    banner: "/landing/wide-indie.webp",
    description: "Meet the builders shipping new apps in Lagos.",
  }),
  event("afrojuju-night", "Afrojuju Night — Wole Adesanya", "pink", {
    categories: ["Concerts", "Music"],
    poster: "/landing/poster-afrojuju.webp",
    banner: "/landing/wide-afrojuju.webp",
    startsAt: "2027-08-30T20:00:00+01:00",
    salesEndAt: "2027-08-29T23:59:00+01:00",
    tiers: tiers(100, 12000),
  }),
  event("vibes-and-values", "Singles Hang out Vibes & Values", "lime", {
    categories: ["Community", "Lifestyle"],
    poster: "/landing/poster-vibes.webp",
    description: "An evening to meet people who share your values.",
  }),
  event("singles-hangout", "Singles Hangout by Abtan Creation", "purple", {
    categories: ["Community", "Lifestyle"],
    poster: "/landing/poster-singles.webp",
    description: "An evening to meet new people.",
  }),
  event("community-meetup", "Community Meetup", "lime", {
    subtitle: "Free entry",
    categories: ["Community"],
    description: "A free evening for local creators.",
    endLabel: undefined,
    tiers: [{ id: "regular", name: "Regular", price: 0, remaining: 80 }],
  }),
  event("sold-out-night", "Sold Out Night", "purple", { tiers: tiers(0) }),
  event("last-year-show", "Last Year Show", "orange", {
    startsAt: "2025-08-22T18:00:00+01:00",
    salesEndAt: "2025-08-21T23:59:00+01:00",
  }),
];
