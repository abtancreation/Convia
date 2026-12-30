import type { Coupon, Order } from "@/types";

/**
 * Sample only: no money moves, and orders live in this browser tab. The real
 * version asks the backend to create the order and start a Paystack transaction.
 * Prices, fees and coupons must be worked out on the server, and the Paystack
 * secret key must never reach the browser.
 */
const key = (reference: string) => `convia-order-${reference}`;

function save(order: Order): Order {
  sessionStorage.setItem(key(order.reference), JSON.stringify(order));
  return order;
}

export async function createOrder(input: Omit<Order, "reference" | "purchasedAt">): Promise<Order> {
  const reference = `SAMPLE-${Date.now().toString(36).slice(-6).toUpperCase()}`;
  return save({ ...input, reference, purchasedAt: new Date().toISOString() });
}

export async function getOrder(reference: string): Promise<Order | null> {
  const saved = sessionStorage.getItem(key(reference));
  return saved ? (JSON.parse(saved) as Order) : null;
}

/** Asks whether a pending payment has gone through. The sample always says yes. */
export async function checkPayment(order: Order): Promise<Order> {
  return save({ ...order, status: "paid" });
}

/** The sample knows one code, CONVIA10. */
export async function findCoupon(code: string): Promise<Coupon> {
  if (code.trim().toUpperCase() !== "CONVIA10") throw new Error("That code isn’t valid for this event.");
  return { code: "CONVIA10", percentOff: 10 };
}
