import { useEffect } from "react";
import { maxQuantity, orderTotal } from "@/lib/sales";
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

  const current = state.eventSlug === event.slug && !state.order;
  const tier = event.tiers.find((t) => current && t.id === state.tierId) ?? firstAvailable;
  const quantity = current ? Math.min(state.quantity, maxQuantity(tier)) : 1;

  return {
    dispatch,
    step: current ? state.step : ("tickets" as const),
    attendee: state.attendee,
    tier,
    quantity,
    total: orderTotal(tier, quantity),
  };
}
