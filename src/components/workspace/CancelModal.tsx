"use client";

import { goTo } from "@/components/brand/PageCurtain";
import { DocumentDownload } from "iconsax-reactjs";
import { useState, type FormEvent } from "react";
import { PreviewNote } from "@/components/PreviewNote";
import { Text } from "@/components/ui/light-form";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { downloadCsv } from "@/lib/download";
import { live } from "@/lib/live";
import { balance } from "@/lib/payouts";
import { toCsv } from "@/lib/workspace";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { Modal, wide, wideBrand } from "./ui";

const naira = (value: number) => `₦${value.toLocaleString("en-NG")}`;

/** Cancels the event for good: stops sales, closes the doors and refunds every buyer. */
export function CancelModal({ onClose }: { onClose: () => void }) {
  const { work, now, slug, summary } = useWork();
  const { save, busy } = useChange();
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const money = balance(work, now);

  async function cancel(event: FormEvent) {
    event.preventDefault();
    const problem = !reason.trim() ? "Tell buyers why the event is cancelled." : typed.trim().toUpperCase() !== "CANCEL" ? "Type CANCEL to confirm." : "";
    setError(problem);
    if (problem) return;
    const why = reason.trim();
    setError((await save({ do: "event.cancel", reason: why }, workspaceActions.eventCancelled({ slug, reason: why, at: new Date().toISOString() }))) ?? "");
  }
  function report() {
    const names = new Map(work.tickets.map((ticket) => [ticket.id, ticket.name]));
    downloadCsv(`${slug}-refunds.csv`, toCsv([["Name", "Email", "Ticket", "Ticket ID", "Order ID", "Refund (NGN)"], ...work.guests.map((guest) => [guest.name, guest.email, names.get(guest.ticketId) ?? "", guest.id, guest.order, String(guest.paid)])]));
  }
  const rows = (items: [string, string][]) => <dl className="divide-y divide-line rounded-lg bg-panel px-4">{items.map(([label, value]) => <div key={label} className="flex justify-between gap-6 py-3.5"><dt className="font-light">{label}</dt><dd className="text-right font-medium">{value}</dd></div>)}</dl>;

  if (work.cancelled) {
    return (
      <Modal key="done" title="Event cancelled" intro="Ticket sales have stopped and every entry point is closed." onClose={onClose}>
        {rows([["Tickets to refund", summary.sold.toLocaleString("en-NG")], ["Amount to refund", naira(money.refunds)]])}
        <div className="mt-4"><PreviewNote>Preview: no refunds or emails were sent. That starts once payments are connected.</PreviewNote></div>
        {live && summary.sold > 0 && <p className="mt-4 text-sm leading-tight font-light">Refunds and emails to buyers are on their way. Banks can take a few working days to show the money.</p>}
        {summary.sold > 0 && <button type="button" className={`${wideBrand} mt-8`} onClick={report}><DocumentDownload size="1.25rem" /> Download refund report</button>}
        <button type="button" className="mt-4 h-10 w-full cursor-pointer font-medium text-brand" onClick={() => goTo("/workspace")}>Back to my events</button>
      </Modal>
    );
  }
  const items: [string, string][] = [["Event", work.event.title], ["Tickets sold", summary.sold.toLocaleString("en-NG")], ["To be refunded", naira(money.sales)]];
  if (money.paidOut) items.push(["Already withdrawn by you", naira(money.paidOut)]);
  return (
    <Modal key="ask" title="Cancel this event?" intro="Ticket sales stop straight away and every buyer is refunded. This can’t be undone." onClose={onClose}>
      <form onSubmit={cancel} className="flex flex-col gap-6">
        {rows(items)}
        {money.sales > 0 && <p className="text-sm leading-tight font-light">Buyers get the ticket price back. The service fee they paid isn’t refunded.</p>}
        {money.paidOut > 0 && <p className="text-sm leading-tight font-light">Refunds need the full amount, so you would have to pay back what you withdrew.</p>}
        <Text label="Reason shown to buyers" value={reason} maxLength={140} placeholder="e.g. Venue is no longer available" onText={(text) => { setReason(text); setError(""); }} />
        <Text label="Type CANCEL to confirm" value={typed} autoComplete="off" autoCapitalize="characters" placeholder="CANCEL" onText={(text) => { setTyped(text); setError(""); }} />
        {error && <p role="alert" className="leading-tight font-medium text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={`${wide} mt-2 bg-danger text-white hover:bg-[#b3261e]`}>{busy ? "Cancelling…" : "Cancel event and refund"}</button>
        <button type="button" className="h-10 cursor-pointer font-medium text-brand" onClick={onClose}>Keep event</button>
      </form>
    </Modal>
  );
}
