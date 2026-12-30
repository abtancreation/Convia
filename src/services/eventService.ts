import { unstable_cache } from "next/cache";
import { events as samples } from "@/data/events";
import { live } from "@/lib/live";
import { backend } from "@/server/app";
import * as saved from "@/server/events";
import type { ConviaEvent } from "@/types";

/* For server pages only: this reads the database. */

// A few seconds of memory, so thousands of people opening one event ask the database once.
const recentEvents = unstable_cache(() => saved.listEvents(backend().db), ["events"], { revalidate: 30, tags: ["events"] });
const recentEvent = unstable_cache(async (slug: string) => (await saved.getEvent(backend().db, slug)) ?? null, ["event"], { revalidate: 10, tags: ["events"] });

/** Samples stay visible next to real events until there are enough to fill the page, but can't be bought. */
const showOnly = (event: ConviaEvent): ConviaEvent => ({ ...event, sample: true });
const pick = (slugs: string[]) => slugs.flatMap((slug) => samples.filter((event) => event.slug === slug));

async function fill(slugs: string[]): Promise<ConviaEvent[]> {
  if (!live) return pick(slugs);
  // The home page must open even when the database can't be reached.
  const real = await recentEvents().catch((error) => { console.error(error); return []; });
  return [...real.filter((event) => event.poster), ...pick(slugs).map(showOnly)].slice(0, slugs.length);
}

export async function listEvents(): Promise<ConviaEvent[]> {
  return live ? recentEvents() : samples;
}

export async function getEvent(slug: string): Promise<ConviaEvent | undefined> {
  const sample = samples.find((event) => event.slug === slug);
  if (!live) return sample;
  return (await recentEvent(slug)) ?? (sample && showOnly(sample));
}

/** The fanned cards at the top of the home page, left to right. */
export const listSpotlightEvents = () => fill(["afrojuju-night", "detty-december-fest", "singles-hangout", "vibes-and-values", "indie-app-launchpad"]);

export const listFeaturedEvents = () => fill(["detty-december-fest", "indie-app-launchpad", "afrojuju-night", "vibes-and-values"]);
