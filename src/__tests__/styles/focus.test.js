import { describe, expect, it } from "vitest";

import { decl, parseRules, readSrc, rule, selectorsIn } from "../helpers/css";

/* ── tvOS focus system ─────────────────────────────────────────────────────
   Focus is how a remote user knows where they are. The five states are
   documented at the top of focus.css; these tests keep every state wired, keep
   pressed compression short and consistent, and keep the parallax layers in a
   depth order that reads as one object rather than four floating pictures. */

const FOCUS = readSrc("tvos/styles/focus.css");
const body = (selector) => rule(FOCUS, selector).body;
const value = (selector, property) => decl(body(selector), property);

describe("tvOS focus contract", () => {
  it("removes the browser outline but keeps the element interactive", () => {
    expect(value(".tv-focusable", "outline")).toBe("none");
    expect(value(".tv-focusable", "user-select")).toBe("none");
    expect(value(".tv-focusable", "will-change")).toContain("transform");
  });

  it("builds the icon tile on the design tokens and a 3D stage", () => {
    const tile = body(".tv-app-icon-tile");
    expect(decl(tile, "position")).toBe("relative");
    // The tile tracks its container (fluid 5:3 stage) instead of a fixed token
    // width, with the token still supplying the 5:3 corner radius.
    expect(decl(tile, "width")).toBe("100%");
    expect(decl(tile, "height")).toBe("auto");
    expect(decl(tile, "border-radius")).toBe("var(--tvos-icon-radius)");
    expect(decl(tile, "transform-style")).toBe("preserve-3d");
    expect(decl(tile, "perspective")).toBe("900px");
    expect(decl(tile, "transition")).toContain(
      "transform var(--tvos-transition-focus) var(--tvos-spring-focus)",
    );
  });

  it("tilts the frame from the pointer-derived custom properties", () => {
    const frame = body(".tv-app-icon-frame");
    expect(decl(frame, "transform")).toBe(
      "rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg))",
    );
    expect(decl(frame, "box-shadow")).toBe("var(--tvos-shadow-resting)");
    expect(decl(frame, "transform-origin")).toBeUndefined();
  });

  it("keeps the specular highlight off until the icon is focused", () => {
    expect(value(".tv-app-icon-specular", "opacity")).toBe("0");
    expect(value(".tv-app-icon-specular", "background")).toContain("var(--glare-x, 50%)");
    expect(value(".tv-app-icon-specular", "background")).toContain("var(--glare-y, 28%)");
    expect(
      value('.tv-app-icon-tile[data-focus-state="focused"] .tv-app-icon-specular', "opacity"),
    ).toBe("1");
  });

  it("orders parallax layers background < mid < depth < foreground", () => {
    const z = (selector) => Number(value(selector, "z-index"));
    const factor = (selector) => {
      const transform = value(selector, "transform");
      return Number(/var\(--parallax-[xy], 0px\)\s*\*\s*([\d.]+)/.exec(transform)?.[1]);
    };

    expect(z(".tv-icon-layer--bg")).toBeLessThan(z(".tv-icon-layer--mid"));
    expect(z(".tv-icon-layer--mid")).toBeLessThan(z(".tv-icon-layer--depth"));
    expect(z(".tv-icon-layer--depth")).toBeLessThan(z(".tv-icon-layer--fg"));

    expect(factor(".tv-icon-layer--mid")).toBeLessThan(factor(".tv-icon-layer--depth"));
    expect(factor(".tv-icon-layer--depth")).toBeLessThan(factor(".tv-icon-layer--fg"));
  });

  it("lifts a focused icon by the token scale and pops the foreground", () => {
    const focused = '.tv-app-icon-tile[data-focus-state="focused"]';
    expect(value(focused, "transform")).toBe(
      "scale(var(--tvos-focus-scale-icon)) translateY(-6px) translateZ(0)",
    );
    expect(value(focused, "z-index")).toBe("20");
    expect(value(`${focused} .tv-app-icon-frame`, "box-shadow")).toBe(
      "var(--tvos-shadow-focused)",
    );

    const fg = value(`${focused} .tv-icon-layer--fg`, "transform");
    expect(fg).toContain("1.35");
    expect(fg).toContain("scale(1.035)");
  });

  it("compresses on press for exactly 90ms", () => {
    const pressed = '.tv-app-icon-tile[data-focus-state="pressed"]';
    expect(value(pressed, "transform")).toBe("scale(1.02) translateY(-1px) translateZ(0)");
    expect(value(pressed, "transition-duration")).toBe("90ms");
  });

  it("dims a receded icon without removing it", () => {
    const receded = '.tv-app-icon-tile[data-focus-state="receded"]';
    expect(value(receded, "opacity")).toBe("0.48");
    expect(value(receded, "filter")).toBe("brightness(0.76)");
  });

  it("reveals the app label only while focused or pressed", () => {
    const label = body(".tv-app-icon-label");
    expect(decl(label, "opacity")).toBe("0");
    expect(decl(label, "bottom")).toBe("-28px");
    expect(decl(label, "font-size")).toBe("calc(clamp(12px, 1.35vw, 20px) * var(--tvos-text-scale, 1))");

    for (const state of ["focused", "pressed"]) {
      const shown = `.tv-app-icon-tile[data-focus-state="${state}"] .tv-app-icon-label`;
      expect(value(shown, "opacity")).toBe("1");
      expect(value(shown, "transform")).toBe("translateY(0)");
    }
  });

  it("gives media cards the same scale, shadow and 2.5px focus ring", () => {
    const focused = '.tv-media-card[data-focus-state="focused"]';
    expect(value(focused, "transform")).toBe(
      "scale(var(--tvos-focus-scale-card)) translateZ(0)",
    );
    expect(value(focused, "box-shadow")).toBe("var(--tvos-shadow-focused)");
    expect(value(focused, "z-index")).toBe("15");
    expect(value(`${focused}::after`, "border")).toBe("2.5px solid rgba(255, 255, 255, 0.88)");

    const pressed = '.tv-media-card[data-focus-state="pressed"]';
    expect(value(pressed, "transform")).toBe("scale(1.01) translateZ(0)");
    expect(value(pressed, "transition-duration")).toBe("90ms");
  });

  it("mirrors the card contract on bare poster art", () => {
    const focused = '.tv-focusable[data-focus-state="focused"] .tv-card-art';
    expect(value(focused, "transform")).toBe(
      "scale(var(--tvos-focus-scale-card)) translateZ(0)",
    );
    expect(value(focused, "box-shadow")).toBe("var(--tvos-shadow-focused)");
    expect(value(`${focused}::after`, "border")).toBe("2.5px solid rgba(255, 255, 255, 0.88)");
  });

  it("uses only the documented focus states in this sheet", () => {
    const states = new Set();
    for (const rule of parseRules(FOCUS)) {
      for (const selector of selectorsIn(rule)) {
        for (const match of selector.matchAll(/data-focus-state="([\w-]+)"/g)) {
          states.add(match[1]);
        }
      }
    }
    // `default` is the attribute-free resting state; `selected` belongs to the
    // glass surfaces that can be checked (liquid-glass.css).
    expect([...states].sort()).toEqual(["focused", "pressed", "receded"]);
  });

  it("keeps every pressed state on the same 90ms beat", () => {
    const pressed = parseRules(FOCUS).filter(
      (rule) =>
        rule.selector.includes('data-focus-state="pressed"') &&
        decl(rule.body, "transition-duration") !== undefined,
    );
    expect(pressed.length).toBeGreaterThanOrEqual(3);
    for (const rule of pressed) {
      expect(decl(rule.body, "transition-duration"), rule.selector).toBe("90ms");
    }
  });
});
