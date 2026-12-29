import { describe, expect, it } from "vitest";
import { events } from "../data/events";
import { filterEvents, noFilters } from "./filterEvents";

const now = Date.parse("2027-01-01T00:00:00+01:00");
const slugs = (filters: Partial<typeof noFilters>) => filterEvents(events, { ...noFilters, ...filters }, now).map((event) => event.slug);

describe("filterEvents", () => {
  it("leaves out events that have already happened", () => {
    expect(slugs({})).not.toContain("last-year-show");
  });

  it("combines search text, city and category", () => {
    expect(slugs({ query: "afrojuju", city: "Lagos", category: "Music" })).toEqual(["afrojuju-night"]);
    expect(slugs({ city: "Abuja" })).toEqual([]);
  });

  it("separates free events from paid ones", () => {
    expect(slugs({ price: "free" })).toEqual(["community-meetup"]);
    expect(slugs({ price: "paid" })).not.toContain("community-meetup");
  });
});
