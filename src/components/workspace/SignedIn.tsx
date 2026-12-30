"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAppSelector } from "@/hooks/store";

/** Sends people who aren't signed in to the log in page. The backend must check this too. */
export function SignedIn({ children }: { children: ReactNode }) {
  const router = useRouter();
  const user = useAppSelector((state) => state.organizer.user);
  const ready = useAppSelector((state) => state.organizer.ready && state.workspace.ready);

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) return <div aria-busy="true" aria-label="Loading your workspace" className="wash-workspace min-h-screen" />;
  return children;
}
