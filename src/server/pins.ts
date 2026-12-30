import { randomInt } from "node:crypto";
import { z } from "zod";
import { hashPassword, rightPassword } from "./accounts";
import { sha256 } from "./codes";
import { one, tx, type Db } from "./db";
import { addJob } from "./jobs";
import { limit } from "./limits";
import type { Mailer } from "./mail";
import { Problem } from "./problem";

const MINUTES = 15;
/** Wrong tries before the PIN stops working and has to be set again by email. */
const TRIES = 5;
type User = { id: string; name: string; email: string };

/** Emails a code. Only someone who can read the owner's email can create or change a PIN. */
export async function startPin(db: Db, mail: Mailer, user: User): Promise<void> {
  await limit(db, `pin:${user.id}`, 6, 60);
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await db.query(
    "insert into pin_checks (user_id, code_hash, expires_at) values ($1, $2, now() + make_interval(mins => $3)) on conflict (user_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0",
    [user.id, sha256(`pin${user.id}${code}`), MINUTES]);
  try {
    await mail({ to: user.email, subject: `${code} is your Convia code`, title: "Set your payout PIN", lines: [`Hi ${user.name}, type this code to set the PIN that protects your payouts.`], code, note: "If you didn’t ask for this, don’t share the code, and change your Convia password." });
  } catch {
    throw new Problem("We couldn’t send your code. Please try again.", 502);
  }
}

/** 1111, 1234 and 4321 are the first ones a thief would try. */
const easy = (pin: string) => /^(\d)\1+$/.test(pin) || "01234567890".includes(pin) || "09876543210".includes(pin);

export async function savePin(db: Db, user: User, input: unknown): Promise<void> {
  const { code, pin } = z.object({ code: z.string().max(10), pin: z.string().regex(/^\d{4}$/, "Use 4 digits for your PIN.") }).parse(input);
  if (easy(pin)) throw new Problem("That PIN is too easy to guess. Choose another one.");
  // Counting the try first means the code can't be guessed by asking many times at once.
  const check = await one<{ code_hash: Buffer; tries: number }>(db, "update pin_checks set tries = tries + 1 where user_id = $1 and expires_at > now() returning code_hash, tries", [user.id]);
  if (!check || check.tries > 6) throw new Problem("That code has expired. Ask for a new one.", 410);
  if (!check.code_hash.equals(sha256(`pin${user.id}${code.trim()}`))) throw new Problem("That code isn’t right. Check the email and try again.");
  const hash = await hashPassword(pin);
  await tx(db, async (t) => {
    const used = await one(t, "delete from pin_checks where user_id = $1 returning user_id", [user.id]);
    if (!used) return;
    await t.query("update users set payout_pin_hash = $2, payout_pin_tries = 0 where id = $1", [user.id, hash]);
    await addJob(t, "email.security", `pin:${user.id}:${Date.now()}`, { user: user.id, title: "Your payout PIN was set", text: "Your payout PIN was just set. You need it to withdraw money and to change your bank account." });
  });
}

/** Lets a money change through only with the right PIN. After five wrong ones it stops working. */
export async function needPin(db: Db, userId: string, pin: string | undefined): Promise<void> {
  const row = await one<{ hash: string | null; tries: number }>(db, "update users set payout_pin_tries = payout_pin_tries + 1 where id = $1 returning payout_pin_hash as hash, payout_pin_tries as tries", [userId]);
  if (!row?.hash) throw new Problem("Create your payout PIN first.", 403);
  if (row.tries > TRIES) throw new Problem("Your PIN is locked after too many tries. Tap “Forgot PIN” to set a new one.", 429);
  if (await rightPassword(pin ?? "", row.hash)) {
    await db.query("update users set payout_pin_tries = 0 where id = $1", [userId]);
    return;
  }
  const left = TRIES - row.tries;
  if (left === 0) await addJob(db, "email.security", `pin-locked:${userId}:${Date.now()}`, { user: userId, title: "Your payout PIN is locked", text: "Someone typed the wrong payout PIN five times, so it is locked. No money has moved. If this wasn’t you, change your password now." });
  throw new Problem(left ? `That PIN isn’t right. You have ${left} ${left === 1 ? "try" : "tries"} left.` : "Your PIN is locked after too many tries. Tap “Forgot PIN” to set a new one.", left ? 403 : 429);
}
