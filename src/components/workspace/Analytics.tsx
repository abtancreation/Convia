"use client";

import { StatusUp } from "iconsax-reactjs";
import { useMemo, useState } from "react";
import { useWork } from "@/hooks/useWork";
import { analyze, type Period, type Share } from "@/lib/analytics";
import { downloadCsv } from "@/lib/download";
import { live } from "@/lib/live";
import { includes, upgradeText } from "@/lib/plans";
import { formatCompactNaira } from "@/lib/money";
import { toCsv } from "@/lib/workspace";
import { AreaChart } from "./AreaChart";
import { Breakdown } from "./Breakdown";
import { UpgradeLink } from "./PlanGate";
import { card, cardTitle, copyEventLink, Empty, Metrics, PageHeader, smallBrand, wideBrand } from "./ui";

const periods: Record<Period, string> = { "7": "Last 7 days", "30": "Last 30 days", all: "All time" };
const naira = (value: number) => `₦${value.toLocaleString("en-NG")}`;
const count = (value: number) => value.toLocaleString("en-NG");
type Measure = "revenue" | "sold";

function MeasureTabs({ value, onChange, on, label }: { value: Measure; onChange: (value: Measure) => void; on: string; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-2">
      {([["revenue", "Revenue"], ["sold", "Tickets Sold"]] as const).map(([id, name]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`h-10 cursor-pointer rounded-full px-5 text-sm font-medium transition lg:px-8 ${value === id ? on : "bg-panel text-[#5c5c5c] hover:bg-line"}`}>{name}</button>
      ))}
    </div>
  );
}

/** Groups ranked by size, each with its value beside it. */
function Bars({ items, measure }: { items: Share[]; measure: Measure }) {
  const highest = Math.max(1, ...items.map((item) => item[measure]));
  return (
    <ul className="flex flex-col gap-5">
      {items.map((item) => (
        <li key={item.name}>
          <p className="mb-2 flex justify-between gap-4 leading-none"><span>{item.name}</span><strong className="font-semibold tabular-nums">{measure === "revenue" ? naira(item.revenue) : count(item.sold)}</strong></p>
          <div className="h-3 rounded-full bg-[#f4fcdc]"><div className="h-full min-w-1 rounded-full bg-[#85b216]" style={{ width: `${(item[measure] / highest) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Analytics() {
  const { work, now, slug, base, plan, boss } = useWork();
  /** Free shows the totals of all time. The rest is part of Pro. */
  const full = !live || includes(plan, "analytics");
  const over = now > new Date(work.event.salesEndAt).getTime();
  const [chosen, setChosen] = useState<Period | null>(null);
  const [sales, setSales] = useState<Measure>("revenue");
  const [audience, setAudience] = useState<Measure>("sold");
  // An event that has finished selling has nothing in the last 30 days.
  const period = !full ? "all" : (chosen ?? (over ? "all" : "30"));
  const data = useMemo(() => analyze(work, period, now), [work, period, now]);
  const back = { href: `${base}/more`, label: "Back to More" };

  if (work.guests.length === 0) {
    return (
      <>
        <PageHeader title="Analytics" back={back} />
        <div className="mt-6 rounded-2xl bg-white lg:min-h-[45rem]">
          <Empty icon={<StatusUp size="1.75rem" />} title="Nothing to show yet" text="Your sales charts start with your first registration.">
            <button type="button" className={wideBrand} onClick={() => copyEventLink(work)}>Share event link</button>
          </Empty>
        </div>
      </>
    );
  }

  const hint = (change: number | null) => (change === null ? undefined : `${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}% vs the ${period} days before`);
  const known = data.cities.some((city) => city.name !== "Not known");

  function save() {
    const rows = [["Date", "Tickets sold", "Revenue (NGN)"], ...data.points.map((point) => [point.label, String(point.sold), String(point.revenue)]), ["Total", String(data.sold), String(data.revenue)]];
    downloadCsv(`${slug}-sales-${period === "all" ? "all-time" : `${period}-days`}.csv`, toCsv(rows));
  }

  return (
    <>
      <PageHeader title="Analytics" back={back}>
        {full && <><select aria-label="Period" value={period} onChange={(event) => setChosen(event.target.value as Period)} className="h-9 cursor-pointer rounded-full bg-white px-4 text-sm font-medium">
          {Object.entries(periods).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <button type="button" onClick={save} className={smallBrand}>Export Report</button></>}
      </PageHeader>
      <Metrics
        className="mt-8 lg:mt-4"
        items={[
          { label: "Revenue", value: formatCompactNaira(data.revenue), hint: hint(data.revenueChange), tone: "cream" },
          { label: "Tickets Sold", value: count(data.sold), hint: hint(data.soldChange), tone: "green" },
          { label: "Orders", value: count(data.orders), hint: hint(data.ordersChange), tone: "lime" },
          { label: "Conversion Rate", value: data.conversion === null ? "—" : `${data.conversion.toFixed(1)}%`, hint: data.conversion === null ? "Page visits aren’t tracked yet" : `of ${count(data.visits)} page visits`, tone: "orange" },
        ]}
      />
      {!full && (
        <>
          <section className={`${card} mt-4 flex flex-col items-center gap-4 py-12 text-center lg:mt-6`}>
            <span className="flex size-14 items-center justify-center rounded-full bg-[#fff6ef] text-[#b34d05]"><StatusUp size="1.75rem" /></span>
            <h2 className="text-2xl leading-tight font-bold">See what drives your sales</h2>
            <p className="max-w-md leading-snug font-light">{upgradeText.analytics}</p>
            <div className="w-full max-w-xs"><UpgradeLink feature="analytics" boss={boss} className={wideBrand} /></div>
          </section>
          <div className="mt-4 lg:mt-6"><Breakdown columns /></div>
        </>
      )}
      {full && <><div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-4">
        <section className={card}>
          <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <h2 className="text-xl leading-none font-bold lg:text-2xl">Sales Performance</h2>
            <MeasureTabs label="Sales measure" value={sales} onChange={setSales} on="bg-[#ff93f0] text-black" />
          </div>
          <AreaChart
            label={sales === "revenue" ? "Revenue" : "Tickets sold"}
            points={data.points.map((point) => ({ label: point.label, value: point[sales] }))}
            format={sales === "revenue" ? naira : (value) => `${count(value)} ${value === 1 ? "ticket" : "tickets"}`}
            short={sales === "revenue" ? formatCompactNaira : count}
            whole={sales === "sold"}
          />
        </section>
        <section className={card}>
          <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <h2 className="text-xl leading-none font-bold lg:text-2xl">Audience Insights</h2>
            <MeasureTabs label="Audience measure" value={audience} onChange={setAudience} on="bg-[#aeec01] text-black" />
          </div>
          {known ? <Bars items={data.cities} measure={audience} /> : <p className="py-12 text-center font-light text-[#5c5c5c]">{data.sold ? "We don’t know where these buyers live, because checkout doesn’t ask yet." : "No sales in this period."}</p>}
        </section>
      </div>
      <div className="mt-4 flex flex-col gap-4 lg:mt-6 lg:-ml-[5.5rem] lg:grid lg:grid-cols-[minmax(0,1fr)_27.375rem] lg:items-start lg:gap-6">
        <Breakdown columns />
        <section className={card}>
          <h2 className={cardTitle}>Registration Source</h2>
          <ul className="mt-4 divide-y divide-line">
            {data.sources.map((source) => (
              <li key={source.name} className="flex h-11 items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-brand" /><span className="flex-1">{source.name}</span><span className="text-sm font-light tabular-nums">{Math.round((source.sold / data.sold) * 100)}%</span></li>
            ))}
            {data.sources.length === 0 && <li className="py-4 font-light text-[#5c5c5c]">No sales in this period.</li>}
          </ul>
        </section>
      </div></>}
    </>
  );
}
