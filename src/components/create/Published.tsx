"use client";

import Image from "next/image";
import Link from "next/link";
import { PreviewNote } from "@/components/PreviewNote";
import { EventDetails } from "@/components/ticketing/EventDetails";
import { useAppSelector } from "@/hooks/store";
import { formatLongDate } from "@/lib/dates";

const pill = "flex h-12 shrink-0 items-center justify-center rounded-full px-6 text-base font-medium transition";

/** Shown while saved work loads, and when there is nothing to show. */
function Missing({ ready }: { ready: boolean }) {
  if (!ready) return <div aria-busy="true" className="min-h-[60vh]" />;
  return (
    <div className="flex flex-col items-center gap-6 py-32 text-center">
      <p className="text-2xl font-medium">We can’t find that event in this browser tab.</p>
      <Link href="/create" className={`${pill} bg-white text-brand`}>Create an Event</Link>
    </div>
  );
}

export function PublishedScreen() {
  const { ready, published } = useAppSelector((state) => state.organizer);
  if (!published) return <Missing ready={ready} />;
  return (
    <div className="mx-auto flex w-full max-w-[32.5rem] flex-col items-center pt-24 text-center lg:pt-[15rem]">
      <div aria-hidden className="h-[12.5rem] w-[12.4rem] overflow-hidden">
        <Image src="/landing/logo.svg" alt="" width={241} height={71} unoptimized className="h-full w-auto max-w-none" />
      </div>
      <h1 className="mt-6">
        <span className="sr-only">Event published!</span>
        <Image src="/titles/published.svg" alt="" width={317} height={40} unoptimized className="h-auto w-[19.8rem]" />
      </h1>
      <p className="mt-2 leading-tight font-medium">{published.title} is now live.</p>
      <p className="mt-2 leading-tight font-light">Your event is ready for attendees to discover and register.</p>
      <div className="mt-10 flex w-full flex-col gap-3 sm:flex-row sm:gap-4">
        <Link href={`/workspace/${published.slug}`} className={`${pill} bg-white text-brand hover:bg-brand-50 sm:flex-1`}>Go to Workspace</Link>
        <Link href={`/preview/${published.slug}`} className={`${pill} bg-brand text-white hover:bg-brand-800 sm:flex-1`}>View Event</Link>
      </div>
      <div className="mt-8"><PreviewNote>Preview: publishing isn’t connected yet, so only this browser tab can see your event.</PreviewNote></div>
    </div>
  );
}

/** The organizer's own event page, with the ticket prices and stock from their workspace. */
export function EventPreview({ slug }: { slug: string }) {
  const { ready, events } = useAppSelector((state) => state.workspace);
  const work = events.find((item) => item.event.slug === slug);
  if (!work) return <Missing ready={ready} />;
  if (work.cancelled) {
    return (
      <div className="mx-auto flex max-w-[33rem] flex-col items-center py-24 text-center">
        <h1 className="text-4xl leading-tight font-bold">This event was cancelled</h1>
        <p className="mt-4 text-lg font-light">{work.event.title} will no longer hold on {formatLongDate(work.event.startsAt)}. {work.cancelled.reason}</p>
        <p className="mt-3 font-light">If you bought a ticket, your refund goes back to the card or account you paid with.</p>
        <Link href="/events" className={`${pill} mt-8 w-full bg-white text-black`}>Browse other events</Link>
        <Link href="/find-ticket" className="mt-6 font-medium hover:underline">Find my ticket</Link>
      </div>
    );
  }
  const tiers = work.tickets
    .filter((ticket) => ticket.active && !work.salesPaused)
    .map((ticket) => ({ id: ticket.id, name: ticket.name, price: ticket.price, remaining: ticket.total - work.guests.filter((guest) => guest.ticketId === ticket.id).length }));
  return <EventDetails event={{ ...work.event, tiers }} back={{ href: `/workspace/${slug}`, label: "Workspace" }} preview />;
}
