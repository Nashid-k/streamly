import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { IconPlay, IconSkipBack } from "../cinema/icons";

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: "spring", stiffness: 360, damping: 28, mass: 0.9 };

export default function ResumeCard({
  offer,
  fmtTime,
  onResume,
  onRestart,
  title = "",
  metaLabel = "",
  posterUrl = "",
  backdropUrl = "",
  duration = 0,
  qualityLabel = "",
  audioLabel = "",
}) {
  const resumeBtnRef = useRef(null);

  useEffect(() => {
    if (offer) {
      resumeBtnRef.current?.focus();
    }
  }, [offer]);

  if (!offer) return null;

  const savedAt = Math.max(0, Number(offer.at) || 0);
  const total = Math.max(0, Number(duration) || 0);
  const hasDuration = total > savedAt && total > 0;
  const pct = hasDuration ? Math.min(99, Math.max(1, (savedAt / total) * 100)) : 0;
  const remaining = hasDuration ? Math.max(0, total - savedAt) : 0;
  const savedLabel = fmtTime(savedAt);
  const totalLabel = hasDuration ? fmtTime(total) : "";
  const remainingLabel = hasDuration ? fmtTime(remaining) : "";

  const metaParts = [metaLabel, qualityLabel, audioLabel].filter(Boolean);

  return (
    <motion.div
      key="sc-resume-scrim"
      className="sc-resume-scrim"
      data-player-control-surface="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      onClick={(e) => e.stopPropagation()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`Resume from ${savedLabel}`}
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        transition={SPRING}
        className="sc-resume-card"
      >
        <div className="sc-resume-accent-bar" aria-hidden="true" />

        {backdropUrl ? (
          <div className="sc-resume-backdrop" aria-hidden="true">
            <img src={backdropUrl} alt="" className="sc-resume-backdrop-img" />
            <div className="sc-resume-backdrop-scrim" />
          </div>
        ) : null}

        <div className="sc-resume-inner">
          {/* Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.05, ease: EASE }}
            className="sc-resume-eyebrow-row"
          >
            <span className="sc-resume-eyebrow">
              <span className="sc-resume-dot" aria-hidden="true" />
              Continue Playback
            </span>
            {hasDuration ? (
              <span className="sc-resume-pct-chip">{Math.round(pct)}% Watched</span>
            ) : (
              <span className="sc-resume-pct-chip">Saved Session</span>
            )}
          </motion.div>

          {/* Main Content Row */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.09, ease: EASE }}
            className="sc-resume-body"
          >
            {posterUrl ? (
              <div className="sc-resume-poster">
                <img src={posterUrl} alt={title || "Title poster"} className="sc-resume-poster-img" />
                <div className="sc-resume-poster-badge" aria-hidden="true">
                  <IconPlay size={14} />
                </div>
              </div>
            ) : (
              <div className="sc-resume-glyph" aria-hidden="true">
                <IconPlay size={22} />
              </div>
            )}

            <div className="sc-resume-copy">
              <h3 className="sc-resume-title">{title || "Resume Watching?"}</h3>
              {metaParts.length > 0 ? (
                <p className="sc-resume-meta">{metaParts.join(" · ")}</p>
              ) : null}
              <p className="sc-resume-desc">
                Saved at <span className="sc-resume-time-hi">{savedLabel}</span>
                {remainingLabel ? (
                  <>
                    {" · "}
                    <span className="sc-resume-time-dim">{remainingLabel} remaining</span>
                  </>
                ) : (
                  ". Pick up where you paused or start fresh."
                )}
              </p>
            </div>
          </motion.div>

          {/* Progress Timeline */}
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: 0.13, ease: EASE }}
            className="sc-resume-progress-wrap"
          >
            <div className="sc-resume-track" aria-hidden="true">
              <motion.div
                className="sc-resume-fill"
                initial={{ width: "0%" }}
                animate={{ width: hasDuration ? `${pct}%` : "28%" }}
                transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
              />
              {hasDuration ? (
                <motion.span
                  className="sc-resume-dot-marker"
                  initial={{ left: "0%", opacity: 0 }}
                  animate={{ left: `${pct}%`, opacity: 1 }}
                  transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
                />
              ) : null}
            </div>
            <div className="sc-resume-timecodes">
              <span>00:00</span>
              <span className="sc-resume-timecode-now">{savedLabel}</span>
              <span>{totalLabel || "END"}</span>
            </div>
          </motion.div>

          {/* Actions */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: 0.17, ease: EASE }}
            className="sc-resume-actions"
          >
            <motion.button
              ref={resumeBtnRef}
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              className="sc-resume-btn-primary"
              onClick={() => onResume(savedAt)}
              aria-label={`Resume from ${savedLabel}`}
            >
              <IconPlay size={14} />
              <span>Resume {savedLabel}</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              className="sc-resume-btn-secondary"
              onClick={onRestart}
              aria-label="Restart from the beginning"
            >
              <IconSkipBack size={15} />
              <span>Start Over</span>
            </motion.button>
          </motion.div>

          {/* Subtle keyboard hint */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, delay: 0.22 }}
            className="sc-resume-hint"
            aria-hidden="true"
          >
            <span className="sc-resume-kbd">Enter</span>
            <span>to resume</span>
            <span className="sc-resume-hint-sep">·</span>
            <span>Scrub timeline anytime</span>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}
