"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { useNow } from "@/hooks/useNow";
import { live } from "@/lib/live";
import { entryStatus, lookUpTicket, type ScanResult } from "@/lib/workspace";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { EntryPoint, Guest, WorkspaceEvent } from "@/types";
import { DoorMessage, DoorScreen, type Shown } from "./DoorScreen";
import { RealScanner } from "./RealScanner";

/** What staff use at the door. A real link carries the code for one entry point; a sample one names it in the address. */
export const Scanner = ({ slug }: { slug: string }) => (live ? <RealScanner slug={slug} /> : <SampleScanner slug={slug} />);

function SampleScanner({ slug }: { slug: string }) {
  const { ready, events } = useAppSelector((state) => state.workspace);
  const work = events.find((item) => item.event.slug === slug);
  if (!ready) return <main aria-busy="true" className="min-h-screen bg-black" />;
  if (!work?.entries.length) {
    return (
      <DoorMessage title="This scanner link doesn’t work" text="The entry point may have been deleted, or it was made in another browser tab. Ask the organizer for a new link.">
        <Link href="/workspace" className="mt-8 flex h-12 items-center rounded-full bg-white px-4 font-medium text-black">Go to workspace</Link>
      </DoorMessage>
    );
  }
  return <SampleDoor work={work} />;
}

function SampleDoor({ work }: { work: WorkspaceEvent }) {
  const now = useNow();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const slug = work.event.slug;
  const asked = useSearchParams().get("at");
  const entry = work.entries.find((item) => item.id === asked) ?? work.entries[0];
  const [result, setResult] = useState<ScanResult | { kind: "done"; guest: Guest } | null>(null);
  const names = new Map(work.tickets.map((ticket) => [ticket.id, ticket.name]));

  function letIn() {
    if (!result || !("guest" in result)) return;
    const { guest } = result;
    const at = new Date().toISOString();
    dispatch(workspaceActions.guestCheckedIn({ slug, guestId: guest.id, entryId: entry.id, at }));
    setResult({ kind: "done", guest: { ...guest, checkedIn: { at, entryId: entry.id } } });
  }
  const opens = (item: EntryPoint, guest: Guest) => entryStatus(item, now) === "active" && (!item.ticketIds.length || item.ticketIds.includes(guest.ticketId));
  function show(): Shown | null {
    if (!result) return null;
    if (result.kind === "closed") return { kind: "closed", title: `${entry.name} is ${result.status}`, text: `The organizer needs to ${result.status === "paused" ? "resume" : "open"} it before you can check people in.` };
    if (!("guest" in result)) return result.kind === "invalid" ? { kind: "invalid" } : { kind: "void", text: "This event was cancelled" };
    const { guest } = result;
    return { kind: result.kind, name: guest.name, type: names.get(guest.ticketId) ?? "", at: guest.checkedIn?.at, right: work.entries.filter((item) => opens(item, guest)).map((item) => item.name) };
  }

  const recent = work.guests
    .filter((guest) => guest.checkedIn?.entryId === entry.id)
    .sort((a, b) => b.checkedIn!.at.localeCompare(a.checkedIn!.at))
    .slice(0, 8)
    .map((guest) => ({ id: guest.id, name: guest.name, at: guest.checkedIn!.at }));
  const sample = work.guests.find((guest) => !guest.checkedIn && (!entry.ticketIds.length || entry.ticketIds.includes(guest.ticketId)));

  return (
    <DoorScreen
      key={entry.id}
      title={work.event.title}
      back={`/workspace/${slug}/check-in`}
      picker={
        <select aria-label="Entry point" value={entry.id} onChange={(e) => { setResult(null); router.replace(`/scan/${slug}?at=${e.target.value}`); }} className="h-10 max-w-52 cursor-pointer truncate rounded-full bg-black/40 px-3 text-right text-sm font-medium [&>option]:text-black">
          {work.entries.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      }
      result={show()}
      onLook={(code) => setResult(lookUpTicket(work, entry, code, Date.now()))}
      onLetIn={letIn}
      onReset={() => setResult(null)}
      anyway
      recent={recent}
      placeholder={sample?.id ?? "Ticket ID"}
    >
      {!work.own && <p className="mb-4 text-center text-sm font-light text-[#5c5c5c]">Preview: sample tickets only. Try the ID shown in the box below.</p>}
    </DoorScreen>
  );
}
