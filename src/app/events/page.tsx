import type { Metadata } from "next";
import { ExploreEvents } from "@/components/explore/ExploreEvents";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { explore } from "@/components/marketing/glows";
import { MarketingPage } from "@/components/marketing/MarketingPage";
import { listEvents, listFeaturedEvents } from "@/services/eventService";

export const metadata: Metadata = { title: "Explore events" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [events, featured, { category }] = await Promise.all([listEvents(), listFeaturedEvents(), searchParams]);
  // eslint-disable-next-line react-hooks/purity -- rendered per request, and the client reuses this value
  const now = Date.now();
  return (
    <MarketingPage glows={explore}>
      <ExploreEvents key={category} events={events} featured={featured} now={now} category={typeof category === "string" ? category : ""} />
      <ClosingCta className="lg:pt-40" />
    </MarketingPage>
  );
}
