import { useState, useEffect, useRef, useCallback } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { PRESS_SCALE } from "../../constants/motion";

/* ── Filter pill ──────────────────────────────────────────────────────────
   2.0 frosted capsule that drops a listbox panel. One click-outside / Escape
   listener closes it; pointer hover paints the subtle radial glass sheen.
   Shared by Movies/Series (DiscoveryPage) and My List (WatchlistPage). */
function FilterPill({ label, active = false, children }) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const reduceMotion = useReducedMotion();
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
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

  useEffect(() => {
    if (!open) return undefined;
    if (rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      setAlignRight(rect.left + 250 > window.innerWidth && rect.right >= 220);
    }
    const onClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        restoreFocusRef.current = false;
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") closeMenu();
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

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
          role="listbox"
          aria-label={label}
          className={`discovery-menu discovery-menu--2${alignRight ? " discovery-menu--right" : ""}`}
        >
          {children({ close: closeMenu })}
        </div>
      )}
    </div>
  );
}

export default FilterPill;
