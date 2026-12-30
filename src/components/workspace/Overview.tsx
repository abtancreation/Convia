"use client";

import { Add, Calendar, Clock, Edit2, Eye, InfoCircle, Location, Send2, TickCircle } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { HostPicture } from "@/components/ui/HostPicture";
import { useAppSelector } from "@/hooks/store";
import { useWork } from "@/hooks/useWork";
import { formatAgo, formatCardDate, formatCardTime } from "@/lib/dates";
import { formatCompactNaira, formatNaira } from "@/lib/money";
import { listActivity, listNotices, listOrders, percent } from "@/lib/workspace";
import { Breakdown } from "./Breakdown";
import { HostsModal } from "./HostsModal";
import { InviteModal } from "./InviteModal";
import { PlanTag, usePlanGate } from "./PlanGate";
import { card, cardTitle, EventLink, Metrics, PageHeader, previewPath, small, smallBlack, smallWhite, Table } from "./ui";

export function Overview() {
  const { work, now, summary, base, edits, plan, boss } = useWork();
  const { has, allow, gate } = usePlanGate(plan, boss);
  const [open, setOpen] = useState<"invite" | "hosts" | null>(null);
  const { sent, joined } = work.invites ?? { sent: 0, joined: 0 };
  const ended = new Date(work.event.endsAt ?? work.event.startsAt).getTime() < now;
  const user = useAppSelector((state) => state.organizer.user);
  const { event } = work;
  const orders = useMemo(() => listOrders(work).slice(0, 4), [work]);
  const activity = useMemo(() => listActivity(work), [work]);
  const notices = listNotices(work, now);
  const image = event.wideBanner ?? event.cover ?? event.poster;
  const change = summary.weekChange;
  const trend = change === null ? `${summary.today} today` : `${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}% vs last week`;

  return (
    <>
      <PageHeader title="Overview">
        <EventLink work={work} />
        <Link href={`${base}/settings`} className={smallWhite}><Edit2 size="1rem" /> Edit Event</Link>
        <Link href={previewPath(work)} className={smallWhite}><Eye size="1rem" /> Preview</Link>
        {work.cancelled ? <span className={`${small} cursor-default bg-[#fdeceb] text-[#b3261e]`}>Cancelled</span> : <span className={`${small} cursor-default bg-green text-black`}><Send2 size="1rem" /> Published</span>}
      </PageHeader>

      <div className="mt-8 grid gap-4 lg:mt-4 lg:grid-cols-[43.625rem_minmax(0,1fr)] lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <section className="relative isolate flex min-h-[10.5rem] flex-col justify-end overflow-hidden rounded-2xl bg-black p-4 text-white lg:min-h-[9.375rem] lg:justify-center lg:p-6">
            {image && (
              <div className="absolute inset-y-0 right-0 -z-10 w-full lg:w-3/5">
                <Image src={image} alt="" fill sizes="(min-width: 1024px) 26vw, 100vw" className="object-cover object-[50%_25%]" />
                <div className="absolute inset-0 bg-[linear-gradient(to_top,black_35%,transparent)] lg:bg-[linear-gradient(to_right,black,transparent_60%)]" />
              </div>
            )}
            <h2 className="line-clamp-2 max-w-[32rem] text-xl leading-none font-bold lg:text-[2rem] lg:leading-none">{event.title}</h2>
            <p className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-sm leading-none lg:mt-4">
              <span className="flex min-w-0 items-center gap-1"><Location size="1rem" className="shrink-0" /><span className="truncate leading-tight">{event.venue}</span></span>
              <span className="flex items-center gap-1"><Calendar size="1rem" />{formatCardDate(event.startsAt)}</span>
              <span className="flex items-center gap-1"><Clock size="1rem" />{formatCardTime(event.startsAt)}{event.endLabel && ` - ${event.endLabel}`}</span>
            </p>
          </section>

          <div className="hidden overflow-hidden rounded-xl bg-white lg:block">
            <div className="flex items-center justify-between px-6 py-3.5">
              <div>
                <h2 className="text-xl leading-none font-medium">Invite Guest</h2>
                <p className="mt-2 text-sm leading-none font-light">Invite contacts and past guests by email.</p>
              </div>
              {edits && !work.cancelled && !ended && <button type="button" onClick={() => allow("invites", () => setOpen("invite"))} className={smallBlack}><Add size="1rem" /> Invite Guest{!has("invites") && <PlanTag feature="invites" />}</button>}
            </div>
            <div className="bg-line px-6 py-3 text-[#545454]">
              <p className="font-medium">{sent ? `${sent.toLocaleString("en-NG")} invited` : "No invite sent yet"}</p>
              <p className="mt-0.5 text-sm font-light">{sent ? `${joined.toLocaleString("en-NG")} of them ${joined === 1 ? "has" : "have"} a ticket.` : "You can invite contacts and past guests to the event."}</p>
            </div>
          </div>

          <div className="hidden rounded-xl bg-white px-6 py-4 lg:block">
            <div className="flex items-center justify-between">
              <h2 className="text-xl leading-none font-medium">Hosts</h2>
              {edits && !work.cancelled && <button type="button" onClick={() => setOpen("hosts")} className={smallBlack}>{event.hosts?.length ? <><Edit2 size="1rem" /> Edit Hosts</> : <><Add size="1rem" /> Add Hosts</>}</button>}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Image src={user?.photo ?? "/events/avatar-a.webp"} alt="" width={160} height={160} unoptimized={Boolean(user?.photo)} className="size-10 rounded-full object-cover" />
              <p className="min-w-0 flex-1 text-sm leading-tight"><strong className="block truncate font-medium">{user?.name}</strong><span className="block truncate font-light">{user?.email}</span></p>
              <span className="rounded-full bg-[#ff93f0] px-3 py-1.5 text-xs leading-none">Creator</span>
            </div>
            {event.hosts?.map((host, i) => (
              <div key={i} className="mt-3 flex items-center gap-3">
                <HostPicture {...host} />
                <p className="min-w-0 flex-1 truncate text-sm font-medium">{host.name}</p>
                <span className="rounded-full bg-panel px-3 py-1.5 text-xs leading-none">Host</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <Metrics
            className="lg:[&>div]:min-h-[9.375rem]"
            items={[
              { label: "Tickets Sold", value: summary.sold.toLocaleString("en-NG"), hint: trend, tone: "cream" },
              { label: "Revenue", value: formatCompactNaira(summary.revenue), hint: work.cancelled ? "To be refunded" : "Before fees", tone: "green" },
              { label: "Checked In", value: summary.checkedIn.toLocaleString("en-NG"), hint: `${percent(summary.checkedIn, summary.sold)} of attendees`, tone: "lime" },
              { label: "Capacity", value: summary.capacity.toLocaleString("en-NG"), hint: `${percent(summary.sold, summary.capacity)} filled`, tone: "orange" },
            ]}
          />
          <div className="grid gap-4 lg:flex-1 lg:grid-cols-[1.13fr_1fr] lg:gap-6">
            <Breakdown />
            <section className={`${card} order-last lg:order-none`}>
              <h2 className={cardTitle}>Recent Activity</h2>
              {activity.length === 0 && <p className="mt-6 font-light text-[#5c5c5c]">Sales and check-ins will show here.</p>}
              <ol className="mt-6">
                {activity.map((item) => (
                  <li key={item.id} className="relative pb-6 pl-7 last:pb-0 before:absolute before:top-0.5 before:left-0 before:size-3 before:rounded-full before:bg-brand after:absolute after:top-4 after:bottom-0 after:left-[0.3125rem] after:w-px after:bg-brand-200 last:after:hidden">
                    <p className="leading-tight font-medium">{item.text}</p>
                    {item.detail && <p className="mt-1 text-sm leading-tight font-light">{item.detail}</p>}
                    <p className="text-sm leading-tight font-light text-[#5c5c5c]">{formatAgo(item.at, now)}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col-reverse gap-4 lg:mt-6 lg:-ml-[5.5rem] lg:grid lg:grid-cols-[51.75rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <section className="rounded-2xl bg-white p-4 lg:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl leading-none font-medium">Recent Orders</h2>
            <Link href={`${base}/attendees`} className="text-sm font-light hover:underline">View All</Link>
          </div>
          {orders.length ? (
            <Table label="Recent orders" head={["Order", "Buyer", "Ticket", "Amount"]} rows={orders.map((order) => ({ key: order.id, cells: [`#${order.id}`, <span key="buyer" className="inline-block max-w-24 truncate align-middle sm:max-w-none">{order.buyer}</span>, order.ticket, formatNaira(order.amount)] }))} />
          ) : (
            <p className="py-8 text-center font-light text-[#5c5c5c]">No orders yet. Share your event link to get your first one.</p>
          )}
        </section>
        <section className={card}>
          <h2 className={cardTitle}>Needs Your Attention</h2>
          <ul className="mt-6 grid gap-6 lg:grid-cols-2">
            {notices.map((notice) => (
              <li key={notice.text} className="flex gap-3">
                {notice.good ? <TickCircle size="1.125rem" className="mt-px shrink-0 text-green-deep" /> : <InfoCircle size="1.125rem" className="mt-px shrink-0 text-danger" />}
                <p className="leading-tight font-medium">{notice.text}<span className="mt-1 block text-sm leading-tight font-light">{notice.detail}</span></p>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {gate}
      {open === "invite" && <InviteModal onClose={() => setOpen(null)} />}
      {open === "hosts" && <HostsModal onClose={() => setOpen(null)} />}
    </>
  );
}
