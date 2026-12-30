import pg from "pg";

// Counts and kobo fit safely in a number: the largest safe one is about ₦90 trillion.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export type Db = pg.Pool;
export type Tx = pg.PoolClient;
type Runner = Pick<pg.Pool, "query">;
export type { Runner };

/** A small pool: each server instance needs few connections, and the hosted pooler shares them out. */
export const connect = (url: string, max = 5): Db => new pg.Pool({ connectionString: url, max, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000 });

const busy = new Set(["40001", "40P01"]); // the database asks us to try again

/** Runs everything or nothing, and tries again when two requests got in each other's way. */
export async function tx<T>(db: Db, work: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const client = await db.connect();
    try {
      await client.query("begin");
      const result = await work(client);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      if (attempt >= 4 || !busy.has((error as { code?: string }).code ?? "")) throw error;
    } finally {
      client.release();
    }
    await new Promise((done) => setTimeout(done, 20 * attempt + Math.random() * 30));
  }
}

export async function one<T>(db: Runner, sql: string, values: unknown[] = []): Promise<T | undefined> {
  return (await db.query(sql, values)).rows[0] as T | undefined;
}
export async function many<T>(db: Runner, sql: string, values: unknown[] = []): Promise<T[]> {
  return (await db.query(sql, values)).rows as T[];
}
