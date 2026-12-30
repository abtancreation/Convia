import { backend, reply } from "@/server/app";
import { createOrder } from "@/server/orders";

/** Starts an order. Answers with the Paystack page to send the buyer to, or null for a free ticket. */
export const POST = (request: Request) =>
  reply(async () => {
    const { db, pay, site } = backend();
    return createOrder(db, pay, await request.json(), site);
  });
