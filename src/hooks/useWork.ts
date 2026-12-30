import { createContext, useContext, useMemo } from "react";
import { canEdit, isBoss } from "@/lib/access";
import { summarize } from "@/lib/workspace";
import type { WorkspaceEvent } from "@/types";
import { useNow } from "./useNow";

export const WorkContext = createContext<WorkspaceEvent | null>(null);

/** The event being managed, with its counted numbers. Only used inside the event frame. */
export function useWork() {
  const work = useContext(WorkContext);
  if (!work) throw new Error("useWork needs the event frame around it.");
  const now = useNow();
  const summary = useMemo(() => summarize(work, now), [work, now]);
  const role = work.role ?? "owner";
  return { work, now, summary, /** Whether this person can change the event, and whether they run the team. */ edits: canEdit(role), boss: isBoss(role), role, /** Samples can do everything. */ plan: work.plan ?? "business", slug: work.event.slug, base: `/workspace/${work.event.slug}` };
}
