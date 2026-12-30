"use client";

import { toast } from "sonner";
import { useAppDispatch } from "@/hooks/store";
import { useWork } from "@/hooks/useWork";
import { formatShortTime } from "@/lib/dates";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import { Modal, wideBrand, wideSoft } from "./ui";

/** One attendee's details, with check-in by hand for people whose code won't scan. */
export function GuestModal({ guestId, onClose }: { guestId: string; onClose: () => void }) {
  const { work, slug } = useWork();
  const dispatch = useAppDispatch();
  const guest = work.guests.find((item) => item.id === guestId);
  if (!guest) return null;

  const { checkedIn } = guest;
  const entry = checkedIn && (work.entries.find((item) => item.id === checkedIn.entryId)?.name ?? "the attendee list");
  const rows = [
    ["Email", guest.email],
    ["Ticket", work.tickets.find((ticket) => ticket.id === guest.ticketId)?.name ?? "—"],
    ["Ticket ID", guest.id],
    ["Order", `#${guest.order}`],
    ["Registered", formatShortTime(guest.registeredAt)],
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
        <button type="button" className={`${wideSoft} mt-6`} onClick={() => { dispatch(workspaceActions.checkInUndone({ slug, guestId })); toast.success(`${guest.name} is no longer checked in`); }}>Undo check-in</button>
      ) : (
        <button type="button" className={`${wideBrand} mt-6`} onClick={() => { dispatch(workspaceActions.guestCheckedIn({ slug, guestId, entryId: "manual", at: new Date().toISOString() })); toast.success(`${guest.name} checked in`); }}>Check in</button>
      )}
    </Modal>
  );
}
