import { memo } from "react";
import { motion } from "framer-motion";
import { LIQUID_EASE, LIQUID_SPRING, liquidButtonMotion } from "./player/apple/motion";

/* "Still watching?" — a full-frame dim + centered prompt when playback has run
   unattended (2h idle or 3 auto-advanced episodes). Pausing + asking is the
   honest behavior: it stops data burn when nobody is behind the screen.
   "Continue Watching" resumes; "Exit" closes the player. */
const StillWatching = memo(function StillWatching({ onContinue, onExit }) {
  return (
    <motion.div
      role="alertdialog"
      aria-modal="true"
      aria-label="Still watching?"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: LIQUID_EASE }}
      className="ap-still-scrim"
      onClick={(e) => e.stopPropagation()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={LIQUID_SPRING}
        className="liquid-glass ap-still-card"
      >
        <h2 className="ap-still-title">Still watching?</h2>
        <p className="ap-still-sub">
          Playback paused so you don&apos;t lose your spot.
        </p>
        <div className="ap-still-actions">
          <motion.button
            type="button"
            {...liquidButtonMotion}
            onClick={onContinue}
            className="ap-still-primary font-label text-label-lg"
          >
            Continue Watching
          </motion.button>
          <motion.button
            type="button"
            {...liquidButtonMotion}
            onClick={onExit}
            className="glass-track ap-still-secondary font-label text-label-sm"
          >
            Exit
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
});

export default StillWatching;
