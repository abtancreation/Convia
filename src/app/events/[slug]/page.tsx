import { Calendar, Clock, ExportSquare, Location, Tag } from "iconsax-reactjs";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { EventCover } from "@/components/ticketing/EventCover";
import { GetTickets } from "@/components/ticketing/GetTickets";
import { TicketingPage } from "@/components/ticketing/TicketingPage";
import { TopRow } from "@/components/ticketing/TopRow";
import { formatCardDate, formatCardTime, formatEventDate } from "@/lib/dates";
import { getEvent } from "@/services/eventService";

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const event = await getEvent((await params).slug);
  if (!event) return { title: "Event not found" };
  const description = `${formatEventDate(event.startsAt)} · ${event.venue}`;
  // These tags are what WhatsApp and social apps read for the link preview.
  return {
    title: event.title,
    description,
    openGraph: { title: event.title, description, type: "website" },
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="border-b border-[#8c8c8c] pb-4 text-xl leading-none font-medium text-[#d8d8d8]">{title}</h2>
      <div className="pt-6">{children}</div>
    </section>
  );
}

function Avatar({ src, className }: { src: string; className: string }) {
  return <Image src={src} alt="" width={160} height={160} className={`rounded-full ${className}`} />;
}

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const event = await getEvent((await params).slug);
  if (!event) notFound();
  const { organizer } = event;

  // On phones both columns dissolve into one list, in the order set by `order-*`.
  return (
    <TicketingPage>
      <div className="pt-6 lg:pt-[6.625rem]">
        <TopRow city={event.city} />
        <div className="mt-4 flex flex-col gap-6 lg:mt-12 lg:grid lg:grid-cols-[33.6875rem_45rem] lg:items-start lg:gap-x-[2.5625rem]">
          <div className="contents lg:block">
            <EventCover event={event} sizes="(min-width: 1024px) 32vw, 100vw" className="order-1 w-full rounded-3xl" />
            <div className="order-4 flex items-center justify-between gap-4 text-base leading-none lg:mt-6">
              <p className="flex items-center gap-2">
                Organised by:
                <Avatar src={organizer.avatar} className="size-8" />
                <strong className="font-bold">{organizer.name}</strong>
              </p>
              {event.registered && (
                <p className="flex items-center gap-2 font-bold">
                  <span aria-hidden className="flex -space-x-3">
                    {["a", "b", "c"].map((id) => <Avatar key={id} src={`/events/avatar-${id}.webp`} className="size-8" />)}
                  </span>
                  {event.registered} Registered
                </p>
              )}
            </div>
            <dl className="order-3 grid grid-cols-2 rounded-lg border border-white/15 bg-white/10 text-base leading-none lg:mt-10 [&_dd]:truncate [&_dd]:leading-tight">
              <div className="flex h-12 min-w-0 items-center justify-center gap-3 px-3">
                <dt><Calendar size="1.5rem" aria-label="Date" /></dt>
                <dd>{formatCardDate(event.startsAt)}</dd>
              </div>
              <div className="flex h-12 min-w-0 items-center justify-center gap-3 px-3">
                <dt><Clock size="1.5rem" aria-label="Time" /></dt>
                <dd>{formatCardTime(event.startsAt)}{event.endLabel && ` - ${event.endLabel}`}</dd>
              </div>
              <div className="col-span-2 flex h-12 min-w-0 items-center justify-center gap-3 border-t border-white/15 px-3">
                <dt><Location size="1.5rem" aria-label="Venue" /></dt>
                <dd>{event.venue}</dd>
              </div>
            </dl>
          </div>

          <div className="contents lg:block">
            <div className="order-2">
              <p className="flex h-7 w-fit items-center gap-1 rounded-full bg-white px-4 text-sm leading-none text-[#c75600]">
                <Tag size="1rem" />
                {event.categories[0]}
              </p>
              <h1 className="mt-3 text-[1.75rem] leading-none font-bold text-balance lg:mt-6 lg:max-w-[42rem] lg:text-5xl lg:leading-none">{event.title}</h1>
              {event.subtitle && <p className="mt-2 text-lg font-light">{event.subtitle}</p>}
            </div>
            <div className="order-5 pt-2 lg:pt-10"><GetTickets event={event} /></div>
            <div className="order-6 flex flex-col gap-8 pt-2 lg:gap-10 lg:pt-20">
              <Section title="About Event">
                <div className="flex flex-col gap-5 text-base leading-snug font-light md:text-xl md:leading-snug">
                  {event.description.split("\n\n").map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
              </Section>
              {event.schedule && (
                <Section title="Event Schedule">
                  <ol className="grid grid-cols-2 gap-x-4 gap-y-6 rounded-lg bg-yellow-tint p-6 text-black md:flex md:justify-between md:gap-0 md:divide-x md:divide-black">
                    {event.schedule.map((item) => (
                      <li key={item.time} className="text-sm leading-tight md:flex-auto md:pr-3 md:pl-6 md:text-base md:leading-tight md:first:pl-0 md:last:flex-none md:last:pr-0">
                        <strong className="block text-xl leading-none font-bold">{item.time}</strong>
                        {item.label}
                      </li>
                    ))}
                  </ol>
                </Section>
              )}
              <Section title="Location">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="group relative block overflow-hidden rounded-3xl"
                >
                  {event.map && (
                    <Image src={event.map} alt="" width={1040} height={432} sizes="(min-width: 1024px) 42vw, 100vw" className="aspect-[720/315] w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none" />
                  )}
                  <span className={`flex w-fit items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-sm font-medium backdrop-blur ${event.map ? "absolute right-3 bottom-3" : ""}`}>
                    Open in Google Maps <ExportSquare size="1rem" />
                  </span>
                </a>
              </Section>
              <Section title="Contact Organizers">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-2 font-bold">
                    <Avatar src={organizer.avatar} className="size-10" />
                    {organizer.name}
                  </p>
                  {/* These become links once organizers can add their own profiles. */}
                  <div aria-hidden className="flex gap-6">
                    {["instagram", "twitter", "sms"].map((icon) => (
                      <Image key={icon} src={`/landing/icon-${icon}.svg`} alt="" width={24} height={24} className="size-6" />
                    ))}
                  </div>
                </div>
              </Section>
            </div>
          </div>
        </div>
      </div>
    </TicketingPage>
  );
}
