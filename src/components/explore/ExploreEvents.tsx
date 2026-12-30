"use client";

import { ArrowRight, Location, SearchNormal1 } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { categories, categoryTabs, cities } from "@/components/categories";
import { ExpandingEvents } from "@/components/landing/ExpandingEvents";
import { FeaturedRow, fourCards } from "@/components/landing/FeaturedRow";
import { SwipeTickets } from "@/components/SwipeTickets";
import { TicketCard } from "@/components/TicketCard";
import { filterEvents, isThisMonth, isUpcoming, noFilters, type EventFilters } from "@/lib/filterEvents";
import type { ConviaEvent } from "@/types";
import { EventRow } from "./EventRow";

const PAGE = 6;

const chip = "h-10 shrink-0 cursor-pointer rounded-full bg-black/20 px-6 text-[max(0.9375rem,11px)] text-[#a0a0a0] transition hover:bg-white/10";
const select = "h-10 shrink-0 cursor-pointer rounded-full border border-white/10 bg-black/30 px-4 text-sm text-white";
const heading = "text-center text-2xl font-bold tracking-[-0.04em] md:text-left md:text-[4rem] md:leading-none";
const allButton = "flex h-12 w-fit items-center gap-2 rounded-full bg-white px-8 text-sm font-medium text-black transition hover:bg-brand-800 hover:text-white md:h-14 md:gap-3 md:px-10 md:text-base";

const selects = [
  { key: "date", label: "Date", options: [["week", "This week"], ["month", "This month"]] },
  { key: "category", label: "Category", options: categoryTabs.map((name) => [name, name]) },
  { key: "price", label: "Price", options: [["free", "Free"], ["paid", "Paid"]] },
  { key: "type", label: "Event Type", options: [["in-person", "In person"], ["online", "Online"]] },
] as const;

type Props = {
  events: ConviaEvent[];
  featured: ConviaEvent[];
  /** Passed from the server so both renders agree on which events are over. */
  now: number;
  category: string;
};

export function ExploreEvents({ events, featured, now, category }: Props) {
  // Arriving from a category card shows every city, so nothing is hidden by surprise.
  const [filters, setFilters] = useState<EventFilters>({ ...noFilters, city: category ? "" : "Lagos", category });
  const [showAll, setShowAll] = useState(false);

  const change = (next: Partial<EventFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setShowAll(false);
  };
  const jump = () => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });
  const showEverything = () => {
    setFilters(noFilters);
    setShowAll(true);
    jump();
  };

  const results = filterEvents(events, filters, now);
  const upcoming = filterEvents(events, noFilters, now);
  const thisMonth = upcoming.filter((event) => isThisMonth(event, now));
  const soon = (thisMonth.length ? thisMonth : upcoming).slice(0, 4);
  // A category picked from the cards may not be one of the tabs.
  const tabs = filters.category && !categoryTabs.includes(filters.category) ? [...categoryTabs, filters.category] : categoryTabs;

  return (
    <>
      {/* Phone heading: venue picture with the city picker on it. */}
      <div className="relative -mt-6 md:hidden">
        <Image src="/explore/banner.webp" alt="" width={528} height={236} preload className="h-auto w-full pt-20 [mask-image:linear-gradient(to_bottom,black_75%,transparent)]" />
        <label className="absolute top-10 right-6 flex items-center gap-1 rounded-full bg-white/10 pl-3 text-xs backdrop-blur">
          <Location size="0.875rem" />
          <span className="sr-only">City</span>
          <select value={filters.city} onChange={(event) => change({ city: event.target.value })} className="h-8 cursor-pointer rounded-full bg-transparent pr-3 [&>option]:text-black">
            <option value="">All cities</option>
            {cities.map((city) => (
              <option key={city} value={city}>{city === "Online" ? city : `${city}, Nigeria`}</option>
            ))}
          </select>
        </label>
      </div>

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-4 md:pt-16 lg:pt-[7.25rem]">
        <div className="flex flex-col items-center gap-4 text-center md:flex-row md:items-center md:justify-between md:text-left lg:items-start">
          <div className="flex flex-col items-center gap-4 md:items-start lg:gap-[0.6875rem]">
            <h1>
              <span className="sr-only">Find your next experience.</span>
              {/* The headline is artwork from the design until the Ganky font is licensed for the web. */}
              <Image src="/explore/title.svg" alt="" width={699} height={56} preload className="hidden h-auto w-full max-w-[43.6875rem] md:block" />
              <Image src="/explore/title-phone.svg" alt="" width={231} height={26} className="h-auto w-[14.4375rem] md:hidden" />
            </h1>
            <p className="max-w-[20rem] text-sm font-light md:max-w-none md:text-2xl lg:leading-none">
              Discover events, experiences and communities worth showing up for.
            </p>
          </div>
          <button type="button" onClick={showEverything} className={`${allButton} shrink-0 cursor-pointer`}>
            Explore All Events
            <ArrowRight size="1.5rem" />
          </button>
        </div>

        <div className="mt-8 flex flex-col gap-4 lg:mt-20 lg:flex-row lg:items-center lg:justify-between">
          <label className="flex h-[3.25rem] w-full items-center gap-3 rounded-full border border-white/10 bg-black/30 px-5 focus-within:border-white/50 lg:max-w-[40.75rem]">
            <SearchNormal1 size="1.125rem" className="shrink-0" />
            <span className="sr-only">Search events</span>
            <input
              type="search"
              value={filters.query}
              onChange={(event) => change({ query: event.target.value })}
              placeholder="Search events, artists, organizers or locations..."
              className="w-full bg-transparent text-[max(0.9375rem,11px)] outline-none placeholder:text-white/60"
            />
          </label>
          <div role="group" aria-label="City" className="hidden gap-3 lg:flex">
            {cities.map((city) => (
              <button
                key={city}
                type="button"
                aria-pressed={filters.city === city}
                onClick={() => change({ city: filters.city === city ? "" : city })}
                className={`${chip} aria-pressed:bg-white aria-pressed:text-black lg:px-6`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Category" className="mt-6 hidden flex-wrap justify-between gap-2 border-t border-white/10 pt-6 lg:flex">
          {["", ...tabs].map((name) => (
            <button
              key={name || "All"}
              type="button"
              aria-pressed={filters.category === name}
              onClick={() => change({ category: name })}
              className={`${chip} aria-pressed:bg-green aria-pressed:text-black`}
            >
              {name || "All"}
            </button>
          ))}
        </div>

        <div className="-mx-6 mt-4 flex gap-2 overflow-x-auto px-6 pb-1 lg:hidden">
          {selects.map((item) => (
            <select
              key={item.key}
              aria-label={item.label}
              value={filters[item.key]}
              onChange={(event) => change({ [item.key]: event.target.value })}
              className={`${select} [&>option]:text-black`}
            >
              <option value="">{item.label}</option>
              {item.options.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
              {item.key === "category" && filters.category && !categoryTabs.includes(filters.category) && (
                <option value={filters.category}>{filters.category}</option>
              )}
            </select>
          ))}
        </div>

        <div id="results" className="scroll-mt-28 pt-8 lg:pt-20" aria-live="polite">
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <Image src="/explore/empty.webp" alt="" width={218} height={200} className="h-auto w-[13.625rem]" />
              <h2 className="mt-4 text-3xl font-bold tracking-tight">Nothing here yet.</h2>
              <p className="max-w-[21.25rem] text-sm font-light text-white/80">
                {upcoming.length ? "We couldn’t find events matching your search. Try another search or explore what’s happening nearby." : "No events are on sale right now. Yours could be the first."}
              </p>
              {upcoming.length ? (
                <button type="button" onClick={showEverything} className={`${allButton} mt-4 cursor-pointer`}>
                  Explore All Events
                  <ArrowRight size="1.5rem" />
                </button>
              ) : (
                <Link href="/create" className={`${allButton} mt-4`}>Create an Event <ArrowRight size="1.5rem" /></Link>
              )}
            </div>
          ) : (
            <>
              {/* Phones swipe sideways through two rows; wider screens get a grid of six. */}
              <ul className="-mx-6 grid snap-x scroll-px-5 auto-cols-[min(82vw,21.25rem)] grid-flow-col grid-rows-2 gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:auto-cols-auto md:grid-flow-row md:grid-cols-2 md:grid-rows-none md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-3 lg:gap-x-16 lg:gap-y-10">
                {results.map((event, position) => (
                  <li key={event.slug} className={`min-w-0 snap-start ${!showAll && position >= PAGE ? "md:hidden" : ""}`}>
                    <EventRow event={event} />
                  </li>
                ))}
              </ul>
              {!showAll && results.length > PAGE && (
                <button type="button" onClick={() => setShowAll(true)} className="mx-auto mt-8 hidden h-11 md:block cursor-pointer rounded-full border border-white/20 px-6 text-sm transition hover:bg-white/10">
                  Show {results.length - PAGE} more
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {soon.length > 0 && (
        <section className="mx-auto w-full max-w-[86rem] px-6 pt-14 md:hidden">
          <h2 className={heading}>{thisMonth.length ? "Happening this month" : "Coming up next"}</h2>
          <CardRow events={soon} twoRows={soon.length > 2} />
        </section>
      )}

      {upcoming.length > 0 && <section className="mx-auto w-full max-w-[86rem] px-6 pt-14 md:pt-28 lg:pt-[7.5rem]">
        <h2 className={heading}>Featured events</h2>
        <CardRow events={featured.filter((event) => isUpcoming(event, now))} fill />
        <button type="button" onClick={showEverything} className={`${allButton} mx-auto mt-10 cursor-pointer`}>
          Explore All Events
          <ArrowRight size="1.5rem" />
        </button>
      </section>}

      <section className="mx-auto hidden w-full max-w-[86rem] px-6 pt-32 md:block lg:pt-[7.5rem]">
        <h2 className={heading}>Discover by category</h2>
        <ul className="mt-6 grid grid-cols-2 gap-4 md:mt-12 lg:mt-16 lg:grid-cols-4 lg:gap-6">
          {categories.map(({ label, value, Icon, color }) => (
            <li key={label}>
              <button
                type="button"
                aria-pressed={filters.category === value}
                onClick={() => {
                  change({ category: value, city: "", query: "" });
                  jump();
                }}
                className="flex h-[9.1875rem] w-full cursor-pointer flex-col justify-between rounded-2xl border border-white/5 bg-black/40 p-6 text-left transition hover:bg-white/10 aria-pressed:border-white/40"
              >
                <Icon size="2rem" color={color} />
                <span className="text-lg font-light text-line md:text-2xl">{label}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Ticket cards: swiped sideways on phones, a grid on tablets, and a row that opens wide on desktop. */
function CardRow({ events, twoRows = false, fill = false }: { events: ConviaEvent[]; twoRows?: boolean; /** Top up to four tickets with ideas. */ fill?: boolean }) {
  const cards = fill ? fourCards(events) : events.map((event) => ({ key: event.slug, card: <TicketCard event={event} /> }));
  const rows = Array.from({ length: Math.ceil(events.length / 4) }, (_, i) => events.slice(i * 4, i * 4 + 4));
  return (
    <>
      <SwipeTickets className={`-mx-6 mt-4 grid snap-x snap-mandatory scroll-px-6 auto-cols-[15.625rem] grid-flow-col gap-4 overflow-x-auto px-6 py-4 md:mx-0 md:mt-12 md:auto-cols-auto md:grid-flow-row md:grid-cols-2 md:grid-rows-none md:overflow-visible md:px-0 lg:hidden ${twoRows ? "grid-rows-2" : ""}`}>
        {cards.map(({ key, card }) => <li key={key} className="snap-center md:mx-auto md:w-full md:max-w-[20.0625rem]">{card}</li>)}
      </SwipeTickets>
      <div className="mt-16 hidden flex-col gap-10 lg:flex">
        {fill ? <FeaturedRow events={events} /> : rows.map((row) => <ExpandingEvents key={row[0].slug} events={row} />)}
      </div>
    </>
  );
}
