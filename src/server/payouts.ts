import { transferFee } from "../lib/payouts";
import { newReference } from "./codes";
import { many, one, tx, type Db, type Runner, type Tx } from "./db";
import { addJob } from "./jobs";
import type { Paystack } from "./paystack";
import { Problem } from "./problem";

const SMALLEST = 1_000_00;
/** Time to cancel a withdrawal, or to notice one you didn't ask for, before the money leaves. */
export const COOLING_MINUTES = 60;

/** Only one request at a time may touch an event's money, so a balance can't be spent twice. */
export const lockMoney = (t: Tx, eventId: string) => t.query("select pg_advisory_xact_lock(hashtextextended($1, 7))", [eventId]);

export async function balance(db: Runner, eventId: string) {
  return (await one<{ available: number; sales: number; refunds: number; withdrawn: number }>(
    db,
    `select coalesce(sum(amount), 0)::bigint as available,
       coalesce(sum(amount) filter (where kind = 'sale'), 0)::bigint as sales,
       coalesce(-sum(amount) filter (where kind = 'refund'), 0)::bigint as refunds,
       coalesce(-sum(amount) filter (where kind in ('payout', 'payout_returned')), 0)::bigint as withdrawn
     from ledger where event_id = $1`, [eventId]))!;
}

export async function requestPayout(db: Db, input: { eventId: string; bankAccountId: string; amount: number; userId?: string; /** Minutes before the money leaves. */ wait?: number }): Promise<{ id: string; fee: number }> {
  const { eventId, bankAccountId, amount } = input;
  if (!Number.isSafeInteger(amount) || amount < SMALLEST) throw new Problem("The smallest withdrawal is ₦1,000.");
  const fee = transferFee(amount / 100) * 100;
  return tx(db, async (t) => {
    await lockMoney(t, eventId);
    // Ticket money stays until the event has happened, so it is there if buyers need refunds.
    const event = await one<{ over: boolean }>(t, "select ends_at <= now() as over from events where id = $1", [eventId]);
    if (!event?.over) throw new Problem("You can withdraw once your event has ended.", 409);
    const account = await one(
      t, "select 1 from bank_accounts b join events e on e.organization_id = b.organization_id where b.id = $1 and e.id = $2 and b.removed_at is null", [bankAccountId, eventId]);
    if (!account) throw new Problem("Choose one of your bank accounts.");
    const { available } = await balance(t, eventId);
    if (amount > available) throw new Problem(`You can withdraw up to ₦${Math.max(0, Math.floor(available / 100)).toLocaleString("en-NG")}.`, 409);
    const payout = await one<{ id: string }>(
      t, "insert into payouts (reference, event_id, bank_account_id, requested_by, amount, fee) values ($1, $2, $3, $4, $5, $6) returning id",
      [newReference("PAY"), eventId, bankAccountId, input.userId ?? null, amount, fee]);
    await t.query("insert into ledger (event_id, kind, amount, source_id) values ($1, 'payout', $2, $3)", [eventId, -amount, payout!.id]);
    await addJob(t, "payout.send", payout!.id, { payout: payout!.id }, input.wait ?? 0);
    await addJob(t, "email.payout", payout!.id, { payout: payout!.id });
    return { id: payout!.id, fee };
  });
}

async function putBack(t: Tx, payout: { id: string; event_id: string; amount: number }) {
  await t.query("insert into ledger (event_id, kind, amount, source_id) values ($1, 'payout_returned', $2, $3) on conflict on constraint once_per_source do nothing", [payout.event_id, payout.amount, payout.id]);
}

/** Possible only until the money has been handed to Paystack. */
export async function cancelPayout(db: Db, id: string): Promise<void> {
  await tx(db, async (t) => {
    const payout = await one<{ id: string; event_id: string; amount: number }>(t, "update payouts set status = 'cancelled', settled_at = now() where id = $1 and status = 'pending' returning id, event_id, amount", [id]);
    if (!payout) throw new Problem("This withdrawal is already on its way to your bank.", 409);
    await putBack(t, payout);
  });
}

export async function cancelWaitingPayouts(t: Tx, eventId: string) {
  const waiting = await many<{ id: string; event_id: string; amount: number }>(
    t, "update payouts set status = 'cancelled', reason = 'The event was cancelled', settled_at = now() where event_id = $1 and status = 'pending' returning id, event_id, amount", [eventId]);
  for (const payout of waiting) await putBack(t, payout);
}

export async function sendPayout(db: Db, pay: Paystack, id: string): Promise<void> {
  const payout = await one<{ reference: string; amount: number; fee: number; recipient_code: string; title: string }>(
    db,
    `update payouts p set status = 'sending' from bank_accounts b, events e
     where p.id = $1 and b.id = p.bank_account_id and e.id = p.event_id and p.status in ('pending', 'sending')
     returning p.reference, p.amount, p.fee, b.recipient_code, e.title`, [id]);
  if (!payout) return;
  // The reference is the same on every try, so Paystack can't send the money twice.
  await pay.transfer({ reference: payout.reference, amount: payout.amount - payout.fee, recipient: payout.recipient_code, reason: `Convia: ${payout.title}`.slice(0, 100) });
}

export async function payoutUpdated(db: Db, reference: string, result: "paid" | "failed", reason?: string): Promise<void> {
  await tx(db, async (t) => {
    const payout = await one<{ id: string; event_id: string; amount: number; status: string }>(t, "select id, event_id, amount, status from payouts where reference = $1 for update", [reference]);
    if (!payout || payout.status === "failed" || payout.status === "cancelled" || payout.status === result) return;
    await t.query("update payouts set status = $2, reason = $3, settled_at = now() where id = $1", [payout.id, result, reason ?? null]);
    if (result === "failed") await putBack(t, payout);
  });
}

/** For organizers who chose automatic payouts: sends what an ended event has left, at most once a day. */
export async function automaticPayouts(db: Db): Promise<number> {
  const due = await many<{ event: string; account: string; available: number }>(
    db,
    `select e.id as event, b.id as account, l.available from events e
     join organizations o on o.id = e.organization_id and o.payout_schedule = 'automatic'
     join lateral (select id from bank_accounts where organization_id = o.id and removed_at is null order by created_at limit 1) b on true
     join lateral (select coalesce(sum(amount), 0)::bigint as available from ledger where event_id = e.id) l on l.available >= $1
     where e.status = 'published' and e.ends_at < now() and not exists (select 1 from payouts p where p.event_id = e.id and p.created_at > now() - interval '1 day') limit 20`, [SMALLEST]);
  let sent = 0;
  for (const { event, account, available } of due) {
    // Whole naira only. Someone may have withdrawn by hand a moment ago, which is fine.
    await requestPayout(db, { eventId: event, bankAccountId: account, amount: Math.floor(available / 100) * 100, wait: COOLING_MINUTES }).then(() => { sent += 1; }, (error) => { if (!(error instanceof Problem)) throw error; });
  }
  return sent;
}
