import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CancelledEvent } from "@/components/ticketing/CancelledEvent";
import { EventDetails } from "@/components/ticketing/EventDetails";
import { TicketingPage } from "@/components/ticketing/TicketingPage";
import { formatEventDate } from "@/lib/dates";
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
    <TicketingPage>
      {event.cancelled ? <CancelledEvent event={event} /> : <EventDetails event={event} />}
    </TicketingPage>
  );
}
