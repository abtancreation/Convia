import type { UnknownAction } from "@reduxjs/toolkit";
import { useState } from "react";
import { live } from "@/lib/live";
import { changeEvent } from "@/services/workspaceService";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { EventChanges } from "@/types";
import { useAppDispatch } from "./store";
import { useWork } from "./useWork";

/**
 * Saves a change to the event being managed. Real events are changed by the backend first and then
 * shown as it answers; samples only run `sample` in this browser tab. Answers with what went wrong, or null.
 */
export function useChange() {
  const { work, slug } = useWork();
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);

  async function save(change: Parameters<typeof changeEvent>[1], sample: UnknownAction, saved?: (answer: EventChanges) => void): Promise<string | null> {
    if (!live) {
      dispatch(sample);
      return null;
    }
    setBusy(true);
    try {
      const answer = await changeEvent(slug, change, work.at);
      dispatch(workspaceActions.refreshed({ slug, ...answer }));
      saved?.(answer);
      return null;
    } catch (error) {
      return (error as Error).message;
    } finally {
      setBusy(false);
    }
  }
  return { save, busy };
}
