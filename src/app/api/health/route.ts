import { backend, reply } from "@/server/app";

export const dynamic = "force-dynamic";

let paystack = { at: 0, answer: "" };

/** Whether the database and Paystack answer. Paystack is asked at most twice a minute, however often this is opened. */
export const GET = () =>
  reply(async () => {
    const start = Date.now();
    const { db, pay } = backend();
    await db.query("select 1");
    const databaseMs = Date.now() - start;
    if (start - paystack.at > 30_000) paystack = { at: start, answer: await pay.check() };
    return { ok: paystack.answer === "ok", databaseMs, paystack: paystack.answer };
  });
