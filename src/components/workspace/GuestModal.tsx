"use client";

import { toast } from "sonner";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { formatShortTime } from "@/lib/dates";
import { answerOf, askedOf } from "@/lib/workspace";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { Modal, wideBrand, wideSoft } from "./ui";

/** One attendee's details, with check-in by hand for people whose code won't scan. */
export function GuestModal({ guestId, onClose }: { guestId: string; onClose: () => void }) {
  const { work, slug } = useWork();
  const { save, busy } = useChange();
  const guest = work.guests.find((item) => item.id === guestId);
  if (!guest) return null;

  const { checkedIn } = guest;
  const entry = checkedIn && (checkedIn.entryId === "manual" ? "the attendee list" : (work.entries.find((item) => item.id === checkedIn.entryId)?.name ?? "a deleted entry point"));
  const { name } = guest;

  async function set(inside: boolean) {
    const failed = inside
      ? await save({ do: "guest.in", id: guestId }, workspaceActions.guestCheckedIn({ slug, guestId, entryId: "manual", at: new Date().toISOString() }))
      : await save({ do: "guest.out", id: guestId }, workspaceActions.checkInUndone({ slug, guestId }));
    if (failed) toast.error(failed);
    else toast.success(inside ? `${name} checked in` : `${name} is no longer checked in`);
  }
  const rows = [
    ...(guest.email ? [["Email", guest.email]] : []),
    ["Ticket", work.tickets.find((ticket) => ticket.id === guest.ticketId)?.name ?? "—"],
    ["Ticket ID", guest.id],
    ["Order", `#${guest.order}`],
    ["Registered", formatShortTime(guest.registeredAt)],
    ...askedOf(work).map((asked) => [asked, answerOf(guest, asked) || "—"]),
    ["Check-in", checkedIn ? `${formatShortTime(checkedIn.at)}, ${entry}` : "Not checked in"],
  ];

  return (
    <Modal title={guest.name} onClose={onClose}>
      <dl className="divide-y divide-line">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 py-4 first:pt-0"><dt className="font-light text-[#5c5c5c]">{label}</dt><dd className="min-w-0 text-right break-words">{value}</dd></div>
        ))}
      </dl>
      {checkedIn ? (
        <button type="button" disabled={busy} className={`${wideSoft} mt-6`} onClick={() => set(false)}>Undo check-in</button>
      ) : (
        <button type="button" disabled={busy} className={`${wideBrand} mt-6`} onClick={() => set(true)}>Check in</button>
      )}
    </Modal>
  );
}
