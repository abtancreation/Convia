import Image from "next/image";

/* Width and height of each piece in the 1728px design. */
const sizes = {
  "platform": [273, 54],
  "people": [258, 77],
  "your-event": [302, 107],
  "you-lead": [327, 103],
  "we-handle": [283, 92],
  "brings-together": [465, 35],
  "turn-interest": [531, 118],
  "door-registered": [273, 142],
  "door-checked": [213, 131],
  "door-percent": [213, 130],
  "simple": [168, 53],
  "connected": [289, 43],
  "flexible": [190, 41],
  "built-for-people": [207, 105],
  "price-free": [91, 58],
  "plan-free": [137, 40],
  "price-pro": [170, 58],
  "plan-pro": [111, 42],
  "price-business": [172, 58],
  "plan-business": [267, 43],
  "metric-896": [116, 46],
  "moment-concerts": [429, 142],
  "moment-conferences": [494, 140],
  "moment-corporate": [412, 142],
  "moment-workshops": [556, 140],
  "moment-community": [441, 142],
  "moment-campus": [314, 140],
} as const;

export type LetteringName = keyof typeof sizes;

/**
 * Words drawn in the display font, as artwork from the design until Ganky is licensed for the web.
 * They keep their size from the design; set `--lettering` to scale them, for example on phones.
 */
export function Lettering({ name, text, className = "" }: { name: LetteringName; text: string; className?: string }) {
  const [width, height] = sizes[name];
  return (
    <>
      <span className="sr-only">{text}</span>
      <Image src={`/titles/${name}.svg`} alt="" width={Math.round(width)} height={Math.round(height)} unoptimized className={`block h-auto max-w-full ${className}`} style={{ width: `calc(${width / 16}rem * var(--lettering, 1))` }} />
    </>
  );
}
