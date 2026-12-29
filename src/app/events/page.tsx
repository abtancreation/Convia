import type { Metadata } from "next";
import { EventCard } from "@/components/EventCard";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicHeader } from "@/components/PublicHeader";
import { listEvents } from "@/services/eventService";

export const metadata: Metadata = { title: "Explore events" };

export default async function EventsPage() {
  const events = await listEvents();
  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl px-6">
        <h1 className="py-8 font-display text-4xl font-extrabold">Explore events</h1>
        {events.length === 0 ? (
          <p className="rounded-2xl bg-white p-8 text-center text-ink">No events yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((event) => <EventCard key={event.slug} event={event} />)}
          </div>
        )}
      </main>
      <PublicFooter />
    </>
  );
}
