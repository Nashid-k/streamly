import { useState, useLayoutEffect, useCallback, useRef } from "react";

/* Scroll-aware rail arrows: returns whether the rail can scroll left
   (content hidden on the left) and right (content hidden on the right).
   Listens to scroll + resize + content size changes, and re-binds when
   the rail element mounts (ready) or remounts (windowing).

   Scroll fires per frame, and every rail on the page listens. Three guards keep
   that cheap: measurements are coalesced into one rAF, setState is skipped
   entirely unless a boolean actually flips (a new object every tick made React
   re-render the rail, its cards and their arrow buttons on each scroll event),
   and the 2.0 edge DOM is touched only when a measured value actually changes.

   `syncEdges` opts into the 2.0 shell: the same measurement also toggles
   `at-start`/`at-end` on the owning `.sh`, drives its `--fl/--fr` fades and
   disables its `.ar.l/.ar.r`. Those nodes are resolved once per rail element and
   cached — re-running `closest`/`querySelector` and rewriting classes, CSS vars
   and `disabled` on every scroll frame invalidated style and paint for the whole
   shelf even when nothing had changed (427ms of scroll self time in the
   2026-12-03 profile). Return shape is unchanged for every caller. */
export default function useRailArrows(
  ref,
  { enabled = true, threshold = 8, syncEdges = false } = {},
) {
  const [arrows, setArrows] = useState({ left: false, right: false });
  const frameRef = useRef(0);
  /* Last edge state written to the DOM, per rail element. `null` forces the
     next measure to write, which is what a freshly mounted rail needs. */
  const edgesRef = useRef({
    el: null,
    section: null,
    left: null,
    right: null,
    atStart: null,
    atEnd: null,
    fl: null,
    fr: null,
  });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const { scrollLeft, clientWidth, scrollWidth } = el;
    const maxScroll = scrollWidth - clientWidth;
    const left = scrollLeft > threshold;
    const right = maxScroll > 0 && scrollLeft < maxScroll - threshold;
    setArrows((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));

    // Canonical 2.0 edge sync rides the same rAF-coalesced measurement, so
    // scrolling writes geometry straight to the DOM instead of re-rendering
    // the rail. Opt-in: other callers keep their existing arrow/fade contract.
    if (!syncEdges) return;
    const atStart = maxScroll <= 2 || scrollLeft <= 4;
    const atEnd = maxScroll <= 2 || scrollLeft >= maxScroll - 4;
    const edges = edgesRef.current;
    if (edges.el !== el) {
      edges.el = el;
      edges.section = el.closest(".sh");
      edges.left = edges.section?.querySelector(".ar.l") || null;
      edges.right = edges.section?.querySelector(".ar.r") || null;
      edges.atStart = null;
      edges.atEnd = null;
      edges.fl = null;
      edges.fr = null;
    }
    if (edges.atStart !== atStart) {
      edges.atStart = atStart;
      edges.section?.classList.toggle("at-start", atStart);
      if (edges.left) {
        edges.left.disabled = atStart;
        edges.left.tabIndex = atStart ? -1 : 0;
      }
    }
    if (edges.atEnd !== atEnd) {
      edges.atEnd = atEnd;
      edges.section?.classList.toggle("at-end", atEnd);
      if (edges.right) {
        edges.right.disabled = atEnd;
        edges.right.tabIndex = atEnd ? -1 : 0;
      }
    }
    const fadeLeft = atStart ? "0px" : "16px";
    if (edges.fl !== fadeLeft) {
      edges.fl = fadeLeft;
      el.style.setProperty("--fl", fadeLeft);
    }
    const fadeRight = atEnd ? "0px" : "16px";
    if (edges.fr !== fadeRight) {
      edges.fr = fadeRight;
      el.style.setProperty("--fr", fadeRight);
    }
  }, [ref, threshold, syncEdges]);

  const update = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      measure();
    });
  }, [measure]);

  const refresh = useCallback(() => {
    if (frameRef.current) { cancelAnimationFrame(frameRef.current); frameRef.current = 0; }
    measure();
  }, [measure]);

  // useLayoutEffect so arrow availability is measured before first paint —
  // no flicker of disabled/hidden arrows right after the rail mounts.
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const el = ref.current;
    if (!el) return undefined;

    refresh();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(update);
      observer.observe(el);
    }
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      if (observer) observer.disconnect();
      if (frameRef.current) { cancelAnimationFrame(frameRef.current); frameRef.current = 0; }
    };
  }, [ref, enabled, threshold, update, refresh]);

  return { canScrollLeft: arrows.left, canScrollRight: arrows.right, refresh };
}