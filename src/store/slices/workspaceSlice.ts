import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Discount, EntryPoint, EntryStatus, Guest, TicketType, WorkspaceEvent } from "@/types";

type WorkspaceState = { ready: boolean; events: WorkspaceEvent[] };
type For<T> = PayloadAction<{ slug: string } & T>;

const initialState: WorkspaceState = { ready: false, events: [] };
const find = (state: WorkspaceState, slug: string) => state.events.find((work) => work.event.slug === slug);

/** Replaces the item with the same id, or adds it at the end. */
function put<T extends { id: string }>(list: T[], item: T): boolean {
  const index = list.findIndex((other) => other.id === item.id);
  if (index >= 0) list[index] = item;
  else list.push(item);
  return index >= 0;
}

function note(work: WorkspaceEvent, text: string, detail: string, at: string) {
  work.activity = [{ id: `${at}-${text}`, text, detail, at }, ...work.activity].slice(0, 20);
}

const workspaceSlice = createSlice({
  name: "workspace",
  initialState,
  reducers: {
    loaded: (_, action: PayloadAction<WorkspaceEvent[]>) => ({ ready: true, events: action.payload }),
    eventAdded(state, action: PayloadAction<WorkspaceEvent>) {
      state.events.unshift(action.payload);
    },
    ticketSaved(state, { payload }: For<{ ticket: TicketType; at: string }>) {
      const work = find(state, payload.slug);
      if (work) note(work, put(work.tickets, payload.ticket) ? "Ticket updated" : "Ticket created", payload.ticket.name, payload.at);
    },
    discountSaved(state, { payload }: For<{ discount: Discount; at: string }>) {
      const work = find(state, payload.slug);
      if (work) note(work, put(work.discounts, payload.discount) ? "Discount updated" : "Discount created", payload.discount.code, payload.at);
    },
    entrySaved(state, { payload }: For<{ entry: EntryPoint; at: string }>) {
      const work = find(state, payload.slug);
      if (work) note(work, put(work.entries, payload.entry) ? "Entry point updated" : "Entry point created", payload.entry.name, payload.at);
    },
    entryStatusSet(state, { payload }: For<{ entryId: string; status: EntryStatus; at: string }>) {
      const work = find(state, payload.slug);
      const entry = work?.entries.find((item) => item.id === payload.entryId);
      if (!work || !entry) return;
      // Opening or resuming starts the clock again.
      if (payload.status === "active") entry.openedAt = payload.at;
      entry.status = payload.status;
      note(work, { active: "Check-in opened", paused: "Check-in paused", closed: "Check-in closed" }[payload.status], entry.name, payload.at);
    },
    entryRemoved(state, { payload }: For<{ entryId: string }>) {
      const work = find(state, payload.slug);
      if (work) work.entries = work.entries.filter((entry) => entry.id !== payload.entryId);
    },
    guestCheckedIn(state, { payload }: For<{ guestId: string; entryId: string; at: string }>) {
      const guest = find(state, payload.slug)?.guests.find((item) => item.id === payload.guestId);
      if (guest && !guest.checkedIn) guest.checkedIn = { at: payload.at, entryId: payload.entryId };
    },
    checkInUndone(state, { payload }: For<{ guestId: string }>) {
      const guest = find(state, payload.slug)?.guests.find((item) => item.id === payload.guestId);
      if (guest) delete guest.checkedIn;
    },
    guestsAdded(state, { payload }: For<{ guests: Guest[] }>) {
      const work = find(state, payload.slug);
      if (!work) return;
      const known = new Set(work.guests.map((guest) => guest.id));
      work.guests.push(...payload.guests.filter((guest) => !known.has(guest.id)));
    },
  },
});

export const workspaceActions = workspaceSlice.actions;
export default workspaceSlice.reducer;
