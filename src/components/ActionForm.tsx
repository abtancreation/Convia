"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { button, type ButtonKind } from "./ui/button";

/** A form that runs a service call and shows its error as a toast. */
export function ActionForm({
  action,
  submitLabel,
  kind = "light",
  children,
}: {
  action: (data: FormData) => Promise<unknown>;
  submitLabel: string;
  kind?: ButtonKind;
  children: React.ReactNode;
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
    <form onSubmit={submit} className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">{children}</div>
      <button type="submit" disabled={pending} className={button(kind)}>
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
