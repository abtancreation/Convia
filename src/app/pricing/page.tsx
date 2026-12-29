import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { contactHref } from "@/components/marketing/links";
import { MarketingPage } from "@/components/marketing/MarketingPage";
import { PlanSwitcher } from "@/components/marketing/PlanSwitcher";
import { SectionTitle } from "@/components/marketing/SectionTitle";

export const metadata: Metadata = { title: "Pricing" };

const plans = [
  {
    price: "₦0",
    name: "FREE",
    tagline: "For getting started",
    intro: "Everything you need to launch a simple event.",
    lead: "Include:",
    features: ["Event creation", "Public event page", "Basic ticketing", "Attendee registration", "QR tickets", "Basic check-in", "Basic event analytics", "Organizer dashboard"],
    action: { label: "Create an Event", href: "/signup", style: "bg-white text-black" },
  },
  {
    price: "₦50k",
    period: "/Month",
    name: "PRO",
    tagline: "For growing events",
    intro: "More control, more insight and more tools to run your event.",
    lead: "Include everything in Free, plus:",
    features: ["Multiple ticket types", "Advanced ticket controls", "Advanced analytics", "Team collaboration", "Attendee export", "Custom event settings", "Promotional tools", "Priority support"],
    action: { label: "Start with Pro", href: "/signup?plan=pro", style: "bg-[#ff6e00] text-black" },
  },
  {
    price: "₦70k",
    period: "/Month",
    name: "BUSINESS",
    tagline: "For professional event teams",
    intro: "Built for organizations running multiple or more complex events.",
    lead: "Include everything in Pro, plus:",
    features: ["Multiple events", "Advanced team permissions", "Organization management", "Advanced reporting", "Higher operational limits", "Dedicated support", "Custom requirements", "API access / integrations where applicable"],
    action: { label: "Talk to Sales", href: contactHref, style: "bg-[#aeec01] text-black" },
  },
];

export default function PricingPage() {
  return (
    <MarketingPage wash="wash-pricing">
      <section className="flex flex-col items-center px-6 pt-14 pb-16 text-center lg:pt-28 lg:pb-[7.5rem]">
        <h1 className="w-full max-w-[52.375rem]">
          <span className="sr-only">Choose how you want to run your event.</span>
          {/* The headline is artwork from the design until the Ganky font is licensed for the web. */}
          <Image src="/pages/title-pricing.svg" alt="" width={831} height={134} preload className="h-auto w-full" />
        </h1>
        <p className="mt-6 max-w-[40.75rem] text-base font-light md:text-2xl md:leading-tight lg:max-w-[58rem] lg:leading-none">
          Start with the tools you need to create, sell and manage your event. Need more hands-on support? Our events team can help take it further.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3 lg:mt-10 lg:gap-4">
          <Link href={contactHref} className="flex h-12 items-center rounded-full border border-white/20 px-6 text-sm transition hover:bg-white/10 md:text-base">
            Talk to Our Events Team
          </Link>
          <Link href="/signup" className="flex h-12 items-center rounded-full bg-white px-6 text-sm font-medium text-black transition hover:bg-brand-800 hover:text-white md:text-base">
            Create an Event
          </Link>
        </div>
      </section>

      <PlanSwitcher>
        <SectionTitle className="mt-16 px-6 md:mt-20">Organizer Platform Pricing</SectionTitle>
        <ul className="mx-auto mt-10 grid w-full max-w-[86rem] gap-6 px-6 md:mt-16 lg:mt-20 lg:grid-cols-3">
          {plans.map((plan) => (
            <li key={plan.name} className="flex flex-col rounded-3xl bg-[#1e1e1e] p-8 lg:p-10">
              <p className="font-display text-6xl leading-none tracking-[-0.04em] lg:text-7xl">
                {plan.price}
                {plan.period && <span className="ml-2 text-base font-light tracking-normal">{plan.period}</span>}
              </p>
              <h3 className="mt-6 font-display text-5xl leading-none tracking-tight lg:text-6xl">{plan.name}</h3>
              <p className="mt-4 text-lg font-light lg:text-2xl">{plan.tagline}</p>
              <p className="mt-8 text-lg leading-tight font-semibold lg:text-xl">{plan.intro}</p>
              <p className="mt-4 text-lg font-semibold lg:text-xl">{plan.lead}</p>
              <ul className="mt-3 mb-10 list-disc space-y-1 pl-5 text-base font-light lg:text-xl">
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <Link href={plan.action.href} className={`mt-auto flex h-12 items-center justify-center rounded-full text-sm font-medium transition hover:bg-brand-800 hover:text-white ${plan.action.style}`}>
                {plan.action.label}
              </Link>
            </li>
          ))}
        </ul>
      </PlanSwitcher>

      <div className="relative">
        <Image src="/landing/shape.webp" alt="" width={438} height={854} className="side-shape pointer-events-none absolute top-0 md:top-[-12.5rem] right-0 h-auto w-1/2 max-w-[54.6875rem]" />
        <Image src="/landing/shape.webp" alt="" width={438} height={854} className="side-shape pointer-events-none absolute top-0 md:top-[-12.5rem] left-0 h-auto w-1/2 max-w-[54.6875rem] -scale-x-100" />
        <div className="pt-16 md:pt-48 lg:pt-0">
          <ClosingCta
            tone="pricing"
            className="lg:pt-[29.1875rem] lg:pb-[5.1875rem]"
            title="Whatever you're planning, there's a way to start."
            text="Create your event yourself with Convia or talk to our team about bringing your next experience to life."
            actions={[
              { href: contactHref, label: "Talk to Our Events Team", kind: "glass" },
              { href: "/signup", label: "Create an Event", kind: "lime" },
            ]}
          />
        </div>
      </div>
    </MarketingPage>
  );
}
