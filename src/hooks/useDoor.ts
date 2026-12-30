import { useCallback, useEffect, useRef, useState } from "react";
import { catchUp, judge, look, nextBatch, openDoor, pack, unpack, updateGuests, type Door, type GuestList, type Verdict } from "@/lib/door";

type Saved = { /** The link's code, so opening the same link again keeps the same phone. */ link: string; token: string; title: string; door?: string; listAt?: string };
type Answer = Parameters<typeof catchUp>[1] & { counts: { inside: number; expected: number } };
type State = { status: "opening" | "ready" } | { status: "stopped"; text: string };

const EVERY = 2_500;
/** New sales and refunds reach the phone this often. A ticket it doesn't know is looked up straight away. */
const LIST_EVERY = 30_000;

type View = { title: string; entry: string; waiting: number; recent: { id: string; name: string; at: string }[]; nameOf: (ticket: string) => string };
function viewOf(door: Door, title: string): View {
  const nameOf = (ticket: string) => door.guests.get(ticket)?.holder ?? "A guest";
  const recent = [...door.inside].filter(([, place]) => place.where === door.entry.name).sort(([, a], [, b]) => b.at.localeCompare(a.at)).slice(0, 8).map(([id, { at }]) => ({ id, name: nameOf(id), at }));
  return { title, entry: door.entry.name, waiting: door.waiting.length, recent, nameOf };
}

class Refused extends Error {}

async function ask<T>(path: string, token: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/door/${path}`, {
    method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { "Content-Type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const answer = await response.json();
  if (response.status === 401 || response.status === 410) throw new Refused(answer.error);
  if (!response.ok) throw new Error(answer.error);
  return answer;
}

/** Keeps this page and its files on the phone, so the scanner still opens where there is no internet. */
async function keepPage() {
  if (!("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("/scan-worker.js", { scope: "/scan/" });
  await import("jsqr");
  const files = performance.getEntriesByType("resource").map(({ name }) => new URL(name)).filter(({ origin, pathname }) => origin === location.origin && !pathname.startsWith("/api/"));
  const cache = await caches.open("convia-door");
  const page = location.origin + location.pathname;
  const wanted = new Set([page, ...files.map(({ href }) => href)]);
  await Promise.all([...wanted].map((url) => cache.add(url)));
  // Files from an older version of the site. We only get here once all the new ones are saved.
  for (const request of await cache.keys()) if (!wanted.has(request.url)) await cache.delete(request);
}

/**
 * Turns this phone into a scanner for one entry point. It answers from its own guest list, so a scan
 * never waits for the internet, and talks to the backend every few seconds.
 */
export function useDoor(slug: string) {
  const [state, setState] = useState<State>({ status: "opening" });
  const [online, setOnline] = useState(true);
  const [counts, setCounts] = useState<Answer["counts"] | null>(null);
  /** People this phone let in who were already inside somewhere else. */
  const [clashes, setClashes] = useState<{ ticket: string; where: string; at: string }[]>([]);
  /** What the page shows. The door itself is changed in place, thousands of guests at a time. */
  const [view, setView] = useState<View | null>(null);
  const saved = useRef<Saved | null>(null);
  const door = useRef<Door | null>(null);
  const sending = useRef<Promise<void> | null>(null);
  const key = `convia-door:${slug}`;

  const keep = useCallback(() => {
    if (!saved.current || !door.current) return;
    saved.current.door = pack(door.current);
    try {
      localStorage.setItem(key, JSON.stringify(saved.current));
    } catch {
      // A full phone still scans; it only can't be closed before it has sent everything.
    }
    setView(viewOf(door.current, saved.current.title));
  }, [key]);

  const stop = useCallback((text: string) => {
    localStorage.removeItem(key);
    saved.current = null;
    setState({ status: "stopped", text });
  }, [key]);

  /** Fetches the guest list, or only what changed in it. */
  const readList = useCallback(async () => {
    const mine = saved.current!;
    const list = await ask<GuestList & { event: { title: string } }>(`guests${door.current && mine.listAt ? `?since=${encodeURIComponent(mine.listAt)}` : ""}`, mine.token);
    if (door.current) updateGuests(door.current, list);
    else door.current = openDoor(list);
    Object.assign(mine, { title: list.event.title, listAt: list.at });
  }, []);

  /** Sends what is waiting and hears the news. Only one at a time. */
  const send = useCallback(() => {
    sending.current ??= (async () => {
      try {
        const mine = saved.current;
        if (!mine || !door.current) return;
        const stale = !mine.listAt || Date.now() - Date.parse(mine.listAt) > LIST_EVERY;
        if (stale) await readList();
        const answer = await ask<Answer>("sync", mine.token, nextBatch(door.current));
        const late = catchUp(door.current, answer);
        if (late.length) setClashes((before) => [...late, ...before].slice(0, 5));
        setCounts(answer.counts);
        setOnline(true);
        // Writing thousands of guests to the phone is only worth it when something changed.
        if (stale || answer.results.length || answer.inside.length || answer.out?.length) keep();
      } catch (error) {
        if (error instanceof Refused) stop(error.message);
        else setOnline(false);
      } finally {
        sending.current = null;
      }
    })();
    return sending.current;
  }, [keep, readList, stop]);

  useEffect(() => {
    let active = true;
    let timer = 0;
    async function open() {
      const link = location.hash.slice(1);
      try {
        saved.current = JSON.parse(localStorage.getItem(key) ?? "null");
      } catch {
        saved.current = null;
      }
      if (link && link !== saved.current?.link) {
        // A new link means a new door. The old one's scans were sent as they were made.
        const { token } = await ask<{ token: string }>("pair", "", { code: link });
        saved.current = { link, token, title: "" };
        door.current = null;
        localStorage.setItem(key, JSON.stringify(saved.current));
      }
      if (!saved.current) throw new Refused("Open the link the organizer sent you, or ask for a new one.");
      if (saved.current.door) door.current = unpack(saved.current.door);
      else await readList();
      if (!active) return;
      keep();
      setState({ status: "ready" });
      void keepPage().catch(() => undefined);
      const round = async () => {
        await send();
        if (active && saved.current) timer = window.setTimeout(round, EVERY);
      };
      void round();
    }
    // Waiting a moment means a page that is mounted twice in a row only uses the link once.
    timer = window.setTimeout(() => open().catch((error) => {
      if (!active) return;
      setState({ status: "stopped", text: error instanceof Refused ? error.message : "We couldn’t load the guest list. Check your internet, then open this page again." });
    }), 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, keep, readList, send]);

  const check = useCallback(async (code: string, typed: boolean): Promise<Verdict> => {
    const verdict = await look(door.current!, code, typed);
    if (verdict.answer !== "not_found" || !code.trim().toUpperCase().startsWith("CNV-")) return verdict;
    // It may have been bought a minute ago at the gate.
    try {
      await readList();
      return look(door.current!, code, typed);
    } catch {
      return verdict;
    }
  }, [readList]);

  /** Lets someone in, and gives the backend a moment to say another door was first. */
  const letIn = useCallback(async (code: string, typed: boolean): Promise<Verdict> => {
    const verdict = await judge(door.current!, code, { typed, offline: !online });
    keep();
    if (online && verdict.answer === "admitted") {
      const wait = new Promise<void>((done) => setTimeout(done, 1_500));
      await Promise.race([(async () => { await sending.current; await send(); })(), wait]);
    }
    const place = door.current!.inside.get(verdict.ticket);
    if (verdict.answer !== "admitted" || place?.where === door.current!.entry.name) return { ...verdict, since: verdict.since ?? place?.at };
    // The answer shows it, so the list of clashes doesn't have to.
    setClashes((before) => before.filter((clash) => clash.ticket !== verdict.ticket));
    return { ...verdict, answer: "already_in", since: place?.at, where: place?.where };
  }, [keep, online, send]);

  return { state, view, online, counts, clashes, forget: () => setClashes([]), check, letIn };
}
