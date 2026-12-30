"use client";

import { Link21, More, Profile2User, Scan, ScanBarcode } from "iconsax-reactjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useChange } from "@/hooks/useChange";
import { useScanLink } from "@/hooks/useScanLink";
import { useWork } from "@/hooks/useWork";
import { formatCardTime } from "@/lib/dates";
import { live } from "@/lib/live";
import { entryStatus, percent } from "@/lib/workspace";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { EntryPoint } from "@/types";
import { ConfirmModal, EntryModal } from "./EntryModals";
import { Bar, barTones } from "./ui";

const looks = {
  active: { chip: "bg-[#f4fcdc] text-[#567119]", bar: barTones[1], label: "Active", action: "Close Check-in", main: "bg-brand text-white hover:bg-brand-800", soft: "bg-brand-50 text-brand" },
  paused: { chip: "bg-[#fcf1dc] text-[#8a5a00]", bar: barTones[2], label: "Paused", action: "Resume Check-in", main: "bg-[#aeec01] text-black hover:brightness-95", soft: "bg-[#f4fcdc] text-[#567119]" },
  closed: { chip: "bg-panel text-[#5c5c5c]", bar: barTones[3], label: "Closed", action: "Open Check-in", main: "bg-[#ff6f00] text-black hover:brightness-95", soft: "bg-[#fff6ef] text-[#9f4910]" },
};

type Props = { entry: EntryPoint; /** On its own page the card doesn't link to itself. */ alone?: boolean; onDeleted?: () => void };

export function EntryCard({ entry, alone = false, onDeleted }: Props) {
  const { work, now, summary, slug, base, edits } = useWork();
  const { save, busy } = useChange();
  const { copy } = useScanLink();
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState<"edit" | "close" | "delete" | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => !box.current?.contains(event.target as Node) && setMenu(false);
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [menu]);

  const status = entryStatus(entry, now);
  const look = looks[status];
  const here = work.guests.filter((guest) => guest.checkedIn?.entryId === entry.id);
  const last = here.reduce((latest, guest) => (guest.checkedIn!.at > latest ? guest.checkedIn!.at : latest), "");
  async function set(next: "active" | "paused") {
    const failed = await save({ do: "entry.status", id: entry.id, status: next }, workspaceActions.entryStatusSet({ slug, entryId: entry.id, status: next, at: new Date().toISOString() }));
    if (failed) toast.error(failed);
  }
  const item = "block h-10 w-full cursor-pointer rounded-lg px-3 text-left hover:bg-panel";
  const pick = (action: () => void) => () => {
    setMenu(false);
    action();
  };
  const heading = <><span className="block text-xl leading-tight font-medium">{entry.name}</span><span className="block text-sm leading-tight font-light">{entry.description}</span></>;

  return (
    <article className="flex flex-col gap-6 rounded-3xl bg-white p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-2">
          <Scan size="1.5rem" className="mt-1 shrink-0" />
          {alone ? <h2 className="min-w-0">{heading}</h2> : <h3 className="min-w-0"><Link href={`${base}/check-in/${entry.id}`} className="hover:underline">{heading}</Link></h3>}
        </div>
        {edits && <div ref={box} className="relative">
          <button type="button" aria-label={`Options for ${entry.name}`} aria-expanded={menu} onClick={() => setMenu(!menu)} className="-m-2 cursor-pointer rounded-full p-2 hover:bg-panel"><More size="1.5rem" /></button>
          {menu && (
            <div className="absolute top-full right-0 z-20 mt-3 w-48 rounded-2xl border border-line bg-white p-2 shadow-xl">
              <button type="button" className={item} onClick={pick(() => setOpen("edit"))}>Edit</button>
              {status === "active" && <button type="button" className={item} onClick={pick(() => set("paused"))}>Pause check-in</button>}
              <button type="button" className={`${item} text-danger`} onClick={pick(() => setOpen("delete"))}>Delete</button>
            </div>
          )}
        </div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-base leading-none font-light">
        {entry.staff !== undefined && <span className="flex items-center gap-1"><Profile2User size="1rem" /><strong className="font-medium">{live ? "Phones:" : "Staff:"}</strong> {entry.staff}</span>}
        <span className="flex items-center gap-1"><ScanBarcode size="1rem" /><strong className="font-medium">Last scan:</strong> {last ? formatCardTime(last) : "None yet"}</span>
        <span className={`flex h-6 items-center rounded-full px-4 text-xs font-medium ${look.chip}`}>{look.label}</span>
      </div>
      <div className={`rounded-md px-4 py-3 ${look.bar.tint}`}>
        <p className="mb-3 flex justify-between text-sm leading-none"><span className="font-medium">{here.length.toLocaleString("en-NG")} checked in</span><span>{percent(here.length, summary.checkedIn)} of check-ins</span></p>
        <Bar part={here.length} whole={summary.checkedIn} tone={look.bar} />
      </div>
      <div className={`grid gap-4 ${edits ? "grid-cols-2" : ""}`}>
        {edits && <button type="button" disabled={busy || Boolean(work.cancelled)} onClick={() => (status === "active" ? setOpen("close") : set("active"))} className={`h-14 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 rounded-full px-2 text-base font-medium transition ${look.main}`}>{look.action}</button>}
        <button type="button" disabled={Boolean(work.cancelled)} onClick={() => copy(entry)} className={`disabled:opacity-40 flex h-14 cursor-pointer items-center justify-center gap-2 rounded-full px-2 text-base font-medium transition hover:brightness-95 ${look.soft}`}><Link21 size="1.5rem" /> Copy Link</button>
      </div>
      {open === "edit" && <EntryModal entry={entry} onClose={() => setOpen(null)} />}
      {(open === "close" || open === "delete") && <ConfirmModal kind={open} entry={entry} count={here.length} onClose={() => setOpen(null)} onDone={open === "delete" ? onDeleted : undefined} />}
    </article>
  );
}
