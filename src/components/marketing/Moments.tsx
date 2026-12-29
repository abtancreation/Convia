"use client";

import Image from "next/image";
import Link from "next/link";
import { useAutoAdvance } from "@/hooks/useAutoAdvance";

const create = { label: "Create an Event", href: "/signup" };

const moments = [
  { name: ["Concerts", "& Festivals"], text: "Manage large audiences, ticketing and entry.", photo: "concerts", colour: "#ff93f0", ink: "#000", action: { label: "Explore Events", href: "/events" } },
  { name: ["Conferences", "& Summits"], text: "Registration, attendee management and event operations.", photo: "conferences", colour: "#aeec01", ink: "#000", action: create },
  { name: ["Corporate", "Events"], text: "Create professional experiences for teams, clients and partners.", photo: "corporate", colour: "#ffcf01", ink: "#000", action: create },
  { name: ["Workshops &", "Masterclasses"], text: "Simple registration and ticket management.", photo: "workshops", colour: "#9267f4", ink: "#fff", action: create },
  { name: ["Campus", "Events"], text: "Manage student events, registrations and attendance.", photo: "campus", colour: "#02ba5a", ink: "#fff", action: create },
  { name: ["Community", "Events"], text: "Bring your community together and keep everyone connected.", photo: "community", colour: "#ff6f00", ink: "#fff", action: create },
];

export function Moments() {
  const { index, setIndex, pause } = useAutoAdvance(moments.length);
  return (
    <section aria-label="Kinds of events" className="relative mt-20 bg-black md:mt-32">
      <h2 className="relative z-10 mx-auto max-w-[1376px] px-6 pt-10 text-[32px] leading-none font-light text-white/60 md:text-[64px]">
        <span className="block max-w-[900px]">Built for the moments that bring people together.</span>
      </h2>
      <div className="relative mt-4 h-[600px] overflow-hidden md:h-[720px]">
        <div
          className="flex h-full flex-col transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `translateY(-${index * 100}%)` }}
        >
          {moments.map((moment, position) => (
            <article key={moment.photo} inert={position !== index} className="relative flex h-full shrink-0 flex-col md:block">
              <div className="relative h-[300px] w-full md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[55%]">
                <Image src={`/pages/photo-${moment.photo}.webp`} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent md:bg-[linear-gradient(to_right,black,transparent_45%),linear-gradient(to_top,black,transparent_30%),linear-gradient(to_bottom,black,transparent_15%)]" />
              </div>
              <div className="relative mx-auto flex h-full w-full max-w-[1376px] flex-col items-start justify-center px-6">
                <h3 className="font-display text-[48px] leading-[0.9] tracking-tight md:text-[96px]" style={{ color: moment.colour }}>
                  {moment.name[0]}
                  <br />
                  {moment.name[1]}
                </h3>
                <p className="mt-4 max-w-[560px] text-lg leading-tight font-light md:text-4xl md:leading-tight">{moment.text}</p>
                <Link {...pause} href={moment.action.href} className="mt-8 rounded-full px-10 py-4 text-base font-medium transition hover:brightness-110 md:px-16 md:py-5 md:text-xl" style={{ background: moment.colour, color: moment.ink }}>
                  {moment.action.label}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
      <div {...pause} className="mx-auto flex max-w-[1376px] justify-center gap-1 px-6 py-4 md:justify-start">
        {moments.map((moment, position) => (
          <button key={moment.photo} type="button" aria-label={moment.name.join(" ")} aria-current={position === index ? "true" : undefined} onClick={() => setIndex(position)} className="group flex h-6 cursor-pointer items-center px-1">
            <span className="h-1.5 w-6 rounded-full bg-white/20 group-aria-[current=true]:w-12 group-aria-[current=true]:bg-white" />
          </button>
        ))}
      </div>
    </section>
  );
}
