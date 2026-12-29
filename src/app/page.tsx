import Image from "next/image";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { Discover } from "@/components/landing/Discover";
import { Hero } from "@/components/landing/Hero";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { Platform } from "@/components/landing/Platform";
import { ScrollNavbar } from "@/components/landing/ScrollNavbar";
import { Solutions } from "@/components/landing/Solutions";
import { listFeaturedEvents, listSpotlightEvents } from "@/services/eventService";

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
          <Image src="/landing/shape.webp" alt="" width={438} height={854} className="side-shape pointer-events-none absolute top-[-240px] right-0 h-auto w-1/2 max-w-[875px] md:top-[-420px]" />
          <Image src="/landing/shape.webp" alt="" width={438} height={854} className="side-shape pointer-events-none absolute top-[-240px] left-0 h-auto w-1/2 max-w-[875px] -scale-x-100 md:top-[-420px]" />
          <Solutions />
          <ClosingCta />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
