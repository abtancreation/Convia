"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAppSelector } from "@/hooks/store";
import { useWorkspace } from "@/hooks/useWorkspace";
import { live } from "@/lib/live";

/** Sends people who aren't signed in to the log in page. The backend checks this too. */
export function SignedIn({ children }: { children: ReactNode }) {
  const router = useRouter();
  const user = useAppSelector((state) => state.organizer.user);
  const known = useAppSelector((state) => state.organizer.ready);
  const ready = useAppSelector((state) => state.workspace.ready);
  const { failed, retry } = useWorkspace();

  useEffect(() => {
    if (known && !user) router.replace("/login");
  }, [known, user, router]);

  if (failed) {
    return (
      <div className="wash-workspace flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
        <p className="text-2xl font-medium">We couldn’t load your workspace.</p>
        <button type="button" onClick={retry} className="h-12 cursor-pointer rounded-full bg-white px-8 font-medium text-black transition hover:brightness-90">Try again</button>
      </div>
    );
  }
  if (!ready || !user) return <div aria-busy="true" aria-label="Loading your workspace" className="wash-workspace min-h-screen" />;
  return (
    <>
      {live && <p className="bg-yellow-tint px-6 py-2 text-center text-sm text-[#645116]">Your events, sales and guests are real. Changes you make inside the workspace aren’t saved yet.</p>}
      {children}
    </>
  );
}
