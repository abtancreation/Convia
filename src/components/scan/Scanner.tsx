"use client";

import { Flash, InfoCircle } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAppDispatch, useAppSelector } from "@/hooks/store";
import { useNow } from "@/hooks/useNow";
import { useScanner } from "@/hooks/useScanner";
import { formatCardTime } from "@/lib/dates";
import { entryStatus, lookUpTicket, type ScanResult } from "@/lib/workspace";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { Guest, WorkspaceEvent } from "@/types";

type Result = ScanResult | { kind: "done"; guest: Guest };

const main = "flex h-12 cursor-pointer items-center justify-center rounded-full px-4 text-base font-medium transition";
const soft = `${main} bg-brand-50 text-brand hover:bg-brand-200`;

/** What staff use at the door. The address says which event and which entry point. */
export function Scanner({ slug }: { slug: string }) {
  const { ready, events } = useAppSelector((state) => state.workspace);
  const work = events.find((item) => item.event.slug === slug);
  if (!ready) return <main aria-busy="true" className="min-h-screen bg-black" />;
  if (!work?.entries.length) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
        <h1 className="text-3xl font-bold">This scanner link doesn’t work</h1>
        <p className="mt-3 max-w-md font-light text-white/80">The entry point may have been deleted, or it was made in another browser tab. Ask the organizer for a new link.</p>
        <Link href="/workspace" className={`${main} mt-8 bg-white text-black`}>Go to workspace</Link>
      </main>
    );
  }
  return <Door work={work} />;
}

function Door({ work }: { work: WorkspaceEvent }) {
  const now = useNow();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const slug = work.event.slug;
  const asked = useSearchParams().get("at");
  const entry = work.entries.find((item) => item.id === asked) ?? work.entries[0];
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const names = new Map(work.tickets.map((ticket) => [ticket.id, ticket.name]));

  function look(text: string) {
    setCode(text);
    setResult(lookUpTicket(work, entry, text, Date.now()));
    navigator.vibrate?.(60);
  }
  const { video, camera, start, torch, toggleTorch } = useScanner(look, result !== null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (code.trim()) look(code);
  }
  function reset() {
    setResult(null);
    setCode("");
  }
  function letIn(guest: Guest) {
    const at = new Date().toISOString();
    dispatch(workspaceActions.guestCheckedIn({ slug, guestId: guest.id, entryId: entry.id, at }));
    setResult({ kind: "done", guest: { ...guest, checkedIn: { at, entryId: entry.id } } });
  }

  const recent = work.guests
    .filter((guest) => guest.checkedIn?.entryId === entry.id)
    .sort((a, b) => b.checkedIn!.at.localeCompare(a.checkedIn!.at))
    .slice(0, 8);
  const sample = work.guests.find((guest) => !guest.checkedIn && (!entry.ticketIds.length || entry.ticketIds.includes(guest.ticketId)));
  const right = result?.kind === "wrong" ? work.entries.filter((item) => entryStatus(item, now) === "active" && (!item.ticketIds.length || item.ticketIds.includes(result.guest.ticketId))).map((item) => item.name) : [];

  return (
    <main className="flex min-h-[100dvh] justify-center bg-black lg:py-8">
      <div className="relative flex w-full max-w-md flex-col overflow-hidden lg:rounded-3xl lg:border lg:border-white/15">
        <h1 className="sr-only">Scan tickets for {work.event.title}</h1>
        <div className="relative h-[min(58dvh,36rem)] shrink-0 bg-[#1a1a1a]">
          <video ref={video} muted playsInline className={`size-full object-cover ${camera === "on" ? "" : "invisible"}`} />
          <header className="absolute inset-x-0 top-0 flex items-center justify-between gap-4 bg-gradient-to-b from-black/80 to-transparent p-6 pb-12">
            <Link href={`/workspace/${slug}/check-in`} aria-label="Back to the workspace"><Image src="/landing/logo.svg" alt="" width={241} height={71} className="h-auto w-[5.25rem]" /></Link>
            <select aria-label="Entry point" value={entry.id} onChange={(e) => { reset(); router.replace(`/scan/${slug}?at=${e.target.value}`); }} className="h-10 max-w-52 cursor-pointer truncate rounded-full bg-black/40 px-3 text-right text-sm font-medium [&>option]:text-black">
              {work.entries.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </header>
          {torch !== "none" && camera === "on" && (
            <button type="button" aria-label="Torch" aria-pressed={torch === "on"} onClick={toggleTorch} className="absolute top-24 right-6 flex size-13 cursor-pointer items-center justify-center rounded-full bg-white/50 text-black aria-pressed:bg-yellow"><Flash size="1.5rem" /></button>
          )}
          {/* The white corners people line the code up with. */}
          <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 size-[min(19rem,38dvh)] -translate-x-1/2 -translate-y-[42%]">
            {["top-0 left-0 rounded-tl-xl border-t-4 border-l-4", "top-0 right-0 rounded-tr-xl border-t-4 border-r-4", "bottom-0 left-0 rounded-bl-xl border-b-4 border-l-4", "right-0 bottom-0 rounded-br-xl border-r-4 border-b-4"].map((corner) => <span key={corner} className={`absolute size-14 border-white ${corner}`} />)}
          </div>
          {camera !== "on" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-16 pt-10 text-center">
              {camera === "blocked" && <p className="text-sm">The camera is blocked. Allow it in your browser’s site settings, then try again.</p>}
              {camera === "missing" && <p className="text-sm">We couldn’t open a camera here. Type the ticket ID instead.</p>}
              <button type="button" disabled={camera === "starting"} onClick={start} className={`${main} bg-white text-black disabled:opacity-60`}>{camera === "starting" ? "Opening camera…" : camera === "off" ? "Turn on camera" : "Try again"}</button>
            </div>
          )}
        </div>

        <div className="relative -mt-6 flex-1 rounded-t-3xl bg-white px-6 pt-4 pb-8 text-black">
          <span aria-hidden className="mx-auto mb-5 block h-1.5 w-12 rounded-full bg-[#d8d8d8]" />
          <form onSubmit={submit}>
            <label htmlFor="ticket-id" className="mb-2 block leading-none">Enter Ticket ID</label>
            <div className="flex h-14 items-center rounded border border-[#d8d8d8] focus-within:border-brand">
              <input id="ticket-id" value={code} onChange={(e) => { setCode(e.target.value); setResult(null); }} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder={sample?.id ?? "Ticket ID"} className="h-full w-full min-w-0 bg-transparent px-4 text-lg font-light outline-none placeholder:text-[#767676]" />
              <button type="submit" disabled={!code.trim()} className="mr-2 h-10 cursor-pointer rounded-full px-4 font-medium text-brand hover:bg-brand-50 disabled:opacity-40">Find</button>
            </div>
          </form>

          <div aria-live="assertive" className="mt-5 empty:hidden">
            {result?.kind === "invalid" && <><p className={`${main} cursor-default bg-[#d40000] text-white`}>Invalid Ticket</p><button type="button" onClick={reset} className={`${soft} mt-3 w-full`}>Scan Again</button></>}
            {result?.kind === "cancelled" && <p className={`${main} cursor-default bg-[#fdeceb] text-[#b3261e]`}>This event was cancelled</p>}
            {result?.kind === "closed" && (
              <div className="rounded-2xl bg-panel p-4 text-center">
                <p className="font-semibold">{entry.name} is {result.status}</p>
                <p className="mt-1 text-sm font-light">The organizer needs to {result.status === "paused" ? "resume" : "open"} it before you can check people in.</p>
                <button type="button" onClick={reset} className="mt-3 h-10 cursor-pointer px-4 font-medium text-brand">OK</button>
              </div>
            )}
            {result && "guest" in result && (
              <>
                {result.kind === "wrong" && <p className="mb-4 flex items-center justify-center gap-2 font-semibold text-[#a35a00]"><InfoCircle size="1.25rem" /> WRONG ENTRY POINT</p>}
                <div className="flex items-center gap-3">
                  <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-200 text-lg font-semibold text-brand">{result.guest.name[0]}</span>
                  <p className="min-w-0 flex-1 leading-tight font-semibold"><span className="block truncate">{result.guest.name}</span><span className="text-sm font-normal">{names.get(result.guest.ticketId)}</span></p>
                  {result.guest.checkedIn && <span className="text-sm">{formatCardTime(result.guest.checkedIn.at)}</span>}
                </div>
                {result.kind === "wrong" && <p className="mt-4 text-center text-sm">This ticket isn’t for this entry point.{right.length > 0 && <strong className="block font-medium">Send them to {right.join(" or ")}.</strong>}</p>}
                <div className="mt-5 grid grid-cols-[1.6fr_1fr] gap-3">
                  {result.kind === "ready" && <><button type="button" onClick={() => letIn(result.guest)} className={`${main} bg-brand text-white hover:bg-brand-800`}>Check In</button><button type="button" onClick={reset} className={soft}>Cancel</button></>}
                  {result.kind === "wrong" && <><button type="button" onClick={() => letIn(result.guest)} className={`${main} bg-[#ff6f00] text-black`}>Check In Anyway</button><button type="button" onClick={reset} className={soft}>Cancel</button></>}
                  {result.kind === "done" && <><p className={`${main} cursor-default bg-green-tint text-[#0a7a3c]`}>Checked In</p><button type="button" onClick={reset} className={soft}>Scan Another</button></>}
                  {result.kind === "already" && <><p className={`${main} cursor-default bg-[#feebca] text-black`}>Already Checked In</p><button type="button" onClick={reset} className={soft}>Scan Another</button></>}
                </div>
              </>
            )}
          </div>

          <section className="mt-6 rounded-xl bg-panel p-4">
            <h2 className="text-xl leading-none font-semibold">Recent Check-ins</h2>
            {recent.length === 0 && <p className="mt-4 text-sm font-light text-[#5c5c5c]">Nobody has come in here yet.</p>}
            <ul className="mt-3">
              {recent.map((guest) => <li key={guest.id} className="flex h-8 items-center justify-between gap-4"><span className="truncate">{guest.name}</span><span className="shrink-0 text-sm font-light">{formatCardTime(guest.checkedIn!.at)}</span></li>)}
            </ul>
          </section>
          {!work.own && <p className="mt-4 text-center text-sm font-light text-[#5c5c5c]">Preview: sample tickets only. Try the ID shown in the box above.</p>}
        </div>
      </div>
    </main>
  );
}
