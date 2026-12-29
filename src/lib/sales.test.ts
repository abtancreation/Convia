import { describe, expect, it } from "vitest";
import { getSaleState, maxQuantity, orderTotal } from "./sales";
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
  it("totals and formats naira", () => {
    expect(formatNaira(orderTotal(event.tiers[0], 2))).toBe("₦100,000");
    expect(formatNaira(0)).toBe("Free");
  });
});
