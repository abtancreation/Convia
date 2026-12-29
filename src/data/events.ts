import type { ConviaEvent } from "@/types";

/** Sample events so every checkout state can be seen. Replace with the API. */
const tiers = (stock: number) => [
  { id: "regular", name: "Regular", price: 50000, remaining: stock },
  { id: "vip", name: "VIP", price: 150000, remaining: stock },
  { id: "vvip", name: "VVIP", price: 300000, remaining: stock },
];

const base = {
  subtitle: "Grand Opening Concert ft. Wizkid",
  description: "A night of music to open the December season in Lagos.",
  venue: "Detty Dec Village, Lagos",
  startsAt: "2027-08-22T18:00:00+01:00",
  salesEndAt: "2027-08-21T23:59:00+01:00",
};

export const events: ConviaEvent[] = [
  { ...base, slug: "detty-december-fest", title: "Detty December Fest", tiers: tiers(100) },
  {
    ...base,
    slug: "community-meetup",
    title: "Community Meetup",
    subtitle: "Free entry",
    description: "A free evening for local creators.",
    tiers: [{ id: "regular", name: "Regular", price: 0, remaining: 80 }],
  },
  { ...base, slug: "sold-out-night", title: "Sold Out Night", tiers: tiers(0) },
  {
    ...base,
    slug: "last-year-show",
    title: "Last Year Show",
    startsAt: "2025-08-22T18:00:00+01:00",
    salesEndAt: "2025-08-21T23:59:00+01:00",
    tiers: tiers(100),
  },
];
