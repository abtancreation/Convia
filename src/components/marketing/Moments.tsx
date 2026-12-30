"use client";

import Image from "next/image";
import Link from "next/link";
import { Lettering, type LetteringName } from "@/components/ui/Lettering";
import { useScrollSteps } from "@/hooks/useScrollSteps";

const create = { label: "Create an Event", href: "/create" };

const moments = [
  { name: ["Concerts", "& Festivals"], text: "Manage large audiences, ticketing and entry.", photo: "concerts", colour: "#ff93f0", ink: "#000", action: { label: "Explore Events", href: "/events" } },
  { name: ["Conferences", "& Summits"], text: "Registration, attendee management and event operations.", photo: "conferences", colour: "#aeec01", ink: "#000", action: create },
  { name: ["Corporate", "Events"], text: "Create professional experiences for teams, clients and partners.", photo: "corporate", colour: "#ffcf01", ink: "#000", action: create },
  { name: ["Workshops &", "Masterclasses"], text: "Simple registration and ticket management.", photo: "workshops", colour: "#9267f4", ink: "#fff", action: create },
  { name: ["Campus", "Events"], text: "Manage student events, registrations and attendance.", photo: "campus", colour: "#02ba5a", ink: "#fff", action: create },
  { name: ["Community", "Events"], text: "Bring your community together and keep everyone connected.", photo: "community", colour: "#ff6f00", ink: "#fff", action: create },
];

/**
 * The block stays where it is while you scroll, and only the words and the photo
 * change. Each photo fades in over the last one, so the screen never dips to black.
 */
export function Moments() {
  const { ref, index, still, goTo } = useScrollSteps(moments.length);
  return (
    <section aria-label="Kinds of events" className="relative mt-20 bg-black md:mt-32">
      <div ref={ref} className="motion-reduce:!h-auto" style={{ height: `${100 + (moments.length - 1) * 70}svh` }}>
        <div className="sticky top-0 flex h-svh flex-col overflow-clip pt-20 pb-2 lg:pt-32 motion-reduce:static motion-reduce:h-auto">
          <h2 className="relative z-10 mx-auto w-full max-w-[86rem] px-6 text-[clamp(1.5rem,min(6.5svh,8vw),4rem)] leading-none font-light text-white/60">
            <span className="block max-w-[14em]">Built for the moments that bring people together.</span>
          </h2>
          <div className="relative mt-4 min-h-0 flex-1">
            {moments.map((moment, position) => {
              const shown = still || position <= index;
              const active = still || position === index;
              return (
                <article key={moment.photo} inert={!active} className="absolute inset-0 flex flex-col md:block motion-reduce:relative motion-reduce:h-[40rem]">
                  <div className={`relative h-[38%] w-full shrink-0 overflow-clip transition-opacity duration-[800ms] ease-[cubic-bezier(0.5,0,0.69,1)] md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[55%] ${shown ? "opacity-100" : "opacity-0"}`}>
                    <Image
                      src={`/pages/photo-${moment.photo}.webp`}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 55vw, 100vw"
                      className={`object-cover transition-transform duration-[1200ms] ease-out ${shown ? "scale-100" : "scale-110"}`}
                    />
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent md:bg-[linear-gradient(to_right,black,transparent_45%),linear-gradient(to_top,black,transparent_30%),linear-gradient(to_bottom,black,transparent_15%)]" />
                  </div>
                  {/* The old words leave before the new ones arrive, so they never overlap. */}
                  <div
                    className={`relative mx-auto flex min-h-0 w-full max-w-[86rem] flex-1 flex-col items-start justify-center px-6 transition-[opacity,translate] ease-out md:h-full ${
                      active ? "translate-y-0 opacity-100 delay-200 duration-500" : `opacity-0 duration-200 ${position < index ? "-translate-y-6" : "translate-y-6"}`
                    }`}
                  >
                    <h3 className="[--lettering:min(1,var(--fit))] [--fit:0.62] md:[--fit:0.8] lg:[--fit:1]"><Lettering name={`moment-${moment.photo}` as LetteringName} text={moment.name.join(" ")} className="max-h-[24svh] object-contain object-left" /></h3>
                    <p className="mt-3 max-w-[35rem] text-base leading-tight font-light md:mt-4 md:text-[clamp(1.25rem,4svh,2.25rem)]">{moment.text}</p>
                    <Link href={moment.action.href} className="mt-4 rounded-full px-10 py-3 text-base font-medium transition hover:brightness-110 md:mt-8 md:px-16 md:py-5 md:text-xl" style={{ background: moment.colour, color: moment.ink }}>
                      {moment.action.label}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mx-auto flex w-full max-w-[86rem] justify-center gap-1 px-6 py-2 md:justify-start motion-reduce:hidden">
            {moments.map((moment, position) => (
              <button key={moment.photo} type="button" aria-label={moment.name.join(" ")} aria-current={position === index ? "true" : undefined} onClick={() => goTo(position)} className="group flex h-6 cursor-pointer items-center px-1">
                <span className="h-1.5 w-6 rounded-full bg-white/20 transition-all group-aria-[current=true]:w-12 group-aria-[current=true]:bg-white" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
