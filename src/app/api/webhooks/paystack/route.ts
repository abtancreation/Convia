import { after } from "next/server";
import { backend, handlers, reply } from "@/server/app";
import { runJobs } from "@/server/jobs";
import { isFromPaystack } from "@/server/paystack";
import { Problem } from "@/server/problem";
import { keepMessage, readMessages } from "@/server/webhooks";

/** Paystack reports here. We save the message, say thank you, and only then act on it. */
export const POST = (request: Request) =>
  reply(async () => {
    const raw = Buffer.from(await request.arrayBuffer());
    const app = backend();
    const keys = { webhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET, secretKey: process.env.PAYSTACK_SECRET_KEY?.trim() };
    if (!isFromPaystack(raw, request.headers, keys)) throw new Problem("That message isn’t from Paystack.", 401);
    await keepMessage(app.db, raw);
    after(async () => {
      await readMessages(app.db, app.pay);
      await runJobs(app.db, handlers(app));
    });
    return { received: true };
  });
