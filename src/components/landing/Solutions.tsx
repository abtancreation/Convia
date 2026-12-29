import { ArrowRight } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";

/* Illustration boxes on the 246 x 461 card in the design. */
const services = [
  { title: "Plan", art: "art-plan", x: 0, y: 0, width: 246.4 },
  { title: "Promote", art: "art-promote", x: 0, y: 17, width: 246.4 },
  { title: "Ticket", art: "art-ticket", x: 0, y: 0, width: 246.4 },
  { title: "Execute", art: "art-execute", x: 0, y: 38, width: 246.4 },
  { title: "Measure", art: "art-measure", x: -14.6, y: 36, width: 265 },
];

export function Solutions() {
  return (
    <section id="solutions" className="relative mx-auto w-full max-w-[86rem] px-6 pt-16 md:pt-28 lg:-mt-5 lg:pt-0">
      <div className="flex flex-col items-center gap-4 text-center lg:flex-row lg:items-start lg:justify-between lg:text-left">
        <h2 className="text-[2rem] leading-none font-bold tracking-[-0.05em] md:text-[4rem]">
          You bring the vision.
          <br />
          We handle the rest.
        </h2>
        <p className="max-w-[18.75rem] text-sm leading-none md:max-w-[28.5625rem] md:text-2xl md:leading-none">
          Don&apos;t want to manage every detail yourself? Our events team can help plan, coordinate, promote and execute
          your event from start to finish.
        </p>
      </div>
      <ul className="mt-12 grid grid-cols-2 gap-3 lg:mt-[5.1875rem] lg:grid-cols-5 lg:gap-6">
        {services.map((service) => (
          <li
            key={service.title}
            className="relative aspect-[246/461] overflow-hidden rounded-2xl bg-white/10 last:col-span-2 last:aspect-[392/220] lg:last:col-span-1 lg:last:aspect-[246/461]"
          >
            <Image
              src={`/landing/${service.art}.webp`}
              alt=""
              width={370}
              height={420}
              sizes="250px"
              className="absolute h-auto max-w-none in-[li:last-child]:max-lg:!top-[-8%] in-[li:last-child]:max-lg:!left-0 in-[li:last-child]:max-lg:!w-[58%]"
              style={{ left: `${(service.x / 246.4) * 100}%`, top: `${(service.y / 461) * 100}%`, width: `${(service.width / 246.4) * 100}%` }}
            />
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black via-black/90 to-transparent" />
            <h3 className="absolute bottom-6 left-5 text-[clamp(1.75rem,3vw,3rem)] leading-none font-bold in-[li:last-child]:max-lg:right-6 in-[li:last-child]:max-lg:left-auto">
              {service.title}
            </h3>
          </li>
        ))}
      </ul>
      <div className="mt-10 flex justify-center md:mt-16 lg:mt-10">
        <Link href="/event-solutions" className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-6 py-3 text-xs font-medium transition hover:bg-brand-800 md:h-[4.5rem] md:gap-3 md:px-16 md:py-0 md:text-xl">
          Explore Event Solutions
          <ArrowRight size="1.5rem" />
        </Link>
      </div>
    </section>
  );
}
