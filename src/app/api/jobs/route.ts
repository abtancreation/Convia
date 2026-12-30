import { backend, bearer, handlers, reply } from "@/server/app";
import { sha256 } from "@/server/codes";
import { runJobs } from "@/server/jobs";
import { releaseExpired } from "@/server/orders";
import { Problem } from "@/server/problem";
import { readMessages } from "@/server/webhooks";

/** Called every minute by a timer: catches up on messages, frees unpaid tickets, sends refunds and transfers. */
export const GET = (request: Request) =>
  reply(async () => {
    const app = backend();
    const secret = process.env.CRON_SECRET;
    if (!secret || !sha256(bearer(request)).equals(sha256(secret))) throw new Problem("Not allowed.", 401);
    // Old codes, links and counters have done their work.
    for (const sql of ["delete from attempts where resets_at < now()", "delete from signups where expires_at < now()", "delete from password_resets where expires_at < now()", "delete from sessions where expires_at < now()"]) await app.db.query(sql);
    const messages = await readMessages(app.db, app.pay, 100);
    const released = await releaseExpired(app.db, app.pay);
    return { messages, released, jobs: await runJobs(app.db, handlers(app), 50) };
  });
