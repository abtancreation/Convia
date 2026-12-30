import { many, type Db, type Runner } from "./db";

export type Job = { id: number; kind: string; payload: Record<string, string>; attempts: number };
export type Handlers = Record<string, (payload: Record<string, string>) => Promise<void>>;

const TRIES = 12;

/** Adds work inside the caller's transaction, so it exists only if the change it belongs to does. */
export async function addJob(db: Runner, kind: string, key: string, payload: Record<string, string>, waitMinutes = 0): Promise<void> {
  await db.query("insert into jobs (kind, key, payload, run_at) values ($1, $2, $3, now() + make_interval(mins => $4)) on conflict (key) do nothing", [kind, `${kind}:${key}`, payload, waitMinutes]);
}

/** Does the work that is due. Several servers can run this at once without doing anything twice. */
export async function runJobs(db: Db, handlers: Handlers, limit = 20): Promise<{ done: number; failed: number }> {
  // Work nobody can do yet, such as email before a sender is connected, simply waits.
  const jobs = await many<Job>(
    db,
    `update jobs set locked_until = now() + interval '2 minutes', attempts = attempts + 1
     where id in (
       select id from jobs
       where done_at is null and failed_at is null and run_at <= now() and (locked_until is null or locked_until < now()) and kind = any($1)
       order by run_at limit $2 for update skip locked)
     returning id, kind, payload, attempts`,
    [Object.keys(handlers), limit],
  );
  let failed = 0;
  for (const job of jobs) {
    try {
      await handlers[job.kind](job.payload);
      await db.query("update jobs set done_at = now(), locked_until = null, error = null where id = $1", [job.id]);
    } catch (error) {
      failed += 1;
      // 15 s, 30 s, 1 min ... up to 6 hours apart, then it is left for a person to look at.
      await db.query(
        `update jobs set locked_until = null, error = $2, run_at = now() + least(interval '6 hours', interval '15 seconds' * power(2, attempts - 1)),
           failed_at = case when attempts >= $3 then now() end where id = $1`,
        [job.id, error instanceof Error ? error.message.slice(0, 500) : "unknown", TRIES],
      );
    }
  }
  return { done: jobs.length - failed, failed };
}
