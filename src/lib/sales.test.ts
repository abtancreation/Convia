import { describe, expect, it } from "vitest";
import { getSaleState, maxQuantity, orderLines, startingPrice } from "./sales";
import { formatNaira } from "./money";
import type { ConviaEvent } from "../types";

const event: ConviaEvent = {
  slug: "x",
  theme: "yellow",
  title: "X",
  subtitle: "",
  description: "",
  venue: "Lagos",
  city: "Lagos",
  categories: ["Music"],
  organizer: { name: "Y", avatar: "" },
  startsAt: "2027-08-22T18:00:00+01:00",
  salesEndAt: "2027-08-21T23:59:00+01:00",
  tiers: [{ id: "r", name: "Regular", price: 50000, remaining: 3 }],
};

describe("sales rules", () => {
  it("is open before sales end and ended after", () => {
    expect(getSaleState(event, new Date("2027-08-01"))).toBe("open");
    expect(getSaleState(event, new Date("2027-08-22"))).toBe("ended");
  });
  it("is sold out when no tier has tickets left", () => {
    const soldOut = { ...event, tiers: [{ ...event.tiers[0], remaining: 0 }] };
    expect(getSaleState(soldOut, new Date("2027-08-01"))).toBe("sold_out");
  });
  it("caps quantity by stock, and free tickets at one", () => {
    expect(maxQuantity(event.tiers[0])).toBe(3);
    expect(maxQuantity({ ...event.tiers[0], price: 0 })).toBe(1);
  });
  it("adds 6% and ₦100 for each ticket", () => {
    expect(orderLines(event.tiers[0], 2)).toEqual({ subtotal: 100000, discount: 0, fees: 6200, total: 106200 });
  });
  it("takes a coupon off before fees", () => {
    expect(orderLines(event.tiers[0], 1, { code: "A", percentOff: 10 })).toEqual({ subtotal: 50000, discount: 5000, fees: 2800, total: 47800 });
  });
  it("charges nothing for free tickets", () => {
    expect(orderLines({ ...event.tiers[0], price: 0 }, 1).total).toBe(0);
    expect(orderLines(event.tiers[0], 2, { code: "ALL", percentOff: 100 }).total).toBe(0);
  });
  it("starts from the cheapest ticket still on sale", () => {
    const vip = { id: "v", name: "VIP", price: 150000, remaining: 2 };
    expect(startingPrice({ ...event, tiers: [{ ...event.tiers[0], remaining: 0 }, vip] })).toBe(150000);
  });
  it("formats naira", () => {
    expect(formatNaira(100000)).toBe("₦100,000");
    expect(formatNaira(0)).toBe("Free");
  });
});
