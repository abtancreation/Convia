import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, one, type Db } from "./db";
import { eventChanges, loadWorkspace } from "./events";
import { changeEvent, managedEvent } from "./manage";
import type { Mail } from "./mail";
import { acceptInvite, changeMember, invite, readInvite, readTeam, removeFromTeam } from "./team";

const url = process.env.TEST_DATABASE_URL;
const site = "https://convia.test";

describe.skipIf(!url)("a team", () => {
  let db: Db;
  beforeAll(() => { db = connect(url!, 10); });
  afterAll(() => db.end());

  async function person() {
    const user = (await one<{ id: string; name: string; email: string }>(db, "insert into users (email, name) values ($1, 'Ada') returning id, name, email", [`${randomUUID()}@example.com`]))!;
    const org = (await one<{ id: string }>(db, "insert into organizations (name, plan) values ('Ada Events', 'business') returning id"))!.id;
    await db.query("insert into members (organization_id, user_id, role) values ($1, $2, 'owner')", [org, user.id]);
    return { ...user, org };
  }
  async function event(org: string) {
    const slug = `team-${randomUUID()}`;
    const { id } = (await one<{ id: string }>(db, "insert into events (organization_id, slug, title, details, starts_at, ends_at, status) values ($1, $2, 'Party', '{\"categories\": []}', now() + interval '1 day', now() + interval '2 days', 'published') returning id", [org, slug]))!;
    const type = (await one<{ id: string }>(db, "insert into ticket_types (event_id, name, price, total, sold, sales_end) values ($1, 'Regular', 500000, 10, 1, now() + interval '1 day') returning id", [id]))!.id;
    const order = (await one<{ id: string }>(db, "insert into orders (reference, event_id, ticket_type_id, quantity, buyer_name, buyer_email, attendees, subtotal, fees, total, status, expires_at) values ($1, $2, $3, 1, 'Bola', 'bola@example.com', '[]', 500000, 0, 500000, 'paid', now()) returning id", [randomUUID(), id, type]))!.id;
    await db.query("insert into tickets (id, event_id, order_id, ticket_type_id, holder_name, holder_email, paid, details) values ($1, $2, $3, $4, 'Bola', 'bola@example.com', 500000, '{\"phone\": \"+234 1\"}')", [`CNV-${randomUUID().slice(0, 8)}`, id, order, type]);
    return { id, slug };
  }
  const nothing = async () => {};
  async function join(owner: Awaited<ReturnType<typeof person>>, role: string, events: string[] | null = null) {
    const user = await person();
    const { link } = await invite(db, nothing, owner, { team: owner.org, email: user.email, role, events }, site);
    await acceptInvite(db, user, link.split("key=")[1]);
    return user;
  }

  it("invites by email, for that email only, once", async () => {
    const [owner, friend, stranger] = [await person(), await person(), await person()];
    const sent: Mail[] = [];
    const ask = { team: owner.org, email: friend.email.toUpperCase(), role: "manager", events: null };
    const first = await invite(db, async (mail) => { sent.push(mail); }, owner, ask, site);
    const { link, emailed } = await invite(db, async () => { throw new Error("no"); }, owner, ask, site);
    expect([first.emailed, emailed, sent[0].to]).toEqual([true, false, friend.email]);
    const key = link.split("key=")[1];
    await expect(readInvite(db, first.link.split("key=")[1])).rejects.toThrow("expired"); // replaced by the second
    expect(await readInvite(db, key)).toMatchObject({ team: "Ada Events", role: "manager" });
    await expect(acceptInvite(db, stranger, key)).rejects.toMatchObject({ status: 403 });
    await acceptInvite(db, friend, key);
    await expect(acceptInvite(db, friend, key)).rejects.toThrow("expired");
    await expect(invite(db, nothing, owner, ask, site)).rejects.toThrow("already on your team");
    const team = await readTeam(db, owner.id);
    expect(team.members.map((m) => m.role)).toEqual(["owner", "manager"]);
    expect(team.invites).toEqual([]);
    expect((await readTeam(db, friend.id)).others).toMatchObject([{ id: owner.org, role: "manager" }]);
  });

  it("shows each role only its own part", async () => {
    const owner = await person();
    const { id } = await event(owner.org);
    const seen = async (role: string) => (await loadWorkspace(db, (await join(owner, role)).id))[0];
    const [admin, manager, finance, door] = [await seen("admin"), await seen("manager"), await seen("finance"), await seen("door")];
    expect(admin).toMatchObject({ role: "admin", money: { debt: 0 } });
    expect(admin.guests[0]).toMatchObject({ email: "bola@example.com", phone: "+234 1", paid: 5000 });
    expect(manager.money).toBeUndefined();
    expect(manager.guests[0].phone).toBe("+234 1");
    expect(finance.money).toBeDefined();
    expect(finance.guests[0]).toMatchObject({ name: "Bola", email: "", paid: 5000 });
    expect(door.guests[0]).toMatchObject({ name: "Bola", email: "", paid: 0 });
    for (const limited of [finance, door]) expect(JSON.stringify(limited)).not.toMatch(/bola@example|234 1/);
    expect(JSON.stringify((await eventChanges(db, id, undefined, "door")))).not.toMatch(/bola@example|234 1/);
  });

  it("can limit someone to chosen events", async () => {
    const owner = await person();
    const [a, b] = [await event(owner.org), await event(owner.org)];
    const door = await join(owner, "door", [a.id]);
    expect((await loadWorkspace(db, door.id)).map((work) => work.event.slug)).toEqual([a.slug]);
    await expect(managedEvent(db, door.id, b.slug)).rejects.toMatchObject({ status: 404 });
    await expect(changeEvent(db, door, a.slug, { do: "sales.set", paused: true, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 3_600_000).toISOString() })).rejects.toMatchObject({ status: 403 });
    const other = await event((await person()).org);
    await expect(changeMember(db, owner.id, { team: owner.org, id: door.id, role: "door", events: [other.id] })).rejects.toThrow("your own events");
    await changeMember(db, owner.id, { team: owner.org, id: door.id, role: "manager", events: null });
    expect(await loadWorkspace(db, door.id)).toHaveLength(2);
  });

  it("stops people giving themselves more, and removal works at once", async () => {
    const owner = await person();
    const { slug } = await event(owner.org);
    const [admin, admin2, manager] = [await join(owner, "admin"), await join(owner, "admin"), await join(owner, "manager")];
    const access = { team: owner.org, role: "admin", events: null };
    await expect(changeMember(db, manager.id, { ...access, id: manager.id })).rejects.toMatchObject({ status: 403 });
    await expect(invite(db, nothing, manager, { ...access, email: "x@example.com" }, site)).rejects.toMatchObject({ status: 403 });
    await expect(changeMember(db, admin.id, { ...access, id: manager.id })).rejects.toThrow("Only the owner");
    await expect(changeMember(db, admin.id, { ...access, role: "door", id: owner.id })).rejects.toMatchObject({ status: 403 });
    await expect(removeFromTeam(db, admin.id, { team: owner.org, id: owner.id })).rejects.toMatchObject({ status: 403 });
    await expect(removeFromTeam(db, admin.id, { team: owner.org, id: admin2.id })).rejects.toMatchObject({ status: 403 });
    await expect(removeFromTeam(db, manager.id, { team: owner.org, id: admin.id })).rejects.toMatchObject({ status: 403 });
    await expect(removeFromTeam(db, owner.id, { team: owner.org })).rejects.toThrow("can’t leave your own");
    await removeFromTeam(db, admin.id, { team: owner.org, id: manager.id });
    await expect(managedEvent(db, manager.id, slug)).rejects.toMatchObject({ status: 404 });
    await removeFromTeam(db, admin2.id, { team: owner.org });
    expect((await readTeam(db, owner.id)).members).toHaveLength(2);
  });
});
