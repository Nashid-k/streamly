import { AnimatePresence, motion } from "framer-motion";
import { LIQUID_EASE, LIQUID_SPRING, liquidButtonMotion } from "./motion";

/* Live subtitle pill plus the contextual Skip Intro / Skip Credits action. */
export function SubtitleBanner({
  text,
  size = "md",
  color = "white",
  background = "glass",
  showSkipIntro = false,
  showSkipOutro = false,
  hasPopupOpen = false,
  onSkipIntro,
  onSkipOutro,
  focusedId,
  onFocusId,
}) {
  const isVisible = Boolean(text) && size !== "off";

  const sizeClass =
    size === "sm"
      ? "np-subtitle-line--sm font-label"
      : size === "lg"
        ? "np-subtitle-line--lg font-headline"
        : size === "xl"
          ? "np-subtitle-line--xl font-headline"
          : "np-subtitle-line--md font-body";

  const colorClass =
    color === "yellow"
      ? "text-dark-tertiary"
      : color === "cyan"
        ? "text-dark-secondary"
        : color === "green"
          ? "text-[#95ff50]"
          : "text-dark-on-surface";

  const bgClass =
    background === "solid"
      ? "ap-subtitle-pill--solid"
      : background === "none"
        ? "ap-subtitle-pill--none"
        : background === "outline"
          ? "ap-subtitle-pill--outline"
          : "ap-subtitle-pill--glass";

  const skipLabel = showSkipIntro ? "Skip Intro" : "Skip Credits";
  const skipId = showSkipIntro ? "skip-intro" : "skip-outro";
  const skipVisible = (showSkipIntro || showSkipOutro) && !hasPopupOpen;

  return (
    <div className="ap-subtitle-row">
      <AnimatePresence>
        {isVisible ? (
          <motion.div
            key="subtitle-pill"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.22, ease: LIQUID_EASE }}
            className={`ap-subtitle-pill ${size === "xl" ? "ap-subtitle-pill--xl" : ""} ${bgClass} ${colorClass}`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={text}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: LIQUID_EASE }}
                className={`inline-block np-subtitle-line ${sizeClass}`}
              >
                {text}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {skipVisible ? (
          <motion.button
            key={skipId}
            type="button"
            data-focus-id={skipId}
            data-player-control-surface="true"
            initial={{ opacity: 0, x: 24, scale: 0.9, filter: "blur(8px)" }}
            animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: 20, scale: 0.9, filter: "blur(8px)" }}
            transition={{ ...LIQUID_SPRING, opacity: { duration: 0.26, ease: LIQUID_EASE } }}
            whileHover={liquidButtonMotion.whileHover}
            whileTap={liquidButtonMotion.whileTap}
            onClick={() => {
              onFocusId?.("");
              if (showSkipIntro) onSkipIntro?.();
              else onSkipOutro?.();
            }}
            className={`tv-focus liquid-glass ap-skip-btn font-headline text-title-md ${
              focusedId === skipId ? "is-focused" : ""
            }`}
          >
            {skipLabel}
          </motion.button>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default SubtitleBanner;
