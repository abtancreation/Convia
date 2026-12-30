import { backend, reply } from "@/server/app";
import { qrText } from "@/server/codes";
import { many, one } from "@/server/db";
import { checkOrder } from "@/server/orders";

/** An order and, once paid, its tickets. The reference is long and random, so knowing it is the key. */
export const GET = (_: Request, { params }: RouteContext<"/api/orders/[reference]">) =>
  reply(async () => {
    const { db, pay, ticketSecret } = backend();
    const { reference } = await params;
    const status = await checkOrder(db, pay, reference);
    const order = await one<Record<string, unknown>>(
      db,
      `select o.reference, o.quantity, o.subtotal, o.discount, o.fees, o.total, o.checkout_url as "payAt", o.expires_at as "expiresAt", o.paid_at as "paidAt", e.slug as event, t.name as ticket
       from orders o join events e on e.id = o.event_id join ticket_types t on t.id = o.ticket_type_id where o.reference = $1`, [reference]);
    const tickets = await many<{ id: string; name: string; status: string }>(
      db, "select t.id, t.holder_name as name, t.status from tickets t join orders o on o.id = t.order_id where o.reference = $1 order by t.created_at, t.id", [reference]);
    return { ...order, status, tickets: tickets.map((ticket) => ({ ...ticket, qr: qrText(ticket.id, ticketSecret) })) };
  });
