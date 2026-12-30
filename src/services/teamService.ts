import type { Role } from "@/lib/access";
import type { Team } from "@/types";
import { api } from "./api";

type Access = { team: string; role: Role; events: string[] | null };
const path = "workspace/team";
export const readTeam = (team?: string) => api<Team>(team ? `${path}?team=${team}` : path);
export const inviteToTeam = (invite: Access & { email: string }) => api<{ link: string; emailed: boolean }>(path, "POST", invite);
export const changeMember = (member: Access & { id: string }) => api(path, "PATCH", member);
export const removeFromTeam = (who: { team: string; id?: string; invite?: string }) => api(path, "DELETE", who);
export const readInvite = (key: string) => api<{ team: string; email: string; role: Role }>(`${path}/join`, "POST", { key, accept: false });
export const acceptInvite = (key: string) => api(`${path}/join`, "POST", { key, accept: true });

/** Remembers an invite while someone logs in or signs up for it. Only in this browser tab. */
const WAITING = "convia-join";
export const keepInvite = (key: string) => sessionStorage.setItem(WAITING, key);
export function takeInvite(): string | null {
  const key = sessionStorage.getItem(WAITING);
  sessionStorage.removeItem(WAITING);
  return key;
}
