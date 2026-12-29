"use client";

import Image from "next/image";
import { useAutoAdvance } from "@/hooks/useAutoAdvance";

type Item = { title: string; text: string };

type Props = {
  items: Item[];
  art: string;
  artAlt: string;
  /** Put the list first and the picture second. */
  mirrored?: boolean;
  numbered?: boolean;
};

/** A picture beside a list, with a pink marker that walks down the list. */
export function FeatureRail({ items, art, artAlt, mirrored = false, numbered = false }: Props) {
  const { index, setIndex, pause } = useAutoAdvance(items.length);
  return (
    <div
      className={`mx-auto mt-10 flex w-full max-w-[1376px] flex-col gap-8 px-6 md:mt-20 lg:items-stretch lg:justify-center lg:gap-10 ${mirrored ? "lg:flex-row-reverse" : "lg:flex-row"}`}
    >
      <Image src={art} alt={artAlt} width={624} height={690} sizes="(min-width: 1024px) 624px, 100vw" className="mx-auto h-auto w-full max-w-[624px] self-center rounded-3xl lg:mx-0 lg:w-1/2" />
      <div className="flex gap-5 md:gap-8 lg:w-[520px]">
        <div aria-hidden className="relative w-2 shrink-0 rounded-full bg-white/10 md:w-4">
          <span
            className="absolute inset-x-0 rounded-full bg-[#ff93f0] transition-[top] duration-500 motion-reduce:transition-none"
            style={{ height: `${100 / items.length}%`, top: `${(index * 100) / items.length}%` }}
          />
        </div>
        <ol {...pause} className="flex flex-1 flex-col justify-between gap-5">
          {items.map((item, position) => (
            <li key={item.title}>
              <button
                type="button"
                aria-current={position === index ? "step" : undefined}
                onClick={() => setIndex(position)}
                className="flex w-full cursor-pointer gap-4 text-left opacity-35 transition-opacity hover:opacity-70 aria-[current=step]:opacity-100"
              >
                {numbered && <span className="text-3xl leading-none md:text-6xl">{String(position + 1).padStart(2, "0")}.</span>}
                <span>
                  <span className="block text-2xl leading-tight font-medium md:text-[32px]">{item.title}</span>
                  <span className="mt-1 block text-sm leading-snug font-light md:text-lg">{item.text}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
