import { one, type Db } from "./db";
import type { Mailer } from "./mail";

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG")}`;

/** Tells a buyer their event is off and what happens to their money. */
export async function emailCancelled(db: Db, mail: Mailer, orderId: string, site: string): Promise<void> {
  const order = await one<{ reference: string; buyer_name: string; buyer_email: string; title: string; cancel_reason: string; refund: number | null }>(
    db,
    `select o.reference, o.buyer_name, o.buyer_email, e.title, e.cancel_reason, r.amount as refund
     from orders o join events e on e.id = o.event_id left join refunds r on r.order_id = o.id where o.id = $1`, [orderId]);
  if (!order) return;
  await mail({
    to: order.buyer_email, subject: `${order.title} was cancelled`, title: "This event was cancelled",
    lines: [
      `Hi ${order.buyer_name}, we’re sorry: ${order.title} will no longer hold, and your ticket won’t work at the entrance.`,
      `The organizer’s reason: ${order.cancel_reason}`,
      ...(order.refund ? [`We’re sending ${naira(order.refund)} back to the card or account you paid with. Banks can take a few working days to show it.`] : []),
    ],
    button: { label: "View my order", url: `${site}/tickets/${order.reference}` },
  }, `cancelled-${order.reference}`);
}

/** Lets the owner know money is about to leave, in case it wasn't them. */
export async function emailPayout(db: Db, mail: Mailer, payoutId: string, site: string): Promise<void> {
  const payout = await one<{ reference: string; amount: number; fee: number; bank_name: string; last4: string; title: string; slug: string; email: string; name: string }>(
    db,
    `select p.reference, p.amount, p.fee, b.bank_name, b.last4, e.title, e.slug, u.email, u.name
     from payouts p join bank_accounts b on b.id = p.bank_account_id join events e on e.id = p.event_id
     join members m on m.organization_id = e.organization_id and m.role = 'owner' join users u on u.id = m.user_id
     where p.id = $1 and p.status = 'pending' limit 1`, [payoutId]);
  if (!payout) return;
  await mail({
    to: payout.email, subject: `Withdrawal of ${naira(payout.amount)} requested`, title: "Confirm it was you",
    lines: [`Hi ${payout.name}, a withdrawal from ${payout.title} was requested with your payout PIN. The money leaves in about an hour.`, "If this wasn’t you, cancel it now, then change your PIN and your password."],
    facts: [["Amount", naira(payout.amount)], ["Bank fee", naira(payout.fee)], ["You receive", naira(payout.amount - payout.fee)], ["To", `${payout.bank_name} •••• ${payout.last4}`], ["Reference", payout.reference]],
    button: { label: "See or cancel this withdrawal", url: `${site}/workspace/${payout.slug}/payouts` },
  }, `payout-${payout.reference}`);
}

/** Says how a withdrawal ended. */
export async function emailPayoutDone(db: Db, mail: Mailer, payoutId: string, site: string): Promise<void> {
  const payout = await one<{ reference: string; status: string; amount: number; fee: number; reason: string | null; bank_name: string; last4: string; title: string; slug: string; email: string; name: string }>(
    db,
    `select p.reference, p.status, p.amount, p.fee, p.reason, b.bank_name, b.last4, e.title, e.slug, u.email, u.name
     from payouts p join bank_accounts b on b.id = p.bank_account_id join events e on e.id = p.event_id
     join members m on m.organization_id = e.organization_id and m.role = 'owner' join users u on u.id = m.user_id
     where p.id = $1 and p.status in ('paid', 'failed') limit 1`, [payoutId]);
  if (!payout) return;
  const paid = payout.status === "paid";
  await mail({
    to: payout.email, subject: paid ? `${naira(payout.amount - payout.fee)} is in your bank` : "Your withdrawal didn’t go through",
    lines: paid
      ? [`Hi ${payout.name}, we sent ${naira(payout.amount - payout.fee)} from ${payout.title} to ${payout.bank_name} •••• ${payout.last4}.`]
      : [`Hi ${payout.name}, ${payout.bank_name} didn’t accept ${naira(payout.amount)} from ${payout.title}.${payout.reason ? ` The reason: ${payout.reason}` : ""}`, "The money is back in your balance. Check your bank account and try again."],
    facts: [["Amount", naira(payout.amount)], ["To", `${payout.bank_name} •••• ${payout.last4}`], ["Reference", payout.reference]],
    button: { label: "See my payouts", url: `${site}/workspace/${payout.slug}/payouts` },
  }, `payout-${payout.status}-${payout.reference}`);
}

/** Something about how someone gets in or pays out has changed. */
export async function emailSecurity(db: Db, mail: Mailer, { user: id, title, text }: Record<string, string>, site: string): Promise<void> {
  const user = await one<{ name: string; email: string }>(db, "select name, email from users where id = $1", [id]);
  if (user) await mail({ to: user.email, subject: title, lines: [`Hi ${user.name}. ${text}`], button: { label: "Open my profile", url: `${site}/workspace/profile` }, note: "If this wasn’t you, change your password and contact us straight away." });
}

/** Confirms a change to payout settings to the owner, whoever on the team made it. */
export async function emailMoney(db: Db, mail: Mailer, { org, text }: Record<string, string>, site: string): Promise<void> {
  const owner = await one<{ name: string; email: string }>(db, "select u.name, u.email from members m join users u on u.id = m.user_id where m.organization_id = $1 and m.role = 'owner' limit 1", [org]);
  if (owner) await mail({ to: owner.email, subject: "Your payout settings changed", lines: [`Hi ${owner.name}. ${text}`, "The change was confirmed with a payout PIN."], button: { label: "Open my workspace", url: `${site}/workspace` }, note: "If this wasn’t you or your team, change your password and contact us straight away." });
}
