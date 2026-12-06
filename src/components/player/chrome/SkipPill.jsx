// The Skip Intro / Skip Credits pill matching player-v4 UI/UX and animations.
//
// Placed directly above the transport bar, matching v4 .nxt card positioning:
// - #0d1219 background with translucent border
// - Fluid spring entry/exit animations
// - Theme accent progress hairline & active glow
// - Icon slide right on hover matching .row:hover .chv
import { motion, useReducedMotion } from "framer-motion";
import { SPRING, PRESS_SCALE } from "../../../constants/motion";

export default function SkipPill({ label, ariaLabel, title, onClick, progress = 0 }) {
  const reduceMotion = useReducedMotion();
  const pct = `${Math.max(0, Math.min(1, Number(progress) || 0)) * 100}%`;

  return (
    <button
      type="button"
      className="np-skip-intro skip-pill"
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      title={title ?? ariaLabel ?? label}
    >
      {/* Background progress fill */}
      <div className="np-skip-fill" style={{ width: pct }} aria-hidden="true" />

      {/* Bottom hairline progress track */}
      <div className="np-skip-track" style={{ width: pct }} aria-hidden="true" />

      <span className="np-skip-label">
        <span>{label}</span>
        <svg className="ic chv" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </span>
    </button>
  );
}
