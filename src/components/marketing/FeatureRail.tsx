"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { useScrollSteps } from "@/hooks/useScrollSteps";
import type { Band, Glow } from "@/lib/glow";
import { Backdrop } from "@/components/Backdrop";
import { SectionTitle } from "./SectionTitle";

type Item = { title: string; text: string };

type Props = {
  title: string;
  items: Item[];
  art: string;
  artAlt: string;
  /** Put the list first and the picture second. */
  mirrored?: boolean;
  numbered?: boolean;
  /** Desktop space above the block. */
  className?: string;
  /** The design leaves more room under some titles. */
  spacious?: boolean;
  /** Colour glows that stay behind the block. */
  glows?: (Glow | Band)[];
};

/**
 * A picture beside a list. The block stays on screen while scrolling walks down
 * the list, and the picture drifts at its own pace.
 */
export function FeatureRail({ title, items, art, artAlt, mirrored = false, numbered = false, className = "lg:pt-0", spacious = false, glows }: Props) {
  const { ref, index, still, goTo } = useScrollSteps(items.length);
  const frameRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  /* On short screens the list is taller than its space, so it slides up as you go. */
  useEffect(() => {
    const frame = frameRef.current;
    const list = listRef.current;
    if (!frame || !list) return;
    const observer = new ResizeObserver(() => {
      ref.current?.style.setProperty("--overflow", `${Math.max(0, list.scrollHeight - frame.clientHeight)}px`);
    });
    observer.observe(frame);
    observer.observe(list);
    return () => observer.disconnect();
  }, [ref]);

  return (
    <section className={`pt-20 md:pt-28 ${className}`}>
      <div ref={ref} className="motion-reduce:!h-auto" style={{ height: `${100 + (items.length - 1) * 60}svh` }}>
        <div className="sticky top-0 flex h-svh flex-col overflow-clip pt-20 pb-6 lg:pt-32 lg:pb-10 motion-reduce:static motion-reduce:h-auto">
          {glows && <Backdrop wide={glows} className="inset-0 max-lg:hidden [mask-image:linear-gradient(to_bottom,transparent,black_12rem,black_calc(100%_-_12rem),transparent)]" />}
          <SectionTitle className="relative px-6">{title}</SectionTitle>
          <div className={`relative mx-auto mt-6 flex min-h-0 w-full max-w-[86rem] flex-1 flex-col gap-6 px-6 lg:pl-[5.5rem] ${spacious ? "lg:mt-[min(7.5rem,10svh)]" : "lg:mt-[min(5rem,8svh)]"} lg:items-start lg:gap-20 ${mirrored ? "lg:flex-row-reverse" : "lg:flex-row"}`}>
            <div className="relative h-[28svh] w-full max-w-[39rem] shrink-0 self-center overflow-clip rounded-3xl lg:h-full lg:max-h-[43.125rem] lg:w-1/2 lg:motion-reduce:h-[43.125rem]">
              <Image src={art} alt={artAlt} fill sizes="(min-width: 1024px) 36vw, 100vw" className="scale-110 object-cover [translate:0_calc((0.5_-_var(--progress,0))*8%)] motion-reduce:scale-100 motion-reduce:[translate:none]" />
            </div>
            <div className="flex min-h-0 w-full flex-1 gap-5 md:gap-8 lg:h-full lg:max-h-[43.125rem] lg:w-[34.5rem] lg:flex-none lg:gap-20">
              <div aria-hidden className="relative w-2 shrink-0 rounded-full bg-white/10 md:w-4 motion-reduce:hidden">
                <span
                  className="absolute inset-x-0 rounded-full bg-[#ff93f0]"
                  style={{ height: `${100 / items.length}%`, top: `calc(var(--progress, 0) * ${100 - 100 / items.length}%)` }}
                />
              </div>
              <div ref={frameRef} className="min-h-0 flex-1 overflow-clip [mask-image:linear-gradient(to_bottom,transparent,black_min(3rem,calc(var(--progress,0)*var(--overflow,0px))),black_calc(100%_-_min(3rem,calc((1_-_var(--progress,0))*var(--overflow,0px)))),transparent)] motion-reduce:overflow-visible motion-reduce:[mask-image:none]">
                <ol ref={listRef} className="flex min-h-full flex-col justify-between gap-[clamp(0.625rem,1.8svh,1.25rem)] [transform:translate3d(0,calc(var(--progress,0)*var(--overflow,0px)*-1),0)] motion-reduce:[transform:none]">
                  {items.map((item, position) => (
                    <li key={item.title}>
                      <button
                        type="button"
                        aria-current={!still && position === index ? "step" : undefined}
                        onClick={() => goTo(position)}
                        onFocus={(event) => event.currentTarget.matches(":focus-visible") && goTo(position)}
                        className={`flex w-full cursor-pointer gap-4 text-left transition-opacity duration-300 aria-[current=step]:opacity-100 ${still ? "" : "opacity-35"}`}
                      >
                        {numbered && <span className="text-3xl leading-none md:text-[clamp(2rem,6svh,3.75rem)]">{String(position + 1).padStart(2, "0")}.</span>}
                        <span>
                          <span className="block text-xl leading-tight font-medium md:text-[clamp(1.25rem,3.4svh,2rem)]">{item.title}</span>
                          <span className="mt-1 block text-sm leading-snug font-light md:text-[clamp(0.875rem,2.1svh,1.125rem)]">{item.text}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
