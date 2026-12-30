import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Attendee, Coupon } from "@/types";

type CheckoutState = {
  eventSlug: string | null;
  tierId: string | null;
  quantity: number;
  /** True once the buyer has moved on from choosing tickets. */
  ticketsChosen: boolean;
  /** Give each ticket its own attendee instead of putting them all in the buyer's name. */
  assignTickets: boolean;
  /** The buyer comes first. */
  attendees: Attendee[];
  coupon: Coupon | null;
};

const initialState: CheckoutState = {
  eventSlug: null,
  tierId: null,
  quantity: 1,
  ticketsChosen: false,
  assignTickets: false,
  attendees: [],
  coupon: null,
};

const checkoutSlice = createSlice({
  name: "checkout",
  initialState,
  reducers: {
    started(state, action: PayloadAction<{ eventSlug: string; tierId: string }>) {
      if (state.eventSlug === action.payload.eventSlug) return;
      // The buyer's own details carry over to the next event.
      return { ...initialState, ...action.payload, attendees: state.attendees.slice(0, 1) };
    },
    tierSelected(state, action: PayloadAction<string>) {
      state.tierId = action.payload;
      state.quantity = 1;
      state.coupon = null;
    },
    quantityChanged(state, action: PayloadAction<number>) {
      state.quantity = action.payload;
    },
    ticketsConfirmed(state) {
      state.ticketsChosen = true;
    },
    assignToggled(state, action: PayloadAction<boolean>) {
      state.assignTickets = action.payload;
    },
    attendeesSaved(state, action: PayloadAction<Attendee[]>) {
      state.attendees = action.payload;
    },
    couponApplied(state, action: PayloadAction<Coupon | null>) {
      state.coupon = action.payload;
    },
    completed(state) {
      return { ...initialState, attendees: state.attendees.slice(0, 1) };
    },
  },
});

export const checkoutActions = checkoutSlice.actions;
export default checkoutSlice.reducer;
