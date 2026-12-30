/** What a calendar needs to know about an event. */
export type CalendarEvent = { title: string; startsAt: Date; endsAt: Date; where: string; details: string; /** Stays the same for one event, so adding it twice doesn't show it twice. */ id: string };

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** Opens Google Calendar with everything filled in. */
export function googleCalendar({ title, startsAt, endsAt, where, details }: CalendarEvent): string {
  const params = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${stamp(startsAt)}/${stamp(endsAt)}`, details, location: where, ctz: "Africa/Lagos" });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const safe = (text: string) => text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
/** Lines in a calendar file can't be longer than 75 bytes. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = "";
  for (const letter of line) {
    if (new TextEncoder().encode(part + letter).length > 73) { parts.push(part); part = ""; }
    part += letter;
  }
  return [...parts, part].join("\r\n ");
}

/** A file every other calendar can open. It reminds people the day before and three hours before. */
export function calendarFile({ id, title, startsAt, endsAt, where, details }: CalendarEvent, now = new Date()): string {
  const alarm = (before: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${safe(title)}`, `TRIGGER:-${before}`, "END:VALARM"];
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Convia//Tickets//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${id}@convia`, `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(startsAt)}`, `DTEND:${stamp(endsAt)}`, `SUMMARY:${safe(title)}`, `LOCATION:${safe(where)}`, `DESCRIPTION:${safe(details)}`, ...alarm("P1D"), ...alarm("PT3H"), "END:VEVENT", "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}
