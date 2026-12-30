import Link from "next/link";
import { formatLongDate } from "@/lib/dates";
import type { ConviaEvent } from "@/types";

export function CancelledEvent({ event, reason = "" }: { event: ConviaEvent; reason?: string }) {
  return (
    <div className="mx-auto flex max-w-[33rem] flex-col items-center py-24 text-center">
      <h1 className="text-4xl leading-tight font-bold">This event was cancelled</h1>
      <p className="mt-4 text-lg font-light">{event.title} will no longer hold on {formatLongDate(event.startsAt)}. {reason}</p>
      <p className="mt-3 font-light">If you bought a ticket, your refund goes back to the card or account you paid with.</p>
      <Link href="/events" className="mt-8 flex h-12 w-full shrink-0 items-center justify-center rounded-full bg-white px-6 text-base font-medium text-black transition">Browse other events</Link>
      <Link href="/find-ticket" className="mt-6 font-medium hover:underline">Find my ticket</Link>
    </div>
  );
}
