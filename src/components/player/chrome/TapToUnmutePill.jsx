// Transient "Tap to unmute" pill matching player-v4 styling.
//
// Shows only when playback had to start muted because the autoplay policy
// blocked sound, and yields to an open panel.
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMotionTokens, PRESS_SCALE } from "../../../constants/motion";

export default function TapToUnmutePill({ visible, onUnmute }) {
  const M = useMotionTokens(useReducedMotion());
  return (
    <>
      {visible && (
        <button
          key="np-automute"
          type="button"
          
          onClick={(e) => {
            e.stopPropagation();
            onUnmute();
          }}
          aria-label="Play with sound"
          title="Unmute"
          className="btn osd"



        >
          <svg
            className="ic"

          >
            <use href="#i-mute" />
          </svg>
          <span>Tap to unmute</span>
        </button>
      )}
    </>
  );
}
