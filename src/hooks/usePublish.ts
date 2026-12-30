import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { firstUnfinished } from "@/lib/eventDraft";
import { publishEvent } from "@/services/organizerService";
import { organizerActions } from "@/store/slices/organizerSlice";
import type { User } from "@/types";
import { useAppDispatch, useAppSelector } from "./store";

/** Publishes the draft and moves on, or goes back to the step that still needs something. */
export function usePublish() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const draft = useAppSelector((state) => state.organizer.draft);

  return useCallback(
    async (user: User) => {
      const unfinished = firstUnfinished(draft, Date.now());
      if (unfinished) {
        router.push(`/create?step=${unfinished}`);
        return;
      }
      dispatch(organizerActions.eventPublished(await publishEvent(draft, user)));
      router.push("/create/published");
    },
    [dispatch, draft, router],
  );
}
