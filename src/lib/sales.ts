import type { ConviaEvent, TicketTier } from "@/types";

export const MAX_PER_ORDER = 10;

export type SaleState = "open" | "sold_out" | "ended";

export function getSaleState(event: ConviaEvent, now: Date): SaleState {
  if (now.getTime() > new Date(event.salesEndAt).getTime()) return "ended";
  if (event.tiers.every((tier) => tier.remaining <= 0)) return "sold_out";
  return "open";
}

/** Free tickets are limited to one per order. */
export function maxQuantity(tier: TicketTier): number {
  const cap = tier.price === 0 ? 1 : MAX_PER_ORDER;
  return Math.max(0, Math.min(cap, tier.remaining));
}

export function orderTotal(tier: TicketTier, quantity: number): number {
  return tier.price * quantity;
}
