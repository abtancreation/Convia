"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisTicks } from "@/lib/analytics";

type Props = {
  label: string;
  points: { label: string; value: number }[];
  /** How values read in the tooltip and table. */
  format: (value: number) => string;
  /** Shorter form for the axis. */
  short: (value: number) => string;
  /** Counts have no half steps. */
  whole?: boolean;
};

const LINE = "#b84fa9";

/** One line over time, with a crosshair to read any day and the same numbers in a table. */
export function AreaChart({ label, points, format, short, whole }: Props) {
  const gradient = useId();
  const [at, setAt] = useState<number | null>(null);
  const ticks = axisTicks(Math.max(...points.map((point) => point.value)), whole);
  const top = ticks[ticks.length - 1];
  // A single day still draws as a line across the plot.
  const drawn = points.length > 1 ? points : [points[0], points[0]];
  const x = (i: number) => (i / (drawn.length - 1)) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const line = drawn.map((point, i) => `${i ? "L" : "M"}${x(i)} ${y(point.value)}`).join("");
  const every = Math.ceil(points.length / 6);
  const active = at === null ? null : Math.min(at, points.length - 1);

  function move(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(Math.round(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * (points.length - 1)));
  }
  function keys(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setAt(Math.min(points.length - 1, Math.max(0, (active ?? (step > 0 ? -1 : points.length)) + step)));
  }

  return (
    <figure>
      <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-2">
        <div aria-hidden className="relative h-52 text-xs text-[#5c5c5c]">
          {ticks.map((tick) => <span key={tick} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(tick / top) * 100}%` }}>{short(tick)}</span>)}
        </div>
        <div
          role="img"
          aria-label={`${label}. Use the left and right arrow keys to read each point.`}
          tabIndex={0}
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={(event) => event.pointerType === "mouse" && setAt(null)}
          onKeyDown={keys}
          onBlur={() => setAt(null)}
          className="relative h-52 cursor-crosshair touch-pan-y rounded outline-offset-4 focus-visible:outline-2 focus-visible:outline-brand"
        >
          {ticks.map((tick) => <span key={tick} className={`absolute inset-x-0 h-px ${tick ? "bg-[#eeeeee]" : "bg-[#c9c9c9]"}`} style={{ bottom: `${(tick / top) * 100}%` }} />)}
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={LINE} stopOpacity="0.22" />
                <stop offset="1" stopColor={LINE} stopOpacity="0.03" />
              </linearGradient>
            </defs>
            <path d={`${line}L100 100L0 100Z`} fill={`url(#${gradient})`} />
            <path d={line} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {active !== null && (
            <div className="pointer-events-none absolute inset-y-0 w-px bg-[#8c8c8c]" style={{ left: `${points.length > 1 ? x(active) : 50}%` }}>
              <span className="absolute left-1/2 size-3 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-white" style={{ bottom: `${(points[active].value / top) * 100}%`, background: LINE }} />
              <p role="status" className={`absolute top-0 z-10 rounded-lg bg-black px-3 py-2 text-sm leading-tight whitespace-nowrap text-white ${active > points.length / 2 ? "right-3" : "left-3"}`}>
                <strong className="block font-semibold">{format(points[active].value)}</strong>
                <span className="text-xs text-white/80">{points[active].label}</span>
              </p>
            </div>
          )}
        </div>
        <div aria-hidden className="relative col-start-2 mt-3 h-4 text-xs text-[#5c5c5c]">
          {points.map((point, i) => i % every === 0 && (
            <span key={point.label} className="absolute leading-none whitespace-nowrap" style={{ left: `${points.length > 1 ? x(i) : 50}%`, transform: `translateX(${i === 0 && points.length > 1 ? "0" : i > points.length - 1 - every / 3 ? "-100%" : "-50%"})` }}>{point.label}</span>
          ))}
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer font-medium text-brand">Show as a table</summary>
        <div className="mt-3 max-h-60 overflow-y-auto">
          <table className="w-full text-left font-light">
            <thead><tr className="h-8"><th scope="col" className="font-medium">Date</th><th scope="col" className="text-right font-medium">{label}</th></tr></thead>
            <tbody>{points.map((point) => <tr key={point.label} className="h-8 border-t border-line"><td>{point.label}</td><td className="text-right tabular-nums">{format(point.value)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
