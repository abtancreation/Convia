import { useEffect, useState } from "react";
import { live } from "@/lib/live";
import { loadWorkspace } from "@/services/workspaceService";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { useAppDispatch, useAppSelector } from "./store";

/** Reads a signed-in person's real events the first time a page needs them. */
export function useWorkspace(): { failed: boolean; retry: () => void } {
  const dispatch = useAppDispatch();
  const needed = useAppSelector((state) => live && Boolean(state.organizer.user) && !state.workspace.ready);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!needed || failed) return;
    let active = true;
    loadWorkspace().then(
      (workspace) => active && dispatch(workspaceActions.loaded(workspace)),
      () => active && setFailed(true),
    );
    return () => { active = false; };
  }, [dispatch, needed, failed]);

  return { failed, retry: () => setFailed(false) };
}
