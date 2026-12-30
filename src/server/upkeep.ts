import { one, type Db } from "./db";
import { runJobs, type Handlers } from "./jobs";
import { queueReminders } from "./messages";
import { releaseExpired } from "./orders";
import { automaticPayouts } from "./payouts";
import type { Paystack } from "./paystack";
import { queuePlanWarnings } from "./plans";
import { readMessages } from "./webhooks";

/** Catches up on Paystack messages, frees unpaid tickets, sends refunds, transfers and emails. */
export async function runUpkeep(db: Db, pay: Paystack, handlers: Handlers) {
  // Old codes, links and counters have done their work.
  for (const sql of ["delete from attempts where resets_at < now()", "delete from signups where expires_at < now()", "delete from password_resets where expires_at < now()", "delete from sessions where expires_at < now()", "delete from bank_checks where expires_at < now()", "delete from pin_checks where expires_at < now()"]) await db.query(sql);
  const messages = await readMessages(db, pay, 100);
  const released = await releaseExpired(db, pay);
  const payouts = await automaticPayouts(db);
  const reminders = await queueReminders(db);
  const plans = await queuePlanWarnings(db);
  return { messages, released, payouts, reminders, plans, jobs: await runJobs(db, handlers, 50) };
}

/** True for one caller a minute, however many servers ask. */
export async function isDue(db: Db): Promise<boolean> {
  const row = await one(
    db,
    `insert into attempts as a (key, count, resets_at) values ('upkeep', 1, now() + interval '1 minute')
     on conflict (key) do update set resets_at = excluded.resets_at where a.resets_at < now() returning key`);
  return Boolean(row);
}
