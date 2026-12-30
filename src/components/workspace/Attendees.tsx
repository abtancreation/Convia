"use client";

import { SearchNormal1, User } from "iconsax-reactjs";
import { useMemo, useState } from "react";
import { useWork } from "@/hooks/useWork";
import { formatShortTime } from "@/lib/dates";
import { filterGuests, noGuestFilters, percent, type GuestFilters } from "@/lib/workspace";
import { ExportModal } from "./ExportModal";
import { PlanTag, usePlanGate } from "./PlanGate";
import { GuestModal } from "./GuestModal";
import { Chip, copyEventLink, Empty, EventLink, Metrics, PAGE_SIZE, PageHeader, Pages, smallBrand, Table, viewLink, wideBrand } from "./ui";

const select = "h-10 min-w-0 cursor-pointer rounded-full bg-white px-4 text-sm lg:bg-panel";
const count = (value: number) => value.toLocaleString("en-NG");

export function Attendees() {
  const { work, now, summary, base, role, plan, boss } = useWork();
  const { has, allow, gate } = usePlanGate(plan, boss);
  const [filters, setFilters] = useState<GuestFilters>(noGuestFilters);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<"export" | { guest: string } | null>(null);
  const names = new Map(work.tickets.map((ticket) => [ticket.id, ticket.name]));

  const newest = useMemo(() => [...work.guests].sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)), [work.guests]);
  const found = useMemo(() => filterGuests(newest, filters, now), [newest, filters, now]);
  const lastPage = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const at = Math.min(page, lastPage);
  const change = (next: Partial<GuestFilters>) => {
    setFilters({ ...filters, ...next });
    setPage(1);
  };
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id]);
  const status = (checked: boolean) => <Chip tone={checked ? "green" : "yellow"}>{checked ? "Checked" : "Pending"}</Chip>;

  return (
    <>
      <PageHeader title="Attendees" back={{ href: `${base}/more`, label: "Back to More" }}>
        <EventLink work={work} />
        {summary.sold > 0 && role !== "door" && <button type="button" className={smallBrand} onClick={() => allow("export", () => setOpen("export"))}>Export{picked.length > 0 && ` (${picked.length} selected)`}{!has("export") && <PlanTag feature="export" />}</button>}
      </PageHeader>

      {summary.sold === 0 ? (
        <div className="mt-8 rounded-2xl bg-white lg:mt-4 lg:min-h-[45rem]">
          <Empty icon={<User size="1.75rem" />} title="No attendees yet" text="People show up here as soon as they register.">
            <button type="button" className={wideBrand} onClick={() => copyEventLink(work)}>Share event link</button>
          </Empty>
        </div>
      ) : (
        <>
          <Metrics
            className="mt-8 lg:mt-4"
            items={[
              { label: "Total Attendees", value: count(summary.sold), hint: `+${summary.today} today`, tone: "cream" },
              { label: "Checked In", value: count(summary.checkedIn), tone: "green" },
              { label: "Not Checked In", value: count(summary.waiting), tone: "lime" },
              { label: "Check-in Rate", value: percent(summary.checkedIn, summary.sold), tone: "orange" },
            ]}
          />
          <section className="mt-4 lg:mt-6 lg:rounded-2xl lg:bg-white lg:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <h2 className="hidden text-2xl leading-none font-medium lg:mr-auto lg:block">Attendees Table</h2>
              <label className="flex h-12 items-center gap-2 rounded-full border border-line bg-white px-5 focus-within:border-brand lg:h-[2.625rem] lg:w-[26.5rem]">
                <SearchNormal1 size="1rem" className="shrink-0" />
                <span className="sr-only">Search attendees</span>
                <input type="search" value={filters.query} onChange={(e) => change({ query: e.target.value })} placeholder="Search name or order number" className="w-full min-w-0 bg-transparent text-base font-light outline-none placeholder:text-[#767676] lg:text-sm" />
              </label>
              <div className="flex flex-wrap gap-2 lg:gap-4">
                <select aria-label="Ticket type" value={filters.ticketId} onChange={(e) => change({ ticketId: e.target.value })} className={select}>
                  <option value="">Ticket Type</option>
                  {work.tickets.map((ticket) => <option key={ticket.id} value={ticket.id}>{ticket.name}</option>)}
                </select>
                <select aria-label="Check-in status" value={filters.status} onChange={(e) => change({ status: e.target.value as GuestFilters["status"] })} className={select}>
                  <option value="">Check-in Status</option>
                  <option value="in">Checked in</option>
                  <option value="waiting">Pending</option>
                </select>
                <select aria-label="Registration date" value={filters.period} onChange={(e) => change({ period: e.target.value as GuestFilters["period"] })} className={select}>
                  <option value="">Registration Date</option>
                  <option value="today">Today</option>
                  <option value="week">Last 7 days</option>
                  <option value="month">Last 30 days</option>
                </select>
              </div>
            </div>

            {found.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-lg font-medium">No attendees match</p>
                <button type="button" onClick={() => change(noGuestFilters)} className="mt-3 cursor-pointer font-medium text-brand underline">Clear search and filters</button>
              </div>
            ) : (
              <>
                <div className="mt-4 hidden lg:block">
                  <Table
                    label="Attendees"
                    head={["Attendee", "Ticket", "Order", "Registered", "Check-in", "Actions"]}
                    rows={found.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE).map((guest) => ({
                      key: guest.id,
                      cells: [
                        <label key="name" className="mx-auto flex w-44 cursor-pointer items-center gap-2.5 text-left"><input type="checkbox" checked={picked.includes(guest.id)} onChange={() => toggle(guest.id)} className="size-4 shrink-0 accent-brand" /><span className="truncate">{guest.name}</span></label>,
                        names.get(guest.ticketId) ?? "—",
                        `#${guest.order}`,
                        formatShortTime(guest.registeredAt),
                        <span key="status">{status(Boolean(guest.checkedIn))}</span>,
                        <button key="view" type="button" aria-label={`View ${guest.name}`} className={viewLink} onClick={() => setOpen({ guest: guest.id })}>View</button>,
                      ],
                    }))}
                  />
                </div>
                <ul className="mt-4 flex flex-col gap-4 lg:hidden">
                  {found.slice(0, page * PAGE_SIZE).map((guest) => (
                    <li key={guest.id}>
                      <button type="button" onClick={() => setOpen({ guest: guest.id })} className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white p-4 text-left">
                        <span className="min-w-0">
                          <strong className="block truncate font-semibold">{guest.name}</strong>
                          <span className="mt-1 block truncate text-sm text-[#5c5c5c]">{names.get(guest.ticketId)} · #{guest.order} · {formatShortTime(guest.registeredAt)}</span>
                        </span>
                        {status(Boolean(guest.checkedIn))}
                      </button>
                    </li>
                  ))}
                </ul>
                <Pages page={at} total={found.length} onPage={setPage} shown={page * PAGE_SIZE} onMore={() => setPage(page + 1)} />
              </>
            )}
          </section>
        </>
      )}

      {gate}
      {open === "export" && <ExportModal filtered={found} selected={work.guests.filter((guest) => picked.includes(guest.id))} onClose={() => setOpen(null)} />}
      {open && open !== "export" && <GuestModal guestId={open.guest} onClose={() => setOpen(null)} />}
    </>
  );
}
