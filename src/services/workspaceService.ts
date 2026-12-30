import { sampleWorkspace } from "@/data/workspace";
import { live } from "@/lib/live";
import type { BankAccount, EventChanges, PayoutSchedule, Workspace } from "@/types";
import { api } from "./api";
import { read, write } from "./sampleStorage";

/** Real events come from the backend once it is on. Until then, samples and changes stay in this browser tab. */
const WORKSPACE = "convia-workspace-2";

export async function loadWorkspace(): Promise<Workspace> {
  return live ? api("workspace") : (read<Workspace>(WORKSPACE) ?? sampleWorkspace(Date.now()));
}
export const saveWorkspace = (workspace: Workspace) => !live && write(WORKSPACE, workspace);

const eventPath = (slug: string, since?: string) => `workspace/events/${slug}${since ? `?since=${encodeURIComponent(since)}` : ""}`;
/** Saves one change to an event. Only for real events; samples change in the store alone. */
export const changeEvent = (slug: string, change: { do: string } & Record<string, unknown>, since?: string) => api<EventChanges>(eventPath(slug, since), "POST", change);
/** Sales and check-ins since the page last looked. */
export const eventChanges = (slug: string, since?: string) => api<EventChanges>(eventPath(slug, since));

type Money = { accounts: BankAccount[]; schedule: PayoutSchedule };
const accounts = "workspace/accounts";
export const listBanks = () => api<{ code: string; name: string }[]>(accounts);
/** Asks the bank whose account it is, and emails a code to confirm it with. */
export const startAccount = (number: string, bank: string, replaces?: string, team?: string, pin?: string) => api<{ id: string; name: string }>(accounts, "POST", { number, bank, replaces, team, pin });
export const confirmAccount = (id: string, code: string) => api<Money>(accounts, "PUT", { id, code });
export const removeAccount = (id: string, pin: string) => api<Money>(accounts, "DELETE", { id, pin });
export const saveSchedule = (schedule: PayoutSchedule, team: string | undefined, pin: string) => api<Money>(accounts, "PATCH", { schedule, team, pin });
