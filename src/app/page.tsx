import { SideShapes } from "@/components/marketing/SideShapes";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { Discover } from "@/components/landing/Discover";
import { Hero } from "@/components/landing/Hero";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { Platform } from "@/components/landing/Platform";
import { ScrollNavbar } from "@/components/landing/ScrollNavbar";
import { Solutions } from "@/components/landing/Solutions";
import { listFeaturedEvents, listSpotlightEvents } from "@/services/eventService";

/** Rebuilt at most once a minute, so new events appear without slowing the page down. */
export const revalidate = 60;

export default async function HomePage() {
  const [spotlight, featured] = await Promise.all([listSpotlightEvents(), listFeaturedEvents()]);
  return (
    <div className="overflow-x-clip">
      <ScrollNavbar />
      <main>
        <Hero events={spotlight} />
        <Discover events={featured} />
        <Platform />
        <div className="relative">
          {/* Side shapes from the design, mirrored for the left edge. */}
          <SideShapes className="top-[-15rem] h-[106rem] md:top-[-26.25rem]" />
          <Solutions />
          <ClosingCta />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
