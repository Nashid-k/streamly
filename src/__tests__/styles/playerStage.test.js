import { describe, expect, it } from "vitest";

import { decl, parseRules, readSrc, rules } from "../helpers/css";

/* ── Apple TV player stage ─────────────────────────────────────────────────
   The video must fill the stage without being resampled by a transform, and
   the ambient canvases must sit above the video element's opaque letterbox
   surface but use a centre cutout so the picture itself remains untouched. */

const PLAYER = readSrc("tvos/styles/appletv-player.css");
const body = (selector) => baseRule(selector).body;
const value = (selector, property) => decl(body(selector), property);
const baseRule = (selector) => rules(PLAYER, selector).find((rule) => !rule.atRule);

describe("Apple TV player stage contract", () => {
  it("covers the viewport as the topmost fixed surface", () => {
    const root = body(".np-root");
    expect(decl(root, "position")).toBe("fixed");
    expect(decl(root, "inset")).toBe("0");
    expect(decl(root, "width")).toBe("100vw");
    expect(decl(root, "height")).toBe("100vh");
    expect(decl(root, "overflow")).toBe("hidden");
    expect(decl(root, "z-index")).toBe("60");
    expect(decl(root, "background")).toBe("#000000");
  });

  it("centres the stage and clips anything that overflows", () => {
    const stage = body(".np-root .stage");
    expect(decl(stage, "position")).toBe("absolute");
    expect(decl(stage, "inset")).toBe("0");
    expect(decl(stage, "display")).toBe("flex");
    expect(decl(stage, "align-items")).toBe("center");
    expect(decl(stage, "justify-content")).toBe("center");
    expect(decl(stage, "overflow")).toBe("visible");
  });

  it("paints the video at its natural aspect with no resampling transform", () => {
    const video = body(".np-root .stage video");
    expect(decl(video, "position")).toBe("absolute");
    expect(decl(video, "inset")).toBe("0");
    expect(decl(video, "width")).toBe("100%");
    expect(decl(video, "height")).toBe("100%");
    expect(decl(video, "object-fit")).toBe("contain");
    expect(decl(video, "z-index")).toBe("3");

    // The pixelation regression: a transform/scale on the video resamples it.
    expect(decl(video, "transform")).toBeUndefined();
    expect(decl(video, "scale")).toBeUndefined();
    expect(PLAYER).not.toMatch(/image-rendering\s*:/);
    expect(PLAYER).not.toMatch(/\.stage video[^}]*object-fit:\s*cover/);
  });

  it("gives embeds the same box as the native video", () => {
    const iframe = body(".np-root .stage iframe");
    expect(decl(iframe, "position")).toBe("absolute");
    expect(decl(iframe, "inset")).toBe("0");
    expect(decl(iframe, "width")).toBe("100%");
    expect(decl(iframe, "height")).toBe("100%");
    expect(decl(iframe, "z-index")).toBe("3");
    expect(decl(iframe, "border")).toBe("0");
  });

  it("stacks loader, video and ambient bloom in the right order", () => {
    expect(Number(decl(baseRule(".np-root .stage .np-ambient-canvas").body, "z-index"))).toBe(2);
    expect(Number(value(".np-root .stage video", "z-index"))).toBe(3);
    expect(Number(value(".np-root .np-embed-loader", "z-index"))).toBe(4);
    expect(Number(value(".np-root .np-embed-empty", "z-index"))).toBe(4);
    expect(Number(value(".np-root .ui", "z-index"))).toBe(10);
  });

  it("keeps the overlay absolutely filling the player", () => {
    // A later `position: relative` collapsed .ui to zero height and pushed the
    // whole .bot transport deck above the viewport ("no controls on laptop").
    // The overlay must stay absolute, and no later rule may change that.
    expect(decl(baseRule(".np-root .ui").body, "position")).toBe("absolute");
    expect(decl(baseRule(".np-root .ui").body, "inset")).toBe("0");
    for (const uiRule of rules(PLAYER, ".np-root .ui")) {
      const position = decl(uiRule.body, "position");
      if (position) expect(position).toBe("absolute");
    }
  });

  it("keeps the ambient bloom outside the picture and out of pointer events", () => {
    const canvas = baseRule(".np-root .stage .np-ambient-canvas");
    expect(decl(canvas.body, "position")).toBe("absolute");
    expect(decl(canvas.body, "pointer-events")).toBe("none");
    expect(decl(canvas.body, "mix-blend-mode")).toBe("screen");
    expect(decl(canvas.body, "mask-image")).toContain("transparent 52%");
    expect(decl(canvas.body, "-webkit-mask-image")).toContain("transparent 52%");

    const outer = value(".np-root .stage .np-ambient-canvas--outer", "filter");
    const inner = value(".np-root .stage .np-ambient-canvas--inner", "filter");
    expect(outer).toContain("blur(68px)");
    expect(inner).toContain("blur(30px)");
    // The tight halo is denser; the broad bloom is softer.
    expect(Number(value(".np-root .stage .np-ambient-canvas--inner", "opacity"))).toBeGreaterThan(
      Number(value(".np-root .stage .np-ambient-canvas--outer", "opacity")),
    );
  });

  it("freezes the ambient bloom under reduced motion", () => {
    const frozen = rules(PLAYER, ".np-root .stage .np-ambient-canvas").find((rule) =>
      rule.atRule?.includes("prefers-reduced-motion"),
    );
    expect(frozen, "no reduced-motion ambient rule").toBeTruthy();
    expect(decl(frozen.body, "transition")).toBe("none !important");
  });

  it("fades the chrome curtain and blocks input only while a menu is open", () => {
    expect(value(".np-root .dim", "transition")).toBe("opacity 320ms ease");

    const menu = body(".np-root.menu .dim");
    expect(decl(menu, "opacity")).toBe("0.42");
    expect(decl(menu, "pointer-events")).toBe("auto");
  });

  it("draws the seek bar with a left-anchored scale and a percent knob", () => {
    const track = body(".np-root .trk");
    expect(decl(track, "width")).toBe("100%");
    expect(decl(track, "height")).toBe("4px");
    expect(decl(track, "border-radius")).toBe("999px");

    for (const selector of [".np-root .buf", ".np-root .played"]) {
      expect(value(selector, "width"), selector).toBe("100%");
      expect(value(selector, "transform-origin"), selector).toBe("left");
    }

    const knob = body(".np-root .knob");
    expect(decl(knob, "top")).toBe("50%");
    expect(decl(knob, "left")).toBe("calc(var(--p, 0) * 100%)");
    expect(decl(knob, "transform")).toBe("translate(-50%, -50%) scale(0.6)");
    expect(decl(knob, "opacity")).toBe("0");
    expect(decl(knob, "transition")).toContain("220ms var(--tvos-spring-focus)");

    // Hover/drag/press all share one growth target and fade the idle knob in.
    for (const selector of [
      ".np-root .seek:hover .knob",
      ".np-root .seek.drag .knob",
      ".np-root .seek.is-dragging .knob",
      ".np-root .seek.pressed .knob",
    ]) {
      expect(value(selector, "transform"), selector).toBe(
        "translate(-50%, -50%) scale(1)",
      );
    }
  });

  it("clamps the seek preview inside the rail", () => {
    const tip = body(".np-root .tip");
    expect(decl(tip, "translate")).toContain("clamp(76px");
    expect(decl(tip, "translate")).toContain("calc(100% - 76px)");
    expect(decl(tip, "backdrop-filter")).toBe("var(--tvos-glass-blur)");
    expect(decl(tip, "transform")).toBe("translateX(-50%)");

    expect(value(".np-root .tp", "display")).toBe("none");
    expect(value(".np-root .tip.has-th .tp", "display")).toBe("block");
  });

  it("contains no selector that could scale the video element", () => {
    const offenders = parseRules(PLAYER)
      .filter((rule) => /(^|,)\s*\.np-root \.stage video\s*$/.test(rule.selector))
      .filter((rule) => /scale\(|zoom:/.test(rule.body))
      .map((rule) => rule.selector);
    expect(offenders).toEqual([]);
  });
});
