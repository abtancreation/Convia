export const roles = ["owner", "admin", "manager", "finance", "door"] as const;
export type Role = (typeof roles)[number];

/** Names and wording as on the For Organizers page. */
export const roleInfo: Record<Role, { name: string; text: string }> = {
  owner: { name: "Owner", text: "Everything, including the team and bank accounts." },
  admin: { name: "Admin", text: "Everything except removing the owner." },
  manager: { name: "Event Manager", text: "Tickets, attendees, check-in and settings. No payouts." },
  finance: { name: "Finance", text: "Sales figures and withdrawals. No contact details." },
  door: { name: "Check-in Staff", text: "The scanner and the list of names. No money or contact details." },
};

/** The parts of an event each role can open. The first one is where they land. The backend holds the same rules. */
export const sectionsFor: Record<Role, string[]> = {
  owner: ["", "tickets", "attendees", "analytics", "payouts", "check-in", "settings"],
  admin: ["", "tickets", "attendees", "analytics", "payouts", "check-in", "settings"],
  manager: ["", "tickets", "attendees", "analytics", "check-in", "settings"],
  finance: ["payouts", "analytics"],
  door: ["check-in", "attendees"],
};
/** Who can change the event itself. */
export const canEdit = (role: Role) => role === "owner" || role === "admin" || role === "manager";
export const isBoss = (role: Role) => role === "owner" || role === "admin";
