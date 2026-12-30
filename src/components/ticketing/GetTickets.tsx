"use client";

import Link from "next/link";
import { useSaleState } from "@/hooks/useSaleState";
import { formatNaira } from "@/lib/money";
import { startingPrice } from "@/lib/sales";
import type { ConviaEvent } from "@/types";

const pill = "flex h-15 w-full items-center justify-center rounded-full px-6 text-lg font-medium md:text-xl";

/** The event page's main button. It changes when tickets are free, gone or no longer on sale. */
export function GetTickets({ event, preview = false }: { event: ConviaEvent; preview?: boolean }) {
  const state = useSaleState(event);
  const price = event.tiers.length ? startingPrice(event) : 0;

  if (event.sample) return <p className={`${pill} bg-white/10 text-white/60`}>Sample event, not on sale</p>;
  if (event.tiers.length === 0) return <p className={`${pill} bg-white/10 text-white/60`}>Tickets aren’t on sale right now</p>;
  if (state === "sold_out") {
    return (
      <div className="flex flex-col gap-4">
        <p className={`${pill} bg-white/10 text-white/60`}>Sold out</p>
        <Link href="/events" className="text-center font-medium hover:underline">Browse other events</Link>
      </div>
    );
  }
  if (state === "ended") {
    return (
      <div className="flex flex-col gap-4">
        <p className={`${pill} bg-white/10 text-white/60`}>Ticket sales have ended</p>
        <Link href="/find-ticket" className="text-center font-medium hover:underline">Find my ticket</Link>
      </div>
    );
  }
  const label = price === 0 ? "Register for free" : `Get Tickets Now • ${formatNaira(price)}`;
  if (preview) return <p className={`${pill} bg-yellow text-black`}>{label}</p>;
  return (
    <Link href={`/events/${event.slug}/checkout`} className={`${pill} bg-yellow text-black transition hover:brightness-95`}>
      {label}
    </Link>
  );
}
