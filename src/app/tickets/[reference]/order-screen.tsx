"use client";

import { CalendarAdd, DocumentText } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { OrderBanner } from "@/components/checkout/OrderBanner";
import { OrderLinesList } from "@/components/checkout/OrderLinesList";
import { glassPill, panel, yellowPill } from "@/components/checkout/styles";
import { TopRow } from "@/components/ticketing/TopRow";
import { TicketStub } from "@/components/tickets/TicketStub";
import { useGuestList } from "@/hooks/useGuestList";
import { googleCalendar } from "@/lib/calendar";
import { live } from "@/lib/live";
import { checkPayment, getOrder, type OpenOrder as Loaded } from "@/services/orderService";


/** Everything that can follow a payment: the ticket, a payment still being checked, or one that failed. */
export function OrderScreen({ reference }: { reference: string }) {
  const [loaded, setLoaded] = useState<Loaded | null | "loading">("loading");
  const addToGuestList = useGuestList();

  useEffect(() => {
    let active = true;
    async function load() {
      const open = await getOrder(reference);
      if (active) setLoaded(open);
    }
    load().catch(() => active && setLoaded(null));
    return () => {
      active = false;
    };
  }, [reference]);

  // Real payments confirm themselves within seconds, so keep looking for two minutes.
  const waiting = live && loaded !== "loading" && loaded?.order.status === "pending";
  useEffect(() => {
    if (!waiting) return;
    let left = 30;
    const timer = setInterval(async () => {
      left -= 1;
      if (left <= 0) clearInterval(timer);
      const open = await getOrder(reference).catch(() => null);
      if (open && open.order.status !== "pending") setLoaded(open);
    }, 4000);
    return () => clearInterval(timer);
  }, [waiting, reference]);

  if (loaded === "loading") {
    return <div aria-busy="true" aria-label="Loading your order" className="mx-auto mt-10 h-[40rem] w-full max-w-[44.25rem] animate-pulse rounded-3xl bg-white/10" />;
  }
  if (!loaded) {
    return (
      <Message title="We can’t show this ticket here" text={live ? "Check the link, or have your tickets sent to your email." : "Tickets open on the device that bought them. You can have yours sent to your email instead."}>
        <Link href="/find-ticket" className={yellowPill}>Find my ticket</Link>
        <Link href="/events" className={glassPill}>Browse events</Link>
      </Message>
    );
  }

  const { order, event } = loaded;
  if (order.status === "paid") return <Tickets order={order} event={event} />;

  const summary = (
    <section aria-label="Order summary" className={panel}>
      <OrderLinesList title={event.title} tierName={order.tierName} quantity={order.quantity} lines={order} />
    </section>
  );
  const checkout = `/events/${event.slug}/checkout`;

  if (order.status === "failed") {
    return (
      <Message title="Payment didn’t go through" text={`If you were debited, contact us with order #${order.reference} before you pay again.`} details={summary}>
        <Link href={`${checkout}?step=payment`} className={yellowPill}>Try again</Link>
        <Link href={`${checkout}?step=details`} className={glassPill}>Back to order</Link>
      </Message>
    );
  }

  if (order.status === "refunded") {
    return (
      <Message title="This order was refunded" text={`Your money goes back to the card or account you paid with. That can take a few working days. Order #${order.reference}`} details={summary}>
        <Link href="/events" className={yellowPill}>Browse events</Link>
        <Link href="/contact" className={glassPill}>Contact support</Link>
      </Message>
    );
  }

  async function checkAgain() {
    try {
      const checked = await checkPayment({ order, event });
      if (!live && checked.order.status === "paid") addToGuestList(checked.order);
      if (live && checked.order.status === "pending") toast.info("Not confirmed yet. We’re still checking.");
      setLoaded(checked);
    } catch {
      toast.error("We couldn’t check your payment. Try again in a minute.");
    }
  }
  return (
    <Message title="Confirming your payment" text={order.payAt ? `If you’ve paid, this can take a minute. Please don’t pay twice. If you haven’t, you can still finish. Order #${order.reference}` : `This can take a minute. Please don’t pay again while we check. Order #${order.reference}`} details={summary}>
      <button type="button" className={`${yellowPill} cursor-pointer`} onClick={checkAgain}>Check again</button>
      {order.payAt && <a href={order.payAt} className={glassPill}>Finish paying</a>}
      <Link href="/contact" className={glassPill}>Contact support</Link>
    </Message>
  );
}

function Message({ title, text, details, children }: { title: string; text: string; details?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[33.6875rem] flex-col pt-16 lg:pt-20">
      <div aria-hidden className="mx-auto h-[6.5rem] w-[6.4rem] overflow-hidden">
        <Image src="/landing/logo.svg" alt="" width={241} height={71} unoptimized className="h-full w-auto max-w-none" />
      </div>
      <h1 className="mt-8 text-center text-[2rem] leading-tight font-bold text-balance md:text-[2.5rem] md:leading-tight">{title}</h1>
      <p className="mt-3 text-center font-light text-balance text-white/80">{text}</p>
      {details && <div className="mt-8">{details}</div>}
      <div className="mt-8 flex flex-col gap-3">{children}</div>
    </div>
  );
}

function Tickets({ order, event }: Loaded) {
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const picture = useRef<HTMLDivElement>(null);
  const next = (index + 1) % order.quantity;

  const files = `/api/orders/${order.reference}`;
  const startsAt = new Date(event.startsAt);
  const calendar = googleCalendar({
    id: event.slug, title: event.title, startsAt, endsAt: new Date(event.endsAt ?? startsAt.getTime() + 4 * 3_600_000), where: event.link && event.venue === "Online" ? event.link : event.venue,
    details: event.link ? `Join online: ${event.link}` : "Your ticket is in your email from Convia.",
  });

  async function download() {
    if (live) return void window.open(`${files}/ticket.pdf`, "_blank");
    if (!picture.current) return;
    setSaving(true);
    try {
      const { toPng } = await import("html-to-image");
      const options = { pixelRatio: 3 };
      // Safari leaves images out of the first drawing, so the second one is kept.
      await toPng(picture.current, options);
      const url = await toPng(picture.current, options);
      const link = document.createElement("a");
      link.href = url;
      link.download = `convia-ticket-${order.reference}-${index + 1}.png`;
      link.click();
    } catch {
      toast.error("We couldn’t save your ticket. Take a screenshot instead.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pt-6 lg:pt-[6.625rem]">
      <TopRow city={event.city} back={{ href: "/", label: "Homepage" }} />
      <div className="mx-auto mt-6 flex w-full max-w-[44.25rem] flex-col gap-5 lg:mt-10 lg:gap-10">
        <h1 className="sr-only">Your ticket for {event.title}</h1>
        <OrderBanner event={event} title="completed" />
        {!live && order.total > 0 && <p className="rounded-lg bg-yellow-tint px-4 py-3 text-center text-sm text-[#645116]">Sample ticket. No payment was taken, and it won’t work at a gate.</p>}
        <TicketStub
          event={event}
          order={order}
          index={index}
          action={
            <button type="button" disabled={saving} onClick={download} className="hidden h-11 cursor-pointer items-center gap-1 rounded-full bg-brand px-6 text-base text-white transition hover:bg-brand-800 disabled:opacity-60 lg:flex">
              <DocumentText size="1.25rem" /> {saving ? "Saving…" : "Download Ticket"}
            </button>
          }
        />
        {event.link && (
          <div className="flex flex-col gap-3 rounded-2xl bg-white/10 p-6 text-center">
            <p className="leading-tight font-light">Join online when it starts. Keep this link to yourself.</p>
            <a href={event.link} target="_blank" rel="noreferrer" className={yellowPill}>Join online</a>
          </div>
        )}
        <div className="flex flex-col gap-3">
          <button type="button" disabled={saving} onClick={download} className={`${yellowPill} cursor-pointer lg:hidden`}>{saving ? "Saving…" : "Download Ticket"}</button>
          <a href={calendar} target="_blank" rel="noreferrer" className={glassPill}><CalendarAdd size="1.25rem" className="mr-2" /> Add to Google Calendar</a>
          {live && <a href={`${files}/event.ics`} className="py-2 text-center text-sm font-light underline">Add to Apple or Outlook calendar</a>}
          {order.quantity > 1 && (
            <button type="button" onClick={() => setIndex(next)} className={`${glassPill} cursor-pointer`}>View ticket {next + 1} of {order.quantity}</button>
          )}
        </div>
      </div>

      {/* The picture that gets saved, kept off screen. */}
      <div aria-hidden inert className="fixed top-0 left-[-9999px]">
        <div ref={picture} className="flex w-[440px] flex-col items-center ticket-picture px-[24px] py-[56px] text-white">
          <div className="w-[392px]"><TicketStub event={event} order={order} index={index} download /></div>
          <p className="mt-[36px] text-[18px] leading-none font-bold">Your event. Your experience.</p>
          <p className="mt-[14px] text-[13px] leading-none font-light">Have your QR code ready at entry.</p>
        </div>
      </div>
    </div>
  );
}
