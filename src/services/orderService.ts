import { events } from "@/data/events";
import { live } from "@/lib/live";
import type { ConviaEvent, Coupon, Order } from "@/types";
import { api } from "./api";

/**
 * With the backend on, it creates the order, works out the price and opens the Paystack page.
 * Without it, no money moves and orders live in this browser tab.
 */
const key = (reference: string) => `convia-order-${reference}`;

function save(order: Order): Order {
  sessionStorage.setItem(key(order.reference), JSON.stringify(order));
  return order;
}

export type NewOrder = Omit<Order, "reference" | "purchasedAt" | "tickets" | "payAt"> & { tierId: string; coupon: Coupon | null };
/** Where to go next: Paystack's page for a real payment, or the ticket page. */
export type Placed = { reference: string; payAt: string | null; order?: Order };

export async function createOrder({ tierId, coupon, ...input }: NewOrder): Promise<Placed> {
  if (live) {
    const people = input.attendees.map(({ firstName, lastName, email, phone, gender, answers }) => ({ name: `${firstName} ${lastName}`.trim(), email, phone: phone || undefined, gender: gender || undefined, answers }));
    return api("orders", "POST", { event: input.eventSlug, ticketType: tierId, quantity: input.quantity, buyer: people[0], attendees: people, discount: coupon?.code });
  }
  const reference = `SAMPLE-${Date.now().toString(36).slice(-6).toUpperCase()}`;
  return { reference, payAt: null, order: save({ ...input, reference, purchasedAt: new Date().toISOString() }) };
}

export type OpenOrder = { order: Order; event: ConviaEvent };

/** Null when there is no such order. In sample mode only the tab that made it can open it. */
export async function getOrder(reference: string): Promise<OpenOrder | null> {
  if (live) return api(`orders/${encodeURIComponent(reference)}`);
  const saved = sessionStorage.getItem(key(reference));
  const order = saved && (JSON.parse(saved) as Order);
  const event = order && events.find((item) => item.slug === order.eventSlug);
  return order && event ? { order, event } : null;
}

/** Asks whether a pending payment has gone through. The sample always says yes. */
export async function checkPayment(open: OpenOrder): Promise<OpenOrder> {
  if (live) return (await getOrder(open.order.reference)) ?? open;
  return { ...open, order: save({ ...open.order, status: "paid" }) };
}

/** The sample knows one code, CONVIA10. */
export async function findCoupon(code: string, event: string, ticketType: string): Promise<Coupon> {
  if (live) return api("discounts", "POST", { event, ticketType, code });
  if (code.trim().toUpperCase() !== "CONVIA10") throw new Error("That code isn’t valid for this event.");
  return { code: "CONVIA10", percentOff: 10 };
}
