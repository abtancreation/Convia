"use client";

import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { useScrollSteps } from "@/hooks/useScrollSteps";

const create = { label: "Create an Event", href: "/signup" };

const moments = [
  { name: ["Concerts", "& Festivals"], text: "Manage large audiences, ticketing and entry.", photo: "concerts", colour: "#ff93f0", ink: "#000", action: { label: "Explore Events", href: "/events" } },
  { name: ["Conferences", "& Summits"], text: "Registration, attendee management and event operations.", photo: "conferences", colour: "#aeec01", ink: "#000", action: create },
  { name: ["Corporate", "Events"], text: "Create professional experiences for teams, clients and partners.", photo: "corporate", colour: "#ffcf01", ink: "#000", action: create },
  { name: ["Workshops &", "Masterclasses"], text: "Simple registration and ticket management.", photo: "workshops", colour: "#9267f4", ink: "#fff", action: create },
  { name: ["Campus", "Events"], text: "Manage student events, registrations and attendance.", photo: "campus", colour: "#02ba5a", ink: "#fff", action: create },
  { name: ["Community", "Events"], text: "Bring your community together and keep everyone connected.", photo: "community", colour: "#ff6f00", ink: "#fff", action: create },
];

/** One kind of event per screen of scrolling, with the photo drifting behind its words. */
export function Moments() {
  const { ref, index, still, goTo } = useScrollSteps(moments.length);
  return (
    <section aria-label="Kinds of events" className="relative mt-20 bg-black md:mt-32">
      <div ref={ref} className="motion-reduce:!h-auto" style={{ height: `${100 + (moments.length - 1) * 70}svh` }}>
        <div className="sticky top-0 flex h-svh flex-col overflow-clip pt-20 pb-2 lg:pt-32 motion-reduce:static motion-reduce:h-auto">
          <h2 className="relative z-10 mx-auto w-full max-w-[1376px] px-6 text-[clamp(24px,min(6.5svh,8vw),64px)] leading-none font-light text-white/60">
            <span className="block max-w-[14em]">Built for the moments that bring people together.</span>
          </h2>
          <div className="relative mt-4 min-h-0 flex-1 overflow-clip motion-reduce:overflow-visible">
            {moments.map((moment, position) => (
              <article
                key={moment.photo}
                inert={!still && position !== index}
                style={{ "--i": position } as CSSProperties}
                className="absolute inset-0 flex flex-col overflow-clip [transform:translate3d(0,calc((var(--i)_-_var(--step,0))*100%),0)] md:block motion-reduce:relative motion-reduce:h-[640px] motion-reduce:[transform:none]"
              >
                <div className="relative h-[38%] w-full shrink-0 overflow-clip md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[55%]">
                  <div className="absolute inset-0 [transform:translate3d(0,calc((var(--i)_-_var(--step,0))*-60%),0)] motion-reduce:[transform:none]">
                    <Image src={`/pages/photo-${moment.photo}.webp`} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover" />
                  </div>
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent md:bg-[linear-gradient(to_right,black,transparent_45%),linear-gradient(to_top,black,transparent_30%),linear-gradient(to_bottom,black,transparent_15%)]" />
                </div>
                <div className="relative mx-auto flex min-h-0 w-full max-w-[1376px] flex-1 flex-col items-start justify-center px-6 [transform:translate3d(0,calc((var(--i)_-_var(--step,0))*25%),0)] md:h-full motion-reduce:[transform:none]">
                  <h3 className="font-display text-[clamp(36px,min(10svh,13.5vw),96px)] leading-[0.9] tracking-tight" style={{ color: moment.colour }}>
                    {moment.name[0]}
                    <br />
                    {moment.name[1]}
                  </h3>
                  <p className="mt-3 max-w-[560px] text-base leading-tight font-light md:mt-4 md:text-[clamp(20px,4svh,36px)]">{moment.text}</p>
                  <Link href={moment.action.href} className="mt-4 rounded-full px-10 py-3 text-base font-medium transition hover:brightness-110 md:mt-8 md:px-16 md:py-5 md:text-xl" style={{ background: moment.colour, color: moment.ink }}>
                    {moment.action.label}
                  </Link>
                </div>
              </article>
            ))}
          </div>
          <div className="mx-auto flex w-full max-w-[1376px] justify-center gap-1 px-6 py-2 md:justify-start motion-reduce:hidden">
            {moments.map((moment, position) => (
              <button key={moment.photo} type="button" aria-label={moment.name.join(" ")} aria-current={position === index ? "true" : undefined} onClick={() => goTo(position)} className="group flex h-6 cursor-pointer items-center px-1">
                <span className="h-1.5 w-6 rounded-full bg-white/20 group-aria-[current=true]:w-12 group-aria-[current=true]:bg-white" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
