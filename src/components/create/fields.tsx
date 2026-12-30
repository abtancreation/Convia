"use client";

import { Add, ArrowDown2, Calendar, Clock, Image as ImageIcon, Trash } from "iconsax-reactjs";
import Image from "next/image";
import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { toast } from "sonner";
import { categoryTabs } from "@/components/categories";
import { readCover } from "@/lib/cover";
import type { EventDraft, EventFormat } from "@/types";

export type StepProps = { draft: EventDraft; change: (next: Partial<EventDraft>) => void };

const formats: EventFormat[] = ["In-person", "Virtual", "Hybrid"];
const zones = [
  ["+01:00", "West Africa Time (WAT)"],
  ["+00:00", "Greenwich Mean Time (GMT)"],
  ["+02:00", "Central and South Africa Time (CAT, SAST)"],
  ["+03:00", "East Africa Time (EAT)"],
];

const box = "flex h-14 w-full items-center rounded border border-[#d8d8d8] bg-white focus-within:border-brand";
const inner = "h-full w-full min-w-0 bg-transparent px-4 text-lg font-light placeholder:text-[#767676] focus:outline-none";
const digits = (text: string) => text.replace(/\D/g, "").slice(0, 9).replace(/^0+(?=\d)/, "");
const grouped = (text: string) => (text ? Number(text).toLocaleString("en-NG") : "");

function Labelled({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-base leading-none">{label}</label>
      {children(id)}
    </div>
  );
}

type TextProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & { label: string; onText: (text: string) => void; before?: ReactNode; after?: ReactNode };

function Text({ label, onText, before, after, ...input }: TextProps) {
  return (
    <Labelled label={label}>
      {(id) => (
        <span className={box}>
          {before}
          <input id={id} required {...input} onChange={(e) => onText(e.target.value)} className={inner} />
          {after}
        </span>
      )}
    </Labelled>
  );
}

function Select({ label, onText, children, ...select }: Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & { label: string; onText: (text: string) => void }) {
  return (
    <Labelled label={label}>
      {(id) => (
        <span className={`${box} relative`}>
          <select id={id} required {...select} onChange={(e) => onText(e.target.value)} className={`${inner} cursor-pointer appearance-none pr-12`}>{children}</select>
          <ArrowDown2 size="1.5rem" className="pointer-events-none absolute right-4 text-[#7a7a7a]" />
        </span>
      )}
    </Labelled>
  );
}

/** A native date or time box, with the design's icon in place of the browser's. */
function When({ label, type, value, onText, min }: { label: string; type: "date" | "time"; value: string; onText: (text: string) => void; min?: string }) {
  const Icon = type === "date" ? Calendar : Clock;
  return (
    <span className={`${box} relative pl-4`}>
      <Icon size="1.5rem" className="shrink-0 text-[#7a7a7a]" />
      <input
        type={type}
        aria-label={label}
        required
        value={value}
        min={min}
        onChange={(e) => onText(e.target.value)}
        className={`${inner} appearance-none px-1.5 text-left [color-scheme:light] [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0`}
      />
    </span>
  );
}

export function NameFields({ draft, change }: StepProps) {
  return (
    <>
      <Text label="Event name" value={draft.name} maxLength={90} placeholder="Lagos Design Summit" onText={(name) => change({ name })} />
      <Select label="What type of event is it?" value={draft.format} onText={(format) => change({ format: format as EventFormat })}>
        {formats.map((format) => <option key={format}>{format}</option>)}
      </Select>
    </>
  );
}

export function AboutFields({ draft, change }: StepProps) {
  return (
    <>
      <Select label="Category" value={draft.category} onText={(category) => change({ category })}>
        <option value="" disabled>Choose a category</option>
        {categoryTabs.map((category) => <option key={category}>{category}</option>)}
      </Select>
      <Labelled label="Event Description">
        {(id) => (
          <textarea
            id={id}
            required
            rows={6}
            maxLength={3000}
            value={draft.description}
            placeholder="Tell people what your event is about…"
            onChange={(e) => change({ description: e.target.value })}
            className="h-44 w-full resize-y rounded border border-[#d8d8d8] p-4 text-lg leading-snug font-light placeholder:text-[#767676] focus:border-brand focus:outline-none"
          />
        )}
      </Labelled>
    </>
  );
}

export function CoverField({ draft, change }: StepProps) {
  const [busy, setBusy] = useState(false);

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      change({ cover: await readCover(file) });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn’t open that picture.");
    } finally {
      setBusy(false);
    }
  }

  const picker = (label: string, className: string) => (
    <label className={`flex h-12 cursor-pointer items-center justify-center rounded-full px-6 text-base font-medium transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${className}`}>
      {busy ? "Opening…" : label}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );

  if (draft.cover) {
    return (
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-panel">
        <Image src={draft.cover} alt="Your event cover" fill unoptimized className="object-cover" />
        <div className="absolute inset-x-3 bottom-3 flex justify-end gap-2">
          {picker("Change image", "bg-white text-brand hover:bg-brand-50")}
          <button type="button" aria-label="Remove image" onClick={() => change({ cover: "" })} className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-white text-danger"><Trash size="1.25rem" /></button>
        </div>
      </div>
    );
  }
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); void choose(e.dataTransfer.files[0]); }}
      className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#a0a0a0] p-6 text-center text-[#6b6b6b]"
    >
      <ImageIcon size="4rem" />
      <p className="mt-3 text-xl leading-none font-medium">Upload your event cover</p>
      <p className="mt-2 text-sm leading-tight font-light">JPG, PNG · Recommended 1600×900 · Optional</p>
      <div className="mt-5">{picker("Upload Image", "bg-brand-50 text-brand hover:bg-brand-200")}</div>
    </div>
  );
}

export function WhenFields({ draft, change }: StepProps) {
  return (
    <>
      <div role="group" aria-label="Event type" className="grid grid-cols-3 gap-2">
        {formats.map((format) => (
          <button
            key={format}
            type="button"
            aria-pressed={draft.format === format}
            onClick={() => change({ format })}
            className="h-[2.3125rem] min-h-9 cursor-pointer rounded-full bg-panel text-base text-[#6b6b6b] transition hover:bg-brand-50 aria-pressed:bg-brand-50 aria-pressed:font-semibold aria-pressed:text-brand"
          >
            {format}
          </button>
        ))}
      </div>
      <Select label="Time Zone" value={draft.timeZone} onText={(timeZone) => change({ timeZone })}>
        {zones.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
      {draft.format !== "In-person" && <Text label="Event Link" type="url" value={draft.link} placeholder="https://" onText={(link) => change({ link })} />}
      <fieldset>
        <legend className="mb-2 text-base leading-none">Event Date Start</legend>
        <div className="grid grid-cols-2 gap-4">
          {/* The end follows the start until it is changed. */}
          <When label="Start date" type="date" value={draft.startDate} onText={(startDate) => change({ startDate, endDate: !draft.endDate || draft.endDate < startDate ? startDate : draft.endDate })} />
          <When label="Start time" type="time" value={draft.startTime} onText={(startTime) => change({ startTime })} />
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-base leading-none">Event Date End</legend>
        <div className="grid grid-cols-2 gap-4">
          <When label="End date" type="date" value={draft.endDate} min={draft.startDate} onText={(endDate) => change({ endDate })} />
          <When label="End time" type="time" value={draft.endTime} onText={(endTime) => change({ endTime })} />
        </div>
      </fieldset>
      {draft.format !== "Virtual" && (
        <>
          <Text label="Venue" value={draft.venue} placeholder="Landmark Centre" onText={(venue) => change({ venue })} />
          <Text label="Address" value={draft.address} placeholder="Water Corporation Drive, Lagos" onText={(address) => change({ address })} />
        </>
      )}
    </>
  );
}

export function TicketFields({ draft, change }: StepProps) {
  return (
    <>
      <Select label="How will people attend?" value={draft.ticketKind} onText={(kind) => change({ ticketKind: kind as EventDraft["ticketKind"] })}>
        <option>Free</option>
        <option>Paid</option>
      </Select>
      <Text label="Ticket name" value={draft.ticketName} maxLength={40} placeholder="Regular" onText={(ticketName) => change({ ticketName })} />
      {draft.ticketKind === "Paid" && (
        <Text
          label="Price"
          inputMode="numeric"
          value={grouped(draft.price)}
          placeholder="25,000"
          onText={(text) => change({ price: digits(text) })}
          before={<span aria-hidden className="pl-4 text-lg text-[#7a7a7a]">₦</span>}
          after={<span className="pr-4 text-lg font-light text-[#6b6b6b]">NGN</span>}
        />
      )}
      <Text label="Quantity" inputMode="numeric" value={grouped(draft.quantity)} placeholder="500" onText={(text) => change({ quantity: digits(text) })} />
    </>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange?: (checked: boolean) => void }) {
  return (
    <label className={`flex items-center gap-2.5 text-base leading-none font-light ${onChange ? "cursor-pointer" : "text-[#6b6b6b]"}`}>
      <input type="checkbox" checked={checked} disabled={!onChange} onChange={(e) => onChange?.(e.target.checked)} className="size-4 accent-brand" />
      {label}
    </label>
  );
}

export function RegistrationFields({ draft, change }: StepProps) {
  const group = useId();
  const setQuestion = (index: number, text: string) => change({ questions: draft.questions.map((q, i) => (i === index ? text : q)) });
  return (
    <>
      <fieldset>
        <legend className="mb-4 text-base leading-none">Attendee information</legend>
        <div className="flex flex-col gap-3">
          {/* Name and email are always needed, because that is where the ticket goes. */}
          <Check label="Full Name" checked />
          <Check label="Email" checked />
          <Check label="Phone Number" checked={draft.collectPhone} onChange={(collectPhone) => change({ collectPhone })} />
          <Check label="Gender" checked={draft.collectGender} onChange={(collectGender) => change({ collectGender })} />
        </div>
      </fieldset>
      <Select label="Who should provide attendee details?" value={draft.detailsFrom} onText={(from) => change({ detailsFrom: from as EventDraft["detailsFrom"] })}>
        <option value="buyer">Ticket buyer only</option>
        <option value="each">Each attendee</option>
      </Select>
      <div className="flex flex-col gap-6 rounded-2xl bg-panel p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg leading-none font-semibold">Additional questions</h3>
          <button
            type="button"
            onClick={() => change({ questions: [...draft.questions, ""] })}
            className="flex h-10 cursor-pointer items-center gap-1 rounded-full bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-800"
          >
            <Add size="1.25rem" /> Add Question
          </button>
        </div>
        {draft.questions.map((question, i) => (
          <Text
            key={i}
            label={draft.questions.length > 1 ? `Question ${i + 1}` : "Question"}
            value={question}
            placeholder="Organisation"
            onText={(text) => setQuestion(i, text)}
            after={<button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => change({ questions: draft.questions.filter((_, at) => at !== i) })} className="cursor-pointer p-4 text-[#7a7a7a] hover:text-danger"><Trash size="1.25rem" /></button>}
          />
        ))}
      </div>
      <fieldset className="rounded-2xl bg-panel p-4">
        <legend className="float-left mb-4 text-base leading-none font-medium">Visibility</legend>
        <div className="clear-both flex flex-col gap-2">
          {([["public", "Public", "Anyone can discover your event on Convia."], ["private", "Private", "Only people with your event link can register."]] as const).map(([value, label, hint]) => (
            <label key={value} className="flex cursor-pointer gap-2 rounded-lg p-4 has-checked:bg-white">
              <input type="radio" name={group} checked={draft.visibility === value} onChange={() => change({ visibility: value })} className="mt-px size-4 accent-brand" />
              <span className="flex flex-col gap-1.5">
                <span className="text-lg leading-none font-medium">{label}</span>
                <span className="text-sm leading-tight font-light">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
