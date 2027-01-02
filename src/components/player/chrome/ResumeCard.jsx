import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Play, RotateCcw } from "lucide-react";

export default function ResumeCard({ offer, fmtTime, onResume, onRestart }) {
  const resumeBtnRef = useRef(null);

  useEffect(() => {
    if (offer) {
      resumeBtnRef.current?.focus();
    }
  }, [offer]);

  return (
    <>
      {offer && (
        <div className="np-resume-scrim" onClick={(e) => e.stopPropagation()}>
          <motion.div
            key="np-resume"
            role="dialog"
            aria-modal="true"
            aria-label={`Resume from ${fmtTime(offer.at)}`}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="np-resume-card"
          >
            <div className="np-resume-eyebrow">
              <span className="np-resume-dot" aria-hidden="true" />
              <span>Continue Playback</span>
            </div>

            <div className="np-resume-head">
              <div className="np-resume-badge" aria-hidden="true">
                <Play size={20} fill="currentColor" />
              </div>
              <div>
                <h3 className="np-resume-title">Resume Watching?</h3>
                <p className="np-resume-text">
                  Saved at <b>{fmtTime(offer.at)}</b>. Pick up right where you paused or start fresh.
                </p>
              </div>
            </div>

            <div className="np-resume-actions">
              <button
                ref={resumeBtnRef}
                type="button"
                className="np-resume-btn nxb"
                onClick={() => onResume(offer.at)}
                aria-label={`Resume from ${fmtTime(offer.at)}`}
              >
                <Play size={15} fill="currentColor" aria-hidden="true" />
                <span>Resume {fmtTime(offer.at)}</span>
              </button>

              <button
                type="button"
                className="np-restart-btn row"
                onClick={onRestart}
                aria-label="Restart from the beginning"
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Start Over</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}
