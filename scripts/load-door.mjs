// Has many made-up doors scan at once, through the real server, and deletes the made-up events afterwards.
//   DATABASE_URL=... TICKET_SECRET=... node scripts/load-door.mjs http://localhost:3000
// EVENTS, GUESTS and DOORS change the size; PACE is scans per second at each door.
// On Vercel, a commit with "[speed test]" in its message runs a smaller one against the live site
// before it is replaced. The answer is in the build log, and a bad result doesn't stop the build.
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";

const deploy = process.argv.includes("--deploy");
if (deploy && (process.env.VERCEL_ENV !== "production" || !process.env.VERCEL_GIT_COMMIT_MESSAGE?.includes("[speed test]"))) process.exit(0);
const site = deploy ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : (process.argv[2] ?? "http://localhost:3000");
const { EVENTS = 20, GUESTS = deploy ? 1000 : 2000, DOORS = 5, PACE = 4 } = process.env;
const [events, guests, doors, pace] = [EVENTS, GUESTS, DOORS, PACE].map(Number);
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "";
if (!deploy && !/localhost|127\.0\.0\.1/.test(url)) throw new Error("This makes up guests, so it only runs on a local database.");
const db = new pg.Pool({ connectionString: url, max: 4 });

/** Deletes every made-up event, also ones left by a test that was cut short. Real events always have someone who owns them. */
async function clean() {
  const { rows } = await db.query("select e.id, o.id as org from events e join organizations o on o.id = e.organization_id where e.slug ~ '^load-[0-9A-F]{6}-[0-9]+$' and o.name = 'Load' and not exists (select 1 from members m where m.organization_id = o.id)");
  const events = rows.map((row) => row.id);
  if (!events.length) return 0;
  const client = await db.connect();
  try {
    await client.query("begin");
    // The history of scans can't be deleted. That guard is lifted for these rows only, and is back before anyone else can write.
    await client.query("alter table scans disable trigger scans_are_permanent");
    for (const table of ["scans", "undone_admissions", "admissions", "door_devices", "door_links", "entry_points", "tickets", "orders", "ticket_types"]) await client.query(`delete from ${table} where event_id = any($1)`, [events]);
    await client.query("alter table scans enable trigger scans_are_permanent");
    await client.query("delete from events where id = any($1)", [events]);
    await client.query("delete from organizations where id = any($1)", [rows.map((row) => row.org)]);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  return events.length;
}
let failed = false;
try {
await clean();
const sha = (text) => createHash("sha256").update(text).digest();
const qr = (id) => `${id}.${createHmac("sha256", process.env.TICKET_SECRET).update(`ticket:${id}`).digest("base64url").slice(0, 16)}`;
const run = randomBytes(3).toString("hex").toUpperCase();
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

console.log(`Preparing ${events} events with ${guests} guests and ${doors} doors each...`);
const details = { description: "Speed test", venue: "Nowhere", city: "Lagos", categories: ["Music"], theme: "purple" };
const phones = [];
const ids = [];
for (let e = 0; e < events; e++) {
  const one = async (sql, values) => (await db.query(sql, values)).rows[0].id;
  const org = await one("insert into organizations (name) values ('Load') returning id", []);
  const event = await one("insert into events (organization_id, slug, title, starts_at, ends_at, status, visibility, details) values ($1, $2, 'Load', now(), now() + interval '6 hours', 'published', 'private', $3) returning id", [org, `load-${run}-${e}`, details]);
  const type = await one("insert into ticket_types (event_id, name, price, total, sold, sales_end) values ($1, 'Regular', 500000, $2, $2, now()) returning id", [event, guests]);
  const order = await one("insert into orders (reference, event_id, ticket_type_id, quantity, buyer_name, buyer_email, attendees, subtotal, fees, total, status, expires_at) values ($1, $2, $3, 1, 'x', 'x@example.com', '[]', 0, 0, 0, 'paid', now()) returning id", [`LOAD-${run}-${e}`, event, type]);
  await db.query("insert into tickets (id, event_id, order_id, ticket_type_id, holder_name, holder_email, paid) select $4 || g, $1, $2, $3, 'Guest ' || g, 'x@example.com', 500000 from generate_series(1, $5::int) g", [event, order, type, `L${run}${e}-`, guests]);
  const queue = Array.from({ length: guests }, (_, g) => `L${run}${e}-${g + 1}`);
  for (let i = queue.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [queue[i], queue[k]] = [queue[k], queue[i]]; }
  ids.push(event);
  for (let d = 0; d < doors; d++) {
    const entry = await one("insert into entry_points (event_id, name) values ($1, $2) returning id", [event, `Door ${d + 1}`]);
    const token = randomUUID();
    await db.query("insert into door_devices (event_id, entry_point_id, label, token_hash) values ($1, $2, 'Load', $3)", [event, entry, sha(token)]);
    phones.push({ token, queue, waiting: [], answers: {}, since: undefined });
  }
}

const times = [];
const tally = { requests: 0, scans: 0, lost: 0, copies: 0, fakes: 0, errors: 0, admitted: 0, already_in: 0, not_found: 0 };
const failures = {};
const seen = [];

async function send(phone, batch) {
  const lose = Math.random() < 0.05; // the reply never reaches the phone, so it must ask again
  const start = performance.now();
  try {
    const response = await fetch(`${site}/api/door/sync`, { method: "POST", headers: { Authorization: `Bearer ${phone.token}`, "Content-Type": "application/json" }, body: JSON.stringify({ since: phone.since, scans: batch }), signal: AbortSignal.timeout(15000) });
    const reply = await response.json();
    times.push(performance.now() - start);
    tally.requests++;
    if (!response.ok) throw new Error(`${response.status} ${reply.error}`);
    if (lose) return void tally.lost++;
    const done = new Set(reply.results.map((r) => r.id));
    for (const r of reply.results) tally[r.result] = (tally[r.result] ?? 0) + 1;
    phone.waiting = phone.waiting.filter((scan) => !done.has(scan.id));
    phone.since = reply.at;
  } catch (error) {
    tally.errors++;
    failures[error.message] = (failures[error.message] ?? 0) + 1;
    if (tally.errors > 500) { throw new Error(`Too many errors: ${JSON.stringify(failures)}`); }
  }
}

async function work(phone, index) {
  await sleep(Math.random() * 1000);
  let offline = 0;
  while (phone.queue.length || phone.waiting.length) {
    // One second at the door: read a few tickets, then tell the server.
    for (let n = 0; n < pace; n++) {
      const roll = Math.random();
      if (roll < 0.02) { phone.waiting.push({ id: randomUUID(), code: `FAKE-${randomUUID().slice(0, 8)}.nope`, at: new Date().toISOString() }); tally.fakes++; }
      else if (roll < 0.12 && seen.length) { phone.waiting.push({ id: randomUUID(), code: seen[Math.floor(Math.random() * seen.length)], at: new Date().toISOString() }); tally.copies++; }
      else if (phone.queue.length) { const code = qr(phone.queue.pop()); phone.waiting.push({ id: randomUUID(), code, offline: offline > 0, at: new Date().toISOString() }); if (Math.random() < 0.2) seen.push(code); }
      tally.scans++;
    }
    // One phone in ten drops off the network for a while and comes back with everything it saved.
    if (index % 10 === 0 && !offline && Math.random() < 0.03) offline = 15;
    if (offline) offline--;
    const start = performance.now();
    if (!offline) await send(phone, phone.waiting.slice(0, 100));
    await sleep(Math.max(0, 1000 - (performance.now() - start)));
  }
}

console.log(`${phones.length} phones start scanning, about ${phones.length * pace} tickets a second...`);
const began = Date.now();
await Promise.all(phones.map(work));
const seconds = (Date.now() - began) / 1000;
times.sort((a, b) => a - b);
const at = (share) => `${Math.round(times[Math.floor(times.length * share)] ?? 0)} ms`;
const check = (await db.query("select count(*)::int as inside, count(distinct ticket_id)::int as people from admissions where event_id = any($1)", [ids])).rows[0];
const per = (await db.query("select count(*)::int as n from admissions where event_id = any($1) group by event_id", [ids])).rows.map((row) => row.n);
console.log({ seconds: Math.round(seconds), scansPerSecond: Math.round(tally.scans / seconds), requestsPerSecond: Math.round(tally.requests / seconds), typical: at(0.5), p95: at(0.95), p99: at(0.99), slowest: at(0.9999) });
console.log(tally, failures);
const right = check.inside === events * guests && check.people === events * guests && per.length === events && per.every((n) => n === guests);
console.log(right ? `PASS: all ${check.inside.toLocaleString()} people went in exactly once.` : `FAIL: ${JSON.stringify(check)}`);
failed = !right || tally.errors > 0;

// Then the page people open to buy, 25 at a time.
const pages = [];
let wrong = 0;
await Promise.all(Array.from({ length: 25 }, async (_, n) => {
  for (let i = 0; i < 8; i++) {
    const start = performance.now();
    const response = await fetch(`${site}/events/load-${run}-${n % events}`, { signal: AbortSignal.timeout(15000) });
    await response.text();
    pages.push(performance.now() - start);
    if (!response.ok) wrong++;
  }
}));
pages.sort((a, b) => a - b);
console.log("Event page:", { opened: pages.length, wrong, typical: `${Math.round(pages[100])} ms`, p95: `${Math.round(pages[190])} ms` });
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  console.log(`Deleted ${await clean()} made-up events.`);
  await db.end();
}
process.exit(failed && !deploy ? 1 : 0);
