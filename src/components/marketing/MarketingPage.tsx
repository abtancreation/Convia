import type { ReactNode } from "react";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { ScrollNavbar } from "@/components/landing/ScrollNavbar";

/** Header, colour wash and footer shared by Pricing, Event Solutions and For Organizers. */
export function MarketingPage({ wash, children }: { wash: string; children: ReactNode }) {
  return (
    <div className="relative overflow-x-clip">
      <ScrollNavbar />
      <div aria-hidden className={`${wash} pointer-events-none absolute inset-x-0 top-0 h-[68.75rem] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]`} />
      <LandingHeader />
      <main className="relative">{children}</main>
      <LandingFooter />
    </div>
  );
}
