import { Chart2, Profile2User, ScanBarcode, Ticket } from "iconsax-reactjs";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { FeatureRail } from "@/components/marketing/FeatureRail";
import { contactHref } from "@/components/marketing/links";
import { MarketingHero } from "@/components/marketing/MarketingHero";
import { dashboard, solutions } from "@/components/marketing/glows";
import { MarketingPage } from "@/components/marketing/MarketingPage";
import { Moments } from "@/components/marketing/Moments";
import { SectionTitle } from "@/components/marketing/SectionTitle";
import { SideShapes } from "@/components/marketing/SideShapes";
import { Backdrop } from "@/components/Backdrop";
import { Lettering } from "@/components/ui/Lettering";

export const metadata: Metadata = { title: "Event Solutions" };

const ways = [
  {
    title: "Your event. Your way.",
    art: "your-event",
    text: "Use Convia's platform to create, promote and manage your event yourself.",
    includes: ["Event creation", "Ticketing", "Registration", "Attendee management", "QR check-in", "Event analytics"],
    style: "bg-[#f9f7fb]",
  },
  {
    title: "You lead. We support.",
    art: "you-lead",
    text: "Need help getting everything together? Our team can support you throughout your event journey.",
    includes: ["Event setup", "Ticketing configuration", "Registration support", "Event promotion", "Technical support", "On-site guidance"],
    style: "bg-[#fff6ef]",
  },
  {
    title: "We handle the details.",
    art: "we-handle",
    text: "For organizations that want Convia to take a more hands-on role in delivering the event.",
    includes: ["Event planning", "Ticketing & registration", "Attendee management", "Event operations", "On-site support", "Post-event reporting"],
    style: "bg-[#f1faf3]",
  },
] as const;

const panels = [
  {
    name: "Platform",
    art: "platform",
    lead: "Power your event with Convia",
    items: ["Event creation", "Ticketing", "Payments", "Attendee management", "QR check-in", "Analytics", "Notifications"],
    photo: "photo-platform",
    alt: "Printed event tickets",
    action: { label: "Explore the Platform", href: "/organizers" },
  },
  {
    name: "People",
    art: "people",
    lead: "Work with our event team",
    items: ["Planning", "Setup", "Operations", "Promotion", "On-site support", "Post-event reporting"],
    photo: "photo-people",
    alt: "A crew setting up an event canopy",
    action: { label: "Talk to Our Team", href: contactHref },
  },
] as const;

const steps = [
  { title: "Tell us about your event", text: "Share your event details, goals and what you need help with." },
  { title: "Build your experience", text: "Create the event, configure tickets and prepare your attendee journey." },
  { title: "Get people through the door", text: "Manage registrations, payments, communications and check-ins." },
  { title: "Deliver the experience", text: "Whether you're running it yourself or working with our team, Convia helps everything stay on track." },
  { title: "Learn and grow", text: "Review attendance, ticket sales and event performance." },
];

const labels = [
  { text: "Ticketing", Icon: Ticket, place: "left-[1%] top-[9%]" },
  { text: "Attendee Management", Icon: Profile2User, place: "right-[0%] top-[4%]" },
  { text: "Analytics", Icon: Chart2, place: "left-[44%] top-[66%]" },
  { text: "QR Check-in", Icon: ScanBarcode, place: "right-[0%] top-[41%]" },
];

export default function EventSolutionsPage() {
  return (
    <MarketingPage glows={solutions}>
      <MarketingHero
        title="More than tickets. We help bring your event to life."
        art="/pages/title-solutions.svg"
        artWidth={601}
        text="From creating your event and selling tickets to managing attendees and supporting you on the ground, Convia gives you the tools and expertise to deliver experiences people remember."
        counters
      />

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 lg:pt-[7.75rem]">
        <SectionTitle>Choose how you want to run your event.</SectionTitle>
        <ul className="mt-10 grid gap-6 md:mt-20 lg:grid-cols-3">
          {ways.map((way) => (
            <li key={way.art} className={`${way.style} rounded-3xl p-8 text-black lg:p-10`}>
              <h3 className="flex h-[5.5rem] items-start [--lettering:0.8] lg:h-[6.75rem] lg:[--lettering:1]"><Lettering name={way.art} text={way.title} /></h3>
              <p className="mt-6 text-lg leading-tight font-light lg:min-h-[5lh] lg:text-2xl lg:leading-tight">{way.text}</p>
              <p className="mt-6 text-lg font-semibold lg:text-2xl">Includes:</p>
              <ul className="mt-1 list-disc pl-6 text-base font-light lg:text-2xl lg:leading-tight">
                {way.includes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <Moments />

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-28 lg:pt-[7.5rem]">
        <SectionTitle>
          Technology when you need it.
          <br />
          People when you need us.
        </SectionTitle>
        <p className="mx-auto mt-6 max-w-[61.0625rem] text-center text-base font-light md:text-2xl md:leading-tight">
          Convia combines powerful event technology with human support, giving you the flexibility to manage your event independently or work directly with our team.
        </p>
        <div className="mt-12 grid gap-12 lg:mt-20 lg:grid-cols-2 lg:gap-10">
          {panels.map((panel) => (
            <article key={panel.name} className="flex flex-col gap-6 sm:flex-row sm:justify-between">
              <div className="flex flex-col items-start">
                <h3 className="flex h-14 items-start [--lettering:0.8] lg:h-[4.8125rem] lg:[--lettering:1]"><Lettering name={panel.art} text={panel.name} /></h3>
                <p className="mt-5 text-lg font-semibold lg:text-2xl">{panel.lead}</p>
                <ul className="mt-2 mb-8 list-disc pl-6 text-base font-light lg:text-2xl lg:leading-tight">
                  {panel.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <Link href={panel.action.href} className="mt-auto rounded-full bg-white px-10 py-4 text-sm font-medium text-black transition hover:bg-brand-800 hover:text-white lg:px-16 lg:text-xl">
                  {panel.action.label}
                </Link>
              </div>
              <Image src={`/pages/${panel.photo}.webp`} alt={panel.alt} width={301} height={407} className="h-[25.4375rem] w-full rounded-3xl object-cover sm:w-[45%] sm:max-w-[18.8125rem] sm:self-center" />
            </article>
          ))}
        </div>
      </section>

      <div className="relative">
      <SideShapes faint className="top-0 bottom-0 max-lg:hidden" />
      <FeatureRail title="From idea to event day." items={steps} art="/pages/art-workspace.webp" artAlt="People celebrating at a Convia event" numbered spacious />

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-32 lg:pt-[7.5rem]">
        <SectionTitle>
          Your entire event. <span className="whitespace-nowrap">One workspace.</span>
        </SectionTitle>
        <div className="relative mx-auto mt-10 w-[92%] max-w-[68.75rem] md:mt-20">
          <Backdrop wide={dashboard} className="inset-x-[-28%] -top-60 h-[78rem] max-lg:hidden [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_60%,transparent),linear-gradient(to_right,transparent,black_18%,black_82%,transparent)] [mask-composite:intersect]" />
          <Image
            src="/landing/dashboard.webp"
            alt="The Convia organizer dashboard showing tickets sold, revenue and recent orders"
            width={1265}
            height={818}
            sizes="(min-width: 1024px) 64vw, 92vw"
            className="relative h-auto w-full [mask-image:linear-gradient(to_bottom,black_60%,transparent)]"
          />
          {labels.map(({ text, Icon, place }) => (
            <span key={text} style={{ "--bob-delay": `${text.length * -0.6}s` } as React.CSSProperties} className={`${place} bob absolute flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs font-medium whitespace-nowrap text-black md:gap-3 md:px-5 md:py-3 md:text-xl`}>
              <Icon variant="Bulk" className="size-4 text-brand md:size-8" />
              {text}
            </span>
          ))}
        </div>
      </section>
      </div>

      <ClosingCta
        tone="warm"
        className="lg:pt-[13.875rem]"
        title="Tell us what you're planning. We'll help make it happen."
        text="Whether you're organizing a conference for 500 people or a festival for thousands, our team can help you build and deliver the experience."
        actions={[
          { href: "/create", label: "Create an Event", kind: "glass" },
          { href: contactHref, label: "Talk to Our Events Team", kind: "lime" },
        ]}
      />
    </MarketingPage>
  );
}
