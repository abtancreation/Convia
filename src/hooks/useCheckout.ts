import { useEffect } from "react";
import { maxQuantity, orderLines } from "@/lib/sales";
import { checkoutActions } from "@/store/slices/checkoutSlice";
import type { ConviaEvent } from "@/types";
import { useAppDispatch, useAppSelector } from "./store";

export function useCheckout(event: ConviaEvent) {
  const dispatch = useAppDispatch();
  const state = useAppSelector((root) => root.checkout);
  const firstAvailable = event.tiers.find((tier) => tier.remaining > 0) ?? event.tiers[0];

  useEffect(() => {
    dispatch(checkoutActions.started({ eventSlug: event.slug, tierId: firstAvailable.id }));
  }, [dispatch, event.slug, firstAvailable.id]);

  const current = state.eventSlug === event.slug;
  const tier = event.tiers.find((t) => current && t.id === state.tierId) ?? firstAvailable;
  const quantity = current ? Math.min(state.quantity, maxQuantity(tier)) : 1;
  const coupon = current ? state.coupon : null;

  return {
    dispatch,
    tier,
    quantity,
    coupon,
    lines: orderLines(tier, quantity, coupon),
    ticketsChosen: current && state.ticketsChosen,
    assignTickets: current && state.assignTickets && quantity > 1,
    attendees: state.attendees,
  };
}
