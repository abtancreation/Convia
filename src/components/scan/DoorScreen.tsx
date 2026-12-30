"use client";

import { Flash, InfoCircle } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { useScanner } from "@/hooks/useScanner";
import { formatCardTime } from "@/lib/dates";

/** What the staff see after a scan. `done` means they were just let in. */
export type Shown =
  | { kind: "invalid" }
  | { kind: "void"; text: string }
  | { kind: "closed"; title: string; text: string }
  | { kind: "ready" | "wrong" | "already" | "done"; name: string; type: string; at?: string; /** Where they came in. */ where?: string; /** Entry points that would let them in. */ right?: string[] };

const main = "flex h-12 cursor-pointer items-center justify-center rounded-full px-4 text-base font-medium transition";
const soft = `${main} bg-brand-50 text-brand hover:bg-brand-200`;

type Props = {
  title: string;
  /** Where the logo leads, for organizers. Staff have nowhere to go back to. */
  back?: string;
  picker: ReactNode;
  result: Shown | null;
  onLook: (code: string, typed: boolean) => void;
  onLetIn: () => void;
  onReset: () => void;
  /** Staff may only let someone in at the wrong door where this is set. */
  anyway?: boolean;
  recent: { id: string; name: string; at: string }[];
  placeholder: string;
  busy?: boolean;
  children?: ReactNode;
};

/** The camera, the typed ID and the answer: everything staff see at a door. */
export function DoorScreen({ title, back, picker, result, onLook, onLetIn, onReset, anyway, recent, placeholder, busy, children }: Props) {
  const [code, setCode] = useState("");
  function look(text: string, typed: boolean) {
    // A QR holds the ticket ID and a seal. Staff only need to see the ID.
    setCode(text.split(".", 1)[0]);
    onLook(text, typed);
    navigator.vibrate?.(60);
  }
  const { video, camera, start, torch, toggleTorch } = useScanner((text) => look(text, false), result !== null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (code.trim()) look(code.trim(), true);
  }
  function reset() {
    onReset();
    setCode("");
  }
  const logo = <Image src="/landing/logo.svg" alt="Convia" width={241} height={71} className="h-auto w-[5.25rem]" />;

  return (
    <main className="flex min-h-[100dvh] justify-center bg-black lg:py-8">
      <div className="relative flex w-full max-w-md flex-col overflow-hidden lg:rounded-3xl lg:border lg:border-white/15">
        <h1 className="sr-only">Scan tickets for {title}</h1>
        <div className="relative h-[min(58dvh,36rem)] shrink-0 bg-[#1a1a1a]">
          <video ref={video} muted playsInline className={`size-full object-cover ${camera === "on" ? "" : "invisible"}`} />
          <header className="absolute inset-x-0 top-0 flex items-center justify-between gap-4 bg-gradient-to-b from-black/80 to-transparent p-6 pb-12">
            {back ? <Link href={back} aria-label="Back to the workspace">{logo}</Link> : logo}
            {picker}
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
          {children}
          <form onSubmit={submit}>
            <label htmlFor="ticket-id" className="mb-2 block leading-none">Enter Ticket ID</label>
            <div className="flex h-14 items-center rounded border border-[#d8d8d8] focus-within:border-brand">
              <input id="ticket-id" value={code} onChange={(e) => { setCode(e.target.value); onReset(); }} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder={placeholder} className="h-full w-full min-w-0 bg-transparent px-4 text-lg font-light outline-none placeholder:text-[#767676]" />
              <button type="submit" disabled={!code.trim()} className="mr-2 h-10 cursor-pointer rounded-full px-4 font-medium text-brand hover:bg-brand-50 disabled:opacity-40">Find</button>
            </div>
          </form>

          <div aria-live="assertive" className="mt-5 empty:hidden">
            {result?.kind === "invalid" && <><p className={`${main} cursor-default bg-[#d40000] text-white`}>Invalid Ticket</p><button type="button" onClick={reset} className={`${soft} mt-3 w-full`}>Scan Again</button></>}
            {result?.kind === "void" && <><p className={`${main} cursor-default bg-[#fdeceb] text-[#b3261e]`}>{result.text}</p><button type="button" onClick={reset} className={`${soft} mt-3 w-full`}>Scan Another</button></>}
            {result?.kind === "closed" && (
              <div className="rounded-2xl bg-panel p-4 text-center">
                <p className="font-semibold">{result.title}</p>
                <p className="mt-1 text-sm font-light">{result.text}</p>
                <button type="button" onClick={reset} className="mt-3 h-10 cursor-pointer px-4 font-medium text-brand">OK</button>
              </div>
            )}
            {result && "name" in result && (
              <>
                {result.kind === "wrong" && <p className="mb-4 flex items-center justify-center gap-2 font-semibold text-[#a35a00]"><InfoCircle size="1.25rem" /> WRONG ENTRY POINT</p>}
                <div className="flex items-center gap-3">
                  <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-200 text-lg font-semibold text-brand">{result.name[0]}</span>
                  <p className="min-w-0 flex-1 leading-tight font-semibold"><span className="block truncate">{result.name}</span><span className="text-sm font-normal">{result.type}</span></p>
                  {result.at && <span className="text-right text-sm leading-tight">{formatCardTime(result.at)}{result.kind === "already" && result.where && <span className="block font-light">{result.where}</span>}</span>}
                </div>
                {result.kind === "wrong" && <p className="mt-4 text-center text-sm">This ticket isn’t for this entry point.{Boolean(result.right?.length) && <strong className="block font-medium">Send them to {result.right!.join(" or ")}.</strong>}</p>}
                <div className="mt-5 grid grid-cols-[1.6fr_1fr] gap-3">
                  {result.kind === "ready" && <><button type="button" disabled={busy} onClick={onLetIn} className={`${main} bg-brand text-white hover:bg-brand-800 disabled:opacity-60`}>Check In</button><button type="button" onClick={reset} className={soft}>Cancel</button></>}
                  {result.kind === "wrong" && anyway && <><button type="button" onClick={onLetIn} className={`${main} bg-[#ff6f00] text-black`}>Check In Anyway</button><button type="button" onClick={reset} className={soft}>Cancel</button></>}
                  {result.kind === "wrong" && !anyway && <button type="button" onClick={reset} className={`${soft} col-span-2`}>Scan Another</button>}
                  {result.kind === "done" && <><p className={`${main} cursor-default bg-green-tint text-[#0a7a3c]`}>Checked In</p><button type="button" onClick={reset} className={`${soft} px-2 whitespace-nowrap`}>Scan Another</button></>}
                  {result.kind === "already" && <><p className={`${main} cursor-default bg-[#feebca] text-black`}>Already Checked In</p><button type="button" onClick={reset} className={`${soft} px-2 whitespace-nowrap`}>Scan Another</button></>}
                </div>
              </>
            )}
          </div>

          <section className="mt-6 rounded-xl bg-panel p-4">
            <h2 className="text-xl leading-none font-semibold">Recent Check-ins</h2>
            {recent.length === 0 && <p className="mt-4 text-sm font-light text-[#5c5c5c]">Nobody has come in here yet.</p>}
            <ul className="mt-3">
              {recent.map((guest) => <li key={guest.id} className="flex h-8 items-center justify-between gap-4"><span className="truncate">{guest.name}</span><span className="shrink-0 text-sm font-light">{formatCardTime(guest.at)}</span></li>)}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}

/** A full-screen message in place of the scanner. */
export function DoorMessage({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-3 max-w-md font-light text-white/80">{text}</p>
      {children}
    </main>
  );
}
