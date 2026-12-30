"use client";

import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { Toaster } from "sonner";
import { PageCurtain } from "@/components/brand/PageCurtain";
import { live } from "@/lib/live";
import { currentUser } from "@/services/authService";
import { loadDraft, loadPublished, saveDraft } from "@/services/organizerService";
import { loadWorkspace, saveWorkspace } from "@/services/workspaceService";
import { makeStore } from "@/store";
import { organizerActions } from "@/store/slices/organizerSlice";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { User } from "@/types";

export function Providers({ children }: { children: React.ReactNode }) {
  // The untouched state is kept so late-loading parts first match what the server sent.
  const [{ store, initial }] = useState(() => {
    const created = makeStore();
    return { store: created, initial: created.getState() };
  });

  // Bring back drafts and workspace changes after a refresh, and keep saving them as they change.
  useEffect(() => {
    const open = (user: User | null) => store.dispatch(organizerActions.loaded({ user, draft: loadDraft(), published: loadPublished() }));
    // Someone who can't be recognised right now is treated as signed out.
    currentUser().then(open, () => open(null));
    // The real workspace can hold thousands of guests, so it waits until a page needs it.
    if (!live) void loadWorkspace().then((workspace) => store.dispatch(workspaceActions.loaded(workspace)));
    let saved = store.getState().organizer.draft;
    let savedWorkspace = store.getState().workspace;
    let timer = 0;
    const save = () => {
      const { draft } = store.getState().organizer;
      const { workspace } = store.getState();
      if (store.getState().organizer.ready && draft !== saved) saveDraft(draft);
      if (workspace.ready && workspace !== savedWorkspace) saveWorkspace({ events: workspace.events, accounts: workspace.accounts, schedule: workspace.schedule });
      saved = draft;
      savedWorkspace = workspace;
    };
    const stop = store.subscribe(() => {
      clearTimeout(timer);
      timer = window.setTimeout(save, 300);
    });
    window.addEventListener("pagehide", save);
    return () => {
      stop();
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [store]);

  return (
    <Provider store={store} serverState={initial}>
      {children}
      <PageCurtain />
      <Toaster position="top-center" richColors />
    </Provider>
  );
}
