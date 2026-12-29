import { ArrowRight } from "iconsax-reactjs";
import Link from "next/link";
import { categories } from "@/components/categories";
import { TicketCard } from "@/components/TicketCard";
import type { ConviaEvent } from "@/types";
import { ExpandingEvents } from "./ExpandingEvents";

export function Discover({ events }: { events: ConviaEvent[] }) {
  return (
    <section className="mx-auto w-full max-w-[1376px] px-6 pt-6 md:pt-24">
      <h2 className="mx-auto max-w-[280px] text-center text-2xl font-bold tracking-tight md:mx-0 md:max-w-none md:text-left md:text-[32px]">
        Find something worth showing up for.
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-4 md:mt-10 lg:grid-cols-4 lg:gap-6">
        {categories.map(({ label, value, Icon, color }) => (
          <li key={label}>
            <Link href={{ pathname: "/events", query: { category: value } }} className="flex h-[147px] flex-col justify-between rounded-2xl border border-white/5 bg-white/[0.04] p-6 transition hover:bg-white/10">
              <Icon size={32} color={color} />
              <span className="text-lg font-light text-line md:text-2xl">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <ul className="-mx-6 mt-16 flex snap-x scroll-px-6 gap-4 overflow-x-auto px-6 pb-2 lg:mx-0 lg:mt-28 lg:grid lg:grid-cols-4 lg:gap-[14px] lg:overflow-visible lg:px-0 xl:hidden">
        {events.map((event) => (
          <li key={event.slug} className="w-[250px] shrink-0 snap-start lg:w-auto">
            <TicketCard event={event} />
          </li>
        ))}
      </ul>
      <div className="mt-28 hidden xl:block">
        <ExpandingEvents events={events} />
      </div>
      <div className="mt-8 flex justify-center md:mt-10">
        <Link href="/events" className="flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-medium text-black transition hover:bg-brand-800 hover:text-white md:px-12 md:py-5 md:text-base">
          Explore All Events
          <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
