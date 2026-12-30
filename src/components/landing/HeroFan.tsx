"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { jam, lineUp, settled, type Pointer } from "@/lib/jam";

/* Position of each fanned card: distance from centre in card widths, tilt, and drop. */
const fan = [
  { x: -1.81, rotate: -10, y: 30 },
  { x: -0.975, rotate: 10, y: 30 },
  { x: 0, rotate: 0, y: 0 },
  { x: 1.0, rotate: -10, y: 30 },
  { x: 1.956, rotate: 10, y: 30 },
];
const STEP = 1 / 120;

const placed = (x: number, rotate: number) => `translateX(calc(-50% + var(--card) * ${x.toFixed(4)})) rotate(${rotate.toFixed(2)}deg)`;

/** The fan of tickets. Moving the pointer (or a finger) across it shoves them into each other. */
export function HeroFan({ cards }: { cards: ReactNode[] }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = stage.current;
    const area = box?.closest("section");
    if (!box || !area || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nodes = [...box.children] as HTMLElement[];
    const tickets = lineUp(fan.slice(0, nodes.length).map((place) => place.x));
    let pointer: Pointer | null = null;
    let seen = 0; // when the pointer last moved
    let last = 0;
    let owed = 0;
    let frame = 0;

    const tick = (now: number) => {
      // Long pauses, such as a hidden tab, count as one ordinary frame.
      owed += Math.min(0.05, (now - last) / 1000);
      last = now;
      for (; owed >= STEP; owed -= STEP) {
        if (pointer) pointer.speed *= 0.965;
        jam(tickets, pointer, STEP);
      }
      tickets.forEach((t, i) => { nodes[i].style.transform = placed(t.x, fan[i].rotate + t.tilt); });
      const resting = pointer ? now - seen > 1500 && tickets.every((t) => Math.abs(t.speed) < 0.004 && Math.abs(t.spin) < 0.1) : settled(tickets);
      frame = resting ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      owed = 0;
      frame = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      const { left, width } = box.getBoundingClientRect();
      const card = nodes[0].offsetWidth || 1;
      const x = (event.clientX - left - width / 2) / card;
      const now = performance.now();
      const gone = (now - seen) / 1000;
      const speed = pointer && gone < 0.12 ? (x - pointer.x) / Math.max(gone, 0.004) : 0;
      pointer = { x, speed: pointer ? pointer.speed * 0.6 + speed * 0.4 : 0 };
      seen = now;
      wake();
    };
    const onLeave = () => { pointer = null; wake(); };

    // One soft nudge when the page opens, so people notice the tickets can move.
    const intro = document.documentElement.dataset.intro === "off" ? 700 : 3300;
    const hello = window.setTimeout(() => {
      if (pointer) return;
      tickets[0].speed = 2.6;
      wake();
    }, intro);

    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerleave", onLeave);
    area.addEventListener("pointercancel", onLeave);
    return () => {
      clearTimeout(hello);
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
      area.removeEventListener("pointercancel", onLeave);
    };
  }, []);

  return (
    <div ref={stage} className="relative mx-auto mt-16 h-[calc(var(--card)*1.75)] touch-pan-y [--card:clamp(14.1875rem,20.83vw,22.5rem)] md:mt-28 lg:mt-[9.125rem]">
      {cards.map((card, index) => (
        <div key={index} className="absolute left-1/2 w-(--card) will-change-transform" style={{ top: fan[index].y, zIndex: fan[index].x === 0 ? 2 : 1, transform: placed(fan[index].x, fan[index].rotate) }}>
          {card}
        </div>
      ))}
    </div>
  );
}
