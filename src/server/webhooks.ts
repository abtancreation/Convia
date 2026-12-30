import { many, one, type Db } from "./db";
import { sha256 } from "./codes";
import { settleOrder } from "./orders";
import { payoutUpdated } from "./payouts";
import type { Paystack } from "./paystack";
import { settlePlan } from "./plans";
import { refundUpdated } from "./refunds";

/** Saves a message from Paystack so it can't be lost. False means we had it already. */
export async function keepMessage(db: Db, raw: Buffer): Promise<boolean> {
  const message = JSON.parse(raw.toString("utf8")) as { event?: string };
  const saved = await db.query("insert into payment_events (id, type, payload) values ($1, $2, $3) on conflict do nothing", [sha256(raw.toString("latin1")), String(message.event ?? "unknown"), message]);
  return saved.rowCount === 1;
}

type Message = { id: Buffer; type: string; payload: { data?: Record<string, unknown> } };

/** Acts on saved messages. One that fails stays in line and is tried again next time. */
export async function readMessages(db: Db, pay: Paystack, limit = 20): Promise<number> {
  const waiting = await many<{ id: Buffer }>(db, "select id from payment_events where done_at is null and attempts < 30 order by received_at limit $1", [limit]);
  let read = 0;
  for (const { id } of waiting) {
    const message = await one<Message>(db, "update payment_events set attempts = attempts + 1 where id = $1 and done_at is null returning id, type, payload", [id]);
    if (!message) continue;
    try {
      await act(db, pay, message);
      await db.query("update payment_events set done_at = now(), error = null where id = $1", [id]);
      read += 1;
    } catch (error) {
      await db.query("update payment_events set error = $2 where id = $1", [id, error instanceof Error ? error.message.slice(0, 500) : "unknown"]);
    }
  }
  return read;
}

async function act(db: Db, pay: Paystack, { type, payload }: Message) {
  const data = payload.data ?? {};
  const text = (key: string) => (typeof data[key] === "string" ? (data[key] as string) : "");
  switch (type) {
    case "charge.success": {
      // The message only tells us to look. What was paid comes from asking Paystack directly.
      const payment = await pay.findPayment(text("reference"));
      if (!payment) throw new Error("Paystack doesn’t know this payment yet.");
      await (payment.reference.startsWith("PLN-") ? settlePlan(db, payment) : settleOrder(db, payment));
      return;
    }
    case "transfer.success":
      return payoutUpdated(db, text("reference"), "paid");
    case "transfer.failed":
    case "transfer.reversed":
      return payoutUpdated(db, text("reference"), "failed", text("reason") || "Your bank didn’t accept the transfer.");
    case "refund.processed":
    case "refund.failed":
      return refundUpdated(db, [text("refund_reference"), text("reference"), text("transaction_reference")].filter(Boolean), type === "refund.processed");
  }
}
