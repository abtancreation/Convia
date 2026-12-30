"use client";

import { Calendar, Clock, Location, Ticket } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { themes } from "@/components/TicketCard";
import { formatCardDate, formatCardTime } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
import { ticketPath } from "@/lib/ticketPath";
import type { ConviaEvent } from "@/types";

/** The open ticket is this many times wider than a closed one. */
const OPEN = 1.9;
/** Between turns when nobody is pointing at the row. */
const TURN = 4200;

/**
 * A row of tickets where one is open wide. It takes turns by itself, slowly, as in the
 * Figma prototype; pointing at a ticket (or tabbing to it) opens that one straight away.
 */
export function ExpandingEvents({ events }: { events: ConviaEvent[] }) {
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  const count = events.length;

  // The widths a ticket will have when open and closed, so its details can be laid out before it moves.
  useEffect(() => {
    const list = row.current;
    if (!list) return;
    const observer = new ResizeObserver(() => {
      const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
      const closed = (list.clientWidth - gap * (count - 1)) / (count - 1 + (count > 1 ? OPEN : 1));
      list.style.setProperty("--closed", `${closed}px`);
      list.style.setProperty("--open", `${count > 1 ? closed * OPEN : closed}px`);
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    const list = row.current;
    if (!list || held || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearInterval(timer);
        if (entry.isIntersecting) timer = window.setInterval(() => setActive((now) => (now + 1) % count), TURN);
      },
      { threshold: 0.6 },
    );
    observer.observe(list);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, [held, count]);

  return (
    <ul
      ref={row}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="flex gap-[0.875rem]"
      // Quick when someone asks for it, unhurried when it turns by itself.
      style={{ "--pace": held ? "900ms" : "1800ms" } as CSSProperties}
    >
      {events.map((event, index) => (
        <li
          key={event.slug}
          onMouseEnter={() => setActive(index)}
          onFocus={() => setActive(index)}
          className="min-w-0 basis-0 transition-[flex-grow] duration-(--pace) ease-[cubic-bezier(0.22,0.8,0.24,1)] motion-reduce:transition-none"
          style={{ flexGrow: index === active ? OPEN : 1 }}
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

  const place = (
    <p className={`flex min-w-0 items-center gap-1 text-xs ${theme.meta}`}>
      <Location size="0.875rem" className="shrink-0" />
      <span className="truncate">{event.venue}.</span>
    </p>
  );
  const price = (
    <p className="flex items-center gap-1.5">
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${theme.icon}`}>
        <Ticket size="0.9375rem" />
      </span>
      <span className="text-[1.375rem] leading-none font-extrabold whitespace-nowrap">{formatNaira(from)}</span>
      {from > 0 && <span className={`w-min self-end text-[max(0.625rem,10px)] leading-none font-normal ${theme.meta}`}>/Starting Price</span>}
    </p>
  );
  const date = (
    <p className={`flex flex-wrap gap-x-2 gap-y-0.5 text-xs ${theme.meta}`}>
      <span className="flex items-center gap-1 whitespace-nowrap"><Calendar size="0.875rem" />{formatCardDate(event.startsAt)}.</span>
      <span className="flex items-center gap-1 whitespace-nowrap"><Clock size="0.875rem" />{formatCardTime(event.startsAt)}{event.endLabel && ` - ${event.endLabel}`}</span>
    </p>
  );

  return (
    <article ref={ref} className={`ticket-mask relative h-[31.25rem] overflow-hidden text-black ${theme.tint}`}>
      <div className={`absolute inset-x-9 top-11 overflow-hidden rounded-t-[1.375rem] transition-[height,border-radius] duration-(--pace) ease-[cubic-bezier(0.22,0.8,0.24,1)] motion-reduce:transition-none ${open ? "h-[16.25rem] rounded-b-[0.875rem]" : "h-[11.75rem] rounded-b-none"}`}>
        {event.poster && <Image src={event.poster} alt="" fill sizes="300px" className={`object-cover transition-transform duration-[1800ms] ease-out ${open && !event.banner ? "scale-105" : "scale-100"}`} />}
        {event.banner && (
          <Image src={event.banner} alt="" fill sizes="460px" className={`object-cover transition-[opacity,transform] duration-700 ease-out ${open ? "scale-100 opacity-100" : "scale-110 opacity-0"}`} />
        )}
      </div>

      {/* The same details twice, each laid out for one width, so nothing jumps while the ticket opens. */}
      <div className="absolute top-[15.25rem] bottom-[5.25rem] left-9 flex w-[calc(var(--closed,16rem)-4.5rem)] flex-col justify-between py-1">
        {[<h3 key="title" className="line-clamp-2 text-lg leading-[1.2] font-bold tracking-tight">{event.title}</h3>, place, price, date].map((line, i) => (
          <Line key={i} shown={!open} order={i}>{line}</Line>
        ))}
      </div>
      <div aria-hidden className="absolute inset-y-0 left-9 w-[calc(var(--open,30rem)-4.5rem)]">
        <div className="absolute top-[20.25rem] bottom-10 left-0 flex w-[calc(50%-0.5rem)] flex-col justify-between">
          <Line shown={open} order={1}><p className="line-clamp-3 text-[1.375rem] leading-[1.2] font-bold tracking-tight">{event.title}</p></Line>
          <Line shown={open} order={2}>{place}</Line>
        </div>
        <div className="absolute top-[20.25rem] right-0 flex w-[calc(50%-0.5rem)] flex-col gap-2.5">
          <Line shown={open} order={2}>{price}</Line>
          <Line shown={open} order={3}>{date}</Line>
        </div>
      </div>
      <Link
        href={`/events/${event.slug}`}
        aria-label={`View details for ${event.title}`}
        className={`absolute right-9 bottom-10 flex h-9 items-center justify-center rounded-full text-xs font-medium whitespace-nowrap transition-[left,background-color,color] duration-[var(--pace),300ms,300ms] ease-[cubic-bezier(0.22,0.8,0.24,1)] hover:bg-brand-800 hover:text-white motion-reduce:transition-none ${open ? "left-[calc(50%+0.5rem)]" : "left-9"} ${theme.button}`}
      >
        View Event Details
      </Link>
    </article>
  );
}

/** Slides up into place one after another when it appears, and leaves quickly. */
function Line({ shown, order, children }: { shown: boolean; order: number; children: ReactNode }) {
  return (
    <div
      className={`min-w-0 transition-[opacity,translate] ease-out motion-reduce:transition-none ${shown ? "translate-y-0 opacity-100 duration-500" : "translate-y-3 opacity-0 duration-200"}`}
      style={{ transitionDelay: shown ? `${220 + order * 70}ms` : "0ms" }}
    >
      {children}
    </div>
  );
}
