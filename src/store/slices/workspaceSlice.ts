import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { BankAccount, ConviaEvent, Discount, EntryPoint, EntryStatus, EventChanges, Guest, Payout, PayoutSchedule, TicketType, Workspace, WorkspaceEvent } from "@/types";

type WorkspaceState = Workspace & { ready: boolean };
type For<T> = PayloadAction<{ slug: string } & T>;

const initialState: WorkspaceState = { ready: false, events: [], accounts: [], schedule: "manual" };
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
    /** Forgets what was loaded, so it is read again when next needed. */
    outdated: () => initialState,
    loaded: (_, action: PayloadAction<Workspace>) => ({ ready: true, ...action.payload }),
    eventAdded(state, action: PayloadAction<WorkspaceEvent>) {
      state.events.unshift(action.payload);
    },
    /** What the backend says an event looks like now. */
    refreshed(state, { payload }: For<EventChanges>) {
      const work = find(state, payload.slug);
      if (!work) return;
      Object.assign(work, payload.work, { cancelled: payload.work.cancelled });
      const places = new Map(work.guests.map((guest, i) => [guest.id, i]));
      const fresh: Guest[] = [];
      for (const guest of payload.guests) {
        const place = places.get(guest.id);
        if (place === undefined) fresh.push(guest);
        else work.guests[place] = guest;
      }
      if (fresh.length) work.guests.unshift(...fresh.sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)));
      for (const id of payload.out) {
        const place = places.get(id);
        if (place !== undefined) delete work.guests[place].checkedIn;
      }
    },
    moneySet(state, { payload }: PayloadAction<Pick<Workspace, "accounts" | "schedule">>) {
      Object.assign(state, payload);
    },
    teamScheduleSet(state, { payload }: PayloadAction<{ team: string; schedule: PayoutSchedule }>) {
      for (const work of state.events) if (work.team === payload.team) work.schedule = payload.schedule;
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
    payoutRequested(state, { payload }: For<{ payout: Payout }>) {
      find(state, payload.slug)?.payouts.unshift(payload.payout);
    },
    payoutCancelled(state, { payload }: For<{ payoutId: string; at: string }>) {
      const payout = find(state, payload.slug)?.payouts.find((item) => item.id === payload.payoutId);
      if (payout?.status === "pending") Object.assign(payout, { status: "cancelled", settledAt: payload.at });
    },
    accountSaved(state, { payload }: PayloadAction<BankAccount>) {
      put(state.accounts, payload);
    },
    accountRemoved(state, { payload }: PayloadAction<string>) {
      state.accounts = state.accounts.filter((account) => account.id !== payload);
    },
    scheduleSet(state, { payload }: PayloadAction<PayoutSchedule>) {
      state.schedule = payload;
    },
    eventUpdated(state, { payload }: For<{ event: Partial<ConviaEvent>; at: string }>) {
      const work = find(state, payload.slug);
      if (!work) return;
      const before = new Date(work.event.startsAt).getTime();
      const salesFollowStart = work.event.salesEndAt === work.event.startsAt;
      Object.assign(work.event, payload.event);
      const start = work.event.startsAt;
      // Tickets can't stay on sale after the event has started.
      for (const ticket of work.tickets) {
        const ends = new Date(ticket.endsAt).getTime();
        if (ends > new Date(start).getTime() || (salesFollowStart && ends === before)) ticket.endsAt = start;
      }
      if (salesFollowStart || new Date(work.event.salesEndAt) > new Date(start)) work.event.salesEndAt = start;
      note(work, "Event details updated", "", payload.at);
    },
    salesSet(state, { payload }: For<{ paused: boolean; startsAt: string; endsAt: string; at: string }>) {
      const work = find(state, payload.slug);
      if (!work) return;
      if (work.salesPaused !== payload.paused) note(work, payload.paused ? "Ticket sales paused" : "Ticket sales resumed", "", payload.at);
      work.salesPaused = payload.paused;
      work.event.salesEndAt = payload.endsAt;
      for (const ticket of work.tickets) Object.assign(ticket, { startsAt: payload.startsAt, endsAt: payload.endsAt });
    },
    mutedSet(state, { payload }: For<{ muted: string[] }>) {
      const work = find(state, payload.slug);
      if (work) work.muted = payload.muted;
    },
    guestsInvited(state, { payload }: For<{ count: number; at: string }>) {
      const work = find(state, payload.slug);
      if (!work) return;
      work.invites = { sent: (work.invites?.sent ?? 0) + payload.count, joined: work.invites?.joined ?? 0 };
      note(work, "Guests invited", `${payload.count} ${payload.count === 1 ? "person" : "people"}`, payload.at);
    },
    eventCancelled(state, { payload }: For<{ reason: string; at: string }>) {
      const work = find(state, payload.slug);
      if (!work || work.cancelled) return;
      work.cancelled = { reason: payload.reason, at: payload.at };
      for (const entry of work.entries) entry.status = "closed";
      // Money that hasn't left yet is needed for refunds.
      for (const payout of work.payouts) if (payout.status === "pending") Object.assign(payout, { status: "cancelled", settledAt: payload.at });
      note(work, "Event cancelled", payload.reason, payload.at);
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
