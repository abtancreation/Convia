"use client";

import type { ReactNode } from "react";
import { useInView } from "@/hooks/useInView";

type Props = {
  part: number;
  whole: number;
  /** Classes for the bar itself: height, corners and the colour of what is left. */
  className: string;
  /** Colour of what has sold. */
  fill: string;
  children?: ReactNode;
};

/** The two-tone bar from the design: it fills up when seen, and its end melts into the rest. */
export function SoldBar({ part, whole, className, fill, children }: Props) {
  const { ref, seen } = useInView<HTMLDivElement>("0px");
  const share = whole > 0 ? Math.min(1, part / whole) : 0;
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <div aria-hidden className="sold-fill" data-full={share === 1 || undefined} style={{ width: seen ? `${share * 100}%` : 0, "--sold": fill } as React.CSSProperties} />
      {children}
    </div>
  );
}
