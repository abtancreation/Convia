"use client";

import Link from "next/link";
import { useAppSelector } from "@/hooks/store";
import { live } from "@/lib/live";
import { includes, upgradeText } from "@/lib/plans";
import { Add, Trash } from "iconsax-reactjs";
import { useId } from "react";
import { categoryTabs } from "@/components/categories";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { digits, grouped, Select, Text, TextArea, When } from "@/components/ui/light-form";
import type { EventDraft, EventFormat, Registration } from "@/types";

export type StepProps = { draft: EventDraft; change: (next: Partial<EventDraft>) => void };

const formats: EventFormat[] = ["In-person", "Virtual", "Hybrid"];
const zones = [
  ["+01:00", "West Africa Time (WAT)"],
  ["+00:00", "Greenwich Mean Time (GMT)"],
  ["+02:00", "Central and South Africa Time (CAT, SAST)"],
  ["+03:00", "East Africa Time (EAT)"],
];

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
      <TextArea label="Event Description" value={draft.description} placeholder="Tell people what your event is about…" onText={(description) => change({ description })} />
    </>
  );
}

export function CoverField({ draft, change }: StepProps) {
  return <ImagePicker title="Upload your event cover" hint="JPG, PNG · Recommended 1600×900 · Optional" value={draft.cover} onChange={(cover) => change({ cover })} />;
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

/** What buyers are asked at checkout. Also used in the event's settings. */
export function QuestionFields({ draft, change, locked = false }: { draft: Registration; change: (next: Partial<Registration>) => void; /** The plan doesn't include new questions. */ locked?: boolean }) {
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
            disabled={locked || draft.questions.length >= 20}
            onClick={() => change({ questions: [...draft.questions, ""] })}
            className="flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-brand px-5 text-sm whitespace-nowrap font-medium text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Add size="1.25rem" /> Add Question
          </button>
        </div>
        {locked && <p className="text-sm leading-tight font-light">{upgradeText.questions} <Link href="/pricing" target="_blank" className="font-medium text-brand underline">See plans</Link></p>}
        {!locked && draft.questions.length === 0 && <p className="text-sm leading-tight font-light">Buyers have to answer these before they get a ticket.</p>}
        {draft.questions.map((question, i) => (
          <Text
            key={i}
            label={draft.questions.length > 1 ? `Question ${i + 1}` : "Question"}
            value={question}
            placeholder="Organisation"
            maxLength={150}
            onText={(text) => setQuestion(i, text)}
            after={<button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => change({ questions: draft.questions.filter((_, at) => at !== i) })} className="cursor-pointer p-4 text-[#7a7a7a] hover:text-danger"><Trash size="1.25rem" /></button>}
          />
        ))}
      </div>
    </>
  );
}

export function RegistrationFields({ draft, change }: StepProps) {
  const group = useId();
  // Someone without an account yet starts on Free.
  const plan = useAppSelector((state) => state.organizer.user?.plan ?? "free");
  return (
    <>
      <QuestionFields draft={draft} change={change} locked={live && !includes(plan, "questions")} />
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
