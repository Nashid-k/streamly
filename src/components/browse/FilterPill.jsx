import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { PRESS_SCALE } from "../../constants/motion";

/* ── Filter pill ──────────────────────────────────────────────────────────
   2.0 frosted capsule that drops a viewport-aware listbox panel. Auto-flips
   upward when docked or near `#tb`, clamps horizontally within viewport edges,
   and dismisses cleanly on pointerdown outside / Escape / inert dock swap. */
function FilterPill({ label, active = false, children }) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState({
    alignRight: false,
    openUp: false,
    shiftX: 0,
    maxHeight: 320,
  });
  const reduceMotion = useReducedMotion();
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const restoreFocusRef = useRef(false);

  const closeMenu = useCallback(() => {
    restoreFocusRef.current = true;
    setOpen(false);
  }, []);

  const handlePointerMove = useCallback((e) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }, []);

  const updatePlacement = useCallback(() => {
    const root = rootRef.current;
    if (!root || typeof window === "undefined") return;
    if (root.closest?.("[inert]")) {
      restoreFocusRef.current = false;
      setOpen(false);
      return;
    }
    const inDock = Boolean(root.closest?.(".discover-filters-dock, .pinned-filters"));
    const rect = root.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      setPlacement({ alignRight: false, openUp: inDock, shiftX: 0, maxHeight: 320 });
      return;
    }
    const menuWidth = menuRef.current?.offsetWidth || 240;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const bottomSafe = 94; /* Clear bottom floating #tb nav capsule */
    const topSafe = 76; /* Clear top floating header bar */
    const spaceBelow = Math.max(0, vh - bottomSafe - rect.bottom - 8);
    const spaceAbove = Math.max(0, rect.top - topSafe - 8);
    const openUp = inDock || (spaceBelow < 220 && spaceAbove > spaceBelow);
    const alignRight = rect.left + menuWidth > vw - margin && rect.right - menuWidth >= margin;
    const rawLeft = alignRight ? rect.right - menuWidth : rect.left;
    const clampedLeft = Math.max(margin, Math.min(rawLeft, vw - margin - menuWidth));
    const shiftX = Math.round(clampedLeft - rawLeft);
    const availableV = openUp ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(140, Math.min(320, Math.floor(availableV)));

    setPlacement({ alignRight, openUp, shiftX, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePlacement();
    window.addEventListener("resize", updatePlacement, { passive: true });
    window.addEventListener("scroll", updatePlacement, { passive: true });
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement);
    };
  }, [open, updatePlacement]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        restoreFocusRef.current = false;
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") closeMenu();
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, closeMenu]);

  useEffect(() => {
    if (open || !restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    triggerRef.current?.focus();
  }, [open]);

  return (
    <div ref={rootRef} className="relative filter-dropdown min-w-0 md:flex-none">
      <motion.button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Filter by ${label}`}
        whileTap={reduceMotion ? undefined : { scale: PRESS_SCALE.CONTROL }}
        onClick={() => setOpen((o) => !o)}
        onPointerMove={handlePointerMove}
        className={`filter-btn glass group${active ? " is-active" : ""}`}
      >
        {active && <span className="dot" aria-hidden="true" />}
        <span className="filter-btn__label">{label}</span>
        <ChevronDown
          size={14}
          className="icon"
          aria-hidden="true"
        />
      </motion.button>
      {open && (
        <div
          ref={menuRef}
          role="listbox"
          aria-label={label}
          className={`discovery-menu discovery-menu--2${placement.alignRight ? " discovery-menu--right" : ""}${placement.openUp ? " discovery-menu--up" : ""}`}
          style={{
            "--menu-shift-x": `${placement.shiftX}px`,
            "--menu-max-h": `${placement.maxHeight}px`,
          }}
        >
          {children({ close: closeMenu })}
        </div>
      )}
    </div>
  );
}

export default FilterPill;
