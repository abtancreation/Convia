import { randomBytes, randomInt, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { z } from "zod";
import type { Plan } from "../lib/plans";
import { newToken, sha256 } from "./codes";
import { one, tx, type Db, type Runner, type Tx } from "./db";
import type { GoogleUser } from "./google";
import { imageUrl, saveImage } from "./images";
import { limit } from "./limits";
import type { Mailer } from "./mail";
import { planSql } from "./plans";
import { Problem } from "./problem";

export const SESSION_DAYS = 30;
const SIGNUP_MINUTES = 30;
const RESET_MINUTES = 30;

const email = z.email("Check your email address.").max(200).toLowerCase();
const name = z.string().trim().min(1).max(60);
const password = z.string().min(8, "Use at least 8 characters.").max(200);

export type Account = { id: string; name: string; email: string; phone?: string; photo?: string; /** Signs in with Google only. */ passwordless?: true; /** Has set a payout PIN. */ pin?: true; /** The plan of the events they own. */ plan: Plan };

// About 60 ms and 32 MB for each guess, which makes a stolen list of passwords very slow to crack.
const cost: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const stretch = (text: string, salt: Buffer) =>
  new Promise<Buffer>((done, fail) => scrypt(text.normalize("NFKC"), salt, 32, cost, (error, key) => (error ? fail(error) : done(key))));

export async function hashPassword(text: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt.15.${salt.toString("base64url")}.${(await stretch(text, salt)).toString("base64url")}`;
}
export async function rightPassword(text: string, saved: string): Promise<boolean> {
  const [, , salt, key] = saved.split(".");
  const real = Buffer.from(key, "base64url");
  return timingSafeEqual(real, await stretch(text, Buffer.from(salt, "base64url")));
}

/**
 * Starts an account. Whether or not the address already has one, the answer looks the same, so this
 * can't be used to find out who is on Convia. The key it returns stays in the browser that asked.
 */
export async function signUp(db: Db, mail: Mailer, input: unknown, site: string, ip: string): Promise<{ key: string }> {
  const wanted = z.object({ name, email, password }).parse(input);
  await limit(db, `signup:ip:${ip}`, 200, 60);
  await limit(db, `signup:${wanted.email}`, 5, 60);
  const [hash, taken] = await Promise.all([hashPassword(wanted.password), one(db, "select 1 from users where email = $1", [wanted.email])]);
  const key = newToken();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await db.query(
    "insert into signups (key_hash, email, name, password_hash, code_hash, expires_at) values ($1, $2, $3, $4, $5, now() + make_interval(mins => $6))",
    [sha256(key), wanted.email, wanted.name, hash, taken ? null : sha256(key + code), SIGNUP_MINUTES]);
  try {
    await mail(
      taken
        ? { to: wanted.email, subject: "You already have a Convia account", lines: ["Someone tried to create a Convia account with this email, but you already have one.", "If that was you, just log in. If not, you can ignore this email."], button: { label: "Log in", url: `${site}/login` } }
        : { to: wanted.email, subject: `${code} is your Convia code`, title: "Welcome to Convia", lines: [`Hi ${wanted.name}, type this code to finish creating your account.`], code });
  } catch {
    throw new Problem("We couldn’t send your code. Please try again.", 502);
  }
  return { key };
}

/** Creates the account once the code is right, together with the organizer it belongs to. */
export async function verifySignUp(db: Db, key: string, typed: string): Promise<{ user: Account; session: string }> {
  // Counting the try first means 6 digits can't be guessed by asking many times at once.
  const row = await one<{ email: string; name: string; password_hash: string; code_hash: Buffer | null; tries: number }>(
    db, "update signups set tries = tries + 1 where key_hash = $1 and expires_at > now() returning email, name, password_hash, code_hash, tries", [sha256(key)]);
  if (!row) throw new Problem("That code has expired. Sign up again to get a new one.", 410);
  if (row.tries > 6) throw new Problem("That’s too many tries. Sign up again to get a new code.", 429);
  if (!row.code_hash || !timingSafeEqual(row.code_hash, sha256(key + typed.trim()))) throw new Problem("That code isn’t right. Check the email and try again.");
  const id = await tx(db, async (t) => {
    const made = await addUser(t, { ...row, hash: row.password_hash });
    if (!made) throw new Problem("You already have an account. Log in instead.", 409);
    return made;
  });
  return { user: (await getAccount(db, id))!, session: await openSession(db, id) };
}

/** Adds a person and the organizer they start with. Answers with nothing if the email is taken. */
async function addUser(t: Tx, { email, name, hash, googleId }: { email: string; name: string; hash?: string; googleId?: string }): Promise<string | undefined> {
  const user = await one<{ id: string }>(t, "insert into users (email, name, password_hash, google_id, email_verified_at) values ($1, $2, $3, $4, now()) on conflict do nothing returning id", [email, name, hash, googleId]);
  if (!user) return undefined;
  const org = await one<{ id: string }>(t, "insert into organizations (name) values ($1) returning id", [name]);
  await t.query("insert into members (organization_id, user_id, role) values ($1, $2, 'owner')", [org!.id, user.id]);
  await t.query("delete from signups where email = $1", [email]);
  return user.id;
}

/** Logs in with Google, or creates the account the first time. */
export async function logInWithGoogle(db: Db, given: GoogleUser): Promise<string> {
  const id = await tx(db, async (t) => {
    const known = await one<{ id: string }>(t, "select id from users where google_id = $1", [given.googleId]);
    if (known) return known.id;
    const made = await addUser(t, given);
    if (made) return made;
    // The address already has an account. Only join them when Google is sure who owns the address.
    const joined = given.sure && (await one<{ id: string }>(t, "update users set google_id = $2 where email = $1 and google_id is null returning id", [given.email, given.googleId]));
    if (!joined) throw new Problem("You already have an account with this email. Log in with your password.", 409);
    return joined.id;
  });
  return openSession(db, id);
}

async function openSession(db: Runner, userId: string): Promise<string> {
  const token = newToken();
  await db.query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))", [sha256(token), userId, SESSION_DAYS]);
  return token;
}

let nobody: Promise<string> | undefined;

export async function logIn(db: Db, input: unknown, ip: string): Promise<{ user: Account; session: string }> {
  const given = z.object({ email, password: z.string().max(200) }).parse(input);
  await limit(db, `login:ip:${ip}`, 300, 15);
  await limit(db, `login:${given.email}`, 10, 15);
  const user = await one<{ id: string; password_hash: string | null }>(db, "select id, password_hash from users where email = $1", [given.email]);
  // Does the same work when there is no such account, so the time taken gives nothing away.
  nobody ??= hashPassword(newToken());
  const right = await rightPassword(given.password, user?.password_hash ?? (await nobody));
  if (!user?.password_hash || !right) throw new Problem("That email and password don’t match.", 401);
  await db.query("delete from attempts where key = $1", [`login:${given.email}`]);
  return { user: (await getAccount(db, user.id))!, session: await openSession(db, user.id) };
}

export const logOut = (db: Runner, session: string) => db.query("delete from sessions where token_hash = $1", [sha256(session)]);

type Row = { id: string; name: string; email: string; phone: string | null; photo_id: string | null; passwordless: boolean; pin: boolean; plan: Plan | null };
const columns = `u.id, u.name, u.email, u.phone, u.photo_id, u.password_hash is null as passwordless, u.payout_pin_hash is not null as pin,
  (select ${planSql} from organizations o join members m on m.organization_id = o.id where m.user_id = u.id and m.role = 'owner' limit 1) as plan`;
const toAccount = (row: Row): Account => ({ id: row.id, name: row.name, email: row.email, ...(row.phone && { phone: row.phone }), ...(row.photo_id && { photo: imageUrl(row.photo_id) }), ...(row.passwordless && { passwordless: true }), ...(row.pin && { pin: true }), plan: row.plan ?? "free" });

async function getAccount(db: Runner, id: string): Promise<Account | null> {
  const row = await one<Row>(db, `select ${columns} from users u where u.id = $1`, [id]);
  return row ? toAccount(row) : null;
}

export async function whoIs(db: Runner, session: string | undefined): Promise<Account | null> {
  if (!session) return null;
  const row = await one<Row>(db, `select ${columns} from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`, [sha256(session)]);
  return row ? toAccount(row) : null;
}

/** Emails a link if there is an account. Says nothing either way. */
export async function askForReset(db: Db, mail: Mailer, input: unknown, site: string): Promise<void> {
  const given = z.object({ email }).parse(input);
  const user = await one<{ id: string; name: string }>(db, "select id, name from users where email = $1", [given.email]);
  if (!user) return;
  const key = newToken();
  await db.query("insert into password_resets (key_hash, user_id, expires_at) values ($1, $2, now() + make_interval(mins => $3))", [sha256(key), user.id, RESET_MINUTES]);
  await mail({
    to: given.email, subject: "Reset your Convia password",
    lines: [`Hi ${user.name}, use this link to set a new password. It works once, for ${RESET_MINUTES} minutes.`, "If you didn’t ask for this, ignore this email. Your password stays the same."],
    button: { label: "Set a new password", url: `${site}/reset-password?key=${key}` },
  });
}

export async function resetPassword(db: Db, input: unknown): Promise<void> {
  const given = z.object({ key: z.string().min(1).max(100), password }).parse(input);
  const hash = await hashPassword(given.password);
  await tx(db, async (t) => {
    const row = await one<{ user_id: string }>(t, "delete from password_resets where key_hash = $1 and expires_at > now() returning user_id", [sha256(given.key)]);
    if (!row) throw new Problem("This link has expired or was already used. Ask for a new one.", 410);
    await setPassword(t, row.user_id, hash);
  });
}

/** Also signs out every device and cancels other reset links, in case someone else had got in. */
async function setPassword(db: Runner, userId: string, hash: string) {
  await db.query("update users set password_hash = $2 where id = $1", [userId, hash]);
  await db.query("delete from sessions where user_id = $1", [userId]);
  await db.query("delete from password_resets where user_id = $1", [userId]);
}

const profile = z.object({
  name,
  phone: z.string().trim().regex(/^(\+?[\d ]{10,17})?$/, "Check your phone number.").optional(),
  /** A new picture as a data URL, null to remove it, or left out to keep it. */
  photo: z.string().max(3_000_000).nullable().optional(),
  password: z.object({ current: z.string().max(200), next: password }).optional(),
});

/** Returns a new session when the password changed, because the old ones stop working. */
export async function saveProfile(db: Db, userId: string, input: unknown): Promise<{ user: Account; session?: string }> {
  const wanted = profile.parse(input);
  let hash: string | undefined;
  if (wanted.password) {
    await limit(db, `password:${userId}`, 10, 15);
    const row = await one<{ password_hash: string | null }>(db, "select password_hash from users where id = $1", [userId]);
    if (!row?.password_hash) throw new Problem("You sign in with Google. To add a password, use Forgot Password on the log in page.", 409);
    if (!(await rightPassword(wanted.password.current, row.password_hash))) throw new Problem("Your current password isn’t right.", 403);
    hash = await hashPassword(wanted.password.next);
  }
  const session = await tx(db, async (t) => {
    await t.query("update users set name = $2, phone = $3 where id = $1", [userId, wanted.name, wanted.phone || null]);
    if (wanted.photo !== undefined) await t.query("update users set photo_id = $2 where id = $1", [userId, wanted.photo ? await saveImage(t, userId, wanted.photo) : null]);
    if (!hash) return undefined;
    await setPassword(t, userId, hash);
    return openSession(t, userId);
  });
  return { user: (await getAccount(db, userId))!, session };
}
