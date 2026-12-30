import type { Guest, WorkspaceEvent } from "../types";

const DAY = 86_400_000;
const LAGOS = 3_600_000;
/** Number of the Lagos day a moment falls in. */
const dayOf = (ms: number) => Math.floor((ms + LAGOS) / DAY);
const keyOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const format = (day: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

export type Period = "7" | "30" | "all";
export type Point = { label: string; revenue: number; sold: number };
export type Share = { name: string; revenue: number; sold: number };

function totals(guests: Guest[]) {
  return { revenue: guests.reduce((sum, guest) => sum + guest.paid, 0), sold: guests.length, orders: new Set(guests.map((guest) => guest.order)).size };
}

function shares(guests: Guest[], name: (guest: Guest) => string | undefined): Share[] {
  const groups = new Map<string, Share>();
  for (const guest of guests) {
    const key = name(guest) ?? "Not known";
    const group = groups.get(key) ?? { name: key, revenue: 0, sold: 0 };
    group.revenue += guest.paid;
    group.sold += 1;
    groups.set(key, group);
  }
  // Leftover groups go last, however big they are.
  const last = (share: Share) => (share.name === "Other" ? 1 : share.name === "Not known" ? 2 : 0);
  return [...groups.values()].sort((a, b) => last(a) - last(b) || b.sold - a.sold);
}

const change = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null);

/** Sales over a period, compared with the same length of time before it. */
export function analyze(work: WorkspaceEvent, period: Period, now: number) {
  const today = dayOf(now);
  const days = work.guests.map((guest) => dayOf(new Date(guest.registeredAt).getTime()));
  // "All time" runs from the first sale to the last one, or to today while sales are open.
  const over = now > new Date(work.event.salesEndAt).getTime();
  const first = days.length ? Math.min(...days) : today;
  const end = period === "all" && over && days.length ? Math.max(...days) : today;
  const start = period === "all" ? first : today - Number(period) + 1;
  const length = end - start + 1;

  const inside = work.guests.filter((_, i) => days[i] >= start && days[i] <= end);
  const before = period === "all" ? [] : work.guests.filter((_, i) => days[i] < start && days[i] >= start - length);
  const current = totals(inside);
  const previous = totals(before);

  // Long stretches are grouped by month, so the chart stays readable.
  const monthly = length > 62;
  const points = new Map<string, Point>();
  for (let day = start; day <= end; day += 1) {
    const key = monthly ? keyOf(day).slice(0, 7) : keyOf(day);
    if (!points.has(key)) points.set(key, { label: format(day, monthly ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" }), revenue: 0, sold: 0 });
  }
  inside.forEach((guest) => {
    const key = keyOf(dayOf(new Date(guest.registeredAt).getTime()));
    const point = points.get(monthly ? key.slice(0, 7) : key)!;
    point.revenue += guest.paid;
    point.sold += 1;
  });

  let visits = 0;
  for (let day = start; day <= end; day += 1) visits += work.views[keyOf(day)] ?? 0;

  return {
    ...current,
    revenueChange: change(current.revenue, previous.revenue),
    soldChange: change(current.sold, previous.sold),
    ordersChange: change(current.orders, previous.orders),
    visits,
    /** Orders for every 100 visits, or null when visits aren't tracked. */
    conversion: visits > 0 ? (current.orders / visits) * 100 : null,
    points: [...points.values()],
    cities: shares(inside, (guest) => guest.city),
    sources: shares(inside, (guest) => guest.source),
  };
}

/** Round axis steps that cover the highest value: 0, 5, 10, 15. */
export function axisTicks(highest: number, whole = false): number[] {
  if (highest <= 0) return [0, 1];
  const rough = highest / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  let step = [1, 2, 2.5, 5, 10].map((size) => size * power).find((size) => size >= rough)!;
  if (whole) step = Math.max(1, Math.ceil(step));
  const count = Math.ceil(highest / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}
