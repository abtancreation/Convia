"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Select, Text } from "@/components/ui/light-form";
import { useChange } from "@/hooks/useChange";
import { useScanLink } from "@/hooks/useScanLink";
import { useWork } from "@/hooks/useWork";
import { slugify } from "@/lib/eventDraft";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { EntryPoint } from "@/types";
import { Modal, wideBrand, wideSoft } from "./ui";

/** Creates an entry point, or edits the one it is given. A new one then shows its staff link. */
export function EntryModal({ entry, onClose }: { entry?: EntryPoint; onClose: () => void }) {
  const { work, slug } = useWork();
  const { save: send, busy } = useChange();
  const { copy } = useScanLink();
  const [error, setError] = useState("");
  /** The name of the one just made. It is looked up in the event, because the backend chooses its id. */
  const [made, setMade] = useState("");
  const created = made ? work.entries.find((item) => item.name === made) : undefined;
  const [form, setForm] = useState({
    name: entry?.name ?? "",
    description: entry?.description ?? "General Admission",
    some: Boolean(entry?.ticketIds.length),
    ticketIds: entry?.ticketIds ?? [],
    hours: entry?.hours ? String(entry.hours) : "",
  });
  const change = (next: Partial<typeof form>) => setForm((current) => ({ ...current, ...next }));

  async function save(event: FormEvent) {
    event.preventDefault();
    const name = form.name.trim();
    const problem =
      (!name && "Give your entry point a name.") ||
      (work.entries.some((other) => other.id !== entry?.id && other.name.toLowerCase() === name.toLowerCase()) && "You already have an entry point with that name.") ||
      (form.some && !form.ticketIds.length && "Choose at least one ticket type.") ||
      "";
    setError(problem);
    if (problem) return;
    const at = new Date().toISOString();
    let id = entry?.id ?? slugify(name);
    if (!entry) while (work.entries.some((other) => other.id === id)) id += "-2";
    const saved: EntryPoint = {
      ...(entry ?? { status: "active", openedAt: at }),
      id,
      name,
      description: form.description.trim(),
      ticketIds: form.some ? form.ticketIds : [],
      hours: form.hours ? Number(form.hours) : null,
    };
    const { description, ticketIds, hours } = saved;
    const failed = await send({ do: "entry.save", id: entry?.id, name, description, ticketIds, hours }, workspaceActions.entrySaved({ slug, entry: saved, at }));
    if (failed) return setError(failed);
    if (entry) {
      toast.success("Changes saved");
      onClose();
    } else {
      setMade(name);
    }
  }

  if (created) {
    return (
      <Modal key="created" title="Entry point created" intro={`Send this link to the staff at ${created.name}.`} onClose={onClose}>
        <p className="rounded bg-panel px-4 py-4 leading-tight font-light">Staff don’t need an account. One link works on up to 10 phones, so only send it to people you trust at the door.</p>
        <button type="button" className={`${wideBrand} mt-8`} onClick={() => copy(created)}>Copy scanner link</button>
        <button type="button" className="mt-4 h-10 w-full cursor-pointer font-medium text-brand" onClick={onClose}>Done</button>
      </Modal>
    );
  }

  return (
    <Modal key="form" title={entry ? "Edit entry point" : "Create Entry Point"} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-6">
        <Text label="Entry point name" value={form.name} maxLength={40} placeholder="VIP Entrance" onText={(name) => change({ name })} />
        <Text label="Description" required={false} value={form.description} maxLength={60} placeholder="General Admission" onText={(description) => change({ description })} />
        <Select label="Who can enter here?" value={form.some ? "some" : "all"} onText={(who) => change({ some: who === "some" })}>
          <option value="all">All attendees</option>
          <option value="some">Specific ticket types</option>
        </Select>
        {form.some && (
          <fieldset>
            <legend className="mb-3 leading-none">Ticket types</legend>
            <div className="flex flex-col gap-3 rounded-2xl bg-panel p-4">
              {work.tickets.map((ticket) => (
                <label key={ticket.id} className="flex cursor-pointer items-center gap-2.5 font-light">
                  <input type="checkbox" checked={form.ticketIds.includes(ticket.id)} onChange={(e) => change({ ticketIds: e.target.checked ? [...form.ticketIds, ticket.id] : form.ticketIds.filter((id) => id !== ticket.id) })} className="size-4 accent-brand" />
                  {ticket.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <Select label="Duration" required={false} value={form.hours} onText={(hours) => change({ hours })}>
          <option value="">Until I close it</option>
          {[2, 4, 6, 8, 12].map((hours) => <option key={hours} value={hours}>{hours} hours</option>)}
        </Select>
        {error && <p role="alert" className="leading-tight font-medium text-danger">{error}</p>}
        <div className="mt-2 grid grid-cols-2 gap-4">
          <button type="button" className={wideSoft} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className={wideBrand}>{busy ? "Saving…" : entry ? "Save Changes" : "Create Point"}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Asks before closing or deleting an entry point. */
export function ConfirmModal({ kind, entry, count, onClose, onDone }: { kind: "close" | "delete"; entry: EntryPoint; count: number; onClose: () => void; onDone?: () => void }) {
  const { slug } = useWork();
  const { save, busy } = useChange();
  const remove = kind === "delete";

  async function confirm() {
    const failed = remove
      ? await save({ do: "entry.remove", id: entry.id }, workspaceActions.entryRemoved({ slug, entryId: entry.id }))
      : await save({ do: "entry.status", id: entry.id, status: "closed" }, workspaceActions.entryStatusSet({ slug, entryId: entry.id, status: "closed", at: new Date().toISOString() }));
    if (failed) return toast.error(failed);
    toast.success(remove ? `${entry.name} deleted` : `${entry.name} closed`);
    onClose();
    onDone?.();
  }

  return (
    <Modal
      title={remove ? "Delete entry point?" : "Close entry point?"}
      intro={remove ? "Its staff link stops working. People already checked in stay checked in." : "Staff can’t scan here until you open it again."}
      onClose={onClose}
    >
      <p className="rounded bg-panel px-4 py-4 leading-tight">{entry.name} · {count.toLocaleString("en-NG")} check-ins</p>
      <button type="button" disabled={busy} onClick={confirm} className={`${wideBrand} mt-8 ${remove ? "bg-danger! hover:bg-[#b3261e]!" : ""}`}>{remove ? "Delete point" : "Close point"}</button>
      <button type="button" onClick={onClose} className="mt-4 h-10 w-full cursor-pointer font-medium text-brand">Cancel</button>
    </Modal>
  );
}
