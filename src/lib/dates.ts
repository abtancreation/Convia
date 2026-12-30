export function formatEventDate(iso: string): string {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(new Date(iso));
}

const lagos = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "Africa/Lagos" }).format(new Date(iso));

/** "Aug 22, 2027" */
export const formatCardDate = (iso: string) => lagos(iso, { month: "short", day: "numeric", year: "numeric" });

/** "6:00 PM" */
export const formatCardTime = (iso: string) => lagos(iso, { hour: "numeric", minute: "2-digit" });

/** "22 August 2027" */
export const formatLongDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }).format(new Date(iso));

/** "Sep 14, 10:42" */
export const formatShortTime = (iso: string) => {
  const day = lagos(iso, { month: "short", day: "2-digit" });
  return `${day}, ${lagos(iso, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`;
};

/** "Aug 01" */
export const formatDay = (iso: string) => lagos(iso, { month: "short", day: "2-digit" });

/** The date and time boxes work in Lagos time: "2027-08-22" and "18:00". */
export const toParts = (iso: string) => {
  const local = new Date(new Date(iso).getTime() + 3600_000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
};
export const fromParts = (date: string, time: string) => `${date}T${time}:00+01:00`;

/** "2 minutes ago" */
export function formatAgo(iso: string, now: number): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  const unit = (count: number, name: string) => `${count} ${name}${count === 1 ? "" : "s"} ago`;
  if (minutes < 1) return "Just now";
  if (minutes < 60) return unit(minutes, "minute");
  if (minutes < 1440) return unit(Math.floor(minutes / 60), "hour");
  return unit(Math.floor(minutes / 1440), "day");
}
