import { describe, expect, it } from "vitest";
import { backdrop, brightness } from "./glow";

describe("glows", () => {
  it("matches the known brightness at the centre of a blurred circle", () => {
    expect(brightness(0, 498, 450)).toBeCloseTo(1 - Math.exp(-(498 ** 2) / (2 * 450 ** 2)), 3);
  });
  it("is full strength when nothing is blurred away, and fades outwards", () => {
    expect(brightness(0, 1000, 50)).toBeCloseTo(1, 2);
    expect(brightness(1000, 1000, 50)).toBeCloseTo(0.5, 1);
    expect(brightness(900, 498, 450)).toBeLessThan(brightness(400, 498, 450));
  });
  it("puts the front layer first, as CSS expects", () => {
    const css = backdrop([{ colour: "#ff0000", x: 0, y: 0, size: 100, blur: 100, opacity: 1 }, { top: 100, bottom: 200, blur: 20 }]);
    expect(css.indexOf("linear")).toBeLessThan(css.indexOf("radial"));
  });
});
