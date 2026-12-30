"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ConviaMark } from "./ConviaMark";
import { curtainFor } from "./curtain";

const GO = "convia:go";

/** Opens another page from code, with the same transition as a link. */
export function goTo(href: string) {
  window.dispatchEvent(new CustomEvent<string>(GO, { detail: href }));
}

const COVER = 400; // the dark has filled the screen
const FORMED = 1250; // the circle has closed and turned white
const OPEN = 520;
const GIVE_UP = 10_000;

/** Plays the logo between pages: cover, change page underneath, then open onto the new page. */
export function PageCurtain() {
  const router = useRouter();
  const [trip, setTrip] = useState<{ stage: "cover" | "open"; pace: number; since: number; sent: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);

  useEffect(() => {
    let timer = 0;

    function go(href: string, pace: number) {
      if (busy.current) return;
      busy.current = true;
      router.prefetch(href);
      setTrip({ stage: "cover", pace, since: Date.now(), sent: false });
      timer = window.setTimeout(() => {
        setTrip((now) => now && { ...now, sent: true });
        startTransition(() => router.push(href));
      }, COVER * pace);
    }

    const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Runs before the link itself, which then leaves the page change to us.
    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.hasAttribute("download") || (link.target && link.target !== "_self") || !link.getAttribute("href")) return;
      const pace = curtainFor(window.location.href, link.href);
      if (!pace || still()) return;
      event.preventDefault();
      go(link.href.slice(window.location.origin.length), pace);
    }

    function onGo(event: Event) {
      const href = (event as CustomEvent<string>).detail;
      const pace = curtainFor(window.location.href, new URL(href, window.location.href).href);
      if (!pace || still()) router.push(href);
      else go(href, pace);
    }

    window.addEventListener("click", onClick, true);
    window.addEventListener(GO, onGo);
    return () => {
      clearTimeout(timer);
      busy.current = false;
      window.removeEventListener("click", onClick, true);
      window.removeEventListener(GO, onGo);
    };
  }, [router]);

  // Open once the new page is in place and the logo has finished gathering.
  useEffect(() => {
    if (!trip) return;
    if (trip.stage === "open") {
      const timer = window.setTimeout(() => {
        busy.current = false;
        setTrip(null);
      }, OPEN * trip.pace);
      return () => clearTimeout(timer);
    }
    const age = Date.now() - trip.since;
    const wait = trip.sent && !pending ? FORMED * trip.pace - age : GIVE_UP - age;
    const timer = window.setTimeout(() => setTrip({ ...trip, stage: "open" }), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [trip, pending]);

  if (!trip) return null;
  return (
    <div aria-hidden className="curtain" data-stage={trip.stage} style={{ "--pace": trip.pace } as React.CSSProperties}>
      <ConviaMark play="once" />
    </div>
  );
}
