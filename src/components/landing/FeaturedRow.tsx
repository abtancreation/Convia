import { IdeaCard, ideas } from "@/components/IdeaCard";
import { TicketCard } from "@/components/TicketCard";
import type { ConviaEvent } from "@/types";
import { ExpandingEvents } from "./ExpandingEvents";

const FULL = 4;

/** Event tickets, topped up with ideas so there are always four. */
export const fourCards = (events: ConviaEvent[]) => [
  ...events.map((event) => ({ key: event.slug, card: <TicketCard event={event} /> })),
  ...ideas.slice(0, Math.max(0, FULL - events.length)).map((idea) => ({ key: idea.title, card: <IdeaCard idea={idea} /> })),
];

/** The desktop row. With four events one of them opens wide; until then they stand side by side. */
export function FeaturedRow({ events }: { events: ConviaEvent[] }) {
  if (events.length >= FULL) return <ExpandingEvents events={events.slice(0, FULL)} />;
  return <ul className="grid grid-cols-4 gap-[0.875rem]">{fourCards(events).map(({ key, card }) => <li key={key}>{card}</li>)}</ul>;
}
