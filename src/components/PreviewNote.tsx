import { live } from "@/lib/live";

/** Tells people which parts of the site are samples until the backend is connected. `always` is for parts that still aren’t. */
export function PreviewNote({ children, always = false }: { children: string; always?: boolean }) {
  if (live && !always) return null;
  return <p className="rounded-lg bg-yellow-tint px-4 py-3 text-sm leading-snug text-[#645116]">{children}</p>;
}
