import Image from "next/image";
import type { ConviaEvent } from "@/types";

const titles = {
  summary: { text: "Order Summary", src: "/events/title-summary.svg", width: 185, height: 79 },
  completed: { text: "Order Completed", src: "/events/title-completed.svg", width: 215, height: 77 },
};

/** Event artwork fading into black, with the page title on top. */
export function OrderBanner({ event, title }: { event: ConviaEvent; title: keyof typeof titles }) {
  const image = event.wideBanner ?? event.cover ?? event.poster;
  const lettering = titles[title];
  return (
    <div className="relative flex h-[5.125rem] items-center overflow-hidden rounded-2xl bg-black px-6 md:h-[9.375rem] md:rounded-3xl md:px-10">
      <div className={`absolute inset-y-0 right-0 bg-gradient-to-br from-brand to-yellow ${event.wideBanner ? "w-[77%]" : "w-1/2"}`}>
        {image && <Image src={image} alt="" fill sizes="(min-width: 1024px) 40vw, 80vw" className="object-cover object-[50%_25%]" />}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,black_5%,transparent_45%)]" />
      </div>
      <h2 className="relative">
        <span className="sr-only">{lettering.text}</span>
        {/* Artwork from the design until the Ganky font is licensed for the web. */}
        <Image src={lettering.src} alt="" width={lettering.width} height={lettering.height} unoptimized className="h-[2.6rem] w-auto md:h-[4.8rem]" />
      </h2>
    </div>
  );
}
