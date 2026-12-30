import type { ConviaEvent, Coupon, OrderLines, TicketTier } from "@/types";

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

/**
 * Service fee added at checkout. 6.8% is read from the design (₦6,800 on ₦100,000);
 * the backend must own the real rule.
 */
export const FEE_RATE = 0.068;

/** Preview of what the buyer pays. The server works out the amount that is charged. */
export function orderLines(tier: TicketTier, quantity: number, coupon: Coupon | null = null): OrderLines {
  const subtotal = tier.price * quantity;
  const discount = coupon ? Math.round((subtotal * coupon.percentOff) / 100) : 0;
  const fees = Math.round((subtotal - discount) * FEE_RATE);
  return { subtotal, discount, fees, total: subtotal - discount + fees };
}

/** The cheapest ticket that can still be bought, or the cheapest one if none can. */
export function startingPrice(event: ConviaEvent): number {
  const available = event.tiers.filter((tier) => tier.remaining > 0);
  return Math.min(...(available.length ? available : event.tiers).map((tier) => tier.price));
}
