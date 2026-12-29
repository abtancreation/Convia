import { Calendar, Clock, Location, Ticket } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { formatCardDate, formatCardTime } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
import type { CardTheme, ConviaEvent } from "@/types";

/* Colours per theme, as set on each card in the Figma file. */
export const themes: Record<CardTheme, { back: string; tint: string; meta: string; button: string; icon: string }> = {
  yellow: { back: "bg-[#ffcf01]", tint: "bg-[#fff8e0]", meta: "text-[#796317]", button: "bg-[#e7bc0c] text-black", icon: "bg-[#ffcf01] text-black" },
  orange: { back: "bg-[#ff6e00]", tint: "bg-[#fff6ef]", meta: "text-[#9f4910]", button: "bg-[#ff6f00] text-black", icon: "bg-[#ff6f00] text-white" },
  pink: { back: "bg-[#ff93f0]", tint: "bg-[#fff3fd]", meta: "text-[#6d4366]", button: "bg-[#d37bc7] text-black", icon: "bg-[#ff93f0] text-black" },
  lime: { back: "bg-[#aeec01]", tint: "bg-[#f4fcdc]", meta: "text-[#567119]", button: "bg-[#9fd60c] text-black", icon: "bg-[#aeec01] text-black" },
  purple: { back: "bg-[#774baa]", tint: "bg-brand-50", meta: "text-brand-950", button: "bg-brand text-white", icon: "bg-brand text-white" },
};

/** The ticket-shaped event card. Sizes follow the card's own width. */
export function TicketCard({ event, stacked = false }: { event: ConviaEvent; stacked?: boolean }) {
  const theme = themes[event.theme];
  const from = Math.min(...event.tiers.map((tier) => tier.price));
  return (
    <article className="@container relative w-full text-black">
      {stacked && <div aria-hidden className={`ticket-mask absolute inset-0 -translate-x-[5.8%] ${theme.back}`} />}
      <div className={`ticket-mask relative flex aspect-[321/500] flex-col px-[13.5cqw] pt-[15.8cqw] pb-[12cqw] ${theme.tint}`}>
        <div className="relative aspect-[234/190] w-full shrink-0 overflow-hidden rounded-t-[6.7cqw] bg-gradient-to-br from-brand to-yellow">
          {event.poster && <Image src={event.poster} alt="" fill sizes="280px" className="object-cover" />}
        </div>
        <h3 className="mt-[1.5cqw] line-clamp-2 text-[max(0.875rem,6.2cqw)] leading-[1.2] font-bold tracking-tight">{event.title}</h3>
        <p className={`mt-[3cqw] flex items-center gap-1 text-[max(0.6875rem,3.4cqw)] ${theme.meta}`}>
          <Location size="1.3em" className="shrink-0" />
          <span className="truncate">{event.venue}.</span>
        </p>
        <p className="mt-[3cqw] flex items-center gap-[2cqw]">
          <span className={`flex size-[7.8cqw] shrink-0 items-center justify-center rounded-full ${theme.icon}`}>
            <Ticket size="55%" />
          </span>
          <span className="text-[max(1.0625rem,6.9cqw)] leading-none font-extrabold">
            {formatNaira(from)}
            {from > 0 && <span className={`text-[max(0.5625rem,2.3cqw)] font-normal ${theme.meta}`}>/Starting Price</span>}
          </span>
        </p>
        <p className={`mt-[3cqw] flex flex-wrap gap-x-[2cqw] text-[max(0.6875rem,3.4cqw)] ${theme.meta}`}>
          <span className="flex items-center gap-1">
            <Calendar size="1.3em" />
            {formatCardDate(event.startsAt)}.
          </span>
          <span className="flex items-center gap-1">
            <Clock size="1.3em" />
            {formatCardTime(event.startsAt)}
            {event.endLabel && ` - ${event.endLabel}`}
          </span>
        </p>
        <Link
          href={`/events/${event.slug}`}
          aria-label={`View details for ${event.title}`}
          className={`mt-auto flex min-h-8 items-center justify-center rounded-full py-[3cqw] text-[max(0.6875rem,3.4cqw)] font-medium transition hover:bg-brand-800 hover:text-white ${theme.button}`}
        >
          View Event Details
        </Link>
      </div>
    </article>
  );
}
