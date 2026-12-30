import { z } from "zod";
import type { Role } from "../lib/access";
import { roleInfo } from "../lib/access";
import type { Team } from "../types";
import { newToken, sha256 } from "./codes";
import { many, one, tx, type Db } from "./db";
import { imageUrl } from "./images";
import { limit } from "./limits";
import type { Mailer } from "./mail";
import { needPlan, planOf } from "./plans";
import { Problem } from "./problem";

const DAYS = 7;
const MOST = 50;
type User = { id: string; name: string; email: string };

/** The team they run: their own unless they name one where they are an admin. */
async function bossOf(db: Db, userId: string, team?: string): Promise<{ id: string; name: string; role: Role }> {
  const row = await one<{ id: string; name: string; role: Role }>(
    db, "select o.id, o.name, m.role from members m join organizations o on o.id = m.organization_id where m.user_id = $1 and m.role in ('owner', 'admin') and ($2::uuid is null or o.id = $2) order by m.role = 'owner' desc limit 1", [userId, team ?? null]);
  if (!row) throw new Problem("Only the owner or an admin can manage this team.", 403);
  return row;
}

export async function readTeam(db: Db, userId: string, team?: string): Promise<Team> {
  const boss = await bossOf(db, userId, team ? z.uuid().parse(team) : undefined);
  const [members, invites, events, others] = await Promise.all([
    many<{ id: string; name: string; email: string; photo_id: string | null; role: Role; event_ids: string[] | null }>(
      db, "select u.id, u.name, u.email, u.photo_id, m.role, m.event_ids from members m join users u on u.id = m.user_id where m.organization_id = $1 order by m.role = 'owner' desc, lower(u.name)", [boss.id]),
    many<{ id: string; email: string; role: Role; event_ids: string[] | null }>(db, "select id, email, role, event_ids from team_invites where organization_id = $1 and expires_at > now() order by created_at desc", [boss.id]),
    many<{ id: string; title: string }>(db, "select id, title from events where organization_id = $1 and status = 'published' order by starts_at desc limit 100", [boss.id]),
    many<{ id: string; name: string; role: Role }>(db, "select o.id, o.name, m.role from members m join organizations o on o.id = m.organization_id where m.user_id = $1 and o.id <> $2 order by m.role = 'owner' desc, o.name", [userId, boss.id]),
  ]);
  return {
    id: boss.id, name: boss.name, role: boss.role, plan: await planOf(db, boss.id), events, others,
    members: members.map((row) => ({ id: row.id, name: row.name, email: row.email, role: row.role, events: row.event_ids, you: row.id === userId, ...(row.photo_id && { photo: imageUrl(row.photo_id) }) })),
    invites: invites.map((row) => ({ id: row.id, email: row.email, role: row.role, events: row.event_ids })),
  };
}

const access = { team: z.uuid(), role: z.enum(["admin", "manager", "finance", "door"]), events: z.array(z.uuid()).min(1, "Use at least one event, or choose all events.").max(100).nullable() };

/** An admin runs everything, so only the owner hands that out, and it is never for a few events only. */
async function checkAccess(db: Db, boss: { id: string; role: Role }, role: Role, events: string[] | null): Promise<string[] | null> {
  if (role === "admin" && boss.role !== "owner") throw new Problem("Only the owner can choose admins.", 403);
  if (role === "admin" || !events) return null;
  const own = await many(db, "select 1 from events where organization_id = $1 and id = any($2)", [boss.id, events]);
  if (own.length !== new Set(events).size) throw new Problem("Choose from your own events.");
  return [...new Set(events)];
}

/** Emails a link that works for a week, and only for the account with that email. Asking again replaces the old one. */
export async function invite(db: Db, mail: Mailer, user: User, input: unknown, site: string): Promise<{ link: string; emailed: boolean }> {
  const given = z.object({ ...access, email: z.email("Check the email address.").max(200).toLowerCase() }).parse(input);
  const boss = await bossOf(db, user.id, given.team);
  const plan = await planOf(db, boss.id);
  needPlan(plan, "team");
  if (given.events && given.role !== "admin") needPlan(plan, "teamByEvent");
  const events = await checkAccess(db, boss, given.role, given.events);
  await limit(db, `team:${boss.id}`, 40, 60);
  if (await one(db, "select 1 from members m join users u on u.id = m.user_id where m.organization_id = $1 and u.email = $2", [boss.id, given.email])) throw new Problem("They are already on your team.", 409);
  const size = await one<{ count: number }>(db, "select (select count(*) from members where organization_id = $1)::int + (select count(*) from team_invites where organization_id = $1 and email <> $2 and expires_at > now())::int as count", [boss.id, given.email]);
  if (size!.count >= MOST) throw new Problem(`A team can have up to ${MOST} people.`, 409);
  const key = newToken();
  await db.query(
    `insert into team_invites (organization_id, email, role, event_ids, key_hash, invited_by, expires_at) values ($1, $2, $3, $4, $5, $6, now() + make_interval(days => $7))
     on conflict (organization_id, email) do update set role = excluded.role, event_ids = excluded.event_ids, key_hash = excluded.key_hash, invited_by = excluded.invited_by, expires_at = excluded.expires_at, created_at = now()`,
    [boss.id, given.email, given.role, events, sha256(key), user.id, DAYS]);
  const link = `${site}/join?key=${key}`;
  // The link can also be sent by hand, so an email that fails doesn't undo the invite.
  const emailed = await mail({
    to: given.email, subject: `${user.name} invited you to their team on Convia`,
    lines: [`${user.name} (${user.email}) wants you to join ${boss.name}’s team as ${roleInfo[given.role].name}.`, `Open the link and log in, or create an account, with ${given.email}. It works for ${DAYS} days.`, "If you don’t know this person, ignore this email."],
    button: { label: "Join the team", url: link },
  }).then(() => true, (error) => { console.error("team invite email", error); return false; });
  return { link, emailed };
}

type Invite = { id: string; organization_id: string; name: string; email: string; role: Role; event_ids: string[] | null };
const findInvite = "select i.id, i.organization_id, o.name, i.email, i.role, i.event_ids from team_invites i join organizations o on o.id = i.organization_id where i.key_hash = $1 and i.expires_at > now()";
const gone = () => new Problem("This invite has expired or was taken back. Ask for a new one.", 410);

export async function readInvite(db: Db, key: string): Promise<{ team: string; email: string; role: Role }> {
  const row = await one<Invite>(db, findInvite, [sha256(key)]);
  if (!row) throw gone();
  return { team: row.name, email: row.email, role: row.role };
}

export async function acceptInvite(db: Db, user: User, key: string): Promise<void> {
  await tx(db, async (t) => {
    const row = await one<Invite>(t, `${findInvite} for update of i`, [sha256(key)]);
    if (!row) throw gone();
    if (row.email !== user.email) throw new Problem(`This invite is for ${row.email}. Log in with that email to accept it.`, 403);
    await t.query("insert into members (organization_id, user_id, role, event_ids) values ($1, $2, $3, $4) on conflict (organization_id, user_id) do nothing", [row.organization_id, user.id, row.role, row.event_ids]);
    await t.query("delete from team_invites where id = $1", [row.id]);
  });
}

export async function changeMember(db: Db, userId: string, input: unknown): Promise<void> {
  const given = z.object({ ...access, id: z.uuid() }).parse(input);
  const boss = await bossOf(db, userId, given.team);
  if (given.id === userId) throw new Problem("You can’t change your own access.");
  const events = await checkAccess(db, boss, given.role, given.events);
  // An admin can't change another admin, and nobody changes the owner.
  const saved = await one(db, `update members set role = $3, event_ids = $4 where organization_id = $1 and user_id = $2 and role <> 'owner' ${boss.role === "owner" ? "" : "and role <> 'admin'"} returning user_id`, [boss.id, given.id, given.role, events]);
  if (!saved) throw new Problem("You can’t change that person’s access.", 403);
}

/** Takes back an invite, removes a member, or leaves a team. It works from their very next click. */
export async function removeFromTeam(db: Db, userId: string, input: unknown): Promise<void> {
  const given = z.object({ team: z.uuid(), id: z.uuid().optional(), invite: z.uuid().optional() }).parse(input);
  if (!given.id && !given.invite) {
    const left = await one(db, "delete from members where organization_id = $1 and user_id = $2 and role <> 'owner' returning user_id", [given.team, userId]);
    if (!left) throw new Problem("You can’t leave your own team.");
    return;
  }
  const boss = await bossOf(db, userId, given.team);
  if (given.invite) {
    await db.query("delete from team_invites where id = $1 and organization_id = $2", [given.invite, boss.id]);
    return;
  }
  const removed = await one(db, `delete from members where organization_id = $1 and user_id = $2 and role <> 'owner' ${boss.role === "owner" ? "" : "and role <> 'admin'"} returning user_id`, [boss.id, given.id]);
  if (!removed) throw new Problem("You can’t remove that person.", 403);
}
