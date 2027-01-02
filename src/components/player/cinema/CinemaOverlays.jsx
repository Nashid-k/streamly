import { AnimatePresence, motion } from "framer-motion";
import { CinemaImage } from "../apple/CinemaImage";
import { IconClose, IconPlay } from "./icons";

const EASE = [0.22, 1, 0.36, 1];

function fmt(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function CinemaSubtitleBar({
  text,
  size = "md",
  color = "white",
  background = "glass",
  showSkipIntro = false,
  showSkipOutro = false,
  hasPopupOpen = false,
  onSkipIntro,
  onSkipOutro,
}) {
  const isVisible = Boolean(text) && size !== "off";
  const skipLabel = showSkipIntro ? "Skip Intro" : "Skip Credits";
  const skipVisible = (showSkipIntro || showSkipOutro) && !hasPopupOpen;

  return (
    <div className="sc-subtitle-row">
      <AnimatePresence>
        {isVisible ? (
          <motion.div
            key="sc-sub-pill"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE }}
            className={`sc-subtitle-pill sc-subtitle-pill--${background} sc-sub-${color}`}
          >
            <span className={`np-subtitle-line np-subtitle-line--${size}`}>{text}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {skipVisible ? (
          <motion.button
            key={skipLabel}
            type="button"
            data-player-control-surface="true"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={() => (showSkipIntro ? onSkipIntro?.() : onSkipOutro?.())}
            className="sc-skip-cta"
          >
            {skipLabel}
          </motion.button>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

const RING_RADIUS = 14;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function CinemaUpNext({
  nextEpisode,
  remainingSeconds,
  totalCountdownSeconds,
  onWatchNow,
  onDismiss,
}) {
  const clamped = Math.max(0, Math.min(totalCountdownSeconds, remainingSeconds));
  const ratio = clamped / Math.max(1, totalCountdownSeconds);
  const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);

  return (
    <motion.aside
      aria-label={`Up next: ${nextEpisode.title}`}
      data-player-control-surface="true"
      initial={{ opacity: 0, x: 20, y: 8 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="sc-upnext-card"
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            position: "relative",
            width: 96,
            aspectRatio: "16 / 9",
            borderRadius: 5,
            overflow: "hidden",
            flexShrink: 0,
            background: "#121216",
          }}
        >
          <CinemaImage
            src={nextEpisode.thumbnailUrl}
            alt={nextEpisode.title}
            fallbackTitle={nextEpisode.title}
            className="w-full h-full object-cover"
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(0,0,0,0.48)",
            }}
          >
            <div style={{ position: "relative", width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
                <circle cx="18" cy="18" r={RING_RADIUS} fill="rgba(10,10,12,0.7)" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" />
                <circle
                  cx="18"
                  cy="18"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#ff4d2e"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <span style={{ position: "absolute", fontFamily: "var(--sc-mono)", fontSize: 11, fontWeight: 700 }}>
                {clamped}
              </span>
            </div>
          </div>
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <span className="sc-ep-label block">{nextEpisode.label}</span>
          <p className="sc-ep-title" style={{ margin: "2px 0 0", fontSize: 14 }}>
            {nextEpisode.title}
          </p>
        </div>

        <button
          type="button"
          aria-label="Cancel up next"
          onClick={onDismiss}
          className="sc-ctrl-btn"
          style={{ width: 28, height: 28, alignSelf: "flex-start" }}
        >
          <IconClose size={14} />
        </button>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={onWatchNow} className="sc-btn-primary" style={{ flex: 1, justifyContent: "center", height: 36 }}>
          <IconPlay size={15} />
          <span>Watch Now</span>
        </button>
        <button type="button" onClick={onDismiss} className="sc-btn-secondary" style={{ height: 36 }}>
          Dismiss
        </button>
      </div>
    </motion.aside>
  );
}

export function CinemaPauseOverlay({
  title,
  metaLabel,
  synopsis,
  chapterTitle,
  currentSeconds,
  duration,
  qualityLabel,
  audioLabel,
  onResume,
  onDismissToControls,
}) {
  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentSeconds / duration) * 100)) : 0;

  return (
    <motion.div
      role="dialog"
      aria-label={`Paused preview: ${title}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: EASE }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismissToControls?.();
      }}
      className="sc-pause-slate"
    >
      <div className="sc-pause-content" onClick={(e) => e.stopPropagation()}>
        <span className="sc-pause-eyebrow">You&apos;re watching</span>
        <h2 className="sc-pause-title">{title}</h2>
        <div className="sc-pause-meta">
          {metaLabel ? <span>{metaLabel}</span> : null}
          {metaLabel && qualityLabel ? <span>·</span> : null}
          {qualityLabel ? <span>{qualityLabel}</span> : null}
          {(metaLabel || qualityLabel) && audioLabel ? <span>·</span> : null}
          {audioLabel ? <span>{audioLabel}</span> : null}
        </div>
        {synopsis ? <p className="sc-pause-synopsis">{synopsis}</p> : null}

        <div className="sc-pause-progress">
          <div className="sc-pause-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="sc-pause-meta" style={{ fontSize: 11.5 }}>
          <span>{chapterTitle}</span>
          <span>·</span>
          <span>
            {fmt(currentSeconds)} / {fmt(duration)}
          </span>
        </div>

        <div className="sc-pause-actions">
          <button type="button" onClick={onResume} className="sc-btn-primary">
            <IconPlay size={16} />
            <span>Resume Watching</span>
          </button>
          <button type="button" onClick={onDismissToControls} className="sc-btn-secondary">
            Show Controls
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export function CinemaEpisodeLibrary({
  seasons = [],
  season,
  onSelectSeason,
  episodes = [],
  currentEpisodeNumber,
  watchedEpisodes,
  onSelectEpisode,
  onClose,
}) {
  return (
    <motion.div
      role="dialog"
      aria-label="Episode library"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE }}
      className="sc-library"
      data-player-control-surface="true"
    >
      <div className="sc-library-head">
        <div>
          <span className="sc-header-eyebrow">Episode Library</span>
          <h2 style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 700 }}>Season {season}</h2>
        </div>

        <div className="sc-season-strip">
          {seasons.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSelectSeason?.(s)}
              className={`sc-season-btn ${Number(s) === Number(season) ? "is-active" : ""}`}
            >
              S{s}
            </button>
          ))}
          <button
            type="button"
            aria-label="Close episode library"
            onClick={onClose}
            className="sc-ctrl-btn"
            style={{ marginLeft: 8, border: "1px solid var(--sc-border-strong)" }}
          >
            <IconClose size={16} />
          </button>
        </div>
      </div>

      <div className="sc-library-grid sc-scroll">
        {episodes.map((ep) => {
          const isCurrent = ep.number === currentEpisodeNumber;
          const isWatched = watchedEpisodes?.has?.(`${season}:${ep.number}`);
          return (
            <button
              key={ep.number}
              type="button"
              disabled={ep.aired === false}
              onClick={() => onSelectEpisode?.(ep.number)}
              className={`sc-ep-card ${isCurrent ? "is-current" : ""}`}
              style={{ width: "100%" }}
            >
              <div className="sc-ep-thumb">
                <CinemaImage
                  src={ep.thumbnailUrl}
                  alt={ep.title}
                  fallbackTitle={ep.title}
                  className="w-full h-full object-cover"
                />
                {isWatched ? (
                  <span
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      padding: "2px 6px",
                      borderRadius: 3,
                      background: "rgba(0,0,0,0.8)",
                      fontFamily: "var(--sc-mono)",
                      fontSize: 10,
                      color: "#95ff50",
                    }}
                  >
                    WATCHED
                  </span>
                ) : null}
              </div>
              <span className="sc-ep-label">
                E{ep.number}
                {ep.airLabel ? ` · ${ep.airLabel}` : ep.duration ? ` · ${ep.duration}` : ""}
              </span>
              <span className="sc-ep-title">{ep.title || `Episode ${ep.number}`}</span>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}

const SHORTCUTS = [
  ["Space / K", "Play or pause"],
  ["← / →", "Seek back / forward"],
  ["↑ / ↓", "Volume up / down"],
  ["M", "Mute / unmute"],
  ["F", "Toggle fullscreen"],
  ["C", "Subtitles menu"],
  ["Esc", "Close active menu or exit"],
  ["?", "Toggle this overlay"],
];

export function CinemaShortcuts({ open, onClose }) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-label="Keyboard shortcuts"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose?.();
          }}
          className="sc-modal-backdrop"
        >
          <div className="sc-modal-card" data-player-control-surface="true">
            <div className="sc-popup-head" style={{ marginBottom: 12 }}>
              <span className="sc-popup-title">Keyboard Shortcuts</span>
              <button type="button" aria-label="Close shortcuts" onClick={onClose} className="sc-ctrl-btn" style={{ width: 28, height: 28 }}>
                <IconClose size={15} />
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 18px" }}>
              {SHORTCUTS.map(([key, label]) => (
                <div key={key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 12 }}>
                  <span style={{ color: "var(--sc-text-dim)" }}>{label}</span>
                  <kbd className="sc-kbd">{key}</kbd>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
