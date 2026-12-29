import Link from "next/link";
import { formatEventDate } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
import type { ConviaEvent } from "@/types";

export function EventCard({ event }: { event: ConviaEvent }) {
  const from = Math.min(...event.tiers.map((tier) => tier.price));
  return (
    <Link href={`/events/${event.slug}`} className="flex flex-col gap-3 rounded-3xl bg-cream p-4 text-black">
      <div className="h-40 rounded-2xl bg-gradient-to-br from-brand to-yellow" />
      <h3 className="text-xl font-bold">{event.title}</h3>
      <p className="text-sm text-ink">{formatEventDate(event.startsAt)}</p>
      <p className="text-sm text-ink">{event.venue}</p>
      <span className="self-start rounded-full bg-black px-4 py-2 text-sm font-bold text-white">{formatNaira(from)}</span>
    </Link>
  );
}
