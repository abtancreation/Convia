"use client";

import { Calendar, Clock, Location, Ticket } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { themes } from "@/components/TicketCard";
import { formatCardDate, formatCardTime } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
import { ticketPath } from "@/lib/ticketPath";
import type { ConviaEvent } from "@/types";

/** A row of tickets where the one under the pointer (or with focus) opens wide. */
export function ExpandingEvents({ events }: { events: ConviaEvent[] }) {
  const [active, setActive] = useState(0);
  return (
    <ul className="flex gap-[0.875rem]">
      {events.map((event, index) => (
        <li
          key={event.slug}
          onMouseEnter={() => setActive(index)}
          onFocus={() => setActive(index)}
          className="min-w-0 basis-0 transition-[flex-grow] duration-700 ease-out motion-reduce:transition-none"
          style={{ flexGrow: index === active ? 1.9 : 1 }}
        >
          <Card event={event} open={index === active} />
        </li>
      ))}
    </ul>
  );
}

function Card({ event, open }: { event: ConviaEvent; open: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const theme = themes[event.theme];
  const from = Math.min(...event.tiers.map((tier) => tier.price));

  /* Redraw the outline as the width changes. Until then the stretched mask stands in. */
  useEffect(() => {
    const card = ref.current;
    if (!card) return;
    const observer = new ResizeObserver(() => {
      if (!card.offsetWidth) return;
      card.style.mask = "none";
      card.style.clipPath = `path("${ticketPath(card.offsetWidth, card.offsetHeight)}")`;
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <article ref={ref} className={`ticket-mask @container flex h-[31.25rem] flex-col px-9 pt-11 pb-10 text-black ${theme.tint}`}>
      <div
        className={`relative shrink-0 overflow-hidden rounded-t-[1.375rem] transition-[height] duration-700 ease-out motion-reduce:transition-none ${open ? "h-[16.25rem] rounded-b-[0.875rem]" : "h-[11.75rem]"}`}
      >
        {event.poster && <Image src={event.poster} alt="" fill sizes="300px" className="object-cover" />}
        {event.banner && (
          <Image
            src={event.banner}
            alt=""
            fill
            sizes="460px"
            className={`object-cover transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`}
          />
        )}
      </div>
      <div className="mt-2 grid min-h-0 flex-1 content-between gap-x-4 gap-y-1 [grid-template-areas:'title'_'place'_'price'_'date'_'button'] @[23.125rem]:mt-4 @[23.125rem]:grid-cols-2 @[23.125rem]:[grid-template-areas:'title_price'_'title_date'_'place_button']">
        <h3 className="line-clamp-2 text-lg leading-[1.2] font-bold tracking-tight [grid-area:title] @[23.125rem]:line-clamp-3 @[23.125rem]:text-[1.375rem]">
          {event.title}
        </h3>
        <p className={`flex min-w-0 items-center gap-1 self-end text-xs [grid-area:place] ${theme.meta}`}>
          <Location size="0.875rem" className="shrink-0" />
          <span className="truncate">{event.venue}.</span>
        </p>
        <p className="flex items-center gap-1.5 [grid-area:price]">
          <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${theme.icon}`}>
            <Ticket size="0.9375rem" />
          </span>
          <span className="text-[1.375rem] leading-none font-extrabold whitespace-nowrap">
            {formatNaira(from)}
            {from > 0 && <span className={`text-[max(0.625rem,11px)] font-normal ${theme.meta}`}>/Starting Price</span>}
          </span>
        </p>
        <p className={`flex flex-wrap content-start gap-x-2 gap-y-0.5 text-xs [grid-area:date] ${theme.meta}`}>
          <span className="flex items-center gap-1">
            <Calendar size="0.875rem" />
            {formatCardDate(event.startsAt)}.
          </span>
          <span className="flex items-center gap-1">
            <Clock size="0.875rem" />
            {formatCardTime(event.startsAt)}
            {event.endLabel && ` - ${event.endLabel}`}
          </span>
        </p>
        <Link
          href={`/events/${event.slug}`}
          aria-label={`View details for ${event.title}`}
          className={`flex h-9 items-center justify-center self-end rounded-full text-xs font-medium transition hover:bg-brand-800 hover:text-white [grid-area:button] ${theme.button}`}
        >
          View Event Details
        </Link>
      </div>
    </article>
  );
}
