import { cities } from "@/components/categories";
import { events } from "@/data/events";
import { draftToEvent } from "@/lib/eventDraft";
import type { ConviaEvent, EventDraft, User } from "@/types";
import { read, write } from "./sampleStorage";

/** Sample only: drafts and published events stay in this browser tab. */
const DRAFT = "convia-draft";
const PUBLISHED = "convia-published";

export const loadDraft = () => read<EventDraft>(DRAFT);
export const saveDraft = (draft: EventDraft | null) => write(DRAFT, draft);
export const loadPublished = () => read<ConviaEvent>(PUBLISHED);

export async function publishEvent(draft: EventDraft, user: User, taken: string[]): Promise<ConviaEvent> {
  const event = draftToEvent(draft, user.name, cities, [...taken, ...events.map((item) => item.slug)]);
  write(PUBLISHED, event);
  return event;
}
