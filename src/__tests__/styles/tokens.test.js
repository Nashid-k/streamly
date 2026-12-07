import { describe, expect, it } from "vitest";

import {
  allVars,
  readSrc,
  referencedVars,
  rule,
  styles,
  varDeclarations,
} from "../helpers/css";

/* ── tvOS design tokens ────────────────────────────────────────────────────
   tokens.css is the single source of every value the tvOS surfaces share.
   A missing token does not throw: the browser silently drops the declaration
   and the surface falls back to an unstyled default, which is why the first
   guard here is "everything referenced is actually defined". */

const TOKENS = readSrc("tvos/styles/tokens.css");
const TOKEN_VARS = allVars(TOKENS);
const SHEETS = styles(
  "animations.css",
  "focus.css",
  "liquid-glass.css",
  "global.css",
  "appletv-player.css",
  "skeletons.css",
  "details.css",
);

const alphaOf = (value) => {
  const match = /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(value || "");
  return match ? Number(match[1]) : NaN;
};
const pxOfFirst = (value) => Number(/([\d.]+)px/.exec(value || "")?.[1]);
const maxPx = (value) => Math.max(...(String(value).match(/[\d.]+px/g) || []).map(parseFloat));

describe("tvOS token contract", () => {
  it("defines every --tvos-* variable the stylesheets reference", () => {
    const referenced = [...referencedVars(SHEETS)].filter((name) => name.startsWith("--tvos-"));
    const missing = referenced.filter((name) => !(name in TOKEN_VARS));

    expect(referenced.length).toBeGreaterThan(20);
    expect(missing, `undefined tokens: ${missing.join(", ")}`).toEqual([]);
  });

  it("defines every token it composes and never redefines one", () => {
    const referenced = [...referencedVars(TOKENS)];
    expect(referenced.filter((name) => !(name in TOKEN_VARS))).toEqual([]);

    const counts = varDeclarations(TOKENS).reduce((map, { name }) => {
      map[name] = (map[name] || 0) + 1;
      return map;
    }, {});
    // The larger-text switch is the one intentional pair: true/false branches.
    const duplicates = Object.entries(counts)
      .filter(([name, count]) => count > 1 && name !== "--tvos-text-scale")
      .map(([name]) => name);

    expect(duplicates).toEqual([]);
  });

  it("keeps the safe areas inside clamps that scale from 720p to 4K", () => {
    for (const name of ["--tvos-safe-horizontal", "--tvos-safe-vertical"]) {
      const match = /^clamp\(\s*([\d.]+)px\s*,\s*([\d.]+)(vw|vh)\s*,\s*([\d.]+)px\s*\)$/.exec(
        TOKEN_VARS[name],
      );
      expect(match, `${name} should be a px/vw|vh clamp`).toBeTruthy();
      expect(Number(match[1])).toBeLessThan(Number(match[4]));
      expect(Number(match[2])).toBeGreaterThan(0);
    }
  });

  it("derives the six-column icon grid from the safe area and five gaps", () => {
    const width = TOKEN_VARS["--tvos-icon-width"];
    expect(width).toContain("2 * var(--tvos-safe-horizontal)");
    expect(width).toContain("5 * var(--tvos-icon-gap)");
    expect(width).toContain("/ 6");

    // 400x240 @1x is 5:3, so the height is 0.6 of the width.
    expect(TOKEN_VARS["--tvos-icon-height"]).toContain("var(--tvos-icon-width)");
    expect(TOKEN_VARS["--tvos-icon-height"]).toContain("0.6");
  });

  it("keeps the text hierarchy in descending contrast", () => {
    const primary = alphaOf(TOKEN_VARS["--tvos-text-primary"]);
    const secondary = alphaOf(TOKEN_VARS["--tvos-text-secondary"]);
    const tertiary = alphaOf(TOKEN_VARS["--tvos-text-tertiary"]);

    expect(primary).toBeGreaterThan(secondary);
    expect(secondary).toBeGreaterThan(tertiary);
    expect(tertiary).toBeGreaterThan(0.3);
    expect(alphaOf(TOKEN_VARS["--tvos-text-dark"])).toBeGreaterThan(0.9);
  });

  it("ships valid system accent hex values", () => {
    for (const name of [
      "--tvos-accent-blue",
      "--tvos-accent-pink",
      "--tvos-accent-purple",
      "--tvos-accent-green",
      "--tvos-accent-orange",
    ]) {
      expect(TOKEN_VARS[name]).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("orders focus lift icon > pill > card, all above rest and under 10%", () => {
    const icon = Number(TOKEN_VARS["--tvos-focus-scale-icon"]);
    const card = Number(TOKEN_VARS["--tvos-focus-scale-card"]);
    const pill = Number(TOKEN_VARS["--tvos-focus-scale-pill"]);

    expect(card).toBeGreaterThan(1);
    expect(pill).toBeGreaterThan(card);
    expect(icon).toBeGreaterThan(pill);
    expect(icon).toBeLessThanOrEqual(1.1);
  });

  it("uses real spring curves (x control points inside [0,1])", () => {
    for (const name of ["--tvos-spring-focus", "--tvos-spring-open", "--tvos-spring-close"]) {
      const match = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/.exec(
        TOKEN_VARS[name],
      );
      expect(match, name).toBeTruthy();
      const [x1, , x2] = match.slice(1).map(Number);
      expect(x1).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(1);
      expect(x2).toBeGreaterThanOrEqual(0);
      expect(x2).toBeLessThanOrEqual(1);
    }
  });

  it("orders motion: parallax < focus < overlay", () => {
    const ms = (value) => Number(/([\d.]+)ms/.exec(value || "")?.[1]);
    const parallax = ms(TOKEN_VARS["--tvos-transition-parallax"]);
    const focus = ms(TOKEN_VARS["--tvos-transition-focus"]);
    const overlay = ms(TOKEN_VARS["--tvos-transition-overlay"]);

    expect(parallax).toBeGreaterThan(0);
    expect(focus).toBeGreaterThan(parallax);
    expect(overlay).toBeGreaterThan(focus);
  });

  it("keeps heavy glass heavier than standard glass", () => {
    const standard = TOKEN_VARS["--tvos-glass-blur"];
    const heavy = TOKEN_VARS["--tvos-glass-blur-heavy"];
    expect(pxOfFirst(standard)).toBeGreaterThan(0);
    expect(pxOfFirst(heavy)).toBeGreaterThan(pxOfFirst(standard));

    const saturate = (value) => Number(/saturate\(([\d.]+)%?\)/.exec(value)?.[1]);
    expect(saturate(heavy)).toBeGreaterThan(saturate(standard));
  });

  it("raises elevation from resting to focused to overlay", () => {
    const resting = maxPx(TOKEN_VARS["--tvos-shadow-resting"]);
    const focused = maxPx(TOKEN_VARS["--tvos-shadow-focused"]);
    const overlay = maxPx(TOKEN_VARS["--tvos-shadow-overlay"]);

    expect(focused).toBeGreaterThan(resting);
    expect(overlay).toBeGreaterThan(focused);
  });

  it("scales text only through the larger-text switch", () => {
    expect(
      Number(rule(TOKENS, '[data-larger-text="true"]').body.match(/--tvos-text-scale:\s*([\d.]+)/)[1]),
    ).toBeGreaterThan(1);
    expect(
      Number(rule(TOKENS, '[data-larger-text="false"]').body.match(/--tvos-text-scale:\s*([\d.]+)/)[1]),
    ).toBe(1);
  });
});
