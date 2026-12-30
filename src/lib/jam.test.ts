import { describe, expect, it } from "vitest";
import { jam, lineUp, settled } from "./jam";

const homes = [-1.81, -0.975, 0, 1, 1.956];
const run = (tickets: ReturnType<typeof lineUp>, seconds: number, pointer: (t: number) => { x: number; speed: number } | null) => {
  let closest = 9;
  for (let t = 0; t < seconds; t += 1 / 120) {
    jam(tickets, pointer(t), 1 / 120);
    for (let i = 1; i < tickets.length; i++) closest = Math.min(closest, (tickets[i].x - tickets[i - 1].x) / (homes[i] - homes[i - 1]));
  }
  return closest;
};

describe("tickets jamming", () => {
  it("moves the row the way the pointer goes", () => {
    const tickets = lineUp(homes);
    run(tickets, 0.5, (t) => ({ x: -2 + t * 8, speed: 8 }));
    expect(tickets.every((t) => t.x > t.home)).toBe(true);
    expect(Math.max(...tickets.map((t) => t.x - t.home))).toBeGreaterThan(0.08);
  });
  it("never lets neighbours pass through each other, however wild the pointer", () => {
    const closest = run(lineUp(homes), 6, (t) => ({ x: Math.sin(t * 9) * 2.4, speed: Math.cos(t * 9) * 22 }));
    expect(closest).toBeGreaterThan(0.75);
  });
  it("comes to rest in its own spots when the pointer leaves", () => {
    const tickets = lineUp(homes);
    run(tickets, 1, (t) => ({ x: Math.sin(t * 6) * 2, speed: 12 * Math.cos(t * 6) }));
    run(tickets, 6, () => null);
    expect(settled(tickets)).toBe(true);
  });
});
