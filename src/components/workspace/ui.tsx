"use client";

import { SoldBar } from "@/components/ui/SoldBar";
import { Add, ArrowLeft2, ArrowRight2, Copy, Link21 } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { toast } from "sonner";
import type { WorkspaceEvent } from "@/types";

/** Titles drawn in Ganky, kept as artwork until the font is licensed for the web. */
const lettering = {
  Overview: ["overview", 125, 21],
  Tickets: ["tickets", 95, 22],
  "Check-in": ["checkin", 115, 21],
  "Create Ticket": ["create-ticket", 181, 22],
  "Edit Ticket": ["edit-ticket", 142, 22],
  "Discount Code": ["discount", 192, 22],
  Export: ["export", 91, 27],
  "Create Entry Point": ["entry-point", 248, 28],
  Analytics: ["analytics", 120, 28],
  Payouts: ["payouts", 104, 28],
  Settings: ["settings", 110, 28],
  "Withdraw Funds": ["withdraw", 219, 22],
  "Confirm Withdrawal": ["confirm-withdrawal", 264, 22],
  "Withdrawal Requested": ["withdrawal-requested", 301, 27],
  "Payout Settings": ["payout-settings", 211, 28],
  "Payout failed": ["payout-failed", 169, 28],
  "Add Bank Account": ["add-bank", 250, 22],
  "Edit Bank Account": ["edit-bank", 246, 22],
  Payout: ["payout", 91, 28],
} as const;

export function Title({ children }: { children: string }) {
  const art = lettering[children as keyof typeof lettering];
  if (!art) return <span className="text-[1.75rem] leading-none font-bold">{children}</span>;
  return (
    <>
      <span className="sr-only">{children}</span>
      <Image src={`/titles/${art[0]}.svg`} alt="" width={art[1]} height={art[2]} unoptimized style={{ width: `${art[1] / 16}rem` }} className="h-auto" />
    </>
  );
}

export const small = "flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm leading-none font-medium transition";
export const smallWhite = `${small} bg-white text-brand hover:bg-brand-50`;
export const smallBrand = `${small} bg-brand text-white hover:bg-brand-800`;
export const smallBlack = `${small} bg-black text-white hover:bg-[#333]`;
export const wide = "flex h-12 w-full cursor-pointer disabled:cursor-wait disabled:opacity-60 items-center justify-center gap-2 rounded-full px-6 text-base font-medium transition";
export const wideBrand = `${wide} bg-brand text-white hover:bg-brand-800`;
export const wideSoft = `${wide} bg-brand-50 text-brand hover:bg-brand-200`;
export const card = "rounded-2xl bg-white p-6";
export const cardTitle = "text-2xl leading-none font-medium";

/** A page's title with its actions opposite, or underneath on phones. `back` is only for phones. */
export function PageHeader({ title, back, children }: { title: string; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <>
    {back && <Link href={back.href} className="mb-4 flex w-fit items-center gap-1 text-base font-medium hover:underline in-data-few:hidden lg:hidden"><ArrowLeft2 size="1rem" /> {back.label}</Link>}
    <header className="flex flex-col gap-4 lg:h-10 lg:flex-row lg:items-center lg:justify-between">
      <h1><Title>{title}</Title></h1>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
    </>
  );
}

/** Copies text. A link that is still being made can be passed as a promise, because browsers only allow copying right after a tap. */
export function copyText(text: string | Promise<string>, done: string) {
  const copied =
    typeof text === "string" ? navigator.clipboard.writeText(text)
    : typeof ClipboardItem === "undefined" ? text.then((ready) => navigator.clipboard.writeText(ready))
    : navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((ready) => new Blob([ready], { type: "text/plain" })) })]);
  return copied.then(() => { toast.success(done); }, () => { toast.error("We couldn’t copy that. Please try again."); });
}

export const previewPath = (work: WorkspaceEvent) => `/preview/${work.event.slug}`;

export function copyEventLink(work: WorkspaceEvent) {
  copyText(`${location.origin}/events/${work.event.slug}`, work.own ? "Copied. This link will work once publishing is connected." : "Event link copied");
}

export function EventLink({ work }: { work: WorkspaceEvent }) {
  return (
    <button type="button" onClick={() => copyEventLink(work)} aria-label="Copy event link" className="mr-1 hidden h-9 max-w-72 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-sm leading-none font-light transition hover:bg-brand-50 lg:flex">
      <Link21 size="1rem" className="shrink-0" />
      <span className="truncate">/events/{work.event.slug}</span>
      <Copy size="1rem" className="shrink-0" />
    </button>
  );
}

const tones = {
  cream: ["bg-cream", "text-[#756b5a]"],
  green: ["bg-green-tint", "text-[#0a7a3c]"],
  lime: ["bg-[#f4fcdc]", "text-[#567119]"],
  orange: ["bg-[#fff6ef]", "text-[#b34d05]"],
} as const;

export type MetricData = { label: string; value: string; hint?: string; tone: keyof typeof tones };

/** Four pastel tiles, two by two on phones. */
export function Metrics({ items, className = "" }: { items: MetricData[]; className?: string }) {
  return (
    <dl className={`grid grid-cols-2 gap-4 lg:grid-cols-4 ${className}`}>
      {items.map(({ label, value, hint, tone }) => (
        <div key={label} className={`flex min-h-[7.5rem] min-w-0 flex-col justify-center gap-4 rounded-lg p-4 ${tones[tone][0]}`}>
          <dt className={`truncate text-base leading-none ${tones[tone][1]}`}>{label}</dt>
          <dd className="flex flex-col gap-2">
            <span className="text-[2rem] leading-none font-semibold tracking-tight lg:text-[2.25rem]">{value}</span>
            {hint && <span className="text-xs leading-none">{hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export const barTones = [
  { tint: "bg-yellow-tint", base: "bg-[#a78817]", fill: "#ffcf01" },
  { tint: "bg-[#f9f5ff]", base: "bg-[#9267f4]", fill: "#e2cffd" },
  { tint: "bg-[#f4fcdc]", base: "bg-[#85b216]", fill: "#aeec01" },
  { tint: "bg-[#fff6ef]", base: "bg-[#ff6f00]", fill: "#ffcdac" },
  { tint: "bg-[#fff3fd]", base: "bg-[#d37bc7]", fill: "#ffc2f7" },
];

export function Bar({ part, whole, label, tone }: { part: number; whole: number; label?: string; tone: (typeof barTones)[number] }) {
  return (
    <SoldBar part={part} whole={whole} fill={tone.fill} className={`h-5 rounded-full ${tone.base}`}>
      {label && <span className="absolute inset-0 flex items-center px-4 text-xs leading-none font-semibold text-[#1c1405]">{label}</span>}
    </SoldBar>
  );
}

const chips = {
  green: "bg-green-tint text-[#0a7a3c]",
  yellow: "bg-yellow-tint text-[#796317]",
  purple: "bg-[#f3edff] text-brand",
  red: "bg-[#fdeceb] text-[#b3261e]",
  grey: "bg-panel text-[#5c5c5c]",
} as const;
export type ChipTone = keyof typeof chips;

export function Chip({ tone, children }: { tone: ChipTone; children: string }) {
  return <span className={`inline-flex h-6 shrink-0 items-center rounded-full px-3 text-xs leading-none font-medium whitespace-nowrap ${chips[tone]}`}>{children}</span>;
}

/** Centred columns and striped rows, as in the design. */
export function Table({ head, rows, label }: { head: string[]; rows: { key: string; cells: ReactNode[] }[]; label: string }) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="w-full border-collapse text-center text-sm font-light">
        <thead>
          <tr className="h-9">
            {head.map((name) => <th key={name} scope="col" className="border-l-2 border-panel px-2 text-sm font-normal whitespace-nowrap first:border-l-0 lg:text-base">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells }) => (
            <tr key={key} className="h-10 odd:bg-panel">
              {cells.map((cell, i) => <td key={head[i]} className="border-l-2 border-panel px-2 whitespace-nowrap first:border-l-0">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const viewLink = "cursor-pointer px-2 py-1 text-sm text-brand underline underline-offset-2 hover:text-brand-950";

export const PAGE_SIZE = 20;

/** "Showing 1-20 of 1,024" and page buttons; phones get "Load More" instead. */
export function Pages({ page, total, onPage, shown, onMore }: { page: number; total: number; onPage: (page: number) => void; shown: number; onMore: () => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = Math.min(Math.max(1, page - 2), Math.max(1, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  const button = "flex h-10 min-w-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e5e5e5] px-3 text-sm transition hover:bg-panel disabled:cursor-not-allowed disabled:opacity-40 aria-[current=page]:border-brand aria-[current=page]:text-brand";
  const count = (from: number, to: number) => <p className="text-base font-light text-[#5c5c5c]">Showing <strong className="font-semibold text-black">{from}-{to}</strong> of <strong className="font-semibold text-black">{total.toLocaleString("en-NG")}</strong></p>;
  return (
    <>
      <nav aria-label="Pages" className="mt-4 hidden items-center justify-between lg:flex">
        {count(Math.min(total, (page - 1) * PAGE_SIZE + 1), Math.min(total, page * PAGE_SIZE))}
        <div className="flex gap-1">
          <button type="button" className={button} disabled={page <= 1} onClick={() => onPage(page - 1)}><ArrowLeft2 size="1rem" /> Previous</button>
          {numbers.map((number) => <button key={number} type="button" className={button} aria-current={number === page ? "page" : undefined} onClick={() => onPage(number)}>{number}</button>)}
          <button type="button" className={button} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <ArrowRight2 size="1rem" /></button>
        </div>
      </nav>
      <div className="mt-4 flex flex-col gap-6 lg:hidden">
        {count(Math.min(total, 1), Math.min(total, shown))}
        {shown < total && <button type="button" onClick={onMore} className={`${wide} bg-white text-brand`}>Load More</button>}
      </div>
    </>
  );
}

export function Empty({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center lg:py-28">
      <span className="flex size-18 items-center justify-center rounded-full bg-brand-50 text-brand">{icon}</span>
      <h2 className="mt-6 text-xl leading-tight font-semibold lg:text-2xl">{title}</h2>
      <p className="mt-2 max-w-md font-light text-[#5c5c5c]">{text}</p>
      {children && <div className="mt-8 flex w-full max-w-70 flex-col gap-3">{children}</div>}
    </div>
  );
}

/** A pop-up: centred on wide screens, a sheet from the bottom on phones. */
export function Modal({ title, intro, onClose, children }: { title: string; intro?: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      element?.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        // Closing a file picker or date box also sends "cancel"; only react to our own.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      className="mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-white text-black backdrop:bg-black/60 lg:m-auto lg:w-[37.5rem] lg:rounded-3xl"
    >
      <div className="p-6 lg:p-10">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h2 id={id}><Title>{title}</Title></h2>
            {intro && <p className="mt-2 text-sm leading-tight font-light">{intro}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="-mt-2 -mr-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:bg-panel">
            <Add size="1.75rem" className="rotate-45" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
