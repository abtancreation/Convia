import { guestsFromOrder } from "@/lib/workspace";
import { workspaceActions } from "@/store/slices/workspaceSlice";
import type { Order } from "@/types";
import { useAppDispatch, useAppSelector } from "./store";

/** Puts paid orders on the organizer's guest list. The backend will do this once payments are real. */
export function useGuestList() {
  const dispatch = useAppDispatch();
  const events = useAppSelector((state) => state.workspace.events);
  return (order: Order) => {
    const work = events.find((item) => item.event.slug === order.eventSlug);
    if (work) dispatch(workspaceActions.guestsAdded({ slug: order.eventSlug, guests: guestsFromOrder(order, work.tickets) }));
  };
}
