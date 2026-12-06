import { memo } from "react";
import { DURATION, EASE_OUT } from "../constants/motion";
import { motion } from "framer-motion";
import {
  ACCENT,
  ACCENT_FG,
  GLASS_BG_STRONG,
  GLASS_BLUR,
  GLASS_BORDER,
  RADIUS,
  SHADOW,
} from "./player/chrome/theme";

const FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', sans-serif";

/* "Still watching?" — a full-frame dim + centered prompt when playback has run
   unattended (2h idle or 3 auto-advanced episodes). Pausing + asking is the
   honest behavior: it stops data burn when nobody is behind the screen.
   "Continue Watching" resumes; "Exit" closes the player. */
const StillWatching = memo(function StillWatching({ onContinue, onExit }) {
  return (
    <div





      role="alertdialog"
      aria-label="Still watching?"
    >
      <div

      >
        <span>
          Still watching?
        </span>
        <div>
          <button
            type="button"
            onClick={onContinue}

          >
            Continue Watching
          </button>
          <button
            type="button"
            onClick={onExit}

          >
            Exit
          </button>
        </div>
      </div>
    </div>
  );
});

export default StillWatching;
