import Image from "next/image";
import Link from "next/link";
import { TicketCard } from "@/components/TicketCard";
import type { ConviaEvent } from "@/types";
import { LandingHeader } from "./LandingHeader";

/* Position of each fanned card: distance from centre in card widths, tilt, and drop. */
const fan = [
  { x: -1.81, rotate: -10, y: 30 },
  { x: -0.975, rotate: 10, y: 30 },
  { x: 0, rotate: 0, y: 0 },
  { x: 1.0, rotate: -10, y: 30 },
  { x: 1.956, rotate: 10, y: 30 },
];

export function Hero({ events }: { events: ConviaEvent[] }) {
  return (
    <section className="relative overflow-clip">
      <Image src="/landing/hero-wash.webp" alt="" fill sizes="100vw" preload className="object-cover object-top" />
      <LandingHeader />
      <div className="relative flex flex-col items-center px-6 pt-16 text-center lg:pt-28">
        <h1>
          <span className="sr-only">Bring people together. Create experiences that matter.</span>
          <picture>
            <source media="(min-width: 768px)" srcSet="/landing/hero-title.svg" width={1064} height={131} />
            {/* The headline is artwork from the design until the Ganky font is licensed for the web. */}
            <img src="/landing/hero-title-phone.webp" alt="" width={265} height={104} className="h-auto w-[16.5625rem] max-w-full md:w-[66.5rem]" />
          </picture>
        </h1>
        <p className="mt-4 max-w-[19.375rem] text-sm font-light md:max-w-[50.875rem] md:text-2xl md:leading-none">
          Discover events worth showing up for, create experiences people won&apos;t forget, or let Convia handle the
          details from planning to execution.
        </p>
        <Link href="/events" className="mt-6 rounded-full bg-white px-8 py-3 text-sm font-medium text-black transition hover:bg-brand-800 hover:text-white md:mt-10 md:flex md:h-12 md:items-center md:px-10 md:py-0 md:text-base">
          Explore Events
        </Link>
      </div>
      <div className="relative mx-auto mt-16 h-[calc(var(--card)*1.75)] [--card:clamp(14.1875rem,20.83vw,22.5rem)] md:mt-28 lg:mt-[9.125rem]">
        {events.map((event, index) => {
          const place = fan[index];
          return (
            <div
              key={event.slug}
              className="absolute left-1/2 w-(--card)"
              style={{
                top: place.y,
                zIndex: place.x === 0 ? 2 : 1,
                transform: `translateX(calc(-50% + var(--card) * ${place.x})) rotate(${place.rotate}deg)`,
              }}
            >
              <TicketCard event={event} stacked />
            </div>
          );
        })}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-64 bg-gradient-to-t from-black via-black/85 to-transparent md:h-96" />
      <p className="relative z-[4] -mt-20 px-6 pb-12 text-center text-sm font-light md:-mt-32 md:text-2xl lg:-mt-[2.5625rem] lg:leading-none">
        Trusted by organizers creating experiences for thousands.
      </p>
    </section>
  );
}
