"use client";

import { useEffect, useState } from "react";

/**
 * Steps through `count` items, like the timed animations in the design.
 * It stops while the reader is on a control and for people who prefer less motion.
 */
export function useAutoAdvance(count: number, delay = 3300) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), delay);
    return () => window.clearInterval(timer);
  }, [count, delay, paused, index]);

  const pause = {
    onMouseEnter: () => setPaused(true),
    onMouseLeave: () => setPaused(false),
    onFocus: () => setPaused(true),
    onBlur: () => setPaused(false),
  };

  return { index, setIndex, pause };
}
