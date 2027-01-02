import { AnimatePresence, motion } from "framer-motion";
import { IconPause, IconPlay, IconSkipBack, IconSkipForward } from "./icons";

const EASE = [0.22, 1, 0.36, 1];

export function CinemaCenterHud({
  centerAction,
  rewindAction,
  forwardAction,
  skipSeconds = 10,
  onTogglePlay,
  onRewind10,
  onForward10,
}) {
  return (
    <div className="sc-center-layer">
      <div className="sc-center-slot">
        <AnimatePresence>
          {rewindAction ? (
            <motion.button
              key={`rw-${rewindAction.id}`}
              type="button"
              data-player-control-surface="true"
              aria-label={`Rewind ${skipSeconds} seconds`}
              onClick={onRewind10}
              initial={{ opacity: 0, x: 16, scale: 0.88 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -12, scale: 0.92 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="sc-center-badge sc-center-badge--skip"
            >
              <motion.span
                initial={{ scale: 0.92, opacity: 0.7 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
                className="sc-center-ring"
              />
              <IconSkipBack size={26} />
              <span className="sc-center-sec">
                -{rewindAction.amountSeconds ?? skipSeconds}s
              </span>
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="sc-center-slot">
        <AnimatePresence>
          {centerAction ? (
            <motion.button
              key={`center-${centerAction.id}`}
              type="button"
              data-player-control-surface="true"
              aria-label={centerAction.type === "pause" ? "Paused" : "Playing"}
              onClick={onTogglePlay}
              initial={{ opacity: 0, scale: 0.82 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.12 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="sc-center-badge sc-center-badge--main"
            >
              <motion.span
                initial={{ scale: 0.9, opacity: 0.75 }}
                animate={{ scale: 1.6, opacity: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
                className="sc-center-ring"
              />
              {centerAction.type === "pause" ? (
                <IconPause size={32} />
              ) : (
                <IconPlay size={34} />
              )}
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="sc-center-slot">
        <AnimatePresence>
          {forwardAction ? (
            <motion.button
              key={`ff-${forwardAction.id}`}
              type="button"
              data-player-control-surface="true"
              aria-label={`Forward ${skipSeconds} seconds`}
              onClick={onForward10}
              initial={{ opacity: 0, x: -16, scale: 0.88 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 12, scale: 0.92 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="sc-center-badge sc-center-badge--skip"
            >
              <motion.span
                initial={{ scale: 0.92, opacity: 0.7 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
                className="sc-center-ring"
              />
              <IconSkipForward size={26} />
              <span className="sc-center-sec">
                +{forwardAction.amountSeconds ?? skipSeconds}s
              </span>
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default CinemaCenterHud;
