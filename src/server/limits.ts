import { one, type Runner } from "./db";
import { Problem } from "./problem";

/**
 * Phones on one mobile network often share an address, so limits per address are generous
 * and the strict ones are per email or per account.
 * Counts one try and stops the person when there were too many. One statement, so it can't be raced.
 */
export async function limit(db: Runner, key: string, most: number, minutes: number): Promise<void> {
  const row = await one<{ count: number }>(
    db,
    `insert into attempts as a (key, count, resets_at) values ($1, 1, now() + make_interval(mins => $2))
     on conflict (key) do update set
       count = case when a.resets_at < now() then 1 else a.count + 1 end,
       resets_at = case when a.resets_at < now() then excluded.resets_at else a.resets_at end
     returning count`,
    [key, minutes]);
  if (row!.count > most) throw new Problem("That’s too many tries. Wait a few minutes and try again.", 429);
}
