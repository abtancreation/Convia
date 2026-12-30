"use client";

import { InfoCircle } from "iconsax-reactjs";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { digits, grouped, Select, Text, Toggle, When } from "@/components/ui/light-form";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { fromParts, toParts } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
import { discounted, type TicketRow } from "@/lib/workspace";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { Discount } from "@/types";
import { Bar, barTones, Modal, wideBrand } from "./ui";

const newId = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
/** `now` is rounded up to the next minute. Starting a minute earlier means on sale as soon as it is saved. */
const justNow = (now: number) => new Date(now - 60_000).toISOString();
const errorText = "text-base leading-tight font-medium text-danger";

type Dates = { startDate: string; startTime: string; endDate: string; endTime: string };
const datesFrom = (startsAt: string, endsAt: string): Dates => {
  const [start, end] = [toParts(startsAt), toParts(endsAt)];
  return { startDate: start.date, startTime: start.time, endDate: end.date, endTime: end.time };
};

function DateRange({ kind, value, change }: { kind: "Sales" | "Discount"; value: Dates; change: (next: Partial<Dates>) => void }) {
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-base leading-none">{kind} start</legend>
        <div className="grid grid-cols-2 gap-4">
          <When label={`${kind} start date`} type="date" value={value.startDate} onText={(startDate) => change({ startDate })} />
          <When label={`${kind} start time`} type="time" value={value.startTime} onText={(startTime) => change({ startTime })} />
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-base leading-none">{kind} end</legend>
        <div className="grid grid-cols-2 gap-4">
          <When label={`${kind} end date`} type="date" value={value.endDate} min={value.startDate} onText={(endDate) => change({ endDate })} />
          <When label={`${kind} end time`} type="time" value={value.endTime} onText={(endTime) => change({ endTime })} />
        </div>
      </fieldset>
    </>
  );
}

const naira = <span aria-hidden className="pl-4 text-lg text-[#7a7a7a]">₦</span>;
const currency = <span className="pr-4 text-lg font-light text-[#6b6b6b]">NGN</span>;

/** Creates a ticket type, or edits the one it is given. */
export function TicketModal({ ticket, onClose }: { ticket?: TicketRow; onClose: () => void }) {
  const { work, now, slug } = useWork();
  const { save: send, busy } = useChange();
  const sold = ticket?.sold ?? 0;
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: ticket?.name ?? "",
    free: ticket?.price === 0,
    price: ticket?.price ? String(ticket.price) : "",
    total: ticket ? String(ticket.total) : "",
    unlimited: ticket ? ticket.limit === null : false,
    limit: ticket?.limit ? String(ticket.limit) : "5",
    description: ticket?.description ?? "",
    active: ticket?.active ?? true,
    ...datesFrom(ticket?.startsAt ?? justNow(now), ticket?.endsAt ?? work.event.salesEndAt),
  });
  const change = (next: Partial<typeof form>) => setForm((current) => ({ ...current, ...next }));
  const total = Number(form.total);
  const tooFew = Boolean(ticket) && form.total !== "" && total < sold;

  async function save(event: FormEvent) {
    event.preventDefault();
    const name = form.name.trim();
    const startsAt = fromParts(form.startDate, form.startTime);
    const endsAt = fromParts(form.endDate, form.endTime);
    const price = form.free ? 0 : Number(form.price);
    const limit = form.unlimited ? null : Number(form.limit);
    const problem =
      (!name && "Give your ticket a name.") ||
      (work.tickets.some((other) => other.id !== ticket?.id && other.name.toLowerCase() === name.toLowerCase()) && "You already have a ticket with that name.") ||
      (!form.free && price <= 0 && "Add a price, or make the ticket free.") ||
      (total <= 0 && "Add how many tickets are available.") ||
      (total < sold && `${sold} are already sold, so keep at least that many.`) ||
      (limit === 0 && "Add how many each person can buy, or choose unlimited.") ||
      (new Date(endsAt) <= new Date(startsAt) && "Sales need to end after they start.") ||
      "";
    setError(problem);
    if (problem) return;
    const next = { name, price, total, startsAt, endsAt, active: form.active, limit, description: form.description.trim() };
    const failed = await send({ do: "ticket.save", id: ticket?.id, ...next }, workspaceActions.ticketSaved({ slug, at: new Date().toISOString(), ticket: { id: ticket?.id ?? newId(name), ...next } }));
    if (failed) return setError(failed);
    toast.success(ticket ? "Changes saved" : `${name} ticket created`);
    onClose();
  }

  return (
    <Modal title={ticket ? "Edit Ticket" : "Create Ticket"} intro="A ticket attendees can get for this event." onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-6">
        {ticket && (
          <>
            <div className="flex h-12 items-center justify-between rounded bg-green-tint px-4">
              <span>Ticket Status</span>
              <Toggle label={form.active ? "Active" : "Inactive"} checked={form.active} onChange={(active) => change({ active })} tone="peer-checked:bg-green-deep" />
            </div>
            <div className={`rounded px-4 py-4 ${barTones[2].tint}`}>
              <p className="mb-3 flex justify-between leading-none"><strong className="font-semibold">{ticket.name}</strong><span>{formatNaira(ticket.price)}</span></p>
              <Bar part={sold} whole={ticket.total} tone={barTones[2]} label={`${sold} / ${ticket.total} sold`} />
            </div>
          </>
        )}
        <Text label="Ticket name" value={form.name} maxLength={40} placeholder="Regular" onText={(name) => change({ name })} />
        <div className="flex h-12 items-center justify-between rounded bg-brand-50 px-4">
          <span>Ticket Type</span>
          <Toggle label="Free" checked={form.free} onChange={(free) => change({ free })} />
        </div>
        {!form.free && <Text label="Price" inputMode="numeric" value={grouped(form.price)} placeholder="10,000" onText={(text) => change({ price: digits(text) })} before={naira} after={currency} />}
        <div className="flex flex-col gap-2">
          <Text label="Quantity available" inputMode="numeric" value={grouped(form.total)} placeholder="500" onText={(text) => change({ total: digits(text) })} />
          {tooFew && (
            <p role="alert" className="flex items-center gap-2 rounded bg-[#fdeceb] px-4 py-3 text-sm leading-tight text-[#b3261e]">
              <InfoCircle size="1.25rem" className="shrink-0" />
              <span>You can’t go below {sold.toLocaleString("en-NG")}. <strong>That many have already been sold.</strong></span>
            </p>
          )}
        </div>
        <DateRange kind="Sales" value={form} change={change} />
        <div className="relative">
          <Text label="Tickets per person" inputMode="numeric" value={form.unlimited ? "Unlimited" : form.limit} disabled={form.unlimited} onText={(text) => change({ limit: digits(text) })} />
          <div className="absolute top-0 right-0"><Toggle label="Unlimited" checked={form.unlimited} onChange={(unlimited) => change({ unlimited })} /></div>
        </div>
        <Text label="Ticket Description (optional)" required={false} value={form.description} maxLength={160} placeholder="Access to all general sessions." onText={(description) => change({ description })} />
        {error && <p role="alert" className={errorText}>{error}</p>}
        <button type="submit" disabled={busy} className={`${wideBrand} mt-2`}>{busy ? "Saving…" : ticket ? "Save Changes" : "Create Ticket"}</button>
      </form>
    </Modal>
  );
}

/** Creates a discount code for one paid ticket type, or edits the one it is given. */
export function DiscountModal({ discount, onClose }: { discount?: Discount; onClose: () => void }) {
  const { work, now, slug, summary } = useWork();
  const { save: send, busy } = useChange();
  const paid = summary.rows.filter((row) => row.price > 0);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    ticketId: discount?.ticketId ?? paid[0]?.id ?? "",
    code: discount?.code ?? "",
    quantity: discount ? String(discount.quantity) : "",
    percentOff: discount ? String(discount.percentOff) : "",
    ...datesFrom(discount?.startsAt ?? justNow(now), discount?.endsAt ?? work.event.salesEndAt),
  });
  const change = (next: Partial<typeof form>) => setForm((current) => ({ ...current, ...next }));
  const price = paid.find((row) => row.id === form.ticketId)?.price ?? 0;
  const percentOff = Number(form.percentOff);

  async function save(event: FormEvent) {
    event.preventDefault();
    const startsAt = fromParts(form.startDate, form.startTime);
    const endsAt = fromParts(form.endDate, form.endTime);
    const quantity = Number(form.quantity);
    const used = discount?.used ?? 0;
    const problem =
      (form.code.length < 3 && "Use at least 3 letters or numbers for the code.") ||
      (work.discounts.some((other) => other.id !== discount?.id && other.code === form.code) && "You already have that code.") ||
      ((percentOff < 1 || percentOff > 100) && "The discount needs to be between 1% and 100%.") ||
      (quantity <= 0 && "Add how many times the code can be used.") ||
      (quantity < used && `The code has been used ${used} times, so keep at least that many.`) ||
      (new Date(endsAt) <= new Date(startsAt) && "The discount needs to end after it starts.") ||
      "";
    setError(problem);
    if (problem) return;
    const next = { code: form.code, ticketId: form.ticketId, percentOff, quantity, startsAt, endsAt };
    const failed = await send({ do: "discount.save", id: discount?.id, ...next }, workspaceActions.discountSaved({ slug, at: new Date().toISOString(), discount: { id: discount?.id ?? newId(form.code), used, ...next } }));
    if (failed) return setError(failed);
    toast.success(discount ? "Changes saved" : `${form.code} created`);
    onClose();
  }

  if (!paid.length) {
    return (
      <Modal title="Discount Code" onClose={onClose}>
        <p className="font-light">Discount codes work on paid tickets. Create a paid ticket first.</p>
        <button type="button" onClick={onClose} className={`${wideBrand} mt-8`}>OK</button>
      </Modal>
    );
  }
  return (
    <Modal title="Discount Code" intro="Buyers type this code at checkout to pay less." onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-6">
        <Select label="Select Ticket" value={form.ticketId} onText={(ticketId) => change({ ticketId })}>
          {paid.map((row) => <option key={row.id} value={row.id}>{row.name}, {formatNaira(row.price)}</option>)}
        </Select>
        <Text label="Discount Code" value={form.code} maxLength={16} autoCapitalize="characters" autoComplete="off" placeholder="EARLY20" onText={(text) => change({ code: text.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
        <Text label="Quantity available" inputMode="numeric" value={grouped(form.quantity)} placeholder="100" onText={(text) => change({ quantity: digits(text) })} />
        <div className="grid grid-cols-2 items-end gap-4">
          <Text label="Percentage Discount" inputMode="numeric" value={form.percentOff} maxLength={3} placeholder="20" onText={(text) => change({ percentOff: digits(text) })} after={<span className="pr-4 text-lg font-light">%</span>} />
          <p aria-live="polite" className="flex h-14 items-center rounded bg-brand-50 px-4 leading-tight">
            <span className="text-sm">New price<strong className="block text-lg leading-tight font-semibold">{formatNaira(discounted(price, Math.min(100, percentOff)))}</strong></span>
          </p>
        </div>
        <DateRange kind="Discount" value={form} change={change} />
        {error && <p role="alert" className={errorText}>{error}</p>}
        <button type="submit" disabled={busy} className={`${wideBrand} mt-2`}>{busy ? "Saving…" : discount ? "Save Changes" : "Create Discount"}</button>
      </form>
    </Modal>
  );
}
