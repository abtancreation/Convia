import Link from "next/link";
import { EventCard } from "@/components/EventCard";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicHeader } from "@/components/PublicHeader";
import { button } from "@/components/ui/button";
import { listEvents } from "@/services/eventService";

/** First version of the home page. The full marketing design still has to be built. */
export default async function HomePage() {
  const events = await listEvents();
  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl px-6">
        <section className="flex flex-col items-center gap-6 py-20 text-center">
          <h1 className="font-display text-5xl font-extrabold md:text-7xl">Bring people together.</h1>
          <p className="max-w-xl text-lg font-light">Create events, sell tickets and check guests in.</p>
          <div className="flex w-full max-w-xs flex-col gap-2">
            <Link href="/events" className={button("light")}>Explore events</Link>
            <Link href="/signup" className={button("ghost")}>Create an event</Link>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {events.map((event) => <EventCard key={event.slug} event={event} />)}
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
