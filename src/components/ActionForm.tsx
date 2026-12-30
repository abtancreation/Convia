"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

/** A form that runs a service call and shows its error as a toast. */
export function ActionForm({
  action,
  submitLabel,
  kind = "light",
  after,
  children,
}: {
  action: (data: FormData) => Promise<unknown>;
  submitLabel: string;
  kind?: "light" | "yellow";
  /** Shown just under the button. */
  after?: ReactNode;
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      await action(new FormData(event.currentTarget));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-10">
      <div className="flex flex-col gap-8">{children}</div>
      <div className="flex flex-col gap-4">
        <button
          type="submit"
          disabled={pending}
          className={`flex h-12 w-full cursor-pointer items-center justify-center rounded-full px-6 text-base font-medium text-black transition hover:brightness-90 disabled:opacity-60 ${kind === "yellow" ? "bg-yellow" : "bg-white"}`}
        >
          {pending ? "Please wait…" : submitLabel}
        </button>
        {after}
      </div>
    </form>
  );
}
