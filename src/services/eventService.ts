import { events } from "@/data/events";
import type { ConviaEvent } from "@/types";

export async function listEvents(): Promise<ConviaEvent[]> {
  return events;
}

export async function getEvent(slug: string): Promise<ConviaEvent | undefined> {
  return events.find((event) => event.slug === slug);
}
