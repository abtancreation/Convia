import { cities } from "@/components/categories";
import { draftToEvent } from "@/lib/eventDraft";
import type { ConviaEvent, EventDraft, User } from "@/types";
import { read, write } from "./sampleStorage";

/** Sample only: drafts and published events stay in this browser tab. */
const DRAFT = "convia-draft";
const PUBLISHED = "convia-published";

export const loadDraft = () => read<EventDraft>(DRAFT);
export const saveDraft = (draft: EventDraft | null) => write(DRAFT, draft);
export const loadPublished = () => read<ConviaEvent>(PUBLISHED);

export async function publishEvent(draft: EventDraft, user: User): Promise<ConviaEvent> {
  const event = draftToEvent(draft, user.name, cities);
  write(PUBLISHED, event);
  return event;
}
