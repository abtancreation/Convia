export const plans = ["free", "pro", "business"] as const;
export type Plan = (typeof plans)[number];

/** Naira for 30 days. The same number is on the Pricing page. */
export const PRO_PRICE = 50_000;
export const PLAN_DAYS = 30;

type Limits = {
  /** Published events that haven't ended yet. */
  events: number;
  ticketTypes: number;
  entryPoints: number;
  /** New people who can be invited by email in a day. */
  invites: number;
  discounts: boolean;
  /** Charts, audience and reports. Everyone sees the totals. */
  analytics: boolean;
  team: boolean;
  /** Team members who only see some of the events. */
  teamByEvent: boolean;
  export: boolean;
  questions: boolean;
};
export type Feature = keyof Limits;

/** What each plan includes, following the Pricing page. The backend checks the same list. */
export const limits: Record<Plan, Limits> = {
  free: { events: 1, ticketTypes: 1, entryPoints: 1, invites: 0, discounts: false, analytics: false, team: false, teamByEvent: false, export: false, questions: false },
  pro: { events: 1, ticketTypes: 50, entryPoints: 100, invites: 300, discounts: true, analytics: true, team: true, teamByEvent: false, export: true, questions: true },
  business: { events: Infinity, ticketTypes: 50, entryPoints: 100, invites: 1000, discounts: true, analytics: true, team: true, teamByEvent: true, export: true, questions: true },
};

export const planName: Record<Plan, string> = { free: "Free", pro: "Pro", business: "Business" };

/** What to say when a plan doesn't include something. */
export const upgradeText: Record<Feature, string> = {
  events: "Your plan runs one event at a time. Wait until it has ended, or move to Business to run several.",
  ticketTypes: "The Free plan includes one ticket type. Upgrade to Pro to add more, like VIP or Early Bird.",
  entryPoints: "The Free plan includes one entry point. Upgrade to Pro to check people in at several doors.",
  invites: "Inviting guests by email is part of Pro.",
  discounts: "Discount codes are part of Pro.",
  analytics: "Sales charts, audience insights and reports are part of Pro.",
  team: "Working with a team is part of Pro.",
  teamByEvent: "Giving someone access to only some events is part of Business.",
  export: "Exporting your attendee list is part of Pro.",
  questions: "Asking your own questions at checkout is part of Pro.",
};
/** The first plan that has it. */
export const planWith = (feature: Feature): Plan => (feature === "events" || feature === "teamByEvent" ? "business" : "pro");

/** Whether a plan has room for one more, or includes something at all. */
export const includes = (plan: Plan, feature: Feature, used = 0): boolean => {
  const limit = limits[plan][feature];
  return typeof limit === "boolean" ? limit : used < limit;
};
