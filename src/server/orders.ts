import { z } from "zod";
import { orderLines } from "../lib/sales";
import type { Order, Registration } from "../types";
import { newReference, newTicketId, qrText } from "./codes";
import { many, one, tx, type Db, type Tx } from "./db";
import { getEvent } from "./events";
import { addJob } from "./jobs";
import type { Mailer } from "./mail";
import { calendarFile } from "../lib/calendar";
import { mailEvent } from "./cards";
import { announceSale } from "./messages";
import { ticketPdf } from "./ticketPdf";
import type { Payment, Paystack } from "./paystack";
import { Problem } from "./problem";
import { queueRefund } from "./refunds";

/** How long tickets are kept for someone while they pay. */
export const HOLD_MINUTES = 15;

const person = z.object({ name: z.string().trim().min(1).max(120), email: z.email().max(200).toLowerCase() });
const details = { phone: z.string().trim().max(30).optional(), gender: z.string().max(30).optional(), answers: z.record(z.string().max(200), z.string().trim().max(500)).optional() };
export const orderInput = z.object({
  event: z.string().min(1).max(200),
  ticketType: z.uuid(),
  quantity: z.int().min(1).max(10),
  buyer: person.extend({ phone: z.string().trim().max(30).optional() }),
  attendees: z.array(person.extend(details)).max(10).default([]),
  discount: z.string().trim().max(40).optional(),
});
export type OrderInput = z.input<typeof orderInput>;

type OrderRow = {
  id: string; reference: string; event_id: string; ticket_type_id: string; discount_id: string | null; quantity: number;
  buyer_name: string; buyer_email: string; attendees: Holder[]; subtotal: number; discount: number; total: number; status: string;
};

type Holder = { name: string; email: string; phone?: string; gender?: string; answers?: Record<string, string> };

/** Who each ticket is for, with only what the organizer asks. Tickets without their own person belong to the buyer. */
function holders(wanted: z.output<typeof orderInput>, ask: Registration | undefined): Holder[] {
  const each = ask?.detailsFrom === "each";
  if (each && wanted.quantity > 1 && wanted.attendees.length < wanted.quantity) throw new Problem("Add the details of each person.");
  const read = (given: Holder, full: boolean): Holder => {
    const { name, email } = given;
    if (!full || !ask) return { name, email };
    const missing = ask.questions.find((question) => !given.answers?.[question]);
    if (missing) throw new Problem(`Please answer “${missing}”. If you don’t see it, refresh the page.`);
    return {
      name, email,
      ...(ask.collectPhone && given.phone && { phone: given.phone }),
      ...(ask.collectGender && given.gender && { gender: given.gender }),
      ...(ask.questions.length > 0 && { answers: Object.fromEntries(ask.questions.map((question) => [question, given.answers![question]])) }),
    };
  };
  const buyer = read({ ...wanted.attendees[0], ...wanted.buyer }, true);
  if (ask?.collectPhone && !buyer.phone) throw new Problem("Add your phone number.");
  return Array.from({ length: wanted.quantity }, (_, i) => (i > 0 && wanted.attendees[i] ? read(wanted.attendees[i], each) : buyer));
}

/**
 * Keeps the tickets for the buyer, then opens a Paystack payment. The price always comes from the
 * database: nothing the browser says about money is used.
 */
export async function createOrder(db: Db, pay: Paystack, input: OrderInput, site: string): Promise<{ reference: string; status: string; total: number; payAt: string | null }> {
  const wanted = orderInput.parse(input);

  const order = await tx(db, async (t) => {
    const event = await one<{ id: string; status: string; sales_paused: boolean; ask?: Registration }>(t, "select id, status, sales_paused, details->'registration' as ask from events where slug = $1 for share", [wanted.event]);
    if (!event || event.status === "draft") throw new Problem("We can’t find that event.", 404);
    if (event.status === "cancelled") throw new Problem("This event was cancelled.", 409);
    if (event.sales_paused) throw new Problem("Ticket sales are paused.", 409);
    const attendees = holders(wanted, event.ask ?? undefined);

    // One statement checks and takes the tickets, so two buyers can never get the last one.
    const type = await one<{ price: number; per_person: number | null }>(
      t,
      `update ticket_types set held = held + $3
       where id = $1 and event_id = $2 and active and now() between sales_start and sales_end and held + sold + $3 <= total
       returning price, per_person`,
      [wanted.ticketType, event.id, wanted.quantity],
    );
    if (!type) throw new Problem(await whyNot(t, wanted.ticketType, event.id), 409);
    if (type.price === 0 && wanted.quantity > 1) throw new Problem("Free tickets are one per person.");
    // The row above is locked until we finish, so this count can't be raced either.
    const most = type.price === 0 ? 1 : type.per_person;
    if (most) {
      const had = await one<{ count: number }>(
        t,
        "select coalesce(sum(quantity), 0)::int as count from orders where event_id = $1 and buyer_email = $2 and ticket_type_id = $3 and (status = 'paid' or (status = 'pending' and expires_at > now()))",
        [event.id, wanted.buyer.email, wanted.ticketType],
      );
      if (had!.count + wanted.quantity > most) throw new Problem(`Each person can have ${most} of these tickets.`, 409);
    }

    let discount: { id: string; percent_off: number } | undefined;
    if (wanted.discount) {
      discount = await one(
        t,
        `update discounts set used = used + $4
         where event_id = $1 and code = upper($2) and ticket_type_id = $3 and now() between starts_at and ends_at and used + $4 <= quantity
         returning id, percent_off`,
        [event.id, wanted.discount, wanted.ticketType, wanted.quantity],
      );
      if (!discount) throw new Problem("That code isn’t valid for this ticket.");
    }

    // The same rule the checkout page shows, in naira, then stored in kobo.
    const lines = orderLines({ id: "", name: "", remaining: 0, price: type.price / 100 }, wanted.quantity, discount ? { code: "", percentOff: discount.percent_off } : null);
    const saved = await one<OrderRow>(
      t,
      `insert into orders (reference, event_id, ticket_type_id, discount_id, quantity, buyer_name, buyer_email, buyer_phone, attendees, subtotal, discount, fees, total, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now() + make_interval(mins => $14)) returning *`,
      [newReference("ORD"), event.id, wanted.ticketType, discount?.id ?? null, wanted.quantity, wanted.buyer.name, wanted.buyer.email, attendees[0].phone ?? null,
        JSON.stringify(attendees), lines.subtotal * 100, lines.discount * 100, lines.fees * 100, lines.total * 100, HOLD_MINUTES],
    );
    if (saved!.total === 0) await fulfil(t, saved!, null);
    return saved!;
  });
  if (order.total === 0) return { reference: order.reference, status: "paid", total: 0, payAt: null };

  // Outside the transaction, so a slow reply from Paystack never holds up other buyers.
  try {
    const { url } = await pay.startPayment({
      reference: order.reference, email: order.buyer_email, amount: order.total,
      returnTo: `${site}/tickets/${order.reference}`, metadata: { order: order.reference, event: wanted.event },
    });
    await db.query("update orders set checkout_url = $2 where id = $1", [order.id, url]);
    return { reference: order.reference, status: "pending", total: order.total, payAt: url };
  } catch (error) {
    console.error("Paystack could not start a payment:", error instanceof Error ? error.message : error);
    await release(db, order.id);
    throw new Problem("We couldn’t reach Paystack. Nothing was charged. Please try again.", 502);
  }
}

async function whyNot(t: Tx, type: string, event: string): Promise<string> {
  const row = await one<{ left: number; early: boolean; late: boolean; active: boolean }>(
    t, "select total - held - sold as left, now() < sales_start as early, now() > sales_end as late, active from ticket_types where id = $1 and event_id = $2", [type, event]);
  if (!row || !row.active) return "That ticket isn’t available.";
  if (row.early) return "Sales haven’t started yet.";
  if (row.late) return "Sales have ended.";
  return row.left > 0 ? `Only ${row.left} left.` : "These tickets are sold out.";
}

/**
 * Turns a confirmed payment into tickets. Safe to call any number of times and from several places
 * at once: the order row is locked, and only the first call does anything.
 */
export async function settleOrder(db: Db, payment: Payment): Promise<string> {
  return tx(db, async (t) => {
    const order = await one<OrderRow>(t, "select * from orders where reference = $1 for update", [payment.reference]);
    if (!order) return "unknown";
    if (order.status !== "pending" && order.status !== "expired") return order.status;
    if (payment.status !== "success") return order.status;
    if (payment.amount !== order.total || payment.currency !== "NGN") {
      if (order.status === "pending") await giveBack(t, order);
      await t.query("update orders set status = 'review', provider_id = $2 where id = $1", [order.id, payment.id]);
      return "review";
    }
    // Shared lock: the event can't be cancelled halfway through this.
    const event = await one<{ status: string }>(t, "select status from events where id = $1 for share", [order.event_id]);
    let room = order.status === "pending";
    if (!room && event!.status !== "cancelled") {
      // They paid after their time ran out. If tickets are left, they still get them.
      const again = await t.query("update ticket_types set held = held + $2 where id = $1 and held + sold + $2 <= total", [order.ticket_type_id, order.quantity]);
      room = again.rowCount === 1;
    }
    if (event!.status === "cancelled" || !room) {
      if (order.status === "pending") await giveBack(t, order);
      await t.query("update orders set status = 'refund_due', provider_id = $2, paid_at = now() where id = $1", [order.id, payment.id]);
      await queueRefund(t, { orderId: order.id, eventId: order.event_id, amount: order.total, reason: "Paid after the tickets were gone" });
      return "refund_due";
    }
    await fulfil(t, order, payment.id);
    return "paid";
  });
}

async function fulfil(t: Tx, order: OrderRow, provider: string | null) {
  await t.query("update ticket_types set held = held - $2, sold = sold + $2 where id = $1", [order.ticket_type_id, order.quantity]);
  await t.query("update orders set status = 'paid', provider_id = $2, paid_at = now() where id = $1", [order.id, provider]);
  // Share what was paid across the tickets in whole naira; the first ones carry any remainder.
  const net = (order.subtotal - order.discount) / 100;
  const share = Math.floor(net / order.quantity);
  const extra = net - share * order.quantity;
  for (const [i, { name, email, ...told }] of order.attendees.entries()) {
    await insertTicket(t, [order.event_id, order.id, order.ticket_type_id, name, email, (share + (i < extra ? 1 : 0)) * 100, told]);
  }
  if (net > 0) await t.query("insert into ledger (event_id, kind, amount, source_id) values ($1, 'sale', $2, $3)", [order.event_id, net * 100, order.id]);
  await addJob(t, "email.tickets", order.id, { order: order.id });
  await announceSale(t, order.event_id);
}

async function insertTicket(t: Tx, values: unknown[]) {
  for (;;) {
    const { rowCount } = await t.query("insert into tickets (id, event_id, order_id, ticket_type_id, holder_name, holder_email, paid, details) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing", [newTicketId(), ...values]);
    if (rowCount) return; // otherwise that ID exists already, about once in a few hundred million
  }
}

async function giveBack(t: Tx, order: Pick<OrderRow, "ticket_type_id" | "discount_id" | "quantity">) {
  await t.query("update ticket_types set held = held - $2 where id = $1", [order.ticket_type_id, order.quantity]);
  if (order.discount_id) await t.query("update discounts set used = used - $2 where id = $1", [order.discount_id, order.quantity]);
}

async function release(db: Db, id: string) {
  await tx(db, async (t) => {
    const order = await one<OrderRow>(t, "update orders set status = 'expired' where id = $1 and status = 'pending' returning *", [id]);
    if (order) await giveBack(t, order);
  });
}

/** Asks Paystack about one order and acts on the answer. Used by the return page and the clean-up. */
export async function checkOrder(db: Db, pay: Paystack, reference: string): Promise<string> {
  const order = await one<{ status: string }>(db, "select status from orders where reference = $1", [reference]);
  if (!order) throw new Problem("We can’t find that order.", 404);
  if (order.status !== "pending" && order.status !== "expired") return order.status;
  const payment = await pay.findPayment(reference);
  return payment ? settleOrder(db, payment) : order.status;
}

/** Puts tickets back on sale when nobody paid in time. Asks Paystack first, in case a message got lost. */
export async function releaseExpired(db: Db, pay: Paystack, limit = 50): Promise<number> {
  const late = await many<{ id: string; reference: string }>(db, "select id, reference from orders where status = 'pending' and expires_at < now() order by expires_at limit $1", [limit]);
  let released = 0;
  for (const { id, reference } of late) {
    try {
      if ((await checkOrder(db, pay, reference)) !== "pending") continue;
    } catch {
      continue; // Paystack is down: keep the tickets a little longer rather than sell them twice.
    }
    await release(db, id);
    released += 1;
  }
  return released;
}

const shown: Record<string, Order["status"]> = { pending: "pending", review: "pending", paid: "paid", expired: "failed", refund_due: "refunded", refunded: "refunded" };

/** An order the way the ticket page shows it, in naira, with its event. */
export async function showOrder(db: Db, reference: string, ticketSecret: string) {
  const row = await one<{ slug: string; link: string | null; tier: string; quantity: number; attendees: { name: string; email: string }[]; subtotal: number; discount: number; fees: number; total: number; status: string; checkout_url: string | null; waiting: boolean; created_at: Date; paid_at: Date | null }>(
    db,
    `select e.slug, e.details->>'link' as link, t.name as tier, o.quantity, o.attendees, o.subtotal, o.discount, o.fees, o.total, o.status, o.checkout_url, o.expires_at > now() as waiting, o.created_at, o.paid_at
     from orders o join events e on e.id = o.event_id join ticket_types t on t.id = o.ticket_type_id where o.reference = $1`, [reference]);
  if (!row) throw new Problem("We can’t find that order.", 404);
  const tickets = await many<{ id: string; holder_name: string; holder_email: string }>(
    db, "select t.id, t.holder_name, t.holder_email from tickets t join orders o on o.id = t.order_id where o.reference = $1 order by t.created_at, t.id", [reference]);
  const people = tickets.length ? tickets.map((ticket) => ({ name: ticket.holder_name, email: ticket.holder_email })) : row.attendees;
  const order: Order = {
    reference, eventSlug: row.slug, tierName: row.tier, quantity: row.quantity,
    // One name is kept whole; the pages print the two parts next to each other.
    attendees: people.map(({ name, email }) => ({ firstName: name, lastName: "", email, phone: "", gender: "" })),
    subtotal: row.subtotal / 100, discount: row.discount / 100, fees: row.fees / 100, total: row.total / 100,
    status: shown[row.status], purchasedAt: (row.paid_at ?? row.created_at).toISOString(),
    ...(row.status === "paid" && { tickets: tickets.map(({ id }) => ({ id, qr: qrText(id, ticketSecret) })) }),
    ...(row.status === "pending" && row.waiting && row.checkout_url && { payAt: row.checkout_url }),
  };
  const event = (await getEvent(db, row.slug))!;
  // The link to an online event is only for people who have a ticket.
  return { order, event: row.status === "paid" && row.link ? { ...event, link: row.link } : event };
}

/** What a code takes off, so checkout can show it. Taking the discount itself happens in createOrder. */
export async function checkDiscount(db: Db, input: unknown): Promise<{ code: string; percentOff: number }> {
  const { event, ticketType, code } = z.object({ event: z.string().max(200), ticketType: z.uuid(), code: z.string().trim().min(1).max(40) }).parse(input);
  const row = await one<{ code: string; percent_off: number; name: string; right: boolean; early: boolean; late: boolean; left: number }>(
    db,
    `select d.code, d.percent_off, t.name, d.ticket_type_id = $2 as right, now() < d.starts_at as early, now() > d.ends_at as late, d.quantity - d.used as left
     from discounts d join events e on e.id = d.event_id join ticket_types t on t.id = d.ticket_type_id where e.slug = $1 and d.code = upper($3)`, [event, ticketType, code]);
  if (!row) throw new Problem("That code isn’t valid for this event.");
  if (!row.right) throw new Problem(`That code is for ${row.name} tickets.`);
  if (row.early) throw new Problem("That code isn’t active yet.");
  if (row.late) throw new Problem("That code has ended.");
  if (row.left <= 0) throw new Problem("That code has been used up.");
  return { code: row.code, percentOff: row.percent_off };
}

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG")}`;

/** Sends the buyer their tickets as a PDF, with buttons that put the event in their calendar. */
export async function emailTickets(db: Db, mail: Mailer, orderId: string, { site, ticketSecret }: { site: string; ticketSecret: string }): Promise<void> {
  const order = await one<{ event_id: string; reference: string; quantity: number; total: number; buyer_name: string; buyer_email: string; tier: string }>(
    db, "select o.event_id, o.reference, o.quantity, o.total, o.buyer_name, o.buyer_email, t.name as tier from orders o join ticket_types t on t.id = o.ticket_type_id where o.id = $1 and o.status = 'paid'", [orderId]);
  if (!order) return;
  const { card, calendar, googleUrl, link } = await mailEvent(db, order.event_id, site);
  const single = order.quantity === 1;
  // The email has a link to the same PDF, so it still goes out if drawing one fails now.
  const pdf = await ticketPdf(db, order.reference, ticketSecret).catch((error) => { console.error("ticket pdf", error); return null; });
  await mail({
    to: order.buyer_email, subject: `Your ticket for ${card.title}`, title: single ? "Your ticket is ready" : "Your tickets are ready",
    lines: [`Hi ${order.buyer_name}, you’re going to ${card.title}. Your ${single ? "ticket is" : `${order.quantity} tickets are`} in the PDF.`, ...(link ? [`Join online here: ${link}`] : ["Show the QR code at the entrance, printed or on your phone."])],
    event: card,
    facts: [["Ticket", `${order.quantity} × ${order.tier}`], ["Total", order.total ? naira(order.total) : "Free"], ["Order", order.reference]],
    button: { label: single ? "Download my ticket (PDF)" : "Download my tickets (PDF)", url: `${site}/api/orders/${order.reference}/ticket.pdf` },
    more: [{ label: "Add to Google Calendar", url: googleUrl }, { label: "Add to Apple or Outlook calendar", url: `${site}/api/orders/${order.reference}/event.ics` }],
    note: `Keep this email private: anyone with your PDF can use your ${single ? "ticket" : "tickets"}.`,
    files: [...(pdf ? [{ name: `convia-${single ? "ticket" : "tickets"}.pdf`, type: "application/pdf", content: Buffer.from(pdf) }] : []), { name: "event.ics", type: "text/calendar", content: Buffer.from(calendarFile(calendar)) }],
  }, `tickets-${order.reference}`);
}

/** "Find my ticket": emails links for everything coming up that this address bought. */
export async function emailMyTickets(db: Db, mail: Mailer, input: unknown, site: string): Promise<void> {
  const { email } = z.object({ email: z.email().max(200).toLowerCase() }).parse(input);
  const orders = await many<{ reference: string; title: string }>(
    db, "select o.reference, e.title from orders o join events e on e.id = o.event_id where o.buyer_email = $1 and o.status = 'paid' and e.ends_at > now() order by e.starts_at limit 20", [email]);
  if (!orders.length) return;
  await mail({ to: email, subject: "Your Convia tickets", title: "Here are your tickets", lines: ["Tap an event to open its tickets."], more: orders.map((order) => ({ label: order.title, url: `${site}/tickets/${order.reference}` })), note: "Keep this email private: anyone with a link can use the ticket." });
}
