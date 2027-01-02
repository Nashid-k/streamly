import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import {
  BUTTON_LIQUID_SPRING,
  FLUID_MORPH_SPRING,
  LIQUID_EASE,
  LIQUID_SPRING,
  PILL_GLIDE_SPRING,
} from "./motion";

const CHEVRON_INDICES = [0, 1, 2];

/* Studio v3 center action feedback:
 * Crisp obsidian HUD badges with vermilion ring ripples and accumulated seek count.
 */
export function CenterActionOverlay({
  centerAction,
  rewindAction,
  forwardAction,
  skipSeconds = 10,
  onTogglePlay,
  onRewind10,
  onForward10,
}) {
  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
      <AnimatePresence>
        {rewindAction ? (
          <motion.div
            key="left-seek-aura"
            initial={{ opacity: 0, x: -36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ ...LIQUID_SPRING, opacity: { duration: 0.24, ease: LIQUID_EASE } }}
            className="st-seek-aura st-seek-aura--left"
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {forwardAction ? (
          <motion.div
            key="right-seek-aura"
            initial={{ opacity: 0, x: 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ ...LIQUID_SPRING, opacity: { duration: 0.24, ease: LIQUID_EASE } }}
            className="st-seek-aura st-seek-aura--right"
          />
        ) : null}
      </AnimatePresence>

      <div className="ap-center-stage st-center-stage">
        {/* LEFT: rewind */}
        <div className="w-[30%] flex items-center justify-center">
          <AnimatePresence>
            {rewindAction ? (
              <motion.div
                key="rw-cluster"
                initial={{ opacity: 0, x: 24, scale: 0.86 }}
                animate={{ opacity: 1, x: -8, scale: 1 }}
                exit={{ opacity: 0, x: -18, scale: 0.88 }}
                transition={{ ...FLUID_MORPH_SPRING, opacity: { duration: 0.2, ease: LIQUID_EASE } }}
                className="relative flex items-center gap-3"
              >
                <div aria-hidden="true" className="st-chevron-stack">
                  {CHEVRON_INDICES.map((idx) => (
                    <motion.span
                      key={`rw-chev-${idx}-${rewindAction.id}`}
                      initial={{ opacity: 0.2, x: 6 }}
                      animate={{ opacity: [0.25, 1, 0.25], x: [5, -4, -9] }}
                      transition={{
                        duration: 0.55,
                        delay: (2 - idx) * 0.075,
                        ease: LIQUID_EASE,
                      }}
                      className="flex items-center"
                    >
                      <ChevronLeft size={20} />
                    </motion.span>
                  ))}
                </div>

                <motion.button
                  type="button"
                  data-player-control-surface="true"
                  aria-label={`Rewind ${skipSeconds} seconds`}
                  onClick={onRewind10}
                  whileTap={{ scale: 0.92 }}
                  transition={BUTTON_LIQUID_SPRING}
                  className="st-hud-badge st-hud-badge--side"
                >
                  <motion.span
                    key={`rw-ring-${rewindAction.id}`}
                    initial={{ scale: 0.88, opacity: 0.65 }}
                    animate={{ scale: 1.75, opacity: 0 }}
                    transition={{ duration: 0.62, ease: LIQUID_EASE }}
                    className="st-hud-ring"
                  />
                  <motion.span
                    key={`rw-icon-${rewindAction.id}`}
                    initial={{ rotate: -40, scale: 0.86 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={PILL_GLIDE_SPRING}
                    className="flex items-center"
                  >
                    <RotateCcw size={26} />
                  </motion.span>
                  <span className="font-mono st-hud-sec">
                    -{rewindAction.amountSeconds ?? skipSeconds}s
                  </span>
                </motion.button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* CENTER: play / pause */}
        <div className="w-[34%] flex items-center justify-center">
          <AnimatePresence>
            {centerAction ? (
              <motion.button
                key="center-orb"
                type="button"
                data-player-control-surface="true"
                aria-label={centerAction.type === "pause" ? "Paused" : "Playing"}
                onClick={onTogglePlay}
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.12 }}
                transition={{ ...FLUID_MORPH_SPRING, opacity: { duration: 0.2, ease: LIQUID_EASE } }}
                whileTap={{ scale: 0.92 }}
                className="st-hud-badge st-hud-badge--center"
              >
                <motion.span
                  key={`center-ring-${centerAction.id}`}
                  initial={{ scale: 0.9, opacity: 0.7 }}
                  animate={{ scale: 1.7, opacity: 0 }}
                  transition={{ duration: 0.6, ease: LIQUID_EASE }}
                  className="st-hud-ring"
                />
                {centerAction.type === "pause" ? (
                  <Pause size={38} fill="currentColor" />
                ) : (
                  <Play size={38} fill="currentColor" />
                )}
              </motion.button>
            ) : null}
          </AnimatePresence>
        </div>

        {/* RIGHT: forward */}
        <div className="w-[30%] flex items-center justify-center">
          <AnimatePresence>
            {forwardAction ? (
              <motion.div
                key="ff-cluster"
                initial={{ opacity: 0, x: -24, scale: 0.86 }}
                animate={{ opacity: 1, x: 8, scale: 1 }}
                exit={{ opacity: 0, x: 18, scale: 0.88 }}
                transition={{ ...FLUID_MORPH_SPRING, opacity: { duration: 0.2, ease: LIQUID_EASE } }}
                className="relative flex items-center gap-3"
              >
                <motion.button
                  type="button"
                  data-player-control-surface="true"
                  aria-label={`Forward ${skipSeconds} seconds`}
                  onClick={onForward10}
                  whileTap={{ scale: 0.92 }}
                  transition={BUTTON_LIQUID_SPRING}
                  className="st-hud-badge st-hud-badge--side"
                >
                  <motion.span
                    key={`ff-ring-${forwardAction.id}`}
                    initial={{ scale: 0.88, opacity: 0.65 }}
                    animate={{ scale: 1.75, opacity: 0 }}
                    transition={{ duration: 0.62, ease: LIQUID_EASE }}
                    className="st-hud-ring"
                  />
                  <motion.span
                    key={`ff-icon-${forwardAction.id}`}
                    initial={{ rotate: 40, scale: 0.86 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={PILL_GLIDE_SPRING}
                    className="flex items-center"
                  >
                    <RotateCw size={26} />
                  </motion.span>
                  <span className="font-mono st-hud-sec">
                    +{forwardAction.amountSeconds ?? skipSeconds}s
                  </span>
                </motion.button>

                <div aria-hidden="true" className="st-chevron-stack">
                  {CHEVRON_INDICES.map((idx) => (
                    <motion.span
                      key={`ff-chev-${idx}-${forwardAction.id}`}
                      initial={{ opacity: 0.2, x: -6 }}
                      animate={{ opacity: [0.25, 1, 0.25], x: [-5, 4, 9] }}
                      transition={{
                        duration: 0.55,
                        delay: idx * 0.075,
                        ease: LIQUID_EASE,
                      }}
                      className="flex items-center"
                    >
                      <ChevronRight size={20} />
                    </motion.span>
                  ))}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default CenterActionOverlay;
