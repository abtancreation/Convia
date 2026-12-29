import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Attendee, Order } from "@/types";

export type CheckoutStep = "tickets" | "details" | "payment";

type CheckoutState = {
  eventSlug: string | null;
  step: CheckoutStep;
  tierId: string | null;
  quantity: number;
  attendee: Attendee;
  order: Order | null;
};

const initialState: CheckoutState = {
  eventSlug: null,
  step: "tickets",
  tierId: null,
  quantity: 1,
  attendee: { name: "", email: "", phone: "" },
  order: null,
};

const checkoutSlice = createSlice({
  name: "checkout",
  initialState,
  reducers: {
    started(state, action: PayloadAction<{ eventSlug: string; tierId: string }>) {
      if (state.eventSlug === action.payload.eventSlug && !state.order) return;
      return { ...initialState, ...action.payload, attendee: state.attendee };
    },
    tierSelected(state, action: PayloadAction<string>) {
      state.tierId = action.payload;
      state.quantity = 1;
    },
    quantityChanged(state, action: PayloadAction<number>) {
      state.quantity = action.payload;
    },
    stepChanged(state, action: PayloadAction<CheckoutStep>) {
      state.step = action.payload;
    },
    attendeeSaved(state, action: PayloadAction<Attendee>) {
      state.attendee = action.payload;
    },
    orderPlaced(state, action: PayloadAction<Order>) {
      state.order = action.payload;
    },
  },
});

export const checkoutActions = checkoutSlice.actions;
export default checkoutSlice.reducer;
