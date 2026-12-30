import { describe, expect, it } from "vitest";
import { curtainFor } from "./curtain";

const at = (path: string) => `https://convia.test${path}`;

describe("page transition", () => {
  it("plays in full between public pages", () => {
    expect(curtainFor(at("/"), at("/pricing"))).toBe(1);
    expect(curtainFor(at("/events/a"), at("/workspace"))).toBe(1);
  });
  it("is quicker inside the workspace", () => {
    expect(curtainFor(at("/workspace"), at("/workspace/a/tickets"))).toBe(0.5);
  });
  it("stays away from steps, tabs, anchors and other sites", () => {
    expect(curtainFor(at("/create?step=about"), at("/create?step=when"))).toBe(0);
    expect(curtainFor(at("/pricing"), at("/pricing#faq"))).toBe(0);
    expect(curtainFor(at("/"), "https://instagram.com/")).toBe(0);
  });
});
