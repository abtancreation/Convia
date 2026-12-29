import { describe, expect, it } from "vitest";
import { ticketPath } from "./ticketPath";

const circles = (path: string) => path.split("Z").length - 2; // minus the rectangle and the tail

describe("ticketPath", () => {
  it("matches the scallop count of the designed card", () => {
    // 4 corners, 7 along the top and bottom, 13 down each side
    expect(circles(ticketPath(321.5, 500))).toBe(4 + 7 * 2 + 13 * 2);
  });

  it("adds scallops, without stretching them, when the card widens", () => {
    expect(circles(ticketPath(499, 500))).toBeGreaterThan(circles(ticketPath(321.5, 500)));
    expect(ticketPath(499, 500)).toContain("a17.85 17.85");
  });
});
