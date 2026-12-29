"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { contactHref } from "./links";

const views = [
  { id: "platform", label: "Organizer Platform" },
  { id: "managed", label: "Managed Events" },
] as const;

const managed = ["Event planning", "Ticketing & registration", "Attendee management", "Event operations", "On-site support", "Post-event reporting"];

export function PlanSwitcher({ children }: { children: ReactNode }) {
  const [view, setView] = useState<(typeof views)[number]["id"]>("platform");
  return (
    <>
      <div className="mx-auto flex w-fit max-w-full gap-2 md:gap-4">
        {views.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={view === item.id}
            onClick={() => setView(item.id)}
            className="h-12 cursor-pointer rounded-full bg-white/10 px-5 text-sm transition hover:bg-white/15 aria-pressed:bg-brand aria-pressed:font-medium md:px-10 md:text-xl"
          >
            {item.label}
          </button>
        ))}
      </div>
      {view === "platform" ? (
        children
      ) : (
        <div className="mx-auto mt-16 max-w-[640px] rounded-3xl bg-[#1e1e1e] p-8 text-center md:mt-20 md:p-12">
          <h2 className="text-3xl font-bold tracking-[-0.05em] md:text-5xl">Managed Events</h2>
          <p className="mt-4 text-base font-light md:text-xl">
            For organizations that want Convia to take a more hands-on role in delivering the event.
          </p>
          <ul className="mx-auto mt-6 w-fit list-disc pl-5 text-left text-base font-light md:text-lg">
            {managed.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Link href={contactHref} className="mt-8 inline-flex h-14 items-center rounded-full bg-[#aeec01] px-10 font-medium text-black transition hover:bg-brand-800 hover:text-white">
            Talk to Our Events Team
          </Link>
        </div>
      )}
    </>
  );
}
