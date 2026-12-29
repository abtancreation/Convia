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
import { FeatureRail } from "@/components/marketing/FeatureRail";
import { contactHref } from "@/components/marketing/links";
import { MarketingHero } from "@/components/marketing/MarketingHero";
import { MarketingPage } from "@/components/marketing/MarketingPage";
import { SectionTitle } from "@/components/marketing/SectionTitle";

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

const door = [
  { value: "1,248", label: "Registered", tags: ["Fast QR scanning", "Ticket validation"] },
  { value: "892", label: "Checked In", tags: ["Manual check-in fallback", "Staff access controls"] },
  { value: "71%", label: "Checked In", tags: ["Live attendance count"] },
];

const audiences: Card[] = [
  { title: "Independent Organizers", text: "Everything you need to launch and manage your event yourself.", Icon: Briefcase },
  { title: "Businesses & Brands", text: "Professional event infrastructure for launches, activations and corporate experiences.", Icon: Briefcase },
  { title: "Communities", text: "Build events that bring your audience together.", Icon: Profile2User },
  { title: "Professional Event Teams", text: "Give your team the tools to manage complex event operations.", Icon: Building },
];

const benefits = [
  { title: "Simple", text: "Create and manage without unnecessary complexity.", style: "bg-[#f9f7fb]", heading: "text-brand" },
  { title: "Connected", text: "Your event, tickets, attendees and team live in one workspace.", style: "bg-[#fff6ef] lg:mt-16", heading: "text-[#ff6f00]" },
  { title: "Flexible", text: "Run things yourself or bring in Convia's event team.", style: "bg-[#f1faf3]", heading: "text-green" },
  { title: "Built for people", text: "A better organizer experience creates a better attendee experience.", style: "bg-[#fff3fd] lg:mt-16", heading: "text-black" },
];

function IconCards({ cards, columns, tall = false }: { cards: Card[]; columns: string; tall?: boolean }) {
  return (
    <ul className={`mt-10 grid gap-3 md:mt-16 md:gap-4 ${columns}`}>
      {cards.map(({ title, text, Icon }, position) => (
        <li key={title} className={`flex flex-col gap-4 rounded-2xl border border-white/10 bg-black/40 p-5 md:p-6 ${tall ? "lg:min-h-[500px] lg:justify-center" : ""}`}>
          <Icon size={64} color={colours[position]} className="size-12 md:size-16" />
          <h3 className={`text-xl leading-tight font-medium md:text-[32px] ${tall ? "uppercase" : ""}`}>{title}</h3>
          <p className="text-sm leading-snug font-light md:text-xl">{text}</p>
        </li>
      ))}
    </ul>
  );
}

export default function ForOrganizersPage() {
  return (
    <MarketingPage wash="wash-organizers">
      <MarketingHero
        title="Run your event. We'll handle the heavy lifting."
        art="/pages/title-organizers.svg"
        artWidth={515}
        text="Create events, sell tickets, manage attendees, track performance and keep your team in sync — all from one place."
      />

      <section className="mx-auto w-full max-w-[1376px] px-6 pt-20">
        <SectionTitle>Events are complicated enough. Your tools shouldn&apos;t be.</SectionTitle>
        <IconCards cards={problems} columns="grid-cols-2 lg:grid-cols-4" />
        <p className="mt-10 text-center text-2xl font-light text-white/60 md:text-[40px]">Convia brings it all together.</p>
      </section>

      <section className="pt-20 md:pt-28">
        <SectionTitle className="px-6">One workspace. Every part of your event.</SectionTitle>
        <FeatureRail items={workspace} art="/pages/art-workspace.webp" artAlt="People celebrating at a Convia event" />
      </section>

      <section className="mx-auto w-full max-w-[1376px] px-6 pt-20 md:pt-32">
        <SectionTitle>From idea to published event in minutes.</SectionTitle>
        <IconCards cards={publishing} columns="grid-cols-2 lg:grid-cols-5" tall />
      </section>

      <section className="mx-auto grid w-full max-w-[1376px] items-center gap-12 px-6 pt-20 md:pt-32 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-5xl leading-[0.95] font-medium tracking-tight md:text-[80px]">Turn interest into attendance.</h2>
          <p className="mt-6 max-w-[560px] text-base font-light md:text-xl">
            Create ticket types, set pricing and quantities, manage sales and give attendees a seamless path from discovery to checkout.
          </p>
          <p className="mt-6 text-lg font-semibold md:text-2xl">Feature list:</p>
          <ul className="mt-2 list-disc pl-6 text-base font-light md:text-2xl md:leading-tight">
            {ticketFeatures.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
        <div className="relative mx-auto aspect-[630/500] w-full max-w-[630px]">
          <Image src="/pages/metric-vip.webp" alt="VIP tickets: 180 of 300 sold" width={755} height={303} className="absolute top-0 left-0 h-auto w-[80%]" />
          <Image src="/pages/metric-attendees.webp" alt="896 attendees" width={438} height={397} className="absolute top-[20%] left-[20%] h-auto w-[46%]" />
          <Image src="/pages/metric-vvip.webp" alt="VVIP tickets: 64 of 100 sold" width={748} height={242} className="absolute right-0 bottom-[2%] h-auto w-[79%]" />
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1376px] px-6 pt-20 md:pt-32">
        <SectionTitle>Great events start before event day.</SectionTitle>
        <ol className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-10 text-sm font-light uppercase md:mt-20 md:text-2xl lg:flex-nowrap lg:justify-between">
          {journey.map((stop, position) => (
            <li key={stop} className={`whitespace-nowrap ${position % 2 ? "lg:mt-16" : ""}`}>{stop}</li>
          ))}
        </ol>
      </section>

      <section className="pt-20 md:pt-32">
        <SectionTitle className="px-6">Your Team, Your Rules</SectionTitle>
        <FeatureRail items={roles} art="/pages/art-team.webp" artAlt="An event team posing together" mirrored />
      </section>

      <section className="mx-auto w-full max-w-[1376px] px-6 pt-20 md:pt-32">
        <SectionTitle>
          When the doors open,
          <br />
          Convia keeps up.
        </SectionTitle>
        <ul className="mt-10 grid gap-10 text-center md:mt-20 md:grid-cols-3">
          {door.map((stat) => (
            <li key={stat.tags[0]} className="flex flex-col items-center">
              <p className="font-display text-7xl leading-none xl:text-9xl">{stat.value}</p>
              <p className="text-2xl font-light md:text-[40px]">{stat.label}</p>
              <ul className="mt-4 flex flex-wrap justify-center gap-2">
                {stat.tags.map((tag) => (
                  <li key={tag} className="rounded-full bg-white/10 px-4 py-2 text-xs md:text-base">{tag}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-[1376px] px-6 pt-20 md:pt-32">
        <SectionTitle>Your event, at a glance.</SectionTitle>
        <Image
          src="/pages/art-glance.webp"
          alt="A sample event ticket with its conversion, attendance, tickets sold and revenue figures"
          width={960}
          height={356}
          sizes="(min-width: 1008px) 960px, 100vw"
          className="mx-auto mt-10 h-auto w-full max-w-[960px] md:mt-16"
        />
      </section>

      <section className="mx-auto w-full max-w-[1376px] px-6 pt-20 md:pt-32">
        <SectionTitle className="max-w-[900px]">Whether you&apos;re organizing your first event or your fiftieth.</SectionTitle>
        <IconCards cards={audiences} columns="grid-cols-2 lg:grid-cols-4" />
      </section>

      <section className="mx-auto w-full max-w-[1376px] px-6 pt-20 md:pt-32">
        <SectionTitle>Less admin. More event.</SectionTitle>
        <ul className="mt-10 grid items-start gap-4 md:mt-20 md:grid-cols-2 lg:grid-cols-4">
          {benefits.map((benefit) => (
            <li key={benefit.title} className={`${benefit.style} rounded-3xl p-6 text-black lg:min-h-[260px]`}>
              <h3 className={`${benefit.heading} font-display text-5xl leading-[0.95] tracking-tight lg:text-4xl xl:text-5xl`}>{benefit.title}</h3>
              <p className="mt-4 text-lg leading-tight font-light xl:text-2xl xl:leading-tight">{benefit.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <ClosingCta
        tone="warm"
        title="Ready to create your next event?"
        text="Build it with Convia and give your audience an experience worth showing up for."
        actions={[
          { href: contactHref, label: "Talk to Our Events Team", kind: "glass" },
          { href: "/signup", label: "Create an Event", kind: "lime" },
        ]}
      />
    </MarketingPage>
  );
}
