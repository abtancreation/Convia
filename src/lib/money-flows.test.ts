import { describe, expect, it } from "vitest";
import type { Payout, WorkspaceEvent } from "../types";
import { analyze, axisTicks } from "./analytics";
import { balance, nextPayoutId, payoutStatus, timeLeft, transferFee, withdrawProblem } from "./payouts";

const now = new Date("2027-06-15T12:00:00Z").getTime();
const payout = (id: string, amount: number, status: Payout["status"], requestedAt = "2027-06-15T11:00:00Z") => ({ id, amount, status, requestedAt, fee: 0 }) as Payout;
const guest = (order: string, paid: number, registeredAt: string, city?: string) => ({ order, paid, registeredAt, city });
const work = {
  event: { salesEndAt: "2027-08-01T00:00:00Z" },
  guests: [
    guest("1", 5000, "2027-06-15T08:00:00Z", "Lagos"),
    guest("1", 5000, "2027-06-15T08:00:00Z", "Other"),
    guest("2", 20000, "2027-06-10T08:00:00Z", "Lagos"),
    guest("3", 10000, "2027-06-05T08:00:00Z"),
    guest("4", 10000, "2027-01-02T08:00:00Z", "Abuja"),
  ],
  payouts: [payout("PAY-7", 8000, "paid"), payout("PAY-8", 2000, "pending"), payout("PAY-9", 9000, "failed"), payout("PAY-10", 1000, "cancelled")],
  views: { "2027-06-15": 20, "2027-06-01": 500 },
} as unknown as WorkspaceEvent;

describe("payouts", () => {
  it("only counts money that left or is leaving", () => {
    expect(balance(work, now)).toMatchObject({ sales: 50000, net: 50000, processing: 2000, paidOut: 8000, available: 40000, owed: 0 });
  });
  it("shows what must be paid back when a cancelled event was withdrawn from", () => {
    expect(balance({ ...work, cancelled: { reason: "", at: "" } }, now)).toMatchObject({ refunds: 50000, net: 0, available: 0, owed: 10000 });
  });
  it("settles after a day", () => {
    const pending = work.payouts[1];
    expect(timeLeft(pending, now)).toBe("23 h 0 m");
    expect(payoutStatus(pending, now + 22 * 3_600_000)).toBe("pending");
    expect(payoutStatus(pending, now + 23 * 3_600_000)).toBe("paid");
  });
  it("adds the transfer fee and stamp duty", () => {
    expect([5000, 9999, 10000, 50000, 50001].map(transferFee)).toEqual([10, 25, 75, 75, 100]);
  });
  it("checks amounts and numbers payouts in order", () => {
    expect(withdrawProblem(40000, 40000)).toBeNull();
    expect(withdrawProblem(40001, 40000)).toMatch(/up to ₦40,000/);
    expect(withdrawProblem(0, 40000)).toMatch(/how much/);
    expect(withdrawProblem(500, 40000)).toMatch(/smallest/);
    expect(nextPayoutId([payout("PAY-1024", 1, "paid"), payout("PAY-0998", 1, "paid")])).toBe("PAY-1025");
  });
});

describe("analytics", () => {
  it("compares a week with the one before", () => {
    const week = analyze(work, "7", now);
    expect(week).toMatchObject({ revenue: 30000, sold: 3, orders: 2, revenueChange: 200, visits: 20, conversion: 10 });
    expect(week.points).toHaveLength(7);
    expect(week.points[6]).toEqual({ label: "15 Jun", revenue: 10000, sold: 2 });
    expect(week.cities).toEqual([{ name: "Lagos", revenue: 25000, sold: 2 }, { name: "Other", revenue: 5000, sold: 1 }]);
  });
  it("groups long stretches by month, and adds up", () => {
    const all = analyze(work, "all", now);
    expect(all.points.map((point) => point.sold)).toEqual([1, 0, 0, 0, 0, 4]);
    expect(all.revenueChange).toBeNull();
    expect(all.cities.at(-1)?.name).toBe("Not known");
  });
  it("copes with no sales and no visits", () => {
    const empty = analyze({ ...work, guests: [], views: {} }, "all", now);
    expect(empty).toMatchObject({ revenue: 0, sold: 0, conversion: null });
    expect(empty.points).toHaveLength(1);
  });
  it("picks round axis steps", () => {
    expect(axisTicks(18)).toEqual([0, 5, 10, 15, 20]);
    expect(axisTicks(3, true)).toEqual([0, 1, 2, 3]);
    expect(axisTicks(0)).toEqual([0, 1]);
  });
});
