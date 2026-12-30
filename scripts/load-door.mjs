// Fills a TEST database with busy events and has every door scan at once, through the real server.
//   DATABASE_URL=... TICKET_SECRET=... node scripts/load-door.mjs http://localhost:3000
// EVENTS, GUESTS and DOORS change the size; PACE is scans per second at each door.
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";

const site = process.argv[2] ?? "http://localhost:3000";
const { EVENTS = 20, GUESTS = 2000, DOORS = 5, PACE = 4 } = process.env;
const [events, guests, doors, pace] = [EVENTS, GUESTS, DOORS, PACE].map(Number);
if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "") && process.env.ALLOW_REMOTE !== "yes") throw new Error("This fills the database with made-up guests, so it only runs on a local one.");
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
const sha = (text) => createHash("sha256").update(text).digest();
const qr = (id) => `${id}.${createHmac("sha256", process.env.TICKET_SECRET).update(`ticket:${id}`).digest("base64url").slice(0, 16)}`;
const run = randomBytes(3).toString("hex").toUpperCase();
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

console.log(`Preparing ${events} events with ${guests} guests and ${doors} doors each...`);
const phones = [];
const ids = [];
for (let e = 0; e < events; e++) {
  const one = async (sql, values) => (await db.query(sql, values)).rows[0].id;
  const org = await one("insert into organizations (name) values ('Load') returning id", []);
  const event = await one("insert into events (organization_id, slug, title, starts_at, ends_at, status) values ($1, $2, 'Load', now(), now() + interval '6 hours', 'published') returning id", [org, `load-${run}-${e}`]);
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
    if (tally.errors > 500) { console.log("Too many errors, stopping.", failures); process.exit(1); }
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
await db.end();
process.exit(right && tally.errors === 0 ? 0 : 1);
