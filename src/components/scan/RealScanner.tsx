"use client";

import { useState } from "react";
import { useDoor } from "@/hooks/useDoor";
import type { Verdict } from "@/lib/door";
import { DoorMessage, DoorScreen, type Shown } from "./DoorScreen";

type Look = { code: string; typed: boolean; verdict: Verdict; done?: boolean };

const kinds = { admitted: "ready", already_in: "already", wrong_entry: "wrong" } as const;

function show({ verdict, done }: Look, entry: string): Shown {
  const { answer, holder = "", type = "", since, where, right } = verdict;
  if (answer === "not_found") return { kind: "invalid" };
  if (answer === "void") return { kind: "void", text: "This ticket was cancelled" };
  if (answer === "closed") return { kind: "closed", title: `${entry} is not open`, text: "The organizer needs to open it before you can check people in." };
  return { kind: done && answer === "admitted" ? "done" : kinds[answer], name: holder, type, at: since, where, right };
}

/** The scanner staff open from their link. It needs no account, and keeps working without internet. */
export function RealScanner({ slug }: { slug: string }) {
  const { state, view, online, counts, clashes, forget, check, letIn } = useDoor(slug);
  const [seen, setSeen] = useState<Look | null>(null);
  const [busy, setBusy] = useState(false);

  if (state.status === "opening") return <main aria-busy="true" aria-label="Loading the guest list" className="min-h-screen bg-black" />;
  if (state.status === "stopped" || !view) return <DoorMessage title="This scanner isn’t connected" text={state.status === "stopped" ? state.text : ""} />;

  async function enter() {
    if (!seen) return;
    setBusy(true);
    setSeen({ ...seen, verdict: await letIn(seen.code, seen.typed), done: true });
    setBusy(false);
  }

  return (
    <DoorScreen
      title={view.title}
      picker={<p className="max-w-52 truncate rounded-full bg-black/40 px-4 py-2.5 text-sm leading-none font-medium">{view.entry}</p>}
      result={seen && show(seen, view.entry)}
      onLook={async (code, typed) => setSeen({ code, typed, verdict: await check(code, typed) })}
      onLetIn={enter}
      onReset={() => setSeen(null)}
      busy={busy}
      recent={view.recent}
      placeholder="CNV-XXXX-XXXX"
    >
      <p role="status" className={`mb-5 flex items-center justify-between gap-4 rounded-lg px-4 py-3 text-sm leading-tight ${online ? "bg-green-tint text-[#0a7a3c]" : "bg-yellow-tint text-[#645116]"}`}>
        <span className="font-medium">{online ? "Online" : "No internet. Keep scanning."}</span>
        <span>{view.waiting > 0 && !online ? `${view.waiting} to send` : counts && `${counts.inside.toLocaleString("en-NG")} of ${counts.expected.toLocaleString("en-NG")} inside`}</span>
      </p>
      {clashes.length > 0 && (
        <div role="alert" className="mb-5 rounded-lg bg-[#fdeceb] p-4 text-sm leading-tight text-[#b3261e]">
          <p className="font-medium">Already used at another entry point:</p>
          <ul className="mt-1">{clashes.map((clash) => <li key={clash.ticket}>{view.nameOf(clash.ticket)} · {clash.ticket}{clash.where && `, ${clash.where}`}</li>)}</ul>
          <button type="button" onClick={forget} className="mt-2 h-8 cursor-pointer font-medium underline">OK</button>
        </div>
      )}
    </DoorScreen>
  );
}
