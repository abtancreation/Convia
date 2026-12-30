import { Microphone2, Monitor, MusicPlaylist, Reserve, Teacher, type Icon } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import type { CardTheme } from "@/types";
import { themes } from "./TicketCard";

/** Things people could host. These keep the ticket rows full while there are few events. */
export const ideas: { title: string; text: string; theme: CardTheme; Icon: Icon }[] = [
  { title: "Host a concert", text: "Sell tickets, then scan guests in at the gate.", theme: "yellow", Icon: Microphone2 },
  { title: "Run a tech meetup", text: "Free or paid, in person or online.", theme: "orange", Icon: Monitor },
  { title: "Throw a party", text: "Share one link and see who is coming.", theme: "pink", Icon: MusicPlaylist },
  { title: "Teach a workshop", text: "Take payment before anyone sits down.", theme: "lime", Icon: Teacher },
  { title: "Open a food fair", text: "Several gates, one guest list.", theme: "purple", Icon: Reserve },
];

/** The same ticket as an event card, inviting people to create one. */
export function IdeaCard({ idea: { title, text, theme: name, Icon }, stacked = false }: { idea: (typeof ideas)[number]; stacked?: boolean }) {
  const theme = themes[name];
  return (
    <article className="@container relative w-full text-black">
      {stacked && <div aria-hidden className={`ticket-mask absolute inset-0 -translate-x-[5.8%] ${theme.back}`} />}
      <div className={`ticket-mask relative flex aspect-[321/500] flex-col px-[13.5cqw] pt-[15.8cqw] pb-[12cqw] ${theme.tint}`}>
        <div className={`relative flex aspect-[234/190] w-full shrink-0 items-center justify-center overflow-hidden rounded-t-[6.7cqw] ${theme.back} ${name === "purple" ? "text-white" : "text-black"}`}>
          {/* The people around the table from the logo, very large and faint. */}
          <Image src="/landing/logo.svg" alt="" width={241} height={71} unoptimized className="absolute left-[-14%] h-[130%] w-auto max-w-none object-cover object-left opacity-25" />
          <Icon size="26cqw" variant="Bold" className="relative" />
        </div>
        <h3 className="mt-[6cqw] text-[max(1.125rem,8.4cqw)] leading-[1.1] font-bold tracking-tight">{title}</h3>
        <p className={`mt-[3cqw] text-[max(0.8125rem,4.6cqw)] leading-snug ${theme.meta}`}>{text}</p>
        <Link href="/create" aria-label={`${title}: create an event`} className={`mt-auto flex min-h-8 items-center justify-center rounded-full py-[3cqw] text-[max(0.6875rem,3.4cqw)] font-medium transition hover:bg-brand-800 hover:text-white ${theme.button}`}>
          Create an Event
        </Link>
      </div>
    </article>
  );
}
