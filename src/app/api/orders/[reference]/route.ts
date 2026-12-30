import { after } from "next/server";
import { backend, handlers, reply } from "@/server/app";
import { runJobs } from "@/server/jobs";
import { checkOrder, showOrder } from "@/server/orders";

/** An order and, once paid, its tickets. The reference is long and random, so knowing it is the key. */
export const GET = (_: Request, { params }: RouteContext<"/api/orders/[reference]">) =>
  reply(async () => {
    const app = backend();
    const { reference } = await params;
    if ((await checkOrder(app.db, app.pay, reference)) === "paid") after(() => runJobs(app.db, handlers(app)));
    return showOrder(app.db, reference, app.ticketSecret);
  });
