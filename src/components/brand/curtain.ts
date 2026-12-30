/** How fast the page transition plays: 1 is the full logo, less is quicker, 0 is none. */
export function curtainFor(from: string, to: string): number {
  const a = new URL(from);
  const b = new URL(to);
  // Other sites, and steps or tabs of the same page, change without it.
  if (a.origin !== b.origin || a.pathname === b.pathname) return 0;
  // Organizers move between these all day, so they get a short one.
  const working = (path: string) => path === "/workspace" || path.startsWith("/workspace/");
  return working(a.pathname) && working(b.pathname) ? 0.5 : 1;
}
