/** Tells people which parts of the site are samples until the backend is connected. */
export function PreviewNote({ children }: { children: string }) {
  return <p className="rounded-lg bg-yellow-tint px-4 py-3 text-sm leading-snug text-[#645116]">{children}</p>;
}
