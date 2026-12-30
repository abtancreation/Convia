"use client";

import { useEffect, useRef, useState } from "react";
import { digits, doorWords } from "@/lib/digits";

const TIME = 1100;
const BASE = 82.3;

/** Sets the number around its middle, spaced as in the design. */
function place(text: string, middle: number) {
  const signs = [...text].map((sign) => ({ sign, x: 0, gap: /[,%]/.test(sign) ? 7.7 : 5 }));
  let end = -signs[0].gap;
  for (const one of signs) {
    one.x = end + one.gap;
    end = one.x + digits[one.sign].width;
  }
  return signs.map(({ sign, x }) => ({ sign, x: x + middle - end / 2 }));
}

type Props = { value: number; unit?: string; word: keyof typeof doorWords; text: string; width: number; height: number };

/** A big number that races up from zero the first time someone sees it. */
export function CountUp({ value, unit = "", word, text, width, height }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const [now, setNow] = useState(value);
  useEffect(() => {
    if (!ref.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return setNow(0);
      observer.disconnect();
      const start = performance.now();
      const step = (time: number) => {
        const left = 1 - Math.min(1, Math.max(0, time - start) / TIME);
        // Fast from the start, and it lands softly.
        setNow(Math.round(value * (1 - left ** 3)));
        if (left) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    observer.observe(ref.current);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value]);

  const signs = place(now.toLocaleString("en-NG") + unit, width / 2);
  return (
    <>
      <span className="sr-only">{text}</span>
      <svg ref={ref} aria-hidden viewBox={`0 0 ${width} ${height}`} fill="white" className="block h-auto overflow-visible" style={{ width: `calc(${width / 16}rem * var(--lettering, 1))` }}>
        {signs.map(({ sign, x }, i) => (
          // Counted from the right, so the units stay the units when the number gets longer.
          <path key={signs.length - i} d={digits[sign].d} className="count-digit" style={{ transform: `translate(${x.toFixed(1)}px, ${BASE}px)` }} />
        ))}
        <path d={doorWords[word]} />
      </svg>
    </>
  );
}
