import type { ReactNode } from "react";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { ScrollNavbar } from "@/components/landing/ScrollNavbar";
import { Backdrop } from "@/components/Backdrop";
import type { Band, Glow } from "@/lib/glow";

type Glows = { wide: (Glow | Band)[]; phone: (Glow | Band)[] };

/** Header, colour glows and footer shared by Explore, Pricing, Event Solutions and For Organizers. */
export function MarketingPage({ glows, height = "lg:h-[134rem]", children }: { glows: Glows; /** How far down the glows reach on wide screens. */ height?: string; children: ReactNode }) {
  return (
    <div className="relative overflow-x-clip">
      <ScrollNavbar />
      <Backdrop wide={glows.wide} phone={glows.phone} className={`inset-x-0 top-0 h-full ${height}`} />
      <LandingHeader />
      <main className="relative">{children}</main>
      <LandingFooter />
    </div>
  );
}
