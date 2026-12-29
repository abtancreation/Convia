import { events } from "@/data/events";
import type { ConviaEvent } from "@/types";

export async function listEvents(): Promise<ConviaEvent[]> {
  return events;
}

export async function getEvent(slug: string): Promise<ConviaEvent | undefined> {
  return events.find((event) => event.slug === slug);
}

const pick = (slugs: string[]) => slugs.flatMap((slug) => events.filter((event) => event.slug === slug));

/** The fanned cards at the top of the home page, left to right. */
export async function listSpotlightEvents(): Promise<ConviaEvent[]> {
  return pick(["afrojuju-night", "detty-december-fest", "singles-hangout", "vibes-and-values", "indie-app-launchpad"]);
}

export async function listFeaturedEvents(): Promise<ConviaEvent[]> {
  return pick(["detty-december-fest", "indie-app-launchpad", "afrojuju-night", "vibes-and-values"]);
}
