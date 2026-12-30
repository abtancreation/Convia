import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { firstUnfinished } from "@/lib/eventDraft";
import { live } from "@/lib/live";
import { newWorkspaceEvent } from "@/lib/workspace";
import { publishEvent } from "@/services/organizerService";
import { organizerActions } from "@/store/slices/organizerSlice";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { User } from "@/types";
import { useAppDispatch, useAppSelector } from "./store";

/** Publishes the draft and moves on, or goes back to the step that still needs something. */
export function usePublish() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const draft = useAppSelector((state) => state.organizer.draft);
  const events = useAppSelector((state) => state.workspace.events);

  return useCallback(
    async (user: User) => {
      const unfinished = firstUnfinished(draft, Date.now());
      if (unfinished) {
        router.push(`/create?step=${unfinished}`);
        return;
      }
      const slugs = events.map((work) => work.event.slug);
      const event = await publishEvent(draft, user, slugs);
      dispatch(live ? workspaceActions.outdated() : workspaceActions.eventAdded(newWorkspaceEvent(event, draft, Date.now())));
      dispatch(organizerActions.eventPublished(event));
      router.push("/create/published");
    },
    [dispatch, draft, events, router],
  );
}
