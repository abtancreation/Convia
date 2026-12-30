import { randomInt } from "node:crypto";
import { z } from "zod";
import type { BankAccount, PayoutSchedule } from "../types";
import { sha256 } from "./codes";
import { many, one, tx, type Db, type Runner } from "./db";
import { addJob } from "./jobs";
import { limit } from "./limits";
import type { Mailer } from "./mail";
import type { Paystack } from "./paystack";
import { needPin } from "./pins";
import { Problem } from "./problem";

const MINUTES = 15;
let known: { at: number; banks: { code: string; name: string }[] } | undefined;

/** Paystack's own list, remembered for a few hours. */
export async function listBanks(pay: Paystack) {
  if (!known || Date.now() - known.at > 6 * 3_600_000) known = { at: Date.now(), banks: await pay.banks() };
  return known.banks;
}

/** Only owners and admins decide where money goes. */
async function moneyOwner(db: Db, userId: string, team?: string): Promise<string> {
  const row = await one<{ organization_id: string }>(db, "select organization_id from members where user_id = $1 and role in ('owner', 'admin') and ($2::uuid is null or organization_id = $2) order by role = 'owner' desc limit 1", [userId, team ?? null]);
  if (!row) throw new Problem("Only the owner or an admin can change where money is sent.", 403);
  return row.organization_id;
}

const input = z.object({ number: z.string().regex(/^\d{10}$/, "Check the account number. It has 10 digits."), bank: z.string().min(1).max(20), replaces: z.uuid().nullish(), team: z.uuid().optional(), pin: z.string().max(10).optional() });

/** Tells the owner that where their money goes has changed. */
const tell = (db: Runner, organization: string, key: string, text: string) => addJob(db, "email.money", key, { org: organization, text });

/** Asks the bank whose account it is, then emails a code. Nothing changes until the code comes back. */
export async function startAccount(db: Db, pay: Paystack, mail: Mailer, user: { id: string; name: string; email: string }, given: unknown): Promise<{ id: string; name: string }> {
  const { number, bank, replaces, team, pin } = input.parse(given);
  const organization = await moneyOwner(db, user.id, team);
  await needPin(db, user.id, pin);
  await limit(db, `bank:${user.id}`, 10, 60);
  const chosen = (await listBanks(pay)).find((item) => item.code === bank);
  if (!chosen) throw new Problem("Choose a bank from the list.");
  const last4 = number.slice(-4);
  const same = await one(db, "select 1 from bank_accounts where organization_id = $1 and bank_name = $2 and last4 = $3 and removed_at is null and id is distinct from $4", [organization, chosen.name, last4, replaces ?? null]);
  if (same) throw new Problem("You already added that account.", 409);
  const name = await pay.accountName({ number, bank });
  if (!name) throw new Problem("We couldn’t find that account. Check the number and the bank.");
  const recipient = await pay.saveAccount({ name, number, bank });
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const row = await one<{ id: string }>(
    db,
    `insert into bank_checks (user_id, organization_id, replaces, bank_name, account_name, last4, recipient_code, code_hash, expires_at)
     values ($1, $2, (select id from bank_accounts where id = $3 and organization_id = $2), $4, $5, $6, $7, $8, now() + make_interval(mins => $9)) returning id`,
    [user.id, organization, replaces ?? null, chosen.name, name, last4, recipient, sha256(`${user.id}${code}`), MINUTES]);
  try {
    await mail({ to: user.email, subject: `${code} is your Convia code`, title: "Confirm your bank account", lines: [`Hi ${user.name}, type this code to send your ticket money to ${chosen.name} •••• ${last4}, ${name}.`, "If you didn’t ask for this, don’t share the code, and change your Convia password."], code });
  } catch {
    throw new Problem("We couldn’t send your code. Please try again.", 502);
  }
  return { id: row!.id, name };
}

export async function confirmAccount(db: Db, userId: string, given: unknown): Promise<void> {
  const { id, code } = z.object({ id: z.uuid(), code: z.string().max(10) }).parse(given);
  // Counting the try first means the code can't be guessed by asking many times at once.
  const check = await one<{ organization_id: string; replaces: string | null; bank_name: string; account_name: string; last4: string; recipient_code: string; code_hash: Buffer; tries: number }>(
    db, "update bank_checks set tries = tries + 1 where id = $1 and user_id = $2 and expires_at > now() returning *", [id, userId]);
  if (!check || check.tries > 6) throw new Problem("That code has expired. Start again to get a new one.", 410);
  if (!check.code_hash.equals(sha256(`${userId}${code.trim()}`))) throw new Problem("That code isn’t right. Check the email and try again.");
  await tx(db, async (t) => {
    const used = await one(t, "delete from bank_checks where id = $1 returning id", [id]);
    if (!used) return;
    if (check.replaces) await t.query("update bank_accounts set removed_at = now() where id = $1", [check.replaces]);
    await t.query("insert into bank_accounts (organization_id, bank_name, account_name, last4, recipient_code) values ($1, $2, $3, $4, $5)", [check.organization_id, check.bank_name, check.account_name, check.last4, check.recipient_code]);
    await tell(t, check.organization_id, `bank:${id}`, `Your ticket money can now be sent to ${check.bank_name} •••• ${check.last4}, ${check.account_name}.`);
  });
}

export async function removeAccount(db: Db, userId: string, id: string, pin?: string): Promise<void> {
  const account = await one<{ organization_id: string; bank_name: string; last4: string }>(db, "select organization_id, bank_name, last4 from bank_accounts where id = $1 and removed_at is null", [z.uuid().parse(id)]);
  if (!account) return;
  const organization = await moneyOwner(db, userId, account.organization_id);
  await needPin(db, userId, pin);
  await db.query("update bank_accounts set removed_at = now() where id = $1 and organization_id = $2", [id, organization]);
  await tell(db, organization, `bank-removed:${id}`, `${account.bank_name} •••• ${account.last4} was removed from your payout accounts.`);
}

export async function setSchedule(db: Db, userId: string, schedule: unknown, team?: string, pin?: string): Promise<void> {
  const wanted = z.enum(["manual", "automatic"]).parse(schedule);
  const organization = await moneyOwner(db, userId, team);
  await needPin(db, userId, pin);
  const changed = await one(db, "update organizations set payout_schedule = $1 where id = $2 and payout_schedule <> $1 returning id", [wanted, organization]);
  if (changed) await tell(db, organization, `schedule:${organization}:${Date.now()}`, wanted === "automatic" ? "Payouts are now automatic. What is left goes to your first bank account after each event ends." : "Payouts are now manual. Money only leaves when you withdraw it.");
}

export async function moneySettings(db: Db, userId: string): Promise<{ accounts: BankAccount[]; schedule: PayoutSchedule }> {
  const [accounts, organization] = await Promise.all([
    many<{ id: string; organization_id: string; bank_name: string; last4: string; account_name: string }>(
      db, "select id, organization_id, bank_name, last4, account_name from bank_accounts where removed_at is null and organization_id in (select organization_id from members where user_id = $1 and role in ('owner', 'admin', 'finance')) order by created_at", [userId]),
    one<{ payout_schedule: PayoutSchedule }>(db, "select payout_schedule from organizations o join members m on m.organization_id = o.id where m.user_id = $1 order by m.role = 'owner' desc limit 1", [userId]),
  ]);
  return { accounts: accounts.map((row) => ({ id: row.id, bank: row.bank_name, last4: row.last4, name: row.account_name, team: row.organization_id })), schedule: organization?.payout_schedule ?? "manual" };
}
