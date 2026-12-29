import type { Order } from "@/types";

/**
 * Sample only: no money moves. The real version asks the backend to create the
 * order and start a Paystack transaction. Prices and totals must be worked out
 * on the server, and the Paystack secret key must never reach the browser.
 */
export async function createOrder(input: Omit<Order, "reference">): Promise<Order> {
  return { ...input, reference: `SAMPLE-${Date.now().toString(36).toUpperCase()}` };
}
