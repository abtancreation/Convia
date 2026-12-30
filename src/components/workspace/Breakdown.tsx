"use client";

import { useWork } from "@/hooks/useWork";
import { formatNaira } from "@/lib/money";
import { Bar, barTones, card, cardTitle } from "./ui";

/** How much of each ticket type has sold. */
export function Breakdown({ className = "", columns = false }: { className?: string; /** Three across on wide screens. */ columns?: boolean }) {
  const { summary } = useWork();
  return (
    <section className={`${card} ${className}`}>
      <h2 className={cardTitle}>Ticket Breakdown</h2>
      {summary.rows.length === 0 && <p className="mt-6 font-light text-[#5c5c5c]">Your tickets will show here.</p>}
      <ul className={`mt-6 grid gap-5 ${columns ? "lg:grid-cols-3 lg:gap-4" : "lg:gap-6"}`}>
        {summary.rows.map((row, i) => {
          const tone = barTones[i % barTones.length];
          return (
            <li key={row.id} className={`rounded-md px-4 py-2.5 ${tone.tint}`}>
              <p className="mb-2.5 flex justify-between gap-3 text-sm leading-none"><span className="truncate leading-tight font-medium">{row.name}</span><span>{formatNaira(row.price)}</span></p>
              <Bar part={row.sold} whole={row.total} tone={tone} label={`${row.sold.toLocaleString("en-NG")} / ${row.total.toLocaleString("en-NG")}`} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
