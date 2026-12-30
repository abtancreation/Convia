import { cities } from "@/components/categories";
import { events } from "@/data/events";
import { draftToEvent } from "@/lib/eventDraft";
import { live } from "@/lib/live";
import type { ConviaEvent, EventDraft, User } from "@/types";
import { api } from "./api";
import { read, write } from "./sampleStorage";

/** Unfinished drafts stay in this browser tab. Published events go to the backend once it is on. */
const DRAFT = "convia-draft";
const PUBLISHED = "convia-published";

export const loadDraft = () => read<EventDraft>(DRAFT);
export const saveDraft = (draft: EventDraft | null) => write(DRAFT, draft);
export const loadPublished = () => read<ConviaEvent>(PUBLISHED);

export async function publishEvent(draft: EventDraft, user: User, taken: string[]): Promise<ConviaEvent> {
  const event = live ? await api<ConviaEvent>("events", "POST", draft) : draftToEvent(draft, user.name, cities, [...taken, ...events.map((item) => item.slug)]);
  write(PUBLISHED, event);
  return event;
}
