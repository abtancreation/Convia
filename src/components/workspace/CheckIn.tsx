"use client";

import { goTo } from "@/components/brand/PageCurtain";
import { Add, ArrowLeft2, ScanBarcode, SearchNormal1 } from "iconsax-reactjs";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useScanLink } from "@/hooks/useScanLink";
import { useWork } from "@/hooks/useWork";
import { formatCardTime, formatShortTime } from "@/lib/dates";
import { checkInRate, entryStatus } from "@/lib/workspace";
import { EntryCard } from "./EntryCard";
import { PlanTag, usePlanGate } from "./PlanGate";
import { EntryModal } from "./EntryModals";
import { card, cardTitle, Empty, Metrics, PAGE_SIZE, PageHeader, Pages, smallBrand, Table, wideBrand } from "./ui";

const count = (value: number) => value.toLocaleString("en-NG");

function Figures({ title, rows, total }: { title: string; rows: [string, number][]; total?: number }) {
  return (
    <section className={`${card} lg:w-[23rem]`}>
      <h2 className={cardTitle}>{title}</h2>
      <dl className="mt-4 text-sm">
        {rows.map(([label, value]) => <div key={label} className="flex h-8 items-center justify-between gap-4"><dt className="truncate">{label}</dt><dd className="text-base font-light">{count(value)}</dd></div>)}
        {total !== undefined && <div className="mt-2 flex h-10 items-end justify-between border-t border-line"><dt>Total</dt><dd className="text-base">{count(total)}</dd></div>}
      </dl>
    </section>
  );
}

export function CheckIn() {
  const { work, now, summary, edits, plan, boss } = useWork();
  const { has, allow, gate } = usePlanGate(plan, boss);
  const { open: openScanner, busy: opening } = useScanLink();
  const [adding, setAdding] = useState(false);
  const active = work.entries.filter((entry) => entryStatus(entry, now) === "active");
  const rate = useMemo(() => checkInRate(work.guests), [work.guests]);
  const add = edits && <button type="button" className={smallBrand} onClick={() => allow("entryPoints", () => setAdding(true), work.entries.length)}><Add size="1rem" /> Add Entry Point{!has("entryPoints", work.entries.length) && <PlanTag feature="entryPoints" />}</button>;

  const breakdown: [string, number][] = work.entries.map((entry) => [entry.name, work.guests.filter((guest) => guest.checkedIn?.entryId === entry.id).length]);
  const other = summary.checkedIn - breakdown.reduce((sum, [, value]) => sum + value, 0);
  if (other > 0) breakdown.push(["By hand or removed", other]);

  return (
    <>
      <PageHeader title="Check-in">{add}</PageHeader>
      <Metrics
        className="mt-8 lg:mt-4"
        items={[
          { label: "Registered", value: count(summary.sold), tone: "green" },
          { label: "Checked In", value: count(summary.checkedIn), tone: "lime" },
          { label: "Remaining", value: count(summary.waiting), tone: "orange" },
          { label: "Active Entry Points", value: count(active.length), hint: `of ${work.entries.length}`, tone: "cream" },
        ]}
      />
      {work.entries.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-white">
          <Empty icon={<ScanBarcode size="1.75rem" />} title="No entry points yet" text="An entry point is a door or gate. Each one gets its own scanner link for your staff.">
            {edits && <button type="button" className={wideBrand} onClick={() => allow("entryPoints", () => setAdding(true), work.entries.length)}><Add size="1.25rem" /> Create Entry Point</button>}
          </Empty>
        </div>
      ) : (
        <>
          <button type="button" disabled={opening} onClick={() => openScanner((active[0] ?? work.entries[0]).id)} className={`${wideBrand} mt-8 h-14 lg:hidden`}>Open Scanner</button>
          <div className="lg:min-h-[24.5rem]">
            <div className="mt-8 mb-4 flex items-end justify-between lg:mt-6">
              <div>
                <h2 className="text-2xl leading-none font-bold">Entry Point</h2>
                <p className="mt-1.5 text-sm leading-none font-light">Manage where attendees enter your event.</p>
              </div>
              <button type="button" disabled={opening} onClick={() => openScanner((active[0] ?? work.entries[0]).id)} className={`${smallBrand} max-lg:hidden`}><ScanBarcode size="1rem" /> Open Scanner</button>
            </div>
            <ul className="grid gap-4 lg:grid-cols-3 lg:gap-6">
              {work.entries.map((entry) => <li key={entry.id}><EntryCard entry={entry} /></li>)}
            </ul>
          </div>
          <div className="mt-4 flex flex-col gap-4 lg:mt-6 lg:-ml-[5.5rem] lg:flex-row lg:items-start lg:gap-6">
            <Figures title="Entry-point breakdown" rows={breakdown} total={summary.checkedIn} />
            {rate.length > 0 && <Figures title="Current check-in rate" rows={rate.map((slot) => [formatCardTime(slot.at), slot.count])} />}
          </div>
        </>
      )}
      {gate}
      {adding && <EntryModal onClose={() => setAdding(false)} />}
    </>
  );
}

/** One entry point and everyone who came in through it. */
export function EntryDetail({ entryId }: { entryId: string }) {
  const { work, base } = useWork();
  const { open: openScanner, busy: opening } = useScanLink();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const entry = work.entries.find((item) => item.id === entryId);
  const names = new Map(work.tickets.map((ticket) => [ticket.id, ticket.name]));

  const found = useMemo(() => {
    const text = query.trim().toLowerCase();
    return work.guests
      .filter((guest) => guest.checkedIn?.entryId === entryId && (!text || `${guest.name} ${guest.id}`.toLowerCase().includes(text)))
      .sort((a, b) => b.checkedIn!.at.localeCompare(a.checkedIn!.at));
  }, [work.guests, entryId, query]);
  const at = Math.min(page, Math.max(1, Math.ceil(found.length / PAGE_SIZE)));

  const back = <Link href={`${base}/check-in`} className="flex w-fit items-center gap-1 font-medium hover:underline"><ArrowLeft2 size="1rem" /> Back to Check-in</Link>;
  if (!entry) return <>{back}<p className="mt-8 text-lg">This entry point was deleted.</p></>;

  return (
    <>
      <div className="hidden lg:block"><PageHeader title="Check-in" /></div>
      <div className="lg:mt-4">{back}</div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[28.8125rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4">
          <EntryCard entry={entry} alone onDeleted={() => goTo(`${base}/check-in`)} />
          <button type="button" disabled={opening} onClick={() => openScanner(entry.id)} className={`${wideBrand} h-14`}>Open Scanner</button>
        </div>
        <section className="lg:rounded-2xl lg:bg-white lg:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <h2 className="mt-4 text-xl leading-none font-semibold lg:mt-0 lg:text-2xl lg:font-medium">Checked in here</h2>
            <label className="flex h-12 items-center gap-2 rounded-full border border-line bg-white px-5 focus-within:border-brand lg:h-[2.625rem] lg:w-80">
              <SearchNormal1 size="1rem" className="shrink-0" />
              <span className="sr-only">Search check-ins</span>
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search name or ticket ID" className="w-full min-w-0 bg-transparent text-base font-light outline-none placeholder:text-[#767676] lg:text-sm" />
            </label>
          </div>
          {found.length === 0 ? (
            <p className="py-16 text-center font-light text-[#5c5c5c]">{query ? "Nobody matches that search." : "Nobody has come in here yet."}</p>
          ) : (
            <>
              <div className="mt-4 hidden lg:block">
                <Table label={`Checked in at ${entry.name}`} head={["Attendee", "Ticket", "Ticket ID", "Time"]} rows={found.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE).map((guest) => ({ key: guest.id, cells: [guest.name, names.get(guest.ticketId) ?? "—", guest.id, formatShortTime(guest.checkedIn!.at)] }))} />
              </div>
              <ul className="mt-4 flex flex-col gap-4 lg:hidden">
                {found.slice(0, page * PAGE_SIZE).map((guest) => (
                  <li key={guest.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4">
                    <p className="min-w-0"><strong className="block truncate font-semibold">{guest.name}</strong><span className="mt-1 block truncate text-sm text-[#5c5c5c]">{names.get(guest.ticketId)} · {guest.id}</span></p>
                    <span className="shrink-0 text-sm font-medium">{formatCardTime(guest.checkedIn!.at)}</span>
                  </li>
                ))}
              </ul>
              <Pages page={at} total={found.length} onPage={setPage} shown={page * PAGE_SIZE} onMore={() => setPage(page + 1)} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
