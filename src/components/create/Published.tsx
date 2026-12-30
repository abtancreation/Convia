"use client";

import Image from "next/image";
import Link from "next/link";
import { PreviewNote } from "@/components/PreviewNote";
import { EventDetails } from "@/components/ticketing/EventDetails";
import { useAppSelector } from "@/hooks/store";
import type { ConviaEvent } from "@/types";

const pill = "flex h-12 shrink-0 items-center justify-center rounded-full px-6 text-base font-medium transition";

/** Waits for the saved event, and explains itself when there isn't one. */
function usePublished(): { event: ConviaEvent } | { fallback: React.ReactNode } {
  const { ready, published } = useAppSelector((state) => state.organizer);
  if (published) return { event: published };
  return {
    fallback: ready ? (
      <div className="flex flex-col items-center gap-6 py-32 text-center">
        <p className="text-2xl font-medium">You haven’t published an event here yet.</p>
        <Link href="/create" className={`${pill} bg-white text-brand`}>Create an Event</Link>
      </div>
    ) : (
      <div aria-busy="true" className="min-h-[60vh]" />
    ),
  };
}

export function PublishedScreen() {
  const state = usePublished();
  if (!("event" in state)) return state.fallback;
  return (
    <div className="mx-auto flex w-full max-w-[32.5rem] flex-col items-center pt-24 text-center lg:pt-[15rem]">
      <div aria-hidden className="h-[12.5rem] w-[12.4rem] overflow-hidden">
        <Image src="/landing/logo.svg" alt="" width={241} height={71} unoptimized className="h-full w-auto max-w-none" />
      </div>
      <h1 className="mt-6">
        <span className="sr-only">Event published!</span>
        <Image src="/titles/published.svg" alt="" width={317} height={40} unoptimized className="h-auto w-[19.8rem]" />
      </h1>
      <p className="mt-2 leading-tight font-medium">{state.event.title} is now live.</p>
      <p className="mt-2 leading-tight font-light">Your event is ready for attendees to discover and register.</p>
      <div className="mt-10 flex w-full flex-col gap-3 sm:flex-row sm:gap-4">
        <Link href="/workspace" className={`${pill} bg-white text-brand hover:bg-brand-50 sm:flex-1`}>Go to Workspace</Link>
        <Link href="/create/preview" className={`${pill} bg-brand text-white hover:bg-brand-800 sm:flex-1`}>View Event</Link>
      </div>
      <div className="mt-8"><PreviewNote>Preview: publishing isn’t connected yet, so only this browser tab can see your event.</PreviewNote></div>
    </div>
  );
}

export function PublishedPreview() {
  const state = usePublished();
  if (!("event" in state)) return state.fallback;
  return <EventDetails event={state.event} back={{ href: "/create/published", label: "Back" }} preview />;
}
