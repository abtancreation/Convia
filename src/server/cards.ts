import { type CalendarEvent, googleCalendar } from "../lib/calendar";
import { one, type Runner } from "./db";
import { imageUrl } from "./images";

/** What an email shows about an event. */
export type EventCard = { title: string; image?: string; when: string; where: string };

const day = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
export const when = (date: Date | string) => `${day.format(new Date(date))}, Lagos time`;

type Row = { id: string; title: string; slug: string; starts_at: Date; ends_at: Date; venue: string; link: string | null; image: string | null };
export type MailEvent = { card: EventCard; calendar: CalendarEvent; googleUrl: string; link: string | null; slug: string };

/** Everything emails and tickets say about an event. The meeting link in it is only for people with a ticket. */
export async function mailEvent(db: Runner, eventId: string, site: string): Promise<MailEvent> {
  const row = (await one<Row>(db, "select id, title, slug, starts_at, ends_at, details->>'venue' as venue, details->>'link' as link, coalesce(details->>'wideId', details->>'coverId') as image from events where id = $1", [eventId]))!;
  const calendar: CalendarEvent = {
    id: row.id, title: row.title, startsAt: row.starts_at, endsAt: row.ends_at, where: row.link && row.venue === "Online" ? row.link : row.venue,
    details: `${row.link ? `Join online: ${row.link}\n` : ""}Find your ticket: ${site}/find-ticket\nEvent page: ${site}/events/${row.slug}`,
  };
  return { card: { title: row.title, image: row.image ? site + imageUrl(row.image) : undefined, when: when(row.starts_at), where: row.venue }, calendar, googleUrl: googleCalendar(calendar), link: row.link, slug: row.slug };
}
