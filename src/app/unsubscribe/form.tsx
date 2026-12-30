"use client";

import { useState } from "react";
import { api } from "@/services/api";

/** Asks first, because some mail apps open every link in an email by themselves. */
export function Unsubscribe({ inviteKey }: { inviteKey: string }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function stop() {
    setBusy(true);
    const answer = await api<{ organizer: string }>(`unsubscribe?k=${encodeURIComponent(inviteKey)}`, "POST").then(({ organizer }) => `Done. ${organizer} can’t invite you by email any more.`, (error: Error) => error.message);
    setText(answer);
    setBusy(false);
  }
  if (text) return <p role="status" className="font-light">{text}</p>;
  return (
    <>
      <p className="font-light">Don’t want invites from this organizer?</p>
      <button type="button" disabled={busy} onClick={stop} className="flex h-12 cursor-pointer items-center justify-center rounded-full bg-white px-6 font-medium text-black transition hover:brightness-90 disabled:opacity-60">{busy ? "Please wait…" : "Stop their invites"}</button>
    </>
  );
}
