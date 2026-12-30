import Image from "next/image";
import Link from "next/link";
import { contactHref } from "./links";

type Props = {
  title: string;
  art: string;
  artWidth: number;
  text: string;
  /** Show the two smaller counters under the buttons. */
  counters?: boolean;
};

/* Floating pieces around the ticket, as percentages of the artwork box taken from the design. */
const floating = [
  { src: "badge-attendees", alt: "1,248 attendees", width: 302, left: "11.3%", top: "17%", size: "16.3%" },
  { src: "card-detty", alt: "Detty Dec. Fest, Concert", width: 540, left: "9.6%", top: "34.7%", size: "29.1%" },
  { src: "badge-hosted", alt: "200+ events hosted", width: 245, left: "5.2%", top: "52.2%", size: "13.1%" },
  { src: "card-artsoul", alt: "Art & Soul Festival", width: 516, left: "5.9%", top: "64.2%", size: "27.8%" },
];

export function MarketingHero({ title, art, artWidth, text, counters = false }: Props) {
  return (
    <section className="relative mx-auto flex w-full max-w-[108rem] flex-col overflow-clip px-6 pt-12 lg:min-h-[min(54vw,58.125rem)] lg:flex-row lg:px-20 lg:pt-[11.25rem]">
      <div className="relative z-10 w-full max-w-[40.75rem] lg:w-1/2 lg:max-w-[48.25rem] lg:pl-[7.5rem]">
        <h1 className="lg:h-[12rem]">
          <span className="sr-only">{title}</span>
          {/* The headline is artwork from the design until the Ganky font is licensed for the web. */}
          <Image src={art} alt="" width={artWidth} height={198} preload className="h-auto w-full" style={{ maxWidth: artWidth }} />
        </h1>
        <p className="mt-6 text-base font-light md:text-2xl md:leading-tight lg:min-h-[4.5rem] lg:w-[45.5rem] lg:leading-none">{text}</p>
        <div className="mt-8 flex flex-wrap gap-3 md:mt-10 lg:gap-4">
          <Link href={contactHref} className="flex h-12 items-center rounded-full border border-white/20 px-6 text-sm transition hover:bg-white/10 md:text-base">
            Talk to Our Events Team
          </Link>
          <Link href="/create" className="flex h-12 items-center rounded-full bg-white px-6 text-sm font-medium text-black transition hover:bg-brand-800 hover:text-white md:text-base">
            Create an Event
          </Link>
        </div>
        {counters && (
          <div className="mt-10 flex flex-wrap items-center gap-6 lg:mt-20">
            <Image src="/pages/badge-attended.webp" alt="150+ events attended" width={133} height={40} />
            <Image src="/pages/badge-participants.webp" alt="300+ participants engaged" width={144} height={40} />
          </div>
        )}
      </div>
      <div className="relative mx-auto mt-10 aspect-[928/900] w-full max-w-[58rem] lg:absolute lg:top-0 lg:right-0 lg:mt-0 lg:w-[54%]">
        <Image
          src="/pages/hero-ticket.webp"
          alt="An event ticket for Singles Hangout by Abtan Creation"
          width={906}
          height={1277}
          preload
          sizes="(min-width: 1024px) 45vw, 80vw"
          className="absolute top-[3%] left-[22%] h-auto w-[78%] [mask-image:linear-gradient(to_bottom,black_55%,transparent_82%)]"
        />
        {floating.map((piece, i) => (
          <Image
            key={piece.src}
            src={`/pages/${piece.src}.webp`}
            alt={piece.alt}
            width={piece.width}
            height={piece.src.startsWith("card") ? 213 : 80}
            className="bob absolute h-auto"
            style={{ left: piece.left, top: piece.top, width: piece.size, "--bob-delay": `${i * -1.3}s` } as React.CSSProperties}
          />
        ))}
      </div>
    </section>
  );
}
