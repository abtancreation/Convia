import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicHeader } from "@/components/PublicHeader";
import { button } from "@/components/ui/button";
import { formatEventDate } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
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

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const event = await getEvent((await params).slug);
  if (!event) notFound();

  return (
    <>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6">
        <div className="h-64 rounded-3xl bg-gradient-to-br from-brand to-yellow" />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl font-extrabold md:text-5xl">{event.title}</h1>
          {event.subtitle && <p className="text-lg">{event.subtitle}</p>}
          <p className="text-white/70">{formatEventDate(event.startsAt)} · {event.venue}</p>
        </div>
        <p className="text-white/80">{event.description}</p>
        <div className="flex flex-col gap-8 rounded-3xl bg-black p-6 ring-1 ring-white/10">
          <ul className="flex flex-col gap-3">
            {event.tiers.map((tier) => (
              <li key={tier.id} className="flex justify-between rounded-lg bg-surface px-4 py-5">
                <span>{tier.name}</span>
                <span className="font-extrabold">{tier.remaining > 0 ? formatNaira(tier.price) : "Sold out"}</span>
              </li>
            ))}
          </ul>
          <Link href={`/events/${event.slug}/checkout`} className={button("yellow")}>Get tickets</Link>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
