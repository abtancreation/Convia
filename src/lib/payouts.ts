import { live } from "./live";
import type { BankAccount, Payout, PayoutStatus, WorkspaceEvent } from "../types";

const HOUR = 3_600_000;
/** The part of its ticket sales an event can withdraw before it has ended. The rest waits, for refunds. */
export const EARLY_SHARE = 0.5;
/** How long the design says a withdrawal takes. */
export const PAYOUT_HOURS = 24;

/**
 * What Paystack charges to send money to a Nigerian bank: ₦10, ₦25 or ₦50, plus ₦50 stamp
 * duty from ₦10,000 up (checked December 2026). The backend uses this too.
 */
export function transferFee(amount: number): number {
  const fee = amount <= 5000 ? 10 : amount <= 50000 ? 25 : 50;
  return fee + (amount >= 10000 ? 50 : 0);
}

const time = (iso: string) => new Date(iso).getTime();

/** The sample settles a pending payout by itself once its time is up. */
export function payoutStatus(payout: Payout, now: number): PayoutStatus {
  return !live && payout.status === "pending" && now >= time(payout.requestedAt) + PAYOUT_HOURS * HOUR ? "paid" : payout.status;
}

/** Hours and minutes until a payout should arrive: "23 h 58 m". */
export function timeLeft(payout: Payout, now: number): string {
  const minutes = Math.max(0, Math.ceil((time(payout.requestedAt) + PAYOUT_HOURS * HOUR - now) / 60_000));
  return `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
}

/** The organizer's money for one event. Buyers pay the Convia fee on top, so it isn't taken from sales. */
export function balance(work: WorkspaceEvent, now: number) {
  const sales = work.guests.reduce((sum, guest) => sum + guest.paid, 0);
  const refunds = work.cancelled ? sales : 0;
  const total = (status: PayoutStatus) => work.payouts.reduce((sum, payout) => (payoutStatus(payout, now) === status ? sum + payout.amount : sum), 0);
  const processing = total("pending");
  const paidOut = total("paid");
  const net = sales - refunds;
  const rest = net - processing - paidOut;
  return { sales, refunds, net, processing, paidOut, 
    // For real events the backend says how much, because it knows about every rule.
    available: work.money ? work.money.available : Math.max(0, rest),
    /** Earned, but not to be withdrawn yet. */
    later: work.money?.later ?? 0,
    /** Owed to Convia by the organizer's other events. */
    debt: work.money?.debt ?? 0,
    /** Already withdrawn, but needed for refunds. */ owed: Math.max(0, -rest) };
}

/** Why an amount can't be withdrawn, or null when it can. */
export function withdrawProblem(amount: number, available: number): string | null {
  if (!(amount > 0)) return "Add how much you want to withdraw.";
  if (amount > available) return `You can withdraw up to ₦${available.toLocaleString("en-NG")}.`;
  if (amount < 1000) return "The smallest withdrawal is ₦1,000.";
  return null;
}

/** The next number after the highest one used: "PAY-1025". */
export function nextPayoutId(payouts: Payout[]): string {
  const highest = payouts.reduce((top, payout) => Math.max(top, Number(payout.id.replace(/\D/g, "")) || 0), 1000);
  return `PAY-${highest + 1}`;
}

export const maskAccount = (account: BankAccount) => `${account.bank} •••• ${account.last4}`;

export const banks = ["Access Bank", "Ecobank", "FCMB", "Fidelity Bank", "First Bank", "GTBank", "Jaiz Bank", "Keystone Bank", "Kuda", "Moniepoint", "OPay", "PalmPay", "Polaris Bank", "Providus Bank", "Stanbic IBTC", "Sterling Bank", "TAJBank", "UBA", "Union Bank", "Unity Bank", "Wema Bank", "Zenith Bank"];
