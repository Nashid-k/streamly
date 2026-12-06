// Center-screen Resume Watching prompt.
//
// Displayed when the title/episode has a saved watch position. Pauses the video
// and gives the viewer two clear choices on the center of the screen:
//   1. "Resume Watching" (seeks to the saved timestamp and starts playback)
//   2. "Start Over" (starts playback from 0:00)
//
// Follows player-v4 design tokens: dark charcoal background, subtle border,
// smooth spring animation, theme accent, and accessible button semantics.
import { useEffect, useRef } from "react";
import { IconPlay } from "./icons";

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
          <div
            key="np-resume"
            role="dialog"
            aria-modal="true"
            aria-label={`Resume from ${fmtTime(offer.at)}`}
            className="np-resume-card"
          >
            {/* Accent-tinted play badge */}
            <div className="np-resume-badge">
              <IconPlay size={24} />
            </div>

            <h3 className="np-resume-title">Resume Watching?</h3>

            <p className="np-resume-text">
              You left off at <b>{fmtTime(offer.at)}</b>. Would you like to continue or start over?
            </p>

            {/* Action buttons */}
            <div className="np-resume-actions">
              <button
                ref={resumeBtnRef}
                type="button"
                className="np-resume-btn nxb"
                onClick={() => onResume(offer.at)}
                aria-label={`Resume from ${fmtTime(offer.at)}`}
              >
                <IconPlay size={16} />
                Resume from {fmtTime(offer.at)}
              </button>

              <button
                type="button"
                className="np-restart-btn row"
                onClick={onRestart}
                aria-label="Restart from the beginning"
              >
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <use href="#i-rew" />
                </svg>
                Start Over
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
