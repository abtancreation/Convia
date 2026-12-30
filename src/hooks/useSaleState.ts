import { useSyncExternalStore } from "react";
import { getSaleState, type SaleState } from "@/lib/sales";
import type { ConviaEvent } from "@/types";

const subscribe = () => () => {};

/** Reads the clock in the browser, so a page built earlier can't show stale sales. Null on the server. */
export function useSaleState(event: ConviaEvent): SaleState | null {
  return useSyncExternalStore(subscribe, () => getSaleState(event, new Date()), () => null);
}
