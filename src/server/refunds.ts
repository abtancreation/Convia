import { newReference } from "./codes";
import { many, one, tx, type Db, type Tx } from "./db";
import { addJob } from "./jobs";
import { cancelWaitingPayouts, lockMoney, lockOrganizer } from "./payouts";
import type { Paystack } from "./paystack";
import { Problem } from "./problem";

export async function queueRefund(t: Tx, { orderId, eventId, amount, reason }: { orderId: string; eventId: string; amount: number; reason: string }) {
  const refund = await one<{ id: string }>(
    t, "insert into refunds (reference, order_id, event_id, amount, reason) values ($1, $2, $3, $4, $5) on conflict (order_id) do nothing returning id", [newReference("RFD"), orderId, eventId, amount, reason]);
  if (refund) await addJob(t, "refund.send", refund.id, { refund: refund.id });
}

/**
 * Cancels an event: sales stop, every ticket stops working at the door, and each paid order gets a
 * refund. `withFees` decides whether buyers also get the service fee back. Paystack keeps its own
 * charge either way, so with fees returned Convia pays that charge itself.
 */
export async function cancelEvent(db: Db, eventId: string, reason: string, withFees: boolean): Promise<{ orders: number; amount: number }> {
  return tx(db, async (t) => {
    const event = await one(t, "update events set status = 'cancelled', cancelled_at = now(), cancel_reason = $2 where id = $1 and status = 'published' and ends_at > now() returning id", [eventId, reason]);
    if (!event) throw new Problem("This event has already ended or was cancelled.", 409);
    await lockOrganizer(t, eventId);
    await lockMoney(t, eventId);
    await cancelWaitingPayouts(t, eventId);
    await t.query("update entry_points set status = 'closed', changed_at = now() where event_id = $1", [eventId]);
    await t.query("update tickets set status = 'void', updated_at = now() where event_id = $1 and status = 'valid'", [eventId]);
    const orders = await many<{ id: string; net: number; fees: number }>(t, "select id, subtotal - discount as net, fees from orders where event_id = $1 and status = 'paid' order by id for update", [eventId]);
    let amount = 0;
    for (const order of orders) {
      await addJob(t, "email.cancelled", order.id, { order: order.id });
      if (order.net <= 0) continue;
      const back = order.net + (withFees ? order.fees : 0);
      amount += back;
      await queueRefund(t, { orderId: order.id, eventId, amount: back, reason });
      // Only the ticket price was ever the organizer's money.
      await t.query("insert into ledger (event_id, kind, amount, source_id) values ($1, 'refund', $2, $3)", [eventId, -order.net, order.id]);
    }
    return { orders: orders.length, amount };
  });
}

export async function sendRefund(db: Db, pay: Paystack, id: string): Promise<void> {
  const refund = await one<{ reference: string; amount: number; order: string }>(
    db,
    `update refunds r set status = 'sending' from orders o where r.id = $1 and o.id = r.order_id and r.status in ('pending', 'sending')
     returning r.reference, r.amount, o.reference as order`, [id]);
  if (!refund) return;
  const { id: provider } = await pay.refund({ payment: refund.order, amount: refund.amount, reference: refund.reference });
  await db.query("update refunds set provider_id = $2 where id = $1", [id, provider]);
}

/** What Paystack says about a refund, by its own reference or the order's. */
export async function refundUpdated(db: Db, references: string[], done: boolean): Promise<void> {
  await tx(db, async (t) => {
    const refund = await one<{ order_id: string }>(
      t,
      `update refunds r set status = $2, settled_at = now() from orders o
       where o.id = r.order_id and (r.reference = any($1) or o.reference = any($1)) and r.status <> 'done' returning r.order_id`,
      [references, done ? "done" : "failed"]);
    if (refund && done) await t.query("update orders set status = 'refunded' where id = $1", [refund.order_id]);
  });
}
