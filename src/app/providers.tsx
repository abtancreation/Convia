"use client";

import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { Toaster } from "sonner";
import { currentUser } from "@/services/authService";
import { loadDraft, loadPublished, saveDraft } from "@/services/organizerService";
import { makeStore } from "@/store";
import { organizerActions } from "@/store/slices/organizerSlice";

export function Providers({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore);

  // Bring back a half-finished event after a refresh, and keep saving it as it changes.
  useEffect(() => {
    store.dispatch(organizerActions.loaded({ user: currentUser(), draft: loadDraft(), published: loadPublished() }));
    let saved = store.getState().organizer.draft;
    let timer = 0;
    const save = () => {
      const { draft } = store.getState().organizer;
      if (draft === saved) return;
      saved = draft;
      saveDraft(draft);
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
    <Provider store={store}>
      {children}
      <Toaster position="top-center" richColors />
    </Provider>
  );
}
