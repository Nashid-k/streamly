// The centre stack: cold start stage and replay button.
// In player-v4:
// - Buffering uses .loading on .player which shows .ld (double arc spinner)
// - Paused play button is the single .big button
// - End state shows replay
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMotionTokens, DURATION, EASE_OUT, PRESS_SCALE } from "../../../constants/motion";
import {
  ACCENT_FG,
  ACCENT_GLOW,
  GLASS_BLUR,
} from "./theme";
import { IconReplay } from "./icons";
import { LoadingStage } from "./primitives";

export default function CenterStack({
  showStage,
  stageNote,
  switchFrame,
  displayTitle,
  backdropUrl,
  posterUrl,
  ended,
  onReplay,
}) {
  const M = useMotionTokens(useReducedMotion());

  return (
    <>
      {/* Cold start / server switch stage */}
      <>
        {showStage && (
          <div
            key="np-stage"
            role="status"
            aria-label="Loading video"
            aria-live="polite"
            className="np-stage"
          >
            <LoadingStage
              title={displayTitle}
              backdropUrl={backdropUrl}
              posterUrl={posterUrl}
              message={stageNote}
              frame={switchFrame}
            />
          </div>
        )}
      </>

      {/* End state: replay button */}
      <>
        {ended && (
          <button
            key="np-replay"
            type="button"
            className="np-replay"
            onClick={onReplay}
            aria-label="Watch again"
            title="Watch again"







          >
            <IconReplay size={42} />
          </button>
        )}
      </>
    </>
  );
}
