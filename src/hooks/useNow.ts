import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

function subscribe(notify: () => void) {
  const timer = setInterval(notify, 15_000);
  return () => clearInterval(timer);
}

/** The current time, refreshed every minute. Zero on the server. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => Math.ceil(Date.now() / MINUTE) * MINUTE, () => 0);
}
