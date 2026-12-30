import { useEffect } from "react";
import { live } from "@/lib/live";
import { eventChanges } from "@/services/workspaceService";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { WorkspaceEvent } from "@/types";
import { useAppDispatch } from "./store";

const HOUR = 3_600_000;

/** Keeps sales and check-ins fresh while the page is open: every 8 seconds around the event, otherwise every minute. */
export function useLiveEvent(work: WorkspaceEvent | undefined): void {
  const dispatch = useAppDispatch();
  const slug = work?.event.slug;
  const at = work?.at;
  const [starts, ends] = [Date.parse(work?.event.startsAt ?? ""), Date.parse(work?.event.endsAt ?? "")];

  useEffect(() => {
    if (!live || !slug || !at) return;
    let active = true;
    async function look() {
      if (document.hidden) return;
      const changes = await eventChanges(slug!, at).catch(() => null); // the next look tries again
      if (active && changes) dispatch(workspaceActions.refreshed({ slug: slug!, ...changes }));
    }
    const now = Date.now();
    const timer = setInterval(look, now > starts - 3 * HOUR && now < ends + HOUR ? 8_000 : 60_000);
    // Coming back to the tab shouldn't mean waiting a minute.
    document.addEventListener("visibilitychange", look);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [dispatch, slug, at, starts, ends]);
}
