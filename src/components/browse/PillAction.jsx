import { motion, useReducedMotion } from "framer-motion";
import { PRESS_SCALE } from "../../constants/motion";

/* ── Pill chrome shared across the browse-style actions ─────────────────── */
export const GHOST_PILL = "browse-pill glass";
export const ACCENT_PILL = "browse-pill browse-pill--accent glass";

/* ── Action button styled as a 2.0 frosted capsule pill ─────────────────── */
function PillAction({ accent, onClick, children, ariaLabel, active }) {
  const reduceMotion = useReducedMotion();
  const cls = accent || active ? ACCENT_PILL : GHOST_PILL;
  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      whileTap={reduceMotion ? undefined : { scale: PRESS_SCALE.CONTROL }}
      onClick={onClick}
      className={cls}
    >
      {children}
    </motion.button>
  );
}

export default PillAction;
