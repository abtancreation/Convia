import {
  Book,
  Briefcase,
  Building,
  Calendar,
  ClipboardTick,
  EyeSlash,
  House,
  InfoCircle,
  Profile2User,
  Send2,
  Setting2,
  Ticket,
  type Icon,
} from "iconsax-reactjs";
import type { Metadata } from "next";
import Image from "next/image";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { Backdrop } from "@/components/Backdrop";
import { Doors } from "@/components/marketing/Doors";
import { FeatureRail } from "@/components/marketing/FeatureRail";
import { contactHref } from "@/components/marketing/links";
import { MarketingHero } from "@/components/marketing/MarketingHero";
import { doors, organizers, workspaceRail } from "@/components/marketing/glows";
import { MarketingPage } from "@/components/marketing/MarketingPage";
import { SectionTitle } from "@/components/marketing/SectionTitle";
import { SideShapes } from "@/components/marketing/SideShapes";
import { TicketMetrics } from "@/components/marketing/TicketMetrics";
import { Lettering } from "@/components/ui/Lettering";

export const metadata: Metadata = { title: "For Organizers" };

type Card = { title: string; text: string; Icon: Icon };

const colours = ["#feebca", "#ff93f0", "#aeec01", "#ffcf01", "#ff6f00"];

const problems: Card[] = [
  { title: "Too many tools", text: "Event pages, ticketing, payments, spreadsheets and check-in systems shouldn't live in different places.", Icon: Setting2 },
  { title: "Scattered information", text: "Your team shouldn't have to search through messages and spreadsheets to know what's happening.", Icon: InfoCircle },
  { title: "Manual processes", text: "Registration, ticket validation and attendee management can become painful as your audience grows.", Icon: Book },
  { title: "Limited visibility", text: "You need to know how your event is performing while it's happening — not days later.", Icon: EyeSlash },
];

const workspace = [
  { title: "Event Management", text: "Create without the complexity. Create, edit, duplicate, publish and manage your events from one workspace." },
  { title: "Ticketing", text: "Sell tickets your way. Create free, regular, VIP and other ticket types with flexible quantities and sales periods." },
  { title: "Attendees", text: "Know who's coming. Search, manage and export attendee information from one place." },
  { title: "Check-in", text: "Make the door effortless. Scan tickets using QR codes and keep track of attendance in real time." },
  { title: "Analytics", text: "Know what is working. Track ticket sales, revenue, attendance and event performance." },
  { title: "Team", text: "Bring your team together. Invite team members and give each person the right level of access." },
];

const publishing: Card[] = [
  { title: "Event details", text: "Name • Description • Banner", Icon: House },
  { title: "Date & venue", text: "When • Where • Capacity", Icon: Calendar },
  { title: "Tickets", text: "Free • Paid • VIP", Icon: Ticket },
  { title: "Review", text: "Check everything", Icon: ClipboardTick },
  { title: "Publish", text: "Your event is live", Icon: Send2 },
];

const ticketFeatures = ["Multiple ticket types", "Flexible pricing", "Ticket quantity limits", "Sales start/end dates", "Automatic ticket generation", "QR tickets", "Order management"];

const journey = ["Discover", "Event page", "Select ticket", "Checkout", "Digital ticket", "QR check-in", "Event"];

const roles = [
  { title: "Owner", text: "Full organization access." },
  { title: "Admin", text: "Manage organization and events." },
  { title: "Event Manager", text: "Manage assigned events." },
  { title: "Finance", text: "View financial information and withdrawals." },
  { title: "Check-in Staff", text: "Manage event entry and attendance." },
];

const audiences: Card[] = [
  { title: "Independent Organizers", text: "Everything you need to launch and manage your event yourself.", Icon: Briefcase },
  { title: "Businesses & Brands", text: "Professional event infrastructure for launches, activations and corporate experiences.", Icon: Briefcase },
  { title: "Communities", text: "Build events that bring your audience together.", Icon: Profile2User },
  { title: "Professional Event Teams", text: "Give your team the tools to manage complex event operations.", Icon: Building },
];

const benefits = [
  { art: "simple", title: "Simple", text: "Create and manage without unnecessary complexity.", style: "bg-[#f9f7fb]" },
  { art: "connected", title: "Connected", text: "Your event, tickets, attendees and team live in one workspace.", style: "bg-[#fff6ef] lg:mt-16" },
  { art: "flexible", title: "Flexible", text: "Run things yourself or bring in Convia's event team.", style: "bg-[#f1faf3]" },
  { art: "built-for-people", title: "Built for people", text: "A better organizer experience creates a better attendee experience.", style: "bg-[#fff3fd] lg:mt-16" },
] as const;

function IconCards({ cards, columns, tall = false }: { cards: Card[]; columns: string; tall?: boolean }) {
  return (
    <ul className={`mt-10 grid gap-3 md:mt-16 md:gap-4 lg:mt-20 ${columns}`}>
      {cards.map(({ title, text, Icon }, position) => (
        <li key={title} className={`flex flex-col gap-4 rounded-2xl border border-white/10 bg-black/40 p-5 md:p-6 ${tall ? "lg:min-h-[31.25rem] lg:justify-center" : ""}`}>
          <Icon size="4rem" color={colours[position]} className="size-12 md:size-16" />
          <h3 className={`text-xl leading-tight font-medium md:text-[2rem] ${tall ? "uppercase" : ""}`}>{title}</h3>
          <p className="text-sm leading-snug font-light md:text-xl">{text}</p>
        </li>
      ))}
    </ul>
  );
}

export default function ForOrganizersPage() {
  return (
    <MarketingPage glows={organizers} height="lg:h-[118rem]">
      <MarketingHero
        title="Run your event. We'll handle the heavy lifting."
        art="/pages/title-organizers.svg"
        artWidth={515}
        text="Create events, sell tickets, manage attendees, track performance and keep your team in sync — all from one place."
      />

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 lg:pt-[7.75rem]">
        <SectionTitle>Events are complicated enough. <br className="max-md:hidden" />Your tools shouldn&apos;t be.</SectionTitle>
        <IconCards cards={problems} columns="grid-cols-2 lg:grid-cols-4" />
        <p className="mt-10 flex justify-center opacity-60 [--lettering:0.6] md:[--lettering:1]"><Lettering name="brings-together" text="Convia brings it all together." /></p>
      </section>

      <FeatureRail glows={workspaceRail} title="One workspace. Every part of your event." items={workspace} art="/pages/art-workspace.webp" artAlt="People celebrating at a Convia event" />

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-32">
        <SectionTitle>From idea to published event in minutes.</SectionTitle>
        <IconCards cards={publishing} columns="grid-cols-2 lg:grid-cols-5" tall />
      </section>

      <section className="mx-auto grid w-full max-w-[86rem] items-center gap-12 px-6 pt-20 md:pt-32 lg:grid-cols-2 lg:pt-[7.5rem]">
        <div>
          <h2 className="[--lettering:0.62] md:[--lettering:1]"><Lettering name="turn-interest" text="Turn interest into attendance." /></h2>
          <p className="mt-6 max-w-[35rem] text-base font-light md:text-xl">
            Create ticket types, set pricing and quantities, manage sales and give attendees a seamless path from discovery to checkout.
          </p>
          <p className="mt-6 text-lg font-semibold md:text-2xl">Feature list:</p>
          <ul className="mt-2 list-disc pl-6 text-base font-light md:text-2xl md:leading-tight">
            {ticketFeatures.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
        <TicketMetrics />
      </section>

      <div className="relative">
        <SideShapes faint className="inset-y-0 max-lg:hidden" />
      <section className="relative mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-32 lg:pt-[7.5rem]">
        <SectionTitle>Great events start before event day.</SectionTitle>
        <ol className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-10 text-sm font-light uppercase md:mt-20 md:text-2xl lg:mt-[4.1875rem] lg:flex-nowrap lg:justify-between">
          {journey.map((stop, position) => (
            <li key={stop} className={`whitespace-nowrap ${position % 2 ? "lg:mt-16" : ""}`}>{stop}</li>
          ))}
        </ol>
      </section>

      <FeatureRail title="Your Team, Your Rules" items={roles} art="/pages/art-team.webp" artAlt="An event team posing together" mirrored spacious className="lg:pt-32" />
      </div>

      <div className="relative">
        <Backdrop wide={doors} className="inset-x-0 top-0 -bottom-[20rem] max-lg:hidden" />
        <div className="relative">
        <Doors />

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-32 lg:pt-40">
        <SectionTitle>Your event, at a glance.</SectionTitle>
        <Image
          src="/pages/art-glance.webp"
          alt="A sample event ticket with its conversion, attendance, tickets sold and revenue figures"
          width={960}
          height={356}
          sizes="(min-width: 1024px) 56vw, 100vw"
          className="mx-auto mt-10 h-auto w-full max-w-[60rem] md:mt-16 lg:mt-20"
        />
      </section>

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-32 lg:pt-[7.5rem]">
        <SectionTitle className="max-w-[56.25rem]">Whether you&apos;re organizing your <br className="max-md:hidden" />first event or your fiftieth.</SectionTitle>
        <IconCards cards={audiences} columns="grid-cols-2 lg:grid-cols-4" />
      </section>

      <section className="mx-auto w-full max-w-[86rem] px-6 pt-20 md:pt-32 lg:pt-[12.9375rem]">
        <SectionTitle>Less admin. More event.</SectionTitle>
        <ul className="mt-10 grid items-start gap-4 md:mt-20 md:grid-cols-2 lg:grid-cols-4">
          {benefits.map((benefit) => (
            <li key={benefit.title} className={`${benefit.style} rounded-3xl p-6 text-black lg:min-h-[16.25rem]`}>
              <h3 className="[--lettering:0.85] lg:[--lettering:1]"><Lettering name={benefit.art} text={benefit.title} /></h3>
              <p className="mt-4 text-lg leading-tight font-light lg:text-2xl lg:leading-tight">{benefit.text}</p>
            </li>
          ))}
        </ul>
      </section>

        </div>
      </div>

      <ClosingCta
        tone="warm"
        className="lg:pt-[12.9375rem] lg:pb-[5.1875rem]"
        title="Ready to create your next event?"
        text="Build it with Convia and give your audience an experience worth showing up for."
        actions={[
          { href: contactHref, label: "Talk to Our Events Team", kind: "glass" },
          { href: "/create", label: "Create an Event", kind: "lime" },
        ]}
      />
    </MarketingPage>
  );
}
