import { describe, expect, it } from "vitest";
import type { Order, WorkspaceEvent } from "../types";
import { formatCompactNaira } from "./money";
import { fromParts, toParts } from "./dates";
import { checkInRate, organizerDiscount, entryStatus, filterGuests, guestsFromOrder, listOrders, lookUpTicket, noGuestFilters, percent, summarize, ticketStatus, toCsv } from "./workspace";

const now = new Date("2027-06-15T12:00:00Z").getTime();
const ticket = { id: "r", name: "Regular", price: 5000, total: 10, startsAt: "2027-06-01T00:00:00Z", endsAt: "2027-07-01T00:00:00Z", active: true, limit: null, description: "" };
const entry = { id: "main", name: "Main", description: "", ticketIds: [], status: "active" as const, hours: null, openedAt: "2027-06-15T11:00:00Z" };
const work = {
  event: {},
  own: false,
  tickets: [ticket, { ...ticket, id: "v", name: "VIP", price: 20000 }],
  guests: [
    { id: "T-1", order: "CV-1", name: "Ada Obi", email: "ada@example.com", ticketId: "r", registeredAt: "2027-06-15T08:00:00Z", paid: 5000, checkedIn: { at: "2027-06-15T11:05:00Z", entryId: "main" } },
    { id: "T-2", order: "CV-1", name: "Tolu Bello", email: "tolu@example.com", ticketId: "v", registeredAt: "2027-06-15T08:00:00Z", paid: 20000 },
    { id: "T-3", order: "CV-2", name: "Musa Sani", email: "musa@example.com", ticketId: "r", registeredAt: "2027-06-05T08:00:00Z", paid: 5000 },
  ],
  discounts: [],
  entries: [entry],
  activity: [],
} as unknown as WorkspaceEvent;

describe("workspace numbers", () => {
  it("counts from the guest list", () => {
    expect(summarize(work, now)).toMatchObject({ sold: 3, capacity: 20, left: 17, revenue: 30000, checkedIn: 1, waiting: 2, today: 2, weekChange: 100 });
    expect(percent(1, 3)).toBe("33.3%");
    expect(percent(1, 0)).toBe("0%");
  });
  it("keeps past revenue when a price changes", () => {
    const dearer = { ...work, tickets: work.tickets.map((item) => ({ ...item, price: 90000 })) };
    expect(summarize(dearer, now).revenue).toBe(30000);
  });
  it("shows paused and cancelled sales", () => {
    expect(summarize({ ...work, salesPaused: true }, now).rows[0].status).toBe("Paused");
    expect(summarize({ ...work, cancelled: { reason: "", at: "" } }, now).rows[0].status).toBe("Sales ended");
  });
  it("shares a discounted order between its tickets", () => {
    const order = { reference: "S", tierName: "Regular", quantity: 3, subtotal: 15000, discount: 5000, attendees: [{ firstName: "A", lastName: "B", email: "" }], purchasedAt: "" } as unknown as Order;
    expect(guestsFromOrder(order, work.tickets).map((guest) => guest.paid)).toEqual([3334, 3333, 3333]);
  });
  it("groups tickets into orders", () => {
    expect(listOrders(work)).toMatchObject([{ id: "CV-1", buyer: "Ada Obi", ticket: "Regular +1", amount: 25000 }, { id: "CV-2", amount: 5000 }]);
  });
  it("knows a ticket's status", () => {
    expect(ticketStatus(ticket, 3, now)).toBe("Active");
    expect(ticketStatus(ticket, 10, now)).toBe("Sold out");
    expect(ticketStatus({ ...ticket, active: false }, 0, now)).toBe("Inactive");
    expect(ticketStatus(ticket, 0, now + 30 * 86_400_000)).toBe("Sales ended");
    expect(ticketStatus(ticket, 0, now - 30 * 86_400_000)).toBe("Scheduled");
  });
  it("filters guests", () => {
    const find = (next: object) => filterGuests(work.guests, { ...noGuestFilters, ...next }, now).map((guest) => guest.id);
    expect(find({ query: "#cv-1" })).toEqual(["T-1", "T-2"]);
    expect(find({ status: "waiting", ticketId: "r" })).toEqual(["T-3"]);
    expect(find({ period: "today" })).toEqual(["T-1", "T-2"]);
  });
  it("counts check-ins by quarter hour", () => {
    expect(checkInRate(work.guests)).toEqual([{ at: "2027-06-15T11:00:00.000Z", count: 1 }]);
  });
});

describe("discount codes", () => {
  const code = { id: "a", code: "JAN15", ticketId: "r", percentOff: 15, quantity: 2, used: 0, startsAt: "2027-06-01T00:00:00Z", endsAt: "2027-07-01T00:00:00Z" };
  const use = (next: object, ticket = "Regular") => organizerDiscount({ ...work, discounts: [{ ...code, ...next }] }, " jan15 ", ticket, now);
  it("work only on their ticket, while they last", () => {
    expect(use({})).toEqual({ code: "JAN15", percentOff: 15 });
    expect(() => use({}, "VIP")).toThrow(/Regular/);
    expect(() => use({ used: 2 })).toThrow(/used up/);
    expect(() => use({ endsAt: "2027-06-02T00:00:00Z" })).toThrow(/ended/);
    expect(organizerDiscount(work, "nope", "Regular", now)).toBeNull();
  });
});

describe("the door", () => {
  const vipDoor = { ...entry, ticketIds: ["v"] };
  it("lets each ticket in once, at the right entry point", () => {
    expect(lookUpTicket(work, entry, " t-2 ", now)).toMatchObject({ kind: "ready", guest: { id: "T-2" } });
    expect(lookUpTicket(work, entry, "T-1", now).kind).toBe("already");
    expect(lookUpTicket(work, vipDoor, "T-3", now).kind).toBe("wrong");
    expect(lookUpTicket(work, entry, "NOPE", now).kind).toBe("invalid");
  });
  it("lets nobody in once the event is cancelled", () => {
    expect(lookUpTicket({ ...work, cancelled: { reason: "", at: "" } }, entry, "T-2", now)).toEqual({ kind: "cancelled" });
  });
  it("lets nobody in while closed, paused or out of time", () => {
    expect(lookUpTicket(work, { ...entry, status: "paused" }, "T-2", now)).toEqual({ kind: "closed", status: "paused" });
    expect(entryStatus({ ...entry, hours: 2 }, now)).toBe("active");
    expect(entryStatus({ ...entry, hours: 1 }, now)).toBe("closed");
  });
});

describe("export and formats", () => {
  it("writes safe CSV", () => {
    expect(toCsv([['A "b"', "=1+1"]])).toBe('"A ""b""","\'=1+1"');
  });
  it("shortens naira and converts Lagos times", () => {
    expect(formatCompactNaira(85_200_000)).toBe("₦85.2M");
    expect(formatCompactNaira(2_140_000)).toBe("₦2.1M");
    expect(formatCompactNaira(999_960)).toBe("₦1M");
    expect(formatCompactNaira(0)).toBe("₦0");
    expect(toParts("2027-08-21T23:30:00Z")).toEqual({ date: "2027-08-22", time: "00:30" });
    expect(new Date(fromParts("2027-08-22", "00:30")).toISOString()).toBe("2027-08-21T23:30:00.000Z");
  });
});
