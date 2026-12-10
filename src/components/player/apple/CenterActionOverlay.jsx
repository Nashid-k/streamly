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

/* Centre HUD: big play/pause orb plus the flanking rewind/forward orbs with the
   cascading chevrons and expanding ripple rings. */
export function CenterActionOverlay({
  centerAction,
  rewindAction,
  forwardAction,
  onTogglePlay,
  onRewind10,
  onForward10,
}) {
  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
      <AnimatePresence>
        {rewindAction ? (
          <motion.div
            key="left-liquid-aura"
            initial={{ opacity: 0, x: -56, scaleX: 0.78 }}
            animate={{ opacity: 1, x: 0, scaleX: 1 }}
            exit={{ opacity: 0, x: -44, scaleX: 0.84 }}
            transition={{ ...LIQUID_SPRING, opacity: { duration: 0.36, ease: LIQUID_EASE } }}
            style={{ transformOrigin: "left center" }}
            className="liquid-wave-left absolute inset-y-0 left-0 w-[44%] pointer-events-none"
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {forwardAction ? (
          <motion.div
            key="right-liquid-aura"
            initial={{ opacity: 0, x: 56, scaleX: 0.78 }}
            animate={{ opacity: 1, x: 0, scaleX: 1 }}
            exit={{ opacity: 0, x: 44, scaleX: 0.84 }}
            transition={{ ...LIQUID_SPRING, opacity: { duration: 0.36, ease: LIQUID_EASE } }}
            style={{ transformOrigin: "right center" }}
            className="liquid-wave-right absolute inset-y-0 right-0 w-[44%] pointer-events-none"
          />
        ) : null}
      </AnimatePresence>

      <div className="absolute inset-0 flex items-center justify-between px-[9%] md:px-[12%] pb-14 pointer-events-none">
        {/* LEFT: rewind */}
        <div className="w-[30%] flex items-center justify-center">
          <AnimatePresence>
            {rewindAction ? (
              <motion.div
                key="rw-cluster"
                initial={{ opacity: 0, x: 34, scale: 0.78, filter: "blur(12px)" }}
                animate={{ opacity: 1, x: -10, scale: 1.04, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -26, scale: 0.82, filter: "blur(10px)" }}
                transition={{
                  ...FLUID_MORPH_SPRING,
                  opacity: { duration: 0.32, ease: LIQUID_EASE },
                  filter: { duration: 0.36, ease: LIQUID_EASE },
                }}
                className="relative flex items-center gap-3"
              >
                <div
                  aria-hidden="true"
                  className="flex items-center -space-x-2.5 text-dark-primary/90 pointer-events-none"
                >
                  {CHEVRON_INDICES.map((idx) => (
                    <motion.span
                      key={`rw-chev-${idx}-${rewindAction.id}`}
                      initial={{ opacity: 0.15, x: 8, scale: 0.85 }}
                      animate={{ opacity: [0.2, 1, 0.25], x: [6, -6, -12], scale: [0.9, 1.15, 0.92] }}
                      transition={{
                        duration: 0.62,
                        delay: (2 - idx) * 0.085,
                        ease: LIQUID_EASE,
                      }}
                      className="flex items-center"
                    >
                      <ChevronLeft size={24} />
                    </motion.span>
                  ))}
                </div>

                <motion.button
                  type="button"
                  data-player-control-surface="true"
                  aria-label="Rewind 10 seconds"
                  onClick={onRewind10}
                  whileHover={{ scale: 1.09, x: -4 }}
                  whileTap={{ scale: 0.89 }}
                  transition={BUTTON_LIQUID_SPRING}
                  className="liquid-glass pointer-events-auto relative w-[86px] h-[86px] rounded-full flex flex-col items-center justify-center gap-0.5 text-dark-on-surface cursor-pointer"
                >
                  <motion.span
                    key={`rw-ring-outer-${rewindAction.id}`}
                    initial={{ scale: 0.88, opacity: 0.6 }}
                    animate={{ scale: 1.95, opacity: 0 }}
                    transition={{ duration: 0.78, ease: LIQUID_EASE }}
                    className="absolute inset-0 rounded-full border border-dark-primary/50 pointer-events-none"
                  />
                  <motion.span
                    key={`rw-ring-inner-${rewindAction.id}`}
                    initial={{ scale: 0.82, opacity: 0.55 }}
                    animate={{ scale: 1.48, opacity: 0 }}
                    transition={{ duration: 0.58, delay: 0.07, ease: LIQUID_EASE }}
                    className="absolute inset-0 rounded-full border border-white/40 pointer-events-none"
                  />
                  <motion.span
                    key={`rw-icon-${rewindAction.id}`}
                    initial={{ rotate: -48, scale: 0.82, x: 4 }}
                    animate={{ rotate: 0, scale: 1, x: 0 }}
                    transition={PILL_GLIDE_SPRING}
                    className="flex items-center"
                  >
                    <RotateCcw size={32} />
                  </motion.span>
                  <div className="h-4 overflow-hidden flex items-center justify-center">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={rewindAction.amountSeconds ?? 10}
                        initial={{ opacity: 0, x: 12, filter: "blur(3px)" }}
                        animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                        exit={{ opacity: 0, x: -12, filter: "blur(3px)" }}
                        transition={{ duration: 0.24, ease: LIQUID_EASE }}
                        className="font-mono text-mono-time text-dark-on-surface/95 tabular-nums font-medium"
                      >
                        -{rewindAction.amountSeconds ?? 10}s
                      </motion.span>
                    </AnimatePresence>
                  </div>
                </motion.button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* CENTRE: play / pause */}
        <div className="w-[34%] flex items-center justify-center">
          <AnimatePresence>
            {centerAction ? (
              <motion.button
                key="center-orb"
                type="button"
                data-player-control-surface="true"
                aria-label={centerAction.type === "pause" ? "Paused" : "Playing"}
                onClick={onTogglePlay}
                initial={{ opacity: 0, scale: 0.7, filter: "blur(14px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 1.16, filter: "blur(14px)" }}
                transition={{
                  ...FLUID_MORPH_SPRING,
                  opacity: { duration: 0.32, ease: LIQUID_EASE },
                  filter: { duration: 0.36, ease: LIQUID_EASE },
                }}
                whileHover={{ scale: 1.09 }}
                whileTap={{ scale: 0.89 }}
                className="liquid-glass pointer-events-auto relative w-[100px] h-[100px] rounded-full flex items-center justify-center text-dark-on-surface cursor-pointer"
              >
                <motion.span
                  key={`center-ring-1-${centerAction.id}`}
                  initial={{ scale: 0.88, opacity: 0.65 }}
                  animate={{ scale: 1.9, opacity: 0 }}
                  transition={{ duration: 0.78, ease: LIQUID_EASE }}
                  className="absolute inset-0 rounded-full border border-white/45 pointer-events-none"
                />
                <motion.span
                  key={`center-ring-2-${centerAction.id}`}
                  initial={{ scale: 0.82, opacity: 0.5 }}
                  animate={{ scale: 1.46, opacity: 0 }}
                  transition={{ duration: 0.6, delay: 0.08, ease: LIQUID_EASE }}
                  className="absolute inset-0 rounded-full border border-dark-primary/45 pointer-events-none"
                />
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={centerAction.type}
                    initial={{ opacity: 0, scale: 0.55, rotate: -18, filter: "blur(6px)" }}
                    animate={{ opacity: 1, scale: 1, rotate: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.55, rotate: 18, filter: "blur(6px)" }}
                    transition={{
                      ...BUTTON_LIQUID_SPRING,
                      opacity: { duration: 0.22, ease: LIQUID_EASE },
                    }}
                    className="flex items-center"
                  >
                    {centerAction.type === "pause" ? <Pause size={48} fill="currentColor" /> : <Play size={48} fill="currentColor" />}
                  </motion.span>
                </AnimatePresence>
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
                initial={{ opacity: 0, x: -34, scale: 0.78, filter: "blur(12px)" }}
                animate={{ opacity: 1, x: 10, scale: 1.04, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: 26, scale: 0.82, filter: "blur(10px)" }}
                transition={{
                  ...FLUID_MORPH_SPRING,
                  opacity: { duration: 0.32, ease: LIQUID_EASE },
                  filter: { duration: 0.36, ease: LIQUID_EASE },
                }}
                className="relative flex items-center gap-3"
              >
                <motion.button
                  type="button"
                  data-player-control-surface="true"
                  aria-label="Forward 10 seconds"
                  onClick={onForward10}
                  whileHover={{ scale: 1.09, x: 4 }}
                  whileTap={{ scale: 0.89 }}
                  transition={BUTTON_LIQUID_SPRING}
                  className="liquid-glass pointer-events-auto relative w-[86px] h-[86px] rounded-full flex flex-col items-center justify-center gap-0.5 text-dark-on-surface cursor-pointer"
                >
                  <motion.span
                    key={`ff-ring-outer-${forwardAction.id}`}
                    initial={{ scale: 0.88, opacity: 0.6 }}
                    animate={{ scale: 1.95, opacity: 0 }}
                    transition={{ duration: 0.78, ease: LIQUID_EASE }}
                    className="absolute inset-0 rounded-full border border-dark-primary/50 pointer-events-none"
                  />
                  <motion.span
                    key={`ff-ring-inner-${forwardAction.id}`}
                    initial={{ scale: 0.82, opacity: 0.55 }}
                    animate={{ scale: 1.48, opacity: 0 }}
                    transition={{ duration: 0.58, delay: 0.07, ease: LIQUID_EASE }}
                    className="absolute inset-0 rounded-full border border-white/40 pointer-events-none"
                  />
                  <motion.span
                    key={`ff-icon-${forwardAction.id}`}
                    initial={{ rotate: 48, scale: 0.82, x: -4 }}
                    animate={{ rotate: 0, scale: 1, x: 0 }}
                    transition={PILL_GLIDE_SPRING}
                    className="flex items-center"
                  >
                    <RotateCw size={32} />
                  </motion.span>
                  <div className="h-4 overflow-hidden flex items-center justify-center">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={forwardAction.amountSeconds ?? 10}
                        initial={{ opacity: 0, x: -12, filter: "blur(3px)" }}
                        animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                        exit={{ opacity: 0, x: 12, filter: "blur(3px)" }}
                        transition={{ duration: 0.24, ease: LIQUID_EASE }}
                        className="font-mono text-mono-time text-dark-on-surface/95 tabular-nums font-medium"
                      >
                        +{forwardAction.amountSeconds ?? 10}s
                      </motion.span>
                    </AnimatePresence>
                  </div>
                </motion.button>

                <div
                  aria-hidden="true"
                  className="flex items-center -space-x-2.5 text-dark-primary/90 pointer-events-none"
                >
                  {CHEVRON_INDICES.map((idx) => (
                    <motion.span
                      key={`ff-chev-${idx}-${forwardAction.id}`}
                      initial={{ opacity: 0.15, x: -8, scale: 0.85 }}
                      animate={{ opacity: [0.2, 1, 0.25], x: [-6, 6, 12], scale: [0.9, 1.15, 0.92] }}
                      transition={{
                        duration: 0.62,
                        delay: idx * 0.085,
                        ease: LIQUID_EASE,
                      }}
                      className="flex items-center"
                    >
                      <ChevronRight size={24} />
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
