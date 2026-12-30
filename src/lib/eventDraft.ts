import type { ConviaEvent, EventDraft } from "../types";
import { formatCardTime } from "./dates";

export const emptyDraft: EventDraft = {
  name: "",
  format: "In-person",
  category: "",
  description: "",
  cover: "",
  timeZone: "+01:00",
  startDate: "",
  startTime: "",
  endDate: "",
  endTime: "",
  link: "",
  venue: "",
  address: "",
  ticketKind: "Paid",
  ticketName: "Regular",
  price: "",
  quantity: "",
  collectPhone: true,
  collectGender: false,
  detailsFrom: "buyer",
  questions: [],
  visibility: "public",
};

export const createSteps = ["name", "about", "cover", "when", "tickets", "registration"] as const;
export type CreateStep = (typeof createSteps)[number];

const at = (date: string, time: string, zone: string) => new Date(`${date}T${time}:00${zone}`).getTime();

/** What still needs fixing on one step, or null when it is complete. */
export function stepError(draft: EventDraft, step: CreateStep, now: number): string | null {
  switch (step) {
    case "name":
      return draft.name.trim() ? null : "Add a name for your event.";
    case "about":
      if (!draft.category) return "Choose a category.";
      return draft.description.trim() ? null : "Tell people what your event is about.";
    case "when": {
      if (!draft.startDate || !draft.startTime) return "Add when your event starts.";
      if (!draft.endDate || !draft.endTime) return "Add when your event ends.";
      const start = at(draft.startDate, draft.startTime, draft.timeZone);
      if (start <= now) return "The start needs to be in the future.";
      if (at(draft.endDate, draft.endTime, draft.timeZone) <= start) return "The end needs to be after the start.";
      if (draft.format !== "In-person" && !/^https?:\/\/\S+\.\S+/.test(draft.link.trim())) return "Add the event link, starting with https://";
      if (draft.format !== "Virtual" && !(draft.venue.trim() && draft.address.trim())) return "Add the venue and its address.";
      return null;
    }
    case "tickets":
      if (!draft.ticketName.trim()) return "Give your ticket a name.";
      if (draft.ticketKind === "Paid" && !(Number(draft.price) > 0)) return "Add a price, or make the ticket free.";
      return Number(draft.quantity) > 0 ? null : "Add how many tickets are available.";
    default:
      // The cover is optional, and registration always has an answer.
      return null;
  }
}

/** The first step that isn't finished, so people can't skip ahead by changing the address. */
export const firstUnfinished = (draft: EventDraft, now: number): CreateStep | null =>
  createSteps.find((step) => stepError(draft, step, now)) ?? null;

export const slugify = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "event";

/** The city named in an address, or its last part when we don't know the city. */
export function cityOf(place: string, cities: string[]): string {
  const text = place.toLowerCase();
  const known = cities.find((city) => text.includes(city.toLowerCase()) || text.includes(city.toLowerCase().replace("-", " ")));
  return known ?? place.split(",").at(-1)!.trim();
}

/** Turns a finished draft into an event. */
export function draftToEvent(draft: EventDraft, organizer: string, cities: string[], taken: string[] = []): ConviaEvent {
  const startsAt = `${draft.startDate}T${draft.startTime}:00${draft.timeZone}`;
  const endsAt = `${draft.endDate}T${draft.endTime}:00${draft.timeZone}`;
  const online = draft.format === "Virtual";
  const place = `${draft.venue.trim()}, ${draft.address.trim()}`;
  const name = slugify(draft.name);
  let slug = name;
  for (let copy = 2; taken.includes(slug); copy += 1) slug = `${name}-${copy}`;
  return {
    slug,
    title: draft.name.trim(),
    subtitle: "",
    description: draft.description.trim(),
    venue: online ? "Online" : place,
    city: online ? "Online" : cityOf(place, cities),
    categories: [draft.category],
    startsAt,
    endsAt,
    endLabel: formatCardTime(endsAt),
    format: draft.format,
    link: draft.format === "In-person" ? undefined : draft.link.trim(),
    visibility: draft.visibility,
    registration: { collectPhone: draft.collectPhone, collectGender: draft.collectGender, detailsFrom: draft.detailsFrom, questions: [...new Set(draft.questions.map((question) => question.trim()).filter(Boolean))] },
    salesEndAt: startsAt,
    tiers: [
      {
        id: "ticket-1",
        name: draft.ticketName.trim(),
        price: draft.ticketKind === "Free" ? 0 : Number(draft.price),
        remaining: Number(draft.quantity),
      },
    ],
    cover: draft.cover || undefined,
    theme: "yellow",
    organizer: { name: organizer, avatar: "/events/avatar-b.webp" },
  };
}
