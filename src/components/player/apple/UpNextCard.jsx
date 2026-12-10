import { motion } from "framer-motion";
import { Play, X } from "lucide-react";
import { BUTTON_LIQUID_SPRING, LIQUID_EASE, LIQUID_SPRING, liquidButtonMotion } from "./motion";
import { CinemaImage } from "./CinemaImage";

const RING_RADIUS = 14;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/* End-of-episode countdown card. */
export function UpNextCard({
  nextEpisode,
  remainingSeconds,
  totalCountdownSeconds,
  onWatchNow,
  onDismiss,
}) {
  const clampedRemaining = Math.max(0, Math.min(totalCountdownSeconds, remainingSeconds));
  const progressRatio = clampedRemaining / Math.max(1, totalCountdownSeconds);
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);

  return (
    <motion.aside
      aria-label={`Up next: ${nextEpisode.title}`}
      data-player-control-surface="true"
      initial={{ opacity: 0, x: 34, y: 12, scale: 0.92, filter: "blur(12px)" }}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, x: 28, y: 8, scale: 0.94, filter: "blur(10px)" }}
      transition={{
        ...LIQUID_SPRING,
        opacity: { duration: 0.34, ease: LIQUID_EASE },
        filter: { duration: 0.38, ease: LIQUID_EASE },
      }}
      className="liquid-glass pointer-events-auto w-[340px] rounded-xl p-gutter-md flex flex-col gap-gutter-md shadow-2xl"
    >
      <div className="flex items-center gap-gutter-md">
        <div className="relative w-28 aspect-video rounded-md overflow-hidden shrink-0 border border-white/15">
          <CinemaImage
            src={nextEpisode.thumbnailUrl}
            alt={nextEpisode.title}
            fallbackTitle={nextEpisode.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-dark-surface-container-lowest/45 flex items-center justify-center">
            <div className="relative w-9 h-9 flex items-center justify-center">
              <svg className="w-9 h-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <circle
                  cx="18"
                  cy="18"
                  r={RING_RADIUS}
                  fill="rgba(14,14,16,0.65)"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="2.5"
                />
                <motion.circle
                  cx="18"
                  cy="18"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#AAC7FF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 0.45, ease: LIQUID_EASE }}
                />
              </svg>
              <span className="absolute font-mono text-[11px] text-dark-on-surface tabular-nums">
                {clampedRemaining}
              </span>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <span className="font-label text-label-sm text-dark-primary block truncate">
            {nextEpisode.label}
          </span>
          <p className="font-headline text-title-md text-dark-on-surface truncate">
            {nextEpisode.title}
          </p>
        </div>

        <motion.button
          type="button"
          aria-label="Cancel up next"
          whileHover={{ scale: 1.12 }}
          whileTap={{ scale: 0.9 }}
          transition={BUTTON_LIQUID_SPRING}
          onClick={onDismiss}
          className="self-start w-7 h-7 rounded-full glass-track hover:bg-dark-surface-bright/60 flex items-center justify-center text-dark-on-surface-variant hover:text-dark-on-surface transition-colors cursor-pointer shrink-0"
        >
          <X size={16} aria-hidden="true" />
        </motion.button>
      </div>

      <div className="flex items-center gap-gutter-sm">
        <motion.button
          type="button"
          {...liquidButtonMotion}
          onClick={onWatchNow}
          className="flex-1 py-2 px-gutter-md rounded-full bg-dark-on-surface text-dark-surface-container-lowest font-label text-label-lg font-semibold flex items-center justify-center gap-1.5 shadow-md cursor-pointer whitespace-nowrap"
        >
          <Play size={18} fill="currentColor" aria-hidden="true" />
          <span>Watch Now</span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          transition={BUTTON_LIQUID_SPRING}
          onClick={onDismiss}
          className="glass-track py-2 px-gutter-md rounded-full hover:bg-dark-surface-bright/50 font-label text-label-sm text-dark-on-surface transition-colors cursor-pointer whitespace-nowrap"
        >
          Dismiss
        </motion.button>
      </div>
    </motion.aside>
  );
}

export default UpNextCard;
