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
