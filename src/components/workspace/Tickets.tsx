"use client";

import { Add, Ticket } from "iconsax-reactjs";
import { useState } from "react";
import { useWork } from "@/hooks/useWork";
import { formatDay } from "@/lib/dates";
import { formatCompactNaira, formatNaira } from "@/lib/money";
import { discounted, discountStatus, percent, type DiscountStatus, type TicketRow, type TicketStatus } from "@/lib/workspace";
import type { Discount } from "@/types";
import { Breakdown } from "./Breakdown";
import { PlanTag, usePlanGate } from "./PlanGate";
import { DiscountModal, TicketModal } from "./TicketModals";
import { Bar, barTones, card, cardTitle, Chip, type ChipTone, Empty, EventLink, Metrics, PageHeader, smallBrand, smallWhite, Table, viewLink, wideBrand } from "./ui";

export const ticketTone: Record<TicketStatus, ChipTone> = { Active: "green", "Sold out": "purple", Scheduled: "yellow", "Sales ended": "red", Paused: "yellow", Inactive: "grey" };
const discountTone: Record<DiscountStatus, ChipTone> = { Active: "green", "Used up": "purple", Scheduled: "yellow", Ended: "red" };
const count = (value: number) => value.toLocaleString("en-NG");

type Open = { kind: "ticket"; ticket?: TicketRow } | { kind: "discount"; discount?: Discount } | null;

export function Tickets() {
  const { work, now, summary, plan, boss } = useWork();
  const { has, allow, gate } = usePlanGate(plan, boss);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const { rows } = summary;
  const names = new Map(rows.map((row) => [row.id, row]));
  const period = (row: TicketRow) => `${formatDay(row.startsAt)} – ${formatDay(row.endsAt)}`;

  return (
    <>
      <PageHeader title="Tickets">
        <EventLink work={work} />
        <button type="button" className={smallWhite} onClick={() => allow("discounts", () => setOpen({ kind: "discount" }))}>Discount Code{!has("discounts") && <PlanTag feature="discounts" />}</button>
        <button type="button" className={smallBrand} onClick={() => allow("ticketTypes", () => setOpen({ kind: "ticket" }), work.tickets.length)}><Add size="1rem" /> Create Ticket{!has("ticketTypes", work.tickets.length) && <PlanTag feature="ticketTypes" />}</button>
      </PageHeader>

      {rows.length === 0 ? (
        <Empty icon={<Ticket size="1.75rem" />} title="You haven’t created any tickets yet." text="Add your first ticket type so attendees can register for your event.">
          <button type="button" className={wideBrand} onClick={() => allow("ticketTypes", () => setOpen({ kind: "ticket" }), work.tickets.length)}><Add size="1.25rem" /> Create Ticket</button>
        </Empty>
      ) : (
        <>
          <Metrics
            className="mt-8 lg:mt-4 lg:[&>div]:min-h-[9.375rem]"
            items={[
              { label: "Tickets Sold", value: count(summary.sold), hint: `${summary.today} today`, tone: "cream" },
              { label: "Revenue", value: formatCompactNaira(summary.revenue), hint: "Before fees", tone: "green" },
              { label: "Tickets Left", value: count(summary.left), hint: `of ${count(summary.capacity)}`, tone: "lime" },
              { label: "Sell-through", value: percent(summary.sold, summary.capacity), hint: "of all tickets", tone: "orange" },
            ]}
          />
          <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22.75rem] lg:items-start lg:gap-6">
            {/* The lower table reaches under the icon rail, so the upper one must be at least as tall as the rail. */}
            <div className="min-w-0">
              <section className="lg:min-h-[23.5rem] lg:rounded-2xl lg:bg-white lg:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl leading-none font-semibold lg:text-2xl lg:font-medium">Ticket Types</h2>
                  <button type="button" className={`${smallBrand} max-lg:hidden`} onClick={() => allow("ticketTypes", () => setOpen({ kind: "ticket" }), work.tickets.length)}><Add size="1rem" /> Create Ticket</button>
                </div>
                <div className="max-lg:hidden">
                  <Table
                    label="Ticket types"
                    head={["Ticket Type", "Price", "Sold", "Available", "Sales Period", "Status", "Actions"]}
                    rows={rows.map((row) => ({
                      key: row.id,
                      cells: [row.name, formatNaira(row.price), count(row.sold), count(row.left), period(row), <Chip key="status" tone={ticketTone[row.status]}>{row.status}</Chip>, <button key="view" type="button" aria-label={`View ${row.name}`} className={viewLink} onClick={() => setOpen({ kind: "ticket", ticket: row })}>View</button>],
                    }))}
                  />
                </div>
                <ul className="flex flex-col gap-4 lg:hidden">
                  {rows.map((row, i) => (
                    <li key={row.id} className="rounded-2xl bg-white p-4">
                      <p className="flex items-center justify-between gap-3 font-semibold"><span className="truncate">{row.name}</span><Chip tone={ticketTone[row.status]}>{row.status}</Chip></p>
                      <p className="mt-2 text-2xl font-bold">{formatNaira(row.price)}</p>
                      <div className="mt-3"><Bar part={row.sold} whole={row.total} tone={barTones[i % barTones.length]} /></div>
                      <p className="mt-3 text-sm">{count(row.sold)} of {count(row.total)} sold · {count(row.left)} left</p>
                      <p className="mt-2 flex items-center justify-between text-sm text-[#5c5c5c]">Sales {period(row)}<button type="button" aria-label={`View ${row.name}`} className="-m-2 cursor-pointer p-2 font-semibold text-brand" onClick={() => setOpen({ kind: "ticket", ticket: row })}>View</button></p>
                    </li>
                  ))}
                </ul>
              </section>
              <section className={`${card} mt-4 max-lg:p-4 lg:mt-6 lg:-ml-[5.5rem]`}>
                <h2 className={`${cardTitle} mb-4 max-lg:text-xl`}>Discount Code</h2>
                {work.discounts.length ? (
                  <Table
                    label="Discount codes"
                    head={["Code", "Ticket Type", "Discount", "New Price", "Used", "Left", "Status", "Actions"]}
                    rows={work.discounts.map((discount) => {
                      const ticket = names.get(discount.ticketId);
                      const status = discountStatus(discount, now);
                      return {
                        key: discount.id,
                        cells: [discount.code, ticket?.name ?? "—", `${discount.percentOff}%`, ticket ? formatNaira(discounted(ticket.price, discount.percentOff)) : "—", count(discount.used), count(discount.quantity - discount.used), <Chip key="status" tone={discountTone[status]}>{status}</Chip>, <button key="view" type="button" aria-label={`View ${discount.code}`} className={viewLink} onClick={() => setOpen({ kind: "discount", discount })}>View</button>],
                      };
                    })}
                  />
                ) : (
                  <p className="py-6 text-center font-light text-[#5c5c5c]">No discount codes yet.</p>
                )}
              </section>
            </div>
            <Breakdown className="max-lg:hidden" />
          </div>
        </>
      )}

      {open?.kind === "ticket" && <TicketModal ticket={open.ticket} onClose={close} />}
      {gate}
      {open?.kind === "discount" && <DiscountModal discount={open.discount} onClose={close} />}
    </>
  );
}
