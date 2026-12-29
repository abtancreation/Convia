import { Calendar, Clock, Location, Tag } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { formatCardDate, formatCardTime } from "@/lib/dates";
import type { ConviaEvent } from "@/types";

/** The compact card: picture, title, place, time and category. */
export function EventRow({ event }: { event: ConviaEvent }) {
  return (
    <Link href={`/events/${event.slug}`} className="group flex gap-3 rounded-2xl p-1 transition lg:p-0 hover:bg-white/5">
      <span className="relative size-[6.25rem] shrink-0 overflow-hidden rounded-2xl border-4 border-[#171717] bg-gradient-to-br from-brand to-yellow">
        {event.poster && <Image src={event.poster} alt="" fill sizes="100px" className="object-cover" />}
      </span>
      <span className="flex min-w-0 flex-col justify-center gap-1">
        <span className="line-clamp-2 text-[max(0.9375rem,11px)] leading-tight font-bold group-hover:underline md:text-lg">{event.title}</span>
        <span className="flex items-center gap-1 text-xs text-white/60 md:text-[max(0.8125rem,11px)]">
          <Location size="0.875rem" className="shrink-0" />
          <span className="truncate">{event.venue}.</span>
        </span>
        <span className="flex flex-wrap items-center gap-x-3 text-xs text-white/60 md:text-[max(0.8125rem,11px)]">
          <span className="flex items-center gap-1">
            <Calendar size="0.875rem" />
            {formatCardDate(event.startsAt)}.
          </span>
          <span className="flex items-center gap-1">
            <Clock size="0.875rem" />
            {formatCardTime(event.startsAt)}
            {event.endLabel && ` - ${event.endLabel}`}
          </span>
        </span>
        <span className="mt-1 flex w-fit items-center gap-1 rounded-full bg-[#fff6ef] px-3 py-1 text-xs text-[#ff6f00]">
          <Tag size="0.875rem" />
          {event.categories[0]}
        </span>
      </span>
    </Link>
  );
}
