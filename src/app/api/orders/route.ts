import { after } from "next/server";
import { backend, fromOurSite, handlers, ip, reply } from "@/server/app";
import { runJobs } from "@/server/jobs";
import { limit } from "@/server/limits";
import { createOrder } from "@/server/orders";

/** Starts an order. Answers with the Paystack page to send the buyer to, or null for a free ticket. */
export const POST = (request: Request) =>
  reply(async () => {
    fromOurSite(request);
    const app = backend();
    const input = await request.json();
    // Unpaid orders hold tickets for a while, so nobody may start them endlessly.
    await limit(app.db, `order:ip:${ip(request)}`, 600, 15);
    await limit(app.db, `order:${String(input?.buyer?.email).toLowerCase().slice(0, 200)}`, 12, 15);
    const order = await createOrder(app.db, app.pay, input, app.site);
    if (order.status === "paid") after(() => runJobs(app.db, handlers(app)));
    return order;
  });
