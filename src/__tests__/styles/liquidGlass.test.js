import { describe, expect, it } from "vitest";

import { decl, parseRules, readSrc, rule } from "../helpers/css";

/* ── tvOS Liquid Glass ─────────────────────────────────────────────────────
   The material file states its own rule: glass belongs to navigation, system
   overlays and focused controls, never to ordinary content tiles. These tests
   pin that selectivity alongside the specular rim, the focused white state and
   the Safari (-webkit-) twins that make the material render at all. */

const GLASS = readSrc("tvos/styles/liquid-glass.css");
const body = (selector) => rule(GLASS, selector).body;
const value = (selector, property) => decl(body(selector), property);

describe("tvOS liquid glass contract", () => {
  it("builds system overlays from the heavy blur token and a specular rim", () => {
    expect(value(".liquid-glass-surface", "backdrop-filter")).toBe(
      "var(--tvos-glass-blur-heavy)",
    );
    expect(value(".liquid-glass-surface", "-webkit-backdrop-filter")).toBe(
      "var(--tvos-glass-blur-heavy)",
    );
    expect(value(".liquid-glass-surface", "border")).toBe(
      "1px solid var(--tvos-glass-border)",
    );
    expect(value(".liquid-glass-surface", "box-shadow")).toBe(
      "var(--tvos-glass-inner-glow), var(--tvos-shadow-overlay)",
    );

    const rim = body(".liquid-glass-surface::before");
    expect(decl(rim, "inset")).toBe("0");
    expect(decl(rim, "padding")).toBe("1px");
    expect(decl(rim, "mask-composite")).toBe("exclude");
    expect(decl(rim, "-webkit-mask-composite")).toBe("xor");
  });

  it("turns a focused pill white and lifts it by the pill scale", () => {
    expect(value(".liquid-glass-pill", "border-radius")).toBe("999px");
    expect(value(".liquid-glass-pill", "backdrop-filter")).toBe("var(--tvos-glass-blur)");

    const focused = '.liquid-glass-pill[data-focus-state="focused"]';
    expect(value(focused, "background")).toBe("rgba(255, 255, 255, 0.94)");
    expect(value(focused, "color")).toBe("var(--tvos-text-dark)");
    expect(value(focused, "transform")).toBe(
      "scale(var(--tvos-focus-scale-pill)) translateZ(0)",
    );

    const pressed = '.liquid-glass-pill[data-focus-state="pressed"]';
    expect(value(pressed, "transform")).toBe("scale(1.01) translateZ(0)");
    expect(value(pressed, "transition-duration")).toBe("90ms");
  });

  it("marks the selected nav tab and keeps hover/focus distinguishable", () => {
    const selected = ".liquid-glass-nav-tab[data-selected=\"true\"]";
    expect(value(selected, "background")).toBe("rgba(255, 255, 255, 0.95)");
    expect(value(selected, "color")).toBe("var(--tvos-text-dark)");

    const focused =
      '.liquid-glass-nav-tab[data-focus-state="focused"]:not([data-selected="true"])';
    expect(value(focused, "background")).toBe("rgba(255, 255, 255, 0.22)");
    expect(value(focused, "transform")).toBe("scale(1.03) translateZ(0)");

    const selectedFocused =
      '.liquid-glass-nav-tab[data-selected="true"][data-focus-state="focused"]';
    expect(value(selectedFocused, "background")).toBe("#ffffff");
    expect(value(selectedFocused, "transform")).toBe("scale(1.04) translateZ(0)");

    expect(
      value('.liquid-glass-nav-tab[data-focus-state="pressed"]', "transform"),
    ).toBe("scale(0.98) translateZ(0)");
  });

  it("floats the sidebar as a 30px rounded glass column", () => {
    expect(value(".liquid-glass-sidebar", "border-radius")).toBe("30px");
    expect(value(".liquid-glass-sidebar", "backdrop-filter")).toBe("var(--tvos-glass-blur)");
    expect(value(".liquid-glass-sidebar", "background")).toContain("180deg");
  });

  it("keeps ordinary system tiles matte (glass is for chrome only)", () => {
    expect(value(".system-material-tile", "backdrop-filter")).toBeUndefined();
    expect(value(".liquid-glass-nav-tab", "backdrop-filter")).toBeUndefined();

    const focused = '.system-material-tile[data-focus-state="focused"]';
    expect(value(focused, "background")).toBe("rgba(255, 255, 255, 0.94)");
    expect(value(focused, "transform")).toBe("scale(1.025) translateZ(0)");

    const selected = '.system-material-tile[data-focus-state="selected"]';
    expect(value(selected, "background")).toBe("rgba(255, 255, 255, 0.2)");
  });

  it("adapts the control-centre icon well to focused white tiles", () => {
    expect(value('.cc-icon-well[data-active="true"]', "background")).toBe(
      "var(--tvos-accent-blue)",
    );
    const focusedWell =
      '.system-material-tile[data-focus-state="focused"] .cc-icon-well:not([data-active="true"])';
    expect(value(focusedWell, "color")).toBe("var(--tvos-text-dark)");
  });

  it("magnifies the focused profile avatar with a 2.5px white ring", () => {
    const focused = '.cc-avatar-chip[data-focus-state="focused"]';
    expect(value(focused, "transform")).toBe("scale(1.16) translateZ(0)");
    expect(value(focused, "box-shadow")).toContain("0 0 0 2.5px #ffffff");
  });

  it("gives the clock its own refractive surface and specular rim", () => {
    expect(value(".liquid-glass-clock", "backdrop-filter")).toBe(
      "blur(36px) saturate(1.8)",
    );
    expect(value(".liquid-glass-clock", "border")).toBe(
      "1px solid rgba(255, 255, 255, 0.28)",
    );
    expect(value(".liquid-glass-clock::before", "mask-composite")).toBe("exclude");
  });

  it("ships the -webkit- twin wherever backdrop-filter appears", () => {
    const withBlur = parseRules(GLASS).filter((rule) => decl(rule.body, "backdrop-filter"));
    expect(withBlur.length).toBeGreaterThan(3);

    const missing = withBlur
      .filter((rule) => !decl(rule.body, "-webkit-backdrop-filter"))
      .map((rule) => rule.selector);
    expect(missing, `no -webkit-backdrop-filter for: ${missing.join(", ")}`).toEqual([]);
  });

  it("never paints an opaque material over the content behind it", () => {
    // A solid fill would defeat the blur; these are gradients or translucent
    // white washes only.
    const glass = [
      ".liquid-glass-surface",
      ".liquid-glass-pill",
      ".liquid-glass-sidebar",
      ".liquid-glass-clock",
    ];
    for (const selector of glass) {
      const background = value(selector, "background");
      expect(background, selector).toMatch(/gradient|rgba\(/);
      expect(background, selector).not.toMatch(/\s#000\b/);
    }
  });
});
