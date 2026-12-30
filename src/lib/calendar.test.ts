import { describe, expect, it } from "vitest";
import { calendarFile, googleCalendar } from "./calendar";

const party = { id: "1", title: "Rooftop, Vol; 2", startsAt: new Date("2027-01-05T18:00:00+01:00"), endsAt: new Date("2027-01-05T23:00:00+01:00"), where: "Landmark Centre, Lagos", details: "Ticket: https://convia.test/a\nSee you ".repeat(4) };

describe("calendar", () => {
  it("fills in Google Calendar", () => {
    const url = new URL(googleCalendar(party));
    expect(url.host).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20270105T170000Z/20270105T220000Z");
    expect(url.searchParams.get("text")).toBe("Rooftop, Vol; 2");
  });
  it("writes a file other calendars can read", () => {
    const file = calendarFile(party, new Date(0));
    expect(file).toContain("SUMMARY:Rooftop\\, Vol\\; 2\r\n");
    expect(file).toContain("TRIGGER:-P1D");
    for (const line of file.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });
});
