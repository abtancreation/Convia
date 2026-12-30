// Runs the files in db/migrations that this database has not had yet: npm run db:migrate
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

// On Vercel this runs before each live build, and quietly does nothing until a database is connected.
if (process.argv.includes("--deploy") && (process.env.VERCEL_ENV !== "production" || !process.env.DATABASE_URL)) process.exit(0);

// Migrations need a direct connection, not the pooled one.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL first.");
  process.exit(1);
}
const folder = new URL("../db/migrations/", import.meta.url);
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("set statement_timeout = 0");
  await client.query("select pg_advisory_lock(7203401)");
  await client.query("create table if not exists migrations (name text primary key, run_at timestamptz not null default now())");
  const done = new Set((await client.query("select name from migrations")).rows.map((row) => row.name));
  for (const name of (await readdir(folder)).filter((file) => file.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await client.query("begin");
    try {
      await client.query(await readFile(new URL(name, folder), "utf8"));
      await client.query("insert into migrations (name) values ($1)", [name]);
      await client.query("commit");
      console.log("ran", name);
    } catch (error) {
      await client.query("rollback");
      throw new Error(`${name}: ${error.message}`);
    }
  }
} finally {
  await client.end();
}
