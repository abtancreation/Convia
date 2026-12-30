import type { Plan } from "@/lib/plans";
import { api } from "./api";

export type PlanInfo = { plan: Plan; until?: string; /** How many events are running now. */ events: number; /** Only after coming back from paying. */ paid?: boolean };
const path = "workspace/plan";
export const readPlan = (reference?: string) => api<PlanInfo>(reference ? `${path}?reference=${encodeURIComponent(reference)}` : path);
/** Opens a payment for 30 days of Pro. */
export const buyPro = () => api<{ url: string }>(path, "POST", {});
