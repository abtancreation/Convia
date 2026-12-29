export type ButtonKind = "yellow" | "light" | "brand" | "ghost" | "text";

const kinds: Record<ButtonKind, string> = {
  yellow: "bg-yellow text-black hover:brightness-95",
  light: "bg-white text-black hover:bg-white/90",
  brand: "bg-brand text-white hover:bg-brand-800",
  ghost: "bg-white/10 text-white hover:bg-white/15",
  text: "text-white/90 hover:text-white",
};

export function button(kind: ButtonKind = "yellow", extra = "") {
  return `inline-flex h-14 w-full items-center justify-center rounded-full px-6 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40 ${kinds[kind]} ${extra}`;
}
