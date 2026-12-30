import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { emptyDraft } from "@/lib/eventDraft";
import type { ConviaEvent, EventDraft, User } from "@/types";

type OrganizerState = {
  /** False until saved work has been read back, so nobody is sent away too early. */
  ready: boolean;
  user: User | null;
  draft: EventDraft;
  published: ConviaEvent | null;
};

const initialState: OrganizerState = { ready: false, user: null, draft: emptyDraft, published: null };

const organizerSlice = createSlice({
  name: "organizer",
  initialState,
  reducers: {
    loaded(state, action: PayloadAction<{ user: User | null; draft: EventDraft | null; published: ConviaEvent | null }>) {
      const { user, draft, published } = action.payload;
      return { ready: true, user, draft: { ...emptyDraft, ...draft }, published };
    },
    draftChanged(state, action: PayloadAction<Partial<EventDraft>>) {
      Object.assign(state.draft, action.payload);
    },
    signedIn(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    profileSaved(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    signedOut(state) {
      state.user = null;
    },
    eventPublished(state, action: PayloadAction<ConviaEvent>) {
      state.published = action.payload;
      state.draft = emptyDraft;
    },
  },
});

export const organizerActions = organizerSlice.actions;
export default organizerSlice.reducer;
