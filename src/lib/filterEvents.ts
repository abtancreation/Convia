import type { ConviaEvent } from "@/types";

export type EventFilters = {
  query: string;
  city: string;
  category: string;
  date: "" | "week" | "month";
  price: "" | "free" | "paid";
  type: "" | "in-person" | "online";
};

export const noFilters: EventFilters = { query: "", city: "", category: "", date: "", price: "", type: "" };

const WEEK = 7 * 24 * 60 * 60 * 1000;
const lagosMonth = (date: Date) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Africa/Lagos" }).format(date);

export const isUpcoming = (event: ConviaEvent, now: number) => Date.parse(event.startsAt) > now;
export const isThisMonth = (event: ConviaEvent, now: number) => lagosMonth(new Date(event.startsAt)) === lagosMonth(new Date(now));

/** Upcoming events that match every filter that is set, soonest first. */
export function filterEvents(events: ConviaEvent[], filters: EventFilters, now: number): ConviaEvent[] {
  const query = filters.query.trim().toLowerCase();
  return events
    .filter((event) => {
      if (!isUpcoming(event, now)) return false;
      if (query && !`${event.title} ${event.venue} ${event.city} ${event.categories.join(" ")}`.toLowerCase().includes(query)) return false;
      if (filters.city && event.city !== filters.city) return false;
      if (filters.category && !event.categories.includes(filters.category)) return false;
      if (filters.date === "week" && Date.parse(event.startsAt) - now > WEEK) return false;
      if (filters.date === "month" && !isThisMonth(event, now)) return false;
      const free = Math.min(...event.tiers.map((tier) => tier.price)) === 0;
      if (filters.price && (filters.price === "free") !== free) return false;
      if (filters.type && (filters.type === "online") !== (event.city === "Online")) return false;
      return true;
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}
