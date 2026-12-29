"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Lets the scroll position walk through `count` steps inside a tall track whose
 * content is stuck to the screen. The track gets two CSS variables: `--step`
 * (0 to count - 1) and `--progress` (0 to 1). People who prefer less motion get
 * `still`, and the block should then be laid out as an ordinary list.
 */
export function useScrollSteps(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);

  useEffect(() => {
    const track = ref.current;
    if (!track || still) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top, height } = track.getBoundingClientRect();
      const travel = height - window.innerHeight;
      const position = (travel > 0 ? clamp(-top / travel) : 0) * (count - 1);
      // Rest on each step for a moment before moving to the next one.
      const whole = Math.floor(position);
      const step = whole + clamp((position - whole - 0.2) / 0.6);
      track.style.setProperty("--step", String(step));
      track.style.setProperty("--progress", String(step / (count - 1)));
      setIndex(Math.round(step));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [count, still]);

  const goTo = (step: number) => {
    const track = ref.current;
    if (!track || still) return;
    const { top, height } = track.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + top + ((height - window.innerHeight) * step) / (count - 1), behavior: "smooth" });
  };

  return { ref, index, still, goTo };
}
