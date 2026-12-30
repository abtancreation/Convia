"use client";

import { ArrowRight, Calendar, Clock, Location, SearchNormal1 } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { categoryTabs } from "@/components/categories";
import { SoldBar } from "@/components/ui/SoldBar";
import { PreviewNote } from "@/components/PreviewNote";
import { useAppSelector } from "@/hooks/store";
import { useNow } from "@/hooks/useNow";
import { roleInfo } from "@/lib/access";
import { formatCardDate, formatCardTime } from "@/lib/dates";
import { summarize } from "@/lib/workspace";
import type { WorkspaceEvent } from "@/types";

const looks = [
  { tint: "bg-green-tint", ink: "text-[#1b6334]", box: "bg-[linear-gradient(to_right,#02ba5a,#015429)]", bar: "bg-green", fill: "#b8e7c1" },
  { tint: "bg-[#fff6ef]", ink: "text-[#823d11]", box: "bg-[linear-gradient(to_right,#ff6f00,#8a3b00)]", bar: "bg-[#ff6f00]", fill: "#ffcdac" },
  { tint: "bg-[#f9f5ff]", ink: "text-[#4a3577]", box: "bg-[linear-gradient(to_right,#9267f4,#553c8e)]", bar: "bg-[#9267f4]", fill: "#e2cffd" },
  { tint: "bg-[#fff3fd]", ink: "text-[#6d4366]", box: "bg-[linear-gradient(to_right,#d37bc7,#6d4366)]", bar: "bg-[#ff93f0]", fill: "#ffc2f7" },
];

function EventCard({ work, look, now }: { work: WorkspaceEvent; look: (typeof looks)[number]; now: number }) {
  const { event } = work;
  const { sold, capacity, revenue } = summarize(work, now);
  const image = event.cover ?? event.poster;
  const share = capacity ? sold / capacity : 0;
  return (
    <article className="flex flex-col text-black sm:h-[17.4375rem] sm:flex-row">
      <div className="relative h-56 shrink-0 overflow-hidden rounded-t-3xl bg-gradient-to-br from-brand to-yellow sm:h-auto sm:w-[51.5%] sm:rounded-l-3xl sm:rounded-tr-none">
        {image && <Image src={image} alt="" fill sizes="(min-width: 1024px) 22vw, 100vw" className="object-cover object-top" />}
        <Link href={`/workspace/${event.slug}`} aria-label={`Manage ${event.title}`} className="absolute right-6 bottom-6 flex h-10 items-center gap-2 rounded-full bg-[#181818] px-6 text-sm font-medium text-white transition hover:bg-brand">
          Manage Event <ArrowRight size="1rem" />
        </Link>
      </div>
      <div className={`flex min-w-0 flex-1 flex-col justify-center rounded-b-3xl p-6 sm:stub-edge sm:rounded-none sm:py-8 sm:pr-9 sm:pl-6 ${look.tint}`}>
        {work.role && work.role !== "owner" && <p className="mb-2 w-fit rounded-full bg-white px-3 py-1.5 text-xs leading-none font-medium text-brand">{roleInfo[work.role].name}</p>}
        {work.cancelled && <p className="mb-2 w-fit rounded-full bg-[#fdeceb] px-3 py-1.5 text-xs leading-none font-medium text-[#b3261e]">Cancelled</p>}
        <h2 className="line-clamp-2 text-2xl leading-[1.1] font-bold">{event.title}</h2>
        <div className={`mt-3 flex flex-col gap-2 text-sm leading-none ${look.ink}`}>
          <p className="flex items-center gap-1"><Location size="1rem" className="shrink-0" /><span className="truncate leading-tight">{event.venue}</span></p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="flex items-center gap-1"><Calendar size="1rem" />{formatCardDate(event.startsAt)}</span>
            <span className="flex items-center gap-1"><Clock size="1rem" />{formatCardTime(event.startsAt)}{event.endLabel && ` - ${event.endLabel}`}</span>
          </p>
        </div>
        <div className="mt-4 overflow-hidden rounded-lg">
          {work.role !== "door" && <p className={`flex flex-col gap-1 px-4 py-3 text-white ${look.box}`}>
            <span className="text-xs leading-none">Total Revenue</span>
            <strong className="text-2xl leading-none font-extrabold">₦{revenue.toLocaleString("en-NG")}</strong>
          </p>}
          {/* The label sits in the middle of what has sold, unless that part is too short for it. */}
          <SoldBar part={sold} whole={capacity} fill={look.fill} className={`h-6 ${look.bar}`}>
            <p className={`absolute inset-y-0 left-0 flex items-center justify-center text-xs leading-none font-bold ${share >= 0.6 ? look.ink : "text-[#1c1405]"}`} style={{ width: share >= 0.6 ? `${share * 86}%` : "100%" }}>{sold.toLocaleString("en-NG")} / {capacity.toLocaleString("en-NG")} tickets sold</p>
          </SoldBar>
        </div>
      </div>
    </article>
  );
}

const filter = "h-11 shrink-0 cursor-pointer rounded-full border border-white/10 bg-black/40 px-4 text-base text-white/80 lg:h-[3.25rem] [&>option]:text-black";

export function MyEvents() {
  const now = useNow();
  const show = useSearchParams().get("show") ?? "";
  const events = useAppSelector((state) => state.workspace.events);
  const draft = useAppSelector((state) => state.organizer.draft);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    return events
      .filter(({ event }) => {
        const past = new Date(event.startsAt).getTime() < now;
        if ((show === "upcoming" && past) || (show === "past" && !past) || show === "drafts") return false;
        if (category && !event.categories.includes(category)) return false;
        if (type && (event.city === "Online") !== (type === "online")) return false;
        return !text || `${event.title} ${event.venue}`.toLowerCase().includes(text);
      })
      .sort((a, b) => Number(new Date(a.event.startsAt).getTime() < now) - Number(new Date(b.event.startsAt).getTime() < now));
  }, [events, show, query, category, type, now]);

  const hasDraft = Boolean(draft.name.trim());
  const draftShown = hasDraft && (show === "drafts" || (show === "" && !query && !category && !type));

  return (
    <main className="flex-1 px-6 pt-2 pb-16 lg:px-20 lg:pt-4">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1>
            <span className="sr-only">My Events</span>
            <Image src="/titles/my-events.svg" alt="" width={208} height={42} unoptimized className="h-auto w-[10.5rem] lg:w-[13rem]" />
          </h1>
          <p className="mt-3 text-base leading-tight font-light">Create, manage, and keep track of all your events in one place.</p>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:gap-4">
          <label className="flex h-[3.25rem] items-center gap-2 rounded-full border border-white/10 bg-black/40 px-6 focus-within:border-white/50 lg:w-[25rem]">
            <SearchNormal1 size="1.25rem" className="shrink-0" />
            <span className="sr-only">Search your events</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events…" className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-white/70" />
          </label>
          <div className="flex gap-3 lg:gap-4">
            <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className={filter}>
              <option value="">Category</option>
              {categoryTabs.map((name) => <option key={name}>{name}</option>)}
            </select>
            <select aria-label="Event type" value={type} onChange={(e) => setType(e.target.value)} className={filter}>
              <option value="">Event Type</option>
              <option value="place">In person</option>
              <option value="online">Online</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-8 max-w-[45.5rem]"><PreviewNote>Preview: these events, people and sales are samples. Your changes stay in this browser tab.</PreviewNote></div>

      {shown.length || draftShown ? (
        <ul className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-x-10 lg:gap-y-10">
          {draftShown && (
            <li className="flex min-h-56 flex-col items-start justify-between rounded-3xl border border-dashed border-white/30 bg-black/30 p-8">
              <div>
                <p className="text-sm text-white/70">Draft</p>
                <h2 className="mt-2 line-clamp-2 text-2xl leading-tight font-bold">{draft.name}</h2>
              </div>
              <Link href="/create?step=registration" className="flex h-12 items-center rounded-full bg-white px-6 font-medium text-black transition hover:bg-brand-50">Continue editing</Link>
            </li>
          )}
          {shown.map((work, i) => <li key={work.event.slug} className="min-w-0"><EventCard work={work} look={looks[i % looks.length]} now={now} /></li>)}
        </ul>
      ) : (
        <div className="mt-6 flex flex-col items-center rounded-3xl bg-white px-6 py-16 text-center text-black">
          <span className="flex size-18 items-center justify-center rounded-full bg-brand-50 text-brand"><Calendar size="1.75rem" /></span>
          <h2 className="mt-6 text-xl font-semibold">{show === "drafts" ? "No drafts" : query || category || type ? "No events match" : "No events yet"}</h2>
          <p className="mt-2 font-light text-[#5c5c5c]">{show === "drafts" ? "Events you start but don’t publish wait here." : query || category || type ? "Try another search or filter." : "Create your first event and start selling tickets."}</p>
          <Link href="/create" className="mt-8 flex h-14 w-full max-w-70 items-center justify-center rounded-full bg-brand font-medium text-white transition hover:bg-brand-800">Create event</Link>
        </div>
      )}
      <Link href="/create" className="mt-8 flex h-14 items-center justify-center rounded-full bg-white font-medium text-black lg:hidden">Create Event</Link>
    </main>
  );
}
