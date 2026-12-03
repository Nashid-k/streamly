import { act, render, cleanup } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useRailArrows from "../hooks/useRailArrows";

/* Scroll-frame write budget for the 2.0 rail shell.
   The 2026-12-03 scroll profile attributed 427ms of self time to useRailArrows:
   every rAF-coalesced measure re-ran closest/querySelector and rewrote `--fl`,
   `--fr`, `at-start`/`at-end` and the arrow `disabled` flags even when the
   measured edges had not changed. These tests pin the fix: one write per real
   change, nothing at all for an unchanged measure. */

let controls;
let railScroll = 0;
let railScrollWidth = 1000;
let railClientWidth = 100;

function Rail() {
  const trackRef = useRef(null);
  controls = useRailArrows(trackRef, { syncEdges: true });
  return (
    <section className="sh">
      <button type="button" className="ar l" />
      <button type="button" className="ar r" />
      <div className="rail" ref={trackRef} />
    </section>
  );
}

function mountRail() {
  const view = render(<Rail />);
  const rail = view.container.querySelector(".rail");
  Object.defineProperty(rail, "scrollWidth", { configurable: true, get: () => railScrollWidth });
  Object.defineProperty(rail, "clientWidth", { configurable: true, get: () => railClientWidth });
  Object.defineProperty(rail, "scrollLeft", {
    configurable: true,
    get: () => railScroll,
    set: (value) => {
      railScroll = value;
    },
  });
  return { view, rail, section: view.container.querySelector(".sh") };
}

describe("useRailArrows 2.0 edge sync", () => {
  let setProperty;
  let toggle;

  beforeEach(() => {
    railScroll = 0;
    railScrollWidth = 1000;
    railClientWidth = 100;
    setProperty = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty");
    toggle = vi.spyOn(DOMTokenList.prototype, "toggle");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    controls = undefined;
  });

  it("writes edge state once and stays silent when the measurement is unchanged", () => {
    const { section } = mountRail();
    const leftArrow = section.querySelector(".ar.l");
    const rightArrow = section.querySelector(".ar.r");

    act(() => controls.refresh());
    expect(setProperty).toHaveBeenCalledWith("--fl", "0px");
    expect(setProperty).toHaveBeenCalledWith("--fr", "16px");
    expect(section.classList.contains("at-start")).toBe(true);
    expect(leftArrow.disabled).toBe(true);
    expect(rightArrow.disabled).toBe(false);

    setProperty.mockClear();
    toggle.mockClear();

    /* Same scroll position, second measure: this is what every scroll frame
       used to do — no geometry moved, so nothing may be written. */
    act(() => controls.refresh());
    expect(setProperty).not.toHaveBeenCalled();
    expect(toggle).not.toHaveBeenCalled();
  });

  it("writes again only when an edge actually flips", () => {
    const { section } = mountRail();
    act(() => controls.refresh());

    railScroll = 400;
    setProperty.mockClear();
    toggle.mockClear();
    act(() => controls.refresh());

    expect(setProperty).toHaveBeenCalledWith("--fl", "16px");
    /* --fr was already 16px, so only the leading fade may be written. */
    expect(setProperty).not.toHaveBeenCalledWith("--fr", "16px");
    expect(section.classList.contains("at-start")).toBe(false);
    expect(section.classList.contains("at-end")).toBe(false);
    expect(section.querySelector(".ar.l").disabled).toBe(false);

    railScroll = 900;
    setProperty.mockClear();
    toggle.mockClear();
    act(() => controls.refresh());

    expect(setProperty).toHaveBeenCalledWith("--fr", "0px");
    expect(section.classList.contains("at-end")).toBe(true);
    expect(section.querySelector(".ar.r").disabled).toBe(true);
  });
});
