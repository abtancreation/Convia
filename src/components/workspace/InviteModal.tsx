"use client";

import { useMemo, useState, type FormEvent } from "react";
import { PreviewNote } from "@/components/PreviewNote";
import { Text, TextArea } from "@/components/ui/light-form";
import { useAppSelector } from "@/hooks/store";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { copyEventLink, Modal, wideBrand, wideSoft } from "./ui";

const people = (count: number) => `${count.toLocaleString("en-NG")} ${count === 1 ? "person" : "people"}`;
/** Finds every address in what was pasted, also in "Ada <ada@mail.com>" or a column from a spreadsheet. */
const findEmails = (text: string) => [...new Set((text.match(/[^\s<>,;:"'()]+@[^\s<>,;:"'()]+\.[^\s<>,;:"'()]+/g) ?? []).map((email) => email.toLowerCase().replace(/\.+$/, "")))];

/** Emails an invite to the event to typed addresses and to people who came before. */
export function InviteModal({ onClose }: { onClose: () => void }) {
  const { work, slug } = useWork();
  const { save, busy } = useChange();
  const events = useAppSelector((state) => state.workspace.events);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [past, setPast] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(0);
  const emails = useMemo(() => findEmails(text), [text]);
  const before = useMemo(() => new Set(events.filter((other) => other.event.slug !== slug && other.team === work.team).flatMap((other) => other.guests.map((guest) => guest.email)).filter(Boolean)).size, [events, slug, work.team]);

  async function invite(event: FormEvent) {
    event.preventDefault();
    if (!emails.length && !past) return setError("Add at least one email address.");
    if (emails.length > 200) return setError(`You added ${emails.length} addresses. Send at most 200 at a time.`);
    const count = emails.length + (past ? before : 0);
    const failed = await save({ do: "guests.invite", emails, message: message.trim(), past }, workspaceActions.guestsInvited({ slug, count, at: new Date().toISOString() }), ({ invited }) => setSent(invited ?? 0));
    setError(failed ?? "");
    if (!failed) setSent((real) => real || count);
  }

  if (sent) {
    return (
      <Modal key="done" title="Invites on their way" intro={`We’re emailing ${people(sent)}.`} onClose={onClose}>
        <PreviewNote>Preview: no emails were sent.</PreviewNote>
        <p className="font-light">People who were already invited or have a ticket don’t get another email.</p>
        <button type="button" className={`${wideBrand} mt-8`} onClick={onClose}>Done</button>
      </Modal>
    );
  }
  return (
    <Modal title="Invite guests" intro="They get an email with a button to your event page." onClose={onClose}>
      <form onSubmit={invite} noValidate className="flex flex-col gap-6">
        <div>
          <TextArea label="Email addresses" value={text} maxLength={20_000} placeholder="ada@example.com, bola@example.com" onText={(next) => { setText(next); setError(""); }} />
          <p className="mt-2 text-sm font-light" aria-live="polite">{emails.length ? `${emails.length} ${emails.length === 1 ? "address" : "addresses"} found.` : "Type them, or paste a list or a column from a spreadsheet."}</p>
        </div>
        {before > 0 && (
          <label className="flex cursor-pointer items-start gap-3 leading-tight">
            <input type="checkbox" checked={past} onChange={(event) => { setPast(event.target.checked); setError(""); }} className="mt-0.5 size-4 shrink-0 accent-brand" />
            <span>Also invite past guests<span className="mt-1 block text-sm font-light">{people(before)} who came to your other events.</span></span>
          </label>
        )}
        <Text label="Message (optional)" required={false} value={message} maxLength={300} placeholder="I’d love to see you there" onText={(next) => { setMessage(next); setError(""); }} />
        <p className="text-sm leading-tight font-light">Only invite people who know you. Everyone can stop your invites with one tap.</p>
        {error && <p role="alert" className="leading-tight font-medium text-danger">{error}</p>}
        <div className="flex flex-col gap-3">
          <button type="submit" disabled={busy} className={wideBrand}>{busy ? "Sending…" : "Send invites"}</button>
          <button type="button" className={wideSoft} onClick={() => copyEventLink(work)}>Copy event link instead</button>
        </div>
      </form>
    </Modal>
  );
}
