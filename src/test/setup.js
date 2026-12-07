import "@testing-library/jest-dom";

/* ── Shared jsdom gaps ───────────────────────────────────────────────────
   jsdom implements neither matchMedia nor ResizeObserver, and both are read by
   plain components (useReducedMotion, layout measurement). Without a default
   every suite that mounts one stubs them by hand — and the suite that forgets
   fails with "window.matchMedia is not a function", which reads like a product
   bug rather than a missing shim.

   These defaults are deliberately inert: matchMedia reports "no match" for
   every query. A suite that needs real query semantics stubs it itself —
   vi.stubGlobal replaces this and its afterEach restores it. */

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

if (typeof window !== "undefined" && typeof window.ResizeObserver !== "function") {
  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof window !== "undefined" && typeof window.scrollTo !== "function") {
  window.scrollTo = () => {};
}
