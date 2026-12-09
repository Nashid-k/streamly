import { describe, expect, it } from "vitest";

import { decl, readSrc, rules } from "../helpers/css";

/* ── tvOS global stage ─────────────────────────────────────────────────────
   The tvOS surfaces are an edge-to-edge 100vw x 100vh stage: the document
   itself never scrolls, and every layer is positioned against that stage.
   These assertions protect the reset and the full-bleed contract that every
   screen and the player depend on. */

const GLOBAL = readSrc("tvos/styles/global.css");
const body = (selector) => rules(GLOBAL, selector).find((candidate) => !candidate.atRule)?.body;
const value = (selector, property) => decl(body(selector), property);

describe("tvOS global stage contract", () => {
  it("resets box sizing and default spacing for every element", () => {
    const reset = body("*");
    expect(decl(reset, "box-sizing")).toBe("border-box");
    expect(decl(reset, "margin")).toBe("0");
    expect(decl(reset, "padding")).toBe("0");
    expect(value("*::before", "box-sizing")).toBe("border-box");
    expect(value("*::after", "box-sizing")).toBe("border-box");
  });

  it("makes the document itself the fixed stage", () => {
    for (const selector of ["html", "body", "#root"]) {
      expect(value(selector, "width")).toBe("100vw");
      expect(value(selector, "height")).toBe("100vh");
      expect(value(selector, "overflow")).toBe("hidden");
    }

    expect(value("body", "background-color")).toBe("#050507");
    expect(value("body", "color")).toBe("var(--tvos-text-primary)");
    expect(value("body", "font-family")).toBe("var(--tvos-font-text)");
    expect(value("body", "-webkit-font-smoothing")).toBe("antialiased");
    expect(value("body", "-moz-osx-font-smoothing")).toBe("grayscale");
  });

  it("lays the personal home rails out as horizontal flex tracks", () => {
    // Continue Watching has no inline display:flex (unlike the provider rails),
    // so a block track collapsed every card to 0px wide.
    expect(value(".tvos-home-screen .tvos-home-rail-track", "display")).toBe("flex");
    expect(value(".tvos-home-screen .tvos-home-rail-track", "overflow-x")).toBe("auto");
  });

  it("gives the history route its own scrollable full-height surface", () => {
    // The stage is auto-height outside the player, so a percentage height
    // resolves to auto and the page cannot scroll inside the clipped root.
    expect(value(".content-page--library", "height")).toBe("100dvh");
    expect(value(".content-page--library", "overflow-y")).toBe("auto");
  });

  it("keeps the history ambient layer out of the page flow", () => {
    // Its fixed/inset utilities come from Tailwind, which this app does not
    // load; without the local rule it becomes an 805px spacer above the header.
    expect(value(".content-page--library .ambient-sky", "position")).toBe("fixed");
    expect(value(".content-page--library .ambient-sky", "inset")).toBe("0");
  });

  it("keeps pointer affordance on every focusable control", () => {
    expect(value(".tv-focusable", "cursor")).toBe("pointer");
    expect(value("button", "cursor")).toBe("pointer");
  });

  it("lays the viewport and stage over the full display", () => {
    for (const selector of [".tvos-viewport", ".tvos-stage"]) {
      expect(value(selector, "width")).toBe("100vw");
      expect(value(selector, "height")).toBe("100vh");
      expect(value(selector, "overflow")).toBe("hidden");
    }

    expect(value(".tvos-viewport", "position")).toBe("fixed");
    expect(value(".tvos-viewport", "inset")).toBe("0");
    expect(value(".tvos-stage", "position")).toBe("relative");
  });

  it("paints the home backdrop from three layered gradients without input", () => {
    const backdrop = body(".tvos-home-backdrop");
    const background = decl(backdrop, "background");

    expect(background.match(/radial-gradient/g)).toHaveLength(2);
    expect(background).toContain("linear-gradient(180deg");
    expect(background).toContain("#10141e");
    expect(background).toContain("#07080c");
    expect(decl(backdrop, "pointer-events")).toBe("none");
    expect(decl(backdrop, "position")).toBe("absolute");
  });

  it("hides rail scrollbars across engines", () => {
    expect(value(".no-scrollbar", "scrollbar-width")).toBe("none");
    expect(value(".no-scrollbar", "-ms-overflow-style")).toBe("none");
    expect(value(".no-scrollbar::-webkit-scrollbar", "display")).toBe("none");
  });
});
