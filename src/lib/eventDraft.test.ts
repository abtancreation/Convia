import { describe, expect, it } from "vitest";
import { draftToEvent, emptyDraft, firstUnfinished, slugify, stepError } from "./eventDraft";

const now = new Date("2027-01-01T00:00:00Z").getTime();
const cities = ["Lagos", "Port-Harcourt", "Online"];
const draft = {
  ...emptyDraft,
  name: "Lagos Design Summit",
  category: "Technology",
  description: "Design talks.",
  startDate: "2027-09-09",
  startTime: "09:00",
  endDate: "2027-09-09",
  endTime: "17:00",
  venue: "Landmark Centre",
  address: "Water Corporation Drive, Lagos",
  price: "25000",
  quantity: "500",
};

describe("event drafts", () => {
  it("points at the first unfinished step", () => {
    expect(firstUnfinished(emptyDraft, now)).toBe("name");
    expect(firstUnfinished({ ...draft, price: "" }, now)).toBe("tickets");
    expect(firstUnfinished(draft, now)).toBeNull();
  });
  it("needs an end after the start, and a start in the future", () => {
    expect(stepError({ ...draft, endTime: "08:00" }, "when", now)).toMatch(/after the start/);
    expect(stepError({ ...draft, startDate: "2026-01-01" }, "when", now)).toMatch(/future/);
  });
  it("asks for a link online and a venue in person", () => {
    const online = { ...draft, format: "Virtual" as const, venue: "", address: "" };
    expect(stepError(online, "when", now)).toMatch(/link/);
    expect(stepError({ ...online, link: "https://meet.example.com/x" }, "when", now)).toBeNull();
    expect(stepError({ ...draft, venue: "" }, "when", now)).toMatch(/venue/);
  });
  it("becomes an event", () => {
    const event = draftToEvent(draft, "Ada", cities);
    expect(event).toMatchObject({ slug: "lagos-design-summit", city: "Lagos", startsAt: "2027-09-09T09:00:00+01:00" });
    expect(event.tiers[0]).toMatchObject({ price: 25000, remaining: 500 });
    expect(draftToEvent({ ...draft, ticketKind: "Free" }, "Ada", cities).tiers[0].price).toBe(0);
    expect(draftToEvent({ ...draft, address: "Trans Amadi, Port Harcourt" }, "Ada", cities).city).toBe("Port-Harcourt");
  });
  it("never reuses another event's address", () => {
    expect(draftToEvent(draft, "Ada", cities, ["lagos-design-summit", "lagos-design-summit-2"]).slug).toBe("lagos-design-summit-3");
  });
  it("makes readable addresses", () => {
    expect(slugify("Pàdé: Owambe Night!")).toBe("pade-owambe-night");
  });
});
