"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Tickets swiped sideways on phones. The one in the middle stands up at full size while its
 * neighbours lean back, so it feels like flicking through a stack.
 */
export function SwipeTickets({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = ref.current;
    if (!row || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = row.getBoundingClientRect();
      if (row.scrollWidth <= row.clientWidth + 1) {
        for (const card of row.children) (card as HTMLElement).style.removeProperty("--away");
        return;
      }
      // At either end the first or last ticket counts as the middle one.
      const middle = box.left + box.width * (0.5 + 0.28 * ((row.scrollLeft / (row.scrollWidth - row.clientWidth)) * 2 - 1));
      for (const card of row.children) {
        const { left, width } = card.getBoundingClientRect();
        const away = Math.max(-1, Math.min(1, (left + width / 2 - middle) / width));
        (card as HTMLElement).style.setProperty("--away", away.toFixed(3));
      }
    };
    const schedule = () => { frame ||= requestAnimationFrame(update); };
    schedule();
    row.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      row.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return <ul ref={ref} className={`swipe-tickets ${className}`}>{children}</ul>;
}
