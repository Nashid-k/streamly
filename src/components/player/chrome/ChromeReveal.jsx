/* ── Chromeless Reveal: Visibility State Machine ─────────────────────────────
   Manages the "chromeless" player experience — controls are hidden by default
   and revealed on interaction (hover, focus, tap, keyboard). Uses a staggered
   spring cascade for the reveal/hide animation. */

import React, { useState, useEffect, useRef, useCallback, useMemo, createContext } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { CHROME, CHROME_ELEMENT, CHROME_FROST, EASE_CHROME, motionSafe, useMotionTokens } from "../../../constants/motion";

const HIDE_DELAY_MS = 3000; // Time before auto-hiding after last interaction
const ENTRY_THRESHOLD_PX = 48; // Distance from bottom to trigger reveal on hover

export const ChromeRevealContext = createContext(null);

export function useChromeReveal() {
  const ctx = React.useContext(ChromeRevealContext);
  if (!ctx) throw new Error("useChromeReveal must be used within ChromeRevealProvider");
  return ctx;
}

export function ChromeRevealProvider({
  children,
  isFullscreen = false,
  isTouch = false,
  reducedMotion = false,
  onVisibilityChange,
}) {
  const [visible, setVisible] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const hideTimerRef = useRef(null);
  const lastInteractionRef = useRef(0);
  const containerRef = useRef(null);
  const motionTokens = useMotionTokens(reducedMotion);
  const prefersReduced = useReducedMotion();

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (prefersReduced || reducedMotion) {
      setVisible(false);
      onVisibilityChange?.(false);
      return;
    }
    hideTimerRef.current = setTimeout(() => {
      setVisible(false);
      setInteracting(false);
      onVisibilityChange?.(false);
    }, HIDE_DELAY_MS);
  }, [onVisibilityChange, prefersReduced, reducedMotion]);

  const show = useCallback(() => {
    const now = Date.now();
    lastInteractionRef.current = now;
    if (!visible) {
      setVisible(true);
      onVisibilityChange?.(true);
    }
    setInteracting(true);
    scheduleHide();
  }, [visible, onVisibilityChange, scheduleHide]);

  const hide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setVisible(false);
    setInteracting(false);
    onVisibilityChange?.(false);
  }, [onVisibilityChange]);

  // Handle pointer movement — reveal when near bottom or over controls
  const onPointerMove = useCallback((e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const distFromBottom = rect.bottom - e.clientY;
    if (distFromBottom <= ENTRY_THRESHOLD_PX || interacting) {
      show();
    }
  }, [interacting, show]);

  // Handle pointer leave — start hide timer
  const onPointerLeave = useCallback(() => {
    if (!interacting) scheduleHide();
  }, [interacting, scheduleHide]);

  // Handle focus (keyboard navigation) — always reveal
  const onFocusIn = useCallback(() => show(), [show]);
  const onFocusOut = useCallback(() => scheduleHide(), [scheduleHide]);

  // Touch: tap anywhere to toggle (mobile)
  const onTouchStart = useCallback((e) => {
    if (isTouch) {
      e.stopPropagation();
      if (visible) hide(); else show();
    }
  }, [isTouch, visible, show, hide]);

  // Keyboard: any key press reveals (except when typing in input)
  const onKeyDown = useCallback((e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable) return;
    show();
  }, [show]);

  // Fullscreen change: always reveal in fullscreen
  useEffect(() => {
    if (isFullscreen) show(); else scheduleHide();
  }, [isFullscreen, show, scheduleHide]);

  // Cleanup
  useEffect(() => () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
  }, []);

  // Memoized context value
  const value = useMemo(() => ({
    visible,
    interacting,
    show,
    hide,
    containerRef,
    onPointerMove,
    onPointerLeave,
    onFocusIn,
    onFocusOut,
    onTouchStart,
    onKeyDown,
    motionTokens,
    prefersReduced: prefersReduced || reducedMotion,
  }), [
    visible, interacting, show, hide,
    onPointerMove, onPointerLeave, onFocusIn, onFocusOut,
    onTouchStart, onKeyDown, motionTokens, prefersReduced, reducedMotion
  ]);

  return (
    <ChromeRevealContext.Provider value={value}>
      <div
        ref={containerRef}
        className="np-chrome-reveal-root"
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onFocusIn={onFocusIn}
        onFocusOut={onFocusOut}
        onTouchStart={onTouchStart}
        onKeyDown={onKeyDown}
        data-visible={visible}
        data-interacting={interacting}
      >
        {children}
      </div>
    </ChromeRevealContext.Provider>
  );
}

/* ── Individual Chrome Element with Staggered Cascade ──────────────────────── */

export function ChromeElement({
  children,
  index = 0,
  visible,
  prefersReduced,
  motionTokens,
  className = "",
  ...props
}) {
  const delay = prefersReduced ? 0 : index * CHROME.STAGGER;

  const transition = motionSafe(prefersReduced, {
    ...CHROME.REVEAL,
    delay,
  });

  const exitTransition = motionSafe(prefersReduced, {
    ...CHROME.HIDE,
    delay: prefersReduced ? 0 : (CHROME.MAX_STAGGER - delay),
  });

  return (
    <AnimatePresence mode="popLayout">
      {visible && (
        <motion.div
          className={`np-chrome-element ${className}`}
          initial={{ opacity: 0, y: 16, scale: 0.96, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -12, scale: 0.98, filter: "blur(2px)" }}
          transition={transition}
          style={{ transitionDelay: `${delay}s` }}
          {...props}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── Frost Backdrop that Intensifies with Chrome ───────────────────────────── */

export function ChromeFrost({ visible, prefersReduced, motionTokens }) {
  return (
    <AnimatePresence mode="popLayout">
      {visible && (
        <motion.div
          className="np-chrome-frost"
          initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
          animate={{ opacity: 1, backdropFilter: "blur(24px) saturate(160%)" }}
          exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
          transition={motionSafe(prefersReduced, { duration: 0.2, ease: EASE_CHROME.OUT_QUART })}
        />
      )}
    </AnimatePresence>
  );
}

export default ChromeRevealProvider;