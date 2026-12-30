import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import { categories } from "@/components/categories";
import { SwipeTickets } from "@/components/SwipeTickets";
import { TicketCard } from "@/components/TicketCard";
import type { ConviaEvent } from "@/types";
import { ExpandingEvents } from "./ExpandingEvents";

export function Discover({ events }: { events: ConviaEvent[] }) {
  return (
    <section className="mx-auto w-full max-w-[86rem] px-6 pt-6 md:pt-24 lg:pt-[10.9375rem]">
      <h2 className="mx-auto max-w-[17.5rem] text-center text-2xl font-bold tracking-tight md:mx-0 md:max-w-none md:text-left md:text-[2rem] md:leading-none">
        Find something worth showing up for.
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-4 md:mt-10 lg:grid-cols-4 lg:gap-6">
        {categories.map(({ label, value, Icon, color }) => (
          <li key={label}>
            <Link href={{ pathname: "/events", query: { category: value } }} className="flex h-[9.1875rem] flex-col justify-between rounded-2xl border border-white/5 bg-white/[0.04] p-6 transition hover:bg-white/10">
              <Icon size="2rem" color={color} />
              <span className="text-lg font-light text-line md:text-2xl">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <SwipeTickets className="-mx-6 mt-12 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 py-4 lg:hidden">
        {events.map((event) => (
          <li key={event.slug} className="w-[15.625rem] shrink-0 snap-start">
            <TicketCard event={event} />
          </li>
        ))}
      </SwipeTickets>
      <div className="mt-[6.25rem] hidden lg:block">
        <ExpandingEvents events={events} />
      </div>
      <div className="mt-8 flex justify-center md:mt-10">
        <Link href="/events" className="flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-medium text-black transition hover:bg-brand-800 hover:text-white md:h-14 md:gap-3 md:px-10 md:py-0 md:text-base">
          Explore All Events
          <ArrowRight size="1.125rem" />
        </Link>
      </div>
    </section>
  );
}
