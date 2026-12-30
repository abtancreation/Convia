/** What someone was doing when they were asked to sign in. */
export type Next = "" | "publish" | "plan";

export const readNext = ({ next, plan }: { next?: string | null; plan?: string | null }): Next => (next === "publish" ? "publish" : next === "plan" || plan === "pro" ? "plan" : "");
