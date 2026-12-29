"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AuthShell } from "@/components/AuthShell";
import { button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AuthShell title="Something went wrong" intro="That’s on our side. Try again in a moment.">
      <div className="flex flex-col gap-2">
        <button type="button" onClick={retry} className={button("light")}>Try again</button>
        <Link href="/" className={button("text")}>Go home</Link>
      </div>
    </AuthShell>
  );
}
