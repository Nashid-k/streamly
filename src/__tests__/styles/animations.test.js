import { describe, expect, it } from "vitest";

import {
  allVars,
  decl,
  keyframeStep,
  keyframeSteps,
  parseRules,
  readSrc,
  referencedVars,
  rule,
} from "../helpers/css";

/* ── tvOS motion contract ──────────────────────────────────────────────────
   The opening spring is not decoration: the app grows out of the icon the
   viewer selected, the home layer recedes behind it, and the close is faster
   than the open. Every duration and curve below is part of that promise, so
   they are pinned at the stylesheet level instead of duplicated in JS. */

const ANIM = readSrc("tvos/styles/animations.css");
const TOKENS = allVars(readSrc("tvos/styles/tokens.css"));
const transition = (selector) => decl(rule(ANIM, selector).body, "transition");
const animation = (selector) => decl(rule(ANIM, selector).body, "animation");

describe("tvOS opening and closing choreography", () => {
  it("recedes the home layer behind an open app", () => {
    const home = rule(ANIM, ".tvos-home-layer");
    const motion = transition(".tvos-home-layer");

    expect(motion).toContain("transform 640ms var(--tvos-spring-open)");
    expect(motion).toContain("opacity 520ms ease");
    expect(motion).toContain("filter 540ms ease");
    expect(decl(home.body, "transform-origin")).toBe("center center");

    const receded = rule(ANIM, '.tvos-home-layer[data-receded="true"]');
    expect(decl(receded.body, "transform")).toBe("scale(0.92)");
    expect(decl(receded.body, "opacity")).toBe("0.35");
    expect(decl(receded.body, "filter")).toBe("blur(12px) brightness(0.75)");
    expect(decl(receded.body, "pointer-events")).toBe("none");
  });

  it("opens the app from the selected icon, not from the screen centre", () => {
    const shell = rule(ANIM, ".tvos-app-transition");
    expect(decl(shell.body, "transform-origin")).toBe(
      "var(--app-origin-x, 50%) var(--app-origin-y, 75%)",
    );
    expect(decl(shell.body, "z-index")).toBe("40");

    const start = keyframeStep(ANIM, "tvosAppSpringIn", "0%");
    expect(decl(start.body, "opacity")).toBe("0");
    expect(decl(start.body, "transform")).toBe("scale(0.18)");
    expect(decl(start.body, "border-radius")).toBe("44px");
    expect(decl(start.body, "filter")).toBe("brightness(1.15)");

    const end = keyframeStep(ANIM, "tvosAppSpringIn", "100%");
    expect(decl(end.body, "transform")).toBe("scale(1)");
    expect(decl(end.body, "border-radius")).toBe("0px");

    expect(animation('.tvos-app-transition[data-anim="entering"]')).toBe(
      "tvosAppSpringIn 640ms var(--tvos-spring-open) forwards",
    );
  });

  it("closes faster than it opens and refuses input while leaving", () => {
    const out = keyframeStep(ANIM, "tvosAppSpringOut", "100%");
    expect(decl(out.body, "opacity")).toBe("0");
    expect(decl(out.body, "transform")).toBe("scale(0.18)");
    expect(decl(out.body, "border-radius")).toBe("44px");

    const exiting = rule(ANIM, '.tvos-app-transition[data-anim="exiting"]');
    expect(decl(exiting.body, "animation")).toBe(
      "tvosAppSpringOut 480ms var(--tvos-spring-close) forwards",
    );
    expect(decl(exiting.body, "pointer-events")).toBe("none");
  });

  it("fades the backdrop slower than the control panel it carries", () => {
    expect(animation('.tvos-overlay-backdrop[data-anim="entering"]')).toBe(
      "tvosBackdropIn 420ms ease forwards",
    );
    expect(animation('.tvos-overlay-backdrop[data-anim="exiting"]')).toBe(
      "tvosBackdropOut 360ms ease forwards",
    );

    const subtitle = (selector) => rule(ANIM, selector).body;
    expect(decl(subtitle('.tvos-overlay-backdrop[data-anim="entering"] aside'), "animation")).toBe(
      "tvosCCIn 540ms var(--tvos-spring-open) forwards",
    );
    expect(decl(subtitle('.tvos-overlay-backdrop[data-anim="exiting"] aside'), "animation")).toBe(
      "tvosCCOut 380ms var(--tvos-spring-close) forwards",
    );
  });

  it("opens modals at 500ms and closes them at 360ms", () => {
    expect(animation('.tvos-modal-transition[data-anim="entering"]')).toBe(
      "tvosModalIn 500ms var(--tvos-spring-open) forwards",
    );
    expect(animation('.tvos-modal-transition[data-anim="exiting"]')).toBe(
      "tvosModalOut 360ms var(--tvos-spring-close) forwards",
    );

    const start = keyframeStep(ANIM, "tvosModalIn", "0%");
    expect(decl(start.body, "transform")).toBe("scale(0.94)");
    expect(decl(start.body, "opacity")).toBe("0");
  });

  it("keeps the ambient music and aerial loops slow", () => {
    expect(animation(".tvos-music-ambient")).toContain("tvosAmbientDrift 18s ease-in-out infinite");
    expect(animation(".tvos-aerial-motion")).toContain("tvosKenBurns 26s ease-in-out infinite");

    // The equalizer is the one fast loop: 0.9s base, staggered children.
    expect(animation(".tvos-eq-bar")).toContain("tvosEqBounce 0.9s");
    expect(decl(rule(ANIM, ".tvos-eq-bar:nth-child(2)").body, "animation-delay")).toBe("0.2s");
    expect(decl(rule(ANIM, ".tvos-eq-paused .tvos-eq-bar").body, "animation-play-state")).toBe(
      "paused",
    );
  });

  it("uses only spring tokens that tokens.css defines", () => {
    const used = [...referencedVars(ANIM)].filter((name) => name.startsWith("--tvos-spring-"));
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((name) => !(name in TOKENS))).toEqual([]);
  });

  it("has a single keyframe per named animation", () => {
    const names = [...ANIM.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]);
    expect(new Set(names).size).toBe(names.length);

    // A keyframe nobody references would be dead motion.
    const used = parseRules(ANIM)
      .map((rule) => decl(rule.body, "animation") || "")
      .join(" ");
    const orphaned = names.filter((name) => !used.includes(name));
    expect(orphaned).toEqual([]);
  });

  it("declares every animation step with a terminal frame", () => {
    for (const name of [...ANIM.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1])) {
      const steps = keyframeSteps(ANIM, name).map((rule) => rule.selector);
      expect(steps.length, name).toBeGreaterThanOrEqual(2);
      expect(steps.some((step) => step.includes("100%") || step === "to"), name).toBe(true);
    }
  });
});
