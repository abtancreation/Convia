"use client";

import { Calendar, Clock, Location } from "iconsax-reactjs";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { categoryTabs, cities } from "@/components/categories";
import { QuestionFields } from "@/components/create/fields";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { Select, Text, TextArea, Toggle, When } from "@/components/ui/light-form";
import { useChange } from "@/hooks/useChange";
import { useWork } from "@/hooks/useWork";
import { formatCardDate, formatCardTime, formatDay, fromParts, toParts } from "@/lib/dates";
import { cityOf } from "@/lib/eventDraft";
import { formatNaira } from "@/lib/money";
import { live } from "@/lib/live";
import { optional } from "@/lib/notices";
import { includes } from "@/lib/plans";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { ConviaEvent, EventFormat, Registration } from "@/types";
import { Breakdown } from "./Breakdown";
import { CancelModal } from "./CancelModal";
import { ticketTone } from "./Tickets";
import { Chip, PageHeader, smallBrand, Table } from "./ui";

const tabs = [
  { id: "", label: "General", intro: "Manage the basic information for this event." },
  { id: "details", label: "Event Details", intro: "Manage the information attendees see on your event page." },
  { id: "place", label: "Date & Location", intro: "Manage when and where your event takes place." },
  { id: "tickets", label: "Tickets", intro: "Manage how ticket sales behave for this event." },
  { id: "registration", label: "Registration", intro: "Manage what people are asked when they get a ticket." },
  { id: "notifications", label: "Notifications", intro: "Manage automated notifications for this event." },
];

/** A settings form: its fields, one message when something is wrong, and Save. */
function Form({ onSave, columns = true, children }: { onSave: () => Promise<string | null>; columns?: boolean; children: ReactNode }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const problem = (await onSave()) ?? "";
    setBusy(false);
    setError(problem);
    if (!problem) toast.success("Changes saved");
  }
  return (
    <form onSubmit={submit}>
      <div className={columns ? "grid gap-6 lg:grid-cols-2 lg:gap-x-20" : ""}>{children}</div>
      {error && <p role="alert" className="mt-6 font-medium text-danger">{error}</p>}
      <button type="submit" disabled={busy} className="mt-8 h-14 w-full cursor-pointer disabled:cursor-wait disabled:opacity-60 rounded-full bg-brand px-12 font-medium text-white transition hover:bg-brand-800 lg:w-auto">{busy ? "Saving…" : "Save Changes"}</button>
    </form>
  );
}

function Choices<T extends string>({ title, value, options, onChange }: { title: string; value: T; options: [T, string, string][]; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="rounded-2xl bg-panel p-4">
      <legend className="float-left mb-4 leading-none font-medium">{title}</legend>
      <div className="clear-both flex flex-col gap-2">
        {options.map(([id, label, detail]) => (
          <label key={id} className="flex cursor-pointer gap-2 rounded-lg p-4 has-checked:bg-white">
            <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} className="mt-px size-4 accent-brand" />
            <span className="leading-tight font-medium">{label}<span className="mt-1 block text-sm font-light">{detail}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Saves changes to the event itself: `change` for the backend, `event` for a sample. */
function useSaveEvent() {
  const { slug } = useWork();
  const { save } = useChange();
  return (event: Partial<ConviaEvent>, change: Record<string, unknown> = event) =>
    save({ do: "event.save", ...change }, workspaceActions.eventUpdated({ slug, event, at: new Date().toISOString() }));
}

const formatOf = (event: ConviaEvent): EventFormat => event.format ?? (event.city === "Online" ? "Virtual" : "In-person");

function General() {
  const { work, boss } = useWork();
  const { event } = work;
  const save = useSaveEvent();
  const [form, setForm] = useState({ title: event.title, description: event.description, category: event.categories[0], format: formatOf(event), visibility: event.visibility ?? "public" });
  const [cancelling, setCancelling] = useState(false);
  const change = (next: Partial<typeof form>) => setForm({ ...form, ...next });
  const names = categoryTabs.includes(form.category) ? categoryTabs : [form.category, ...categoryTabs];
  const image = event.wideBanner ?? event.cover ?? event.poster;

  return (
    <>
      <Form
        onSave={async () => {
          if (!form.title.trim()) return "Add a name for your event.";
          if (!form.description.trim()) return "Tell people what your event is about.";
          if (form.format !== "In-person" && !event.link) return "Add a meeting link under Date & Location first.";
          if (form.format !== "Virtual" && event.city === "Online") return "Add a venue under Date & Location first.";
          return save({ title: form.title.trim(), description: form.description.trim(), categories: [form.category, ...event.categories.slice(1).filter((name) => name !== form.category)], format: form.format, visibility: form.visibility });
        }}
      >
        <div className="flex min-w-0 flex-col gap-6">
          <Text label="Event Name" value={form.title} maxLength={90} onText={(title) => change({ title })} />
          <TextArea label="Event Description" value={form.description} onText={(description) => change({ description })} />
          <Select label="Category" value={form.category} onText={(category) => change({ category })}>{names.map((name) => <option key={name}>{name}</option>)}</Select>
          <Select label="Event Type" value={form.format} onText={(format) => change({ format: format as EventFormat })}><option>In-person</option><option>Virtual</option><option>Hybrid</option></Select>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <div className="relative isolate hidden min-h-[21.5rem] flex-col justify-end overflow-hidden rounded-2xl bg-black p-6 text-white lg:flex">
            {image && <Image src={image} alt="" fill unoptimized={image.startsWith("data:")} sizes="32vw" className="-z-10 object-cover" />}
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,black_18%,transparent_80%)]" />
            <h3 className="line-clamp-2 text-[2rem] leading-none font-bold">{form.title}</h3>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm leading-none">
              <span className="flex items-center gap-1"><Location size="1rem" />{event.venue}</span><span className="flex items-center gap-1"><Calendar size="1rem" />{formatCardDate(event.startsAt)}</span><span className="flex items-center gap-1"><Clock size="1rem" />{formatCardTime(event.startsAt)}{event.endLabel && ` - ${event.endLabel}`}</span>
            </p>
          </div>
          <Choices title="Visibility" value={form.visibility} onChange={(visibility) => change({ visibility })} options={[["public", "Public", "Anyone can discover this event."], ["private", "Private", "Only people with the event link can access it."]]} />
        </div>
      </Form>
      {boss && !work.cancelled && <button type="button" onClick={() => setCancelling(true)} className="mt-6 flex h-12 w-full cursor-pointer items-center justify-center font-medium text-danger hover:underline lg:w-fit">Cancel event</button>}
      {cancelling && <CancelModal onClose={() => setCancelling(false)} />}
    </>
  );
}

function Details() {
  const { event } = useWork().work;
  const save = useSaveEvent();
  const [form, setForm] = useState({ wide: event.wideBanner ?? "", cover: event.cover ?? event.poster ?? "", organizer: event.organizer.name });
  const change = (next: Partial<typeof form>) => setForm({ ...form, ...next });
  return (
    <Form
      onSave={async () => {
        if (!form.organizer.trim()) return "Add who is hosting this event.";
        const name = form.organizer.trim();
        return save(
          { wideBanner: form.wide || undefined, cover: form.cover || undefined, organizer: { ...event.organizer, name } },
          { pictures: { wide: form.wide, cover: form.cover }, host: name === event.organizer.name ? undefined : name },
        );
      }}
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div><p className="mb-2 leading-none">Desktop event image</p><ImagePicker title="Desktop event image" hint="1920 × 1080" value={form.wide} onChange={(wide) => change({ wide })} /></div>
        <Text label="Organizer information" value={form.organizer} maxLength={60} placeholder="Who is hosting this event" onText={(organizer) => change({ organizer })} />
      </div>
      <div className="min-w-0 lg:max-w-[25.5rem]"><p className="mb-2 leading-none">Mobile event image</p><ImagePicker title="Mobile event image" hint="1080 × 1080" shape="aspect-square" value={form.cover} onChange={(cover) => change({ cover })} /></div>
    </Form>
  );
}

function Place() {
  const { work, now, summary } = useWork();
  const { event } = work;
  const save = useSaveEvent();
  const start = toParts(event.startsAt);
  const [form, setForm] = useState({ date: start.date, start: start.time, end: event.endsAt ? toParts(event.endsAt).time : "", format: formatOf(event), venue: event.city === "Online" ? "" : event.venue, link: event.link ?? "" });
  const change = (next: Partial<typeof form>) => setForm({ ...form, ...next });
  const overnight = Boolean(form.end) && form.end <= form.start;
  const online = form.format !== "In-person";

  async function apply() {
    const startsAt = fromParts(form.date, form.start);
    if (startsAt !== fromParts(start.date, start.time) && new Date(startsAt).getTime() <= now) return "The start needs to be in the future.";
    if (form.format !== "Virtual" && !form.venue.trim()) return "Add the venue and its address.";
    if (online && !/^https?:\/\/\S+\.\S+/.test(form.link.trim())) return "Add the meeting link, starting with https://";
    const next: Partial<ConviaEvent> = {
      startsAt,
      format: form.format,
      link: online ? form.link.trim() : undefined,
      venue: form.format === "Virtual" ? "Online" : form.venue.trim(),
      city: form.format === "Virtual" ? "Online" : cityOf(form.venue, cities),
    };
    // Without an end time, a label such as "Dawn" stays as it is.
    if (form.end) {
      next.endsAt = new Date(new Date(fromParts(form.date, form.end)).getTime() + (overnight ? 86_400_000 : 0)).toISOString();
      next.endLabel = formatCardTime(next.endsAt);
    }
    return save(next, { startsAt, endsAt: next.endsAt, format: form.format, venue: form.venue.trim(), link: next.link });
  }

  return (
    <Form onSave={apply}>
      <div className="flex min-w-0 flex-col gap-6">
        <div><p className="mb-2 leading-none">Event Date</p><When label="Event date" type="date" value={form.date} onText={(date) => change({ date })} /></div>
        <div><p className="mb-2 leading-none">Start Time</p><When label="Start time" type="time" value={form.start} onText={(time) => change({ start: time })} /></div>
        <div>
          <p className="mb-2 leading-none">End Time{!form.end && event.endLabel && <span className="font-light"> (now shown as “{event.endLabel}”)</span>}</p>
          <When label="End time" type="time" required={false} value={form.end} onText={(end) => change({ end })} />
          {overnight && <p className="mt-2 text-sm font-light">Ends the next day.</p>}
        </div>
        <div><p className="mb-2 leading-none">Timezone</p><p className="flex h-14 items-center gap-2 rounded border border-[#d8d8d8] bg-panel px-4 text-lg font-light"><Clock size="1.5rem" className="text-[#7a7a7a]" />West Africa Time (WAT)</p></div>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <Select label="Event Type" value={form.format} onText={(format) => change({ format: format as EventFormat })}><option>In-person</option><option>Virtual</option><option>Hybrid</option></Select>
        {form.format !== "Virtual" && <Text label="Venue and address" value={form.venue} placeholder="Landmark Centre, Water Corporation Drive, Lagos" before={<Location size="1.5rem" className="ml-4 shrink-0 text-[#7a7a7a]" />} onText={(venue) => change({ venue })} />}
        {online && (
          <div className="rounded-2xl bg-panel p-4">
            <h3 className="mb-6 text-xl leading-none font-semibold">Virtual Event</h3>
            <Text label="Meeting link" type="url" value={form.link} placeholder="https://" onText={(link) => change({ link })} />
            <p className="mt-2 text-sm font-light">Only people with a ticket get this link.</p>
          </div>
        )}
        {summary.sold > 0 && !work.muted.includes("Event updates") && <p className="text-sm leading-tight font-light">If you change the date, venue or link, we email everyone with a ticket about 10 minutes after you save.</p>}
      </div>
    </Form>
  );
}

function Sales() {
  const { work, summary, slug, base } = useWork();
  const { save } = useChange();
  const first = work.tickets.reduce((low, ticket) => (new Date(ticket.startsAt) < new Date(low) ? ticket.startsAt : low), work.tickets[0]?.startsAt ?? work.event.salesEndAt);
  const [from, to] = [toParts(first), toParts(work.event.salesEndAt)];
  const [form, setForm] = useState({ startDate: from.date, startTime: from.time, endDate: to.date, endTime: to.time, sales: work.salesPaused ? "pause" : "allow" });
  const change = (next: Partial<typeof form>) => setForm({ ...form, ...next });

  async function apply() {
    const startsAt = fromParts(form.startDate, form.startTime);
    const endsAt = fromParts(form.endDate, form.endTime);
    if (new Date(endsAt) <= new Date(startsAt)) return "Sales need to end after they start.";
    if (new Date(endsAt) > new Date(work.event.startsAt)) return "Sales need to end before the event starts.";
    const paused = form.sales === "pause";
    return save({ do: "sales.set", paused, startsAt, endsAt }, workspaceActions.salesSet({ slug, paused, startsAt, endsAt, at: new Date().toISOString() }));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22.75rem] lg:items-start">
      <div className="min-w-0">
        <section className="mb-8 rounded-2xl border border-line p-4 lg:p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div><h3 className="text-2xl leading-none font-medium">Ticket Types</h3><p className="mt-1.5 text-sm leading-tight font-light">Your event has {summary.rows.length} ticket {summary.rows.length === 1 ? "type" : "types"}.</p></div>
            <Link href={`${base}/tickets`} className={smallBrand}>Manage Tickets</Link>
          </div>
          <Table label="Ticket types" head={["Ticket Type", "Price", "Sold", "Available", "Sales Period", "Status"]} rows={summary.rows.map((row) => ({ key: row.id, cells: [row.name, formatNaira(row.price), row.sold.toLocaleString("en-NG"), row.left.toLocaleString("en-NG"), `${formatDay(row.startsAt)} – ${formatDay(row.endsAt)}`, <Chip key="status" tone={ticketTone[row.status]}>{row.status}</Chip>] }))} />
        </section>
        <Form onSave={apply}>
          <div className="flex min-w-0 flex-col gap-6">
            <fieldset><legend className="mb-2 leading-none">Sales start</legend><div className="grid grid-cols-2 gap-3"><When label="Sales start date" type="date" value={form.startDate} onText={(startDate) => change({ startDate })} /><When label="Sales start time" type="time" value={form.startTime} onText={(startTime) => change({ startTime })} /></div></fieldset>
            <fieldset><legend className="mb-2 leading-none">Sales end</legend><div className="grid grid-cols-2 gap-3"><When label="Sales end date" type="date" value={form.endDate} min={form.startDate} onText={(endDate) => change({ endDate })} /><When label="Sales end time" type="time" value={form.endTime} onText={(endTime) => change({ endTime })} /></div></fieldset>
            <p className="text-sm font-light">Saving sets these dates for every ticket type.</p>
          </div>
          <Choices title="Ticket Sales" value={form.sales} onChange={(sales) => change({ sales })} options={[["allow", "Allow ticket purchases", "People can buy tickets."], ["pause", "Pause ticket purchases", "People can’t buy tickets."]]} />
        </Form>
      </div>
      <Breakdown className="border border-line max-lg:hidden" />
    </div>
  );
}

function Questions() {
  const { work: { event }, plan } = useWork();
  const save = useSaveEvent();
  const [form, setForm] = useState<Registration>(event.registration ?? { collectPhone: true, collectGender: false, detailsFrom: "buyer", questions: [] });
  return (
    <Form columns={false} onSave={() => save({ registration: { ...form, questions: [...new Set(form.questions.map((question) => question.trim()).filter(Boolean))] } })}>
      <div className="flex max-w-[34rem] flex-col gap-6">
        <QuestionFields draft={form} change={(next) => setForm({ ...form, ...next })} locked={live && !includes(plan, "questions")} />
        <p className="text-sm leading-tight font-light">Changes are for new buyers. Answers you already have are kept.</p>
      </div>
    </Form>
  );
}

const notices = [
  { title: "Attendee Notifications", detail: "Emails to people with a ticket.", items: [["Ticket delivery", "Right after they pay"], ["Event reminder", "The day before your event"], ["Event updates", "When the date, venue or online link changes"], ["Cancellation notification", "If you cancel the event"]] },
  { title: "Organizer Notifications", detail: "Emails to the owner of the event.", items: [["Ticket sold", "At most one an hour"], ["Payout update", "When you withdraw, and when it arrives"]] },
];

function Notifications() {
  const { work, slug } = useWork();
  const { save } = useChange();
  const [muted, setMuted] = useState(work.muted);
  return (
    <Form onSave={() => save({ do: "muted.set", muted }, workspaceActions.mutedSet({ slug, muted }))}>
      {notices.map((group) => (
        <section key={group.title} className="rounded-2xl bg-panel p-4">
          <h3 className="text-xl leading-none font-medium">{group.title}</h3>
          <p className="mt-1.5 text-sm font-light">{group.detail}</p>
          <ul className="mt-4 flex flex-col gap-2">
            {group.items.map(([item, detail]) => (
              <li key={item} className="flex min-h-16 items-center justify-between gap-4 rounded-lg bg-white px-4 py-3">
                <span className="leading-tight font-medium">{item}<span className="mt-1 block text-sm leading-tight font-light">{detail}</span></span>
                {/* Nobody should miss the other ones. */}
                {(optional as readonly string[]).includes(item) ? <Toggle label={<span className="sr-only">{item}</span>} checked={!muted.includes(item)} onChange={(on) => setMuted(on ? muted.filter((other) => other !== item) : [...muted, item])} /> : <span className="shrink-0 text-sm font-light text-[#5c5c5c]">Always on</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Form>
  );
}

const screens: Record<string, () => ReactNode> = { "": General, details: Details, place: Place, tickets: Sales, registration: Questions, notifications: Notifications };

export function Settings() {
  const { work, base } = useWork();
  const asked = useSearchParams().get("tab") ?? "";
  const tab = tabs.find((item) => item.id === asked) ?? tabs[0];
  const Screen = screens[tab.id];
  return (
    <>
      <PageHeader title="Settings" back={{ href: `${base}/more`, label: "Back to More" }}>
        <nav aria-label="Settings" className="-mx-6 flex w-[calc(100%+3rem)] gap-2 overflow-x-auto px-6 lg:mx-0 lg:w-auto lg:px-0">
          {tabs.map(({ id, label }) => (
            <Link key={label} href={id ? `${base}/settings?tab=${id}` : `${base}/settings`} scroll={false} aria-current={tab.id === id ? "page" : undefined} className="flex h-10 shrink-0 items-center rounded-full bg-white px-5 text-sm font-medium text-[#5c5c5c] transition hover:bg-brand-50 aria-[current=page]:bg-[#181818] aria-[current=page]:text-white">{label}</Link>
          ))}
        </nav>
      </PageHeader>
      <section className="mt-6 rounded-2xl bg-white p-4 lg:min-h-[48.25rem] lg:p-6">
        <h2 className="text-2xl leading-none font-bold">{tab.label}</h2>
        <p className="mt-2 mb-8 text-sm leading-tight font-light">{tab.intro}</p>
        {work.cancelled && <p className="mb-6 rounded-lg bg-[#fdeceb] p-4 leading-tight text-[#b3261e]">This event was cancelled, so these settings no longer change anything for buyers.</p>}
        <Screen key={tab.id} />
      </section>
    </>
  );
}
