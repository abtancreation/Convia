import type { ReactNode } from "react";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { ScrollNavbar } from "@/components/landing/ScrollNavbar";

/** Header, gold-to-plum wash and footer shared by the event page, checkout and tickets. */
export function TicketingPage({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-x-clip">
      <div aria-hidden className="wash-event pointer-events-none absolute inset-0 -z-10" />
      <ScrollNavbar />
      <LandingHeader compact />
      <main className="mx-auto w-full max-w-[86rem] px-6 lg:min-h-[60rem] lg:pb-[6rem]">{children}</main>
      <LandingFooter glow="footer-glow-plum" />
    </div>
  );
}
