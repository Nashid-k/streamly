import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import {
  IconAudio,
  IconCaptions,
  IconEpisodes,
  IconFullscreenEnter,
  IconFullscreenExit,
  IconNextEp,
  IconPause,
  IconPip,
  IconPlay,
  IconPrevEp,
  IconSettings,
  IconSkipBack,
  IconSkipForward,
  IconVolumeHigh,
  IconVolumeLow,
  IconVolumeMute,
} from "./icons";

function formatTime(seconds) {
  const clamped = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const SPEED_CYCLE = [0.75, 1, 1.25, 1.5, 2];
const EASE = [0.22, 1, 0.36, 1];
const TAB_SPRING = { type: "spring", stiffness: 460, damping: 34, mass: 0.75 };

export function CinemaControlDeck({
  currentSeconds,
  duration,
  bufferedRatio = 0,
  isPlaying,
  volume,
  isMuted,
  activeTab,
  activePopup,
  iconSize = "md",
  skipSeconds = 10,
  chapters = [],
  isSeries = false,
  episodeCount = 0,
  showEpisodeNav = false,
  prevDisabled = true,
  nextDisabled = true,
  onPrevEpisode,
  onNextEpisode,
  previewUrl,
  previewBox,
  hoverRatio,
  scrubDragging = false,
  scrubRef,
  onScrubDown,
  onScrubMove,
  onScrubUp,
  onScrubCancel,
  onScrubLeave,
  onScrubFocus,
  onScrubKeyDown,
  onChangeVolume,
  onVolumeHoverChange,
  onToggleMute,
  onTogglePlay,
  onRewind10,
  onForward10,
  onForwardHoldStart,
  onForwardHoldEnd,
  onSelectTab,
  onOpenLibrary,
  onTogglePopup,
  popupSlot,
  pipSupported = false,
  pipActive = false,
  onTogglePip,
  isFullscreen = false,
  onToggleFullscreen,
  volumeBoost = 1,
  onChangeVolumeBoost,
  playbackRate = 1,
  onCycleSpeed,
  subtitleEnabled = false,
}) {
  const scrubberRef = scrubRef;
  const volumeTrackRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverPercent, setHoverPercent] = useState(null);
  const [volumeHovered, setVolumeHovered] = useState(false);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [showRemaining, setShowRemaining] = useState(false);
  const [skipPulse, setSkipPulse] = useState({ rw: 0, ff: 0 });

  const durNum = Number(duration) || 0;
  const curNum = Number(currentSeconds) || 0;
  const effectiveVolume = isMuted ? 0 : Math.round((Number(volume) || 0) * 100);
  const progressPercent = durNum > 0 ? Math.min(100, Math.max(0, (curNum / durNum) * 100)) : 0;
  const bufferedPercent = Math.min(
    100,
    Math.max(progressPercent, (Number(bufferedRatio) || 0) * 100)
  );

  const pointerPercent = hoverRatio != null ? hoverRatio * 100 : hoverPercent;
  const hoverSeconds =
    pointerPercent != null && durNum > 0 ? Math.round((pointerPercent / 100) * durNum) : null;

  const hoveredChapter = useMemo(() => {
    if (hoverSeconds === null) return chapters[0] || null;
    for (let i = chapters.length - 1; i >= 0; i--) {
      if (hoverSeconds >= chapters[i].start) return chapters[i];
    }
    return chapters[0] || null;
  }, [chapters, hoverSeconds]);

  const clampedPreviewLeft =
    pointerPercent !== null ? Math.min(91, Math.max(9, pointerPercent)) : 50;

  const calcVol = (clientX) => {
    const el = volumeTrackRef.current;
    if (!el) return effectiveVolume;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return effectiveVolume;
    return Math.round(Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * 100);
  };

  const iconSz = iconSize === "sm" ? 17 : iconSize === "lg" ? 22 : 19;
  const playSz = iconSize === "sm" ? 18 : iconSize === "lg" ? 23 : 20;

  const handleScrubPtr = (e, fn) => {
    const el = scrubberRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setHoverPercent(Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)));
      }
    }
    fn?.(e);
  };

  const handleQuickSpeed = () => {
    if (typeof onCycleSpeed === "function") {
      const idx = SPEED_CYCLE.findIndex((s) => Math.abs(s - Number(playbackRate || 1)) < 0.05);
      onCycleSpeed(SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length]);
    } else {
      onTogglePopup?.("settings");
    }
  };

  const tabs = [
    { id: "info", label: "Info" },
    ...(chapters.length > 0 || (isSeries && episodeCount > 0)
      ? [{ id: "chapters", label: isSeries ? "Episodes" : "Chapters" }]
      : []),
  ];

  const rightTime = showRemaining
    ? `-${formatTime(Math.max(0, durNum - curNum))}`
    : formatTime(durNum);

  const volKey = effectiveVolume === 0 ? "mute" : effectiveVolume < 50 ? "low" : "high";

  return (
    <div className="sc-deck" data-player-control-surface="true">
      <div className="sc-popup-anchor">{popupSlot}</div>

      {/* Row 1: Full-width edge-to-edge precision timeline */}
      <div
        ref={scrubberRef}
        role="slider"
        aria-label="Seek timeline"
        aria-valuemin={0}
        aria-valuemax={Math.round(durNum)}
        aria-valuenow={Math.round(curNum)}
        tabIndex={0}
        onFocus={() => onScrubFocus?.()}
        onKeyDown={(e) => onScrubKeyDown?.(e)}
        onPointerDown={(e) => {
          setIsDragging(true);
          handleScrubPtr(e, onScrubDown);
        }}
        onPointerMove={(e) => handleScrubPtr(e, onScrubMove)}
        onPointerUp={(e) => {
          setIsDragging(false);
          onScrubUp?.(e);
        }}
        onPointerCancel={(e) => {
          setIsDragging(false);
          onScrubCancel?.(e);
        }}
        onPointerLeave={() => {
          if (!isDragging) setHoverPercent(null);
          onScrubLeave?.();
        }}
        className={`sc-timeline-hit ${isDragging || scrubDragging ? "is-dragging" : ""}`}
      >
        <div className="sc-timeline-track">
          <div className="sc-timeline-buffer" style={{ width: `${bufferedPercent}%` }} />
          <div className="sc-timeline-fill" style={{ width: `${progressPercent}%` }} />

          {pointerPercent !== null ? (
            <span
              className="sc-timeline-ghost"
              style={{ left: `${pointerPercent}%` }}
              aria-hidden="true"
            />
          ) : null}

          {chapters
            .filter((ch) => ch.start > 0 && durNum > 0)
            .map((ch, idx) => (
              <span
                key={`ch-${idx}-${ch.start}`}
                title={ch.title}
                className={`sc-chapter-tick ${/credit/i.test(String(ch.title || "")) ? "is-credits" : ""}`}
                style={{ left: `${(ch.start / durNum) * 100}%` }}
              />
            ))}

          <AnimatePresence>
            {pointerPercent !== null && hoverSeconds !== null ? (
              <motion.div
                key="sc-preview"
                initial={{ opacity: 0, y: 8, scale: 0.94, x: "-50%" }}
                animate={{ opacity: 1, y: 0, scale: 1, x: "-50%", left: `${clampedPreviewLeft}%` }}
                exit={{ opacity: 0, y: 6, scale: 0.95, x: "-50%" }}
                transition={{
                  left: { type: "spring", stiffness: 460, damping: 36, mass: 0.7 },
                  y: { duration: 0.16, ease: EASE },
                  scale: { duration: 0.16, ease: EASE },
                  opacity: { duration: 0.12, ease: EASE },
                }}
                className="sc-preview-card"
              >
                <div className="sc-preview-frame">
                  {previewUrl && previewBox ? (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage: `url("${previewUrl}")`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }}
                      aria-hidden="true"
                    />
                  ) : hoveredChapter?.thumbnailUrl ? (
                    <img
                      src={hoveredChapter.thumbnailUrl}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : null}
                  <span className="sc-preview-time">{formatTime(hoverSeconds)}</span>
                </div>
                {hoveredChapter?.title ? (
                  <p className="sc-preview-chapter">{hoveredChapter.title}</p>
                ) : null}
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="sc-playhead" style={{ left: `${progressPercent}%` }} />
        </div>
      </div>

      {/* Row 2: Clean 3-zone architectural transport console */}
      <div className="sc-controls-row">
        {/* LEFT: Vermilion Play + Prev/Next + Skip + Timecode + Volume */}
        <div className="sc-zone sc-zone--left">
          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92 }}
            transition={{ duration: 0.14, ease: EASE }}
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="sc-play-btn"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isPlaying ? "pause" : "play"}
                initial={{ opacity: 0, scale: 0.72, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.72, rotate: 10 }}
                transition={{ duration: 0.12, ease: EASE }}
                style={{ display: "inline-flex" }}
              >
                {isPlaying ? <IconPause size={playSz} /> : <IconPlay size={playSz} />}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          {showEpisodeNav ? (
            <motion.button
              type="button"
              whileTap={prevDisabled ? undefined : { scale: 0.9, x: -1.5 }}
              disabled={prevDisabled}
              onClick={onPrevEpisode}
              aria-label="Previous episode"
              className="sc-ctrl-btn"
            >
              <IconPrevEp size={17} />
            </motion.button>
          ) : null}

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              setSkipPulse((p) => ({ ...p, rw: p.rw + 1 }));
              onRewind10?.();
            }}
            aria-label={`Rewind ${skipSeconds} seconds`}
            className="sc-ctrl-btn"
          >
            <motion.span
              key={`rw-${skipPulse.rw}`}
              initial={skipPulse.rw > 0 ? { rotate: -22 } : false}
              animate={{ rotate: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 20 }}
              style={{ display: "inline-flex" }}
            >
              <IconSkipBack size={iconSz + 2} label={String(skipSeconds)} />
            </motion.span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onPointerDown={(e) => onForwardHoldStart?.(e)}
            onPointerUp={(e) => onForwardHoldEnd?.(e)}
            onPointerLeave={(e) => onForwardHoldEnd?.(e)}
            onPointerCancel={(e) => onForwardHoldEnd?.(e)}
            onClick={() => {
              setSkipPulse((p) => ({ ...p, ff: p.ff + 1 }));
              onForward10?.();
            }}
            aria-label={`Forward ${skipSeconds} seconds`}
            className="sc-ctrl-btn"
          >
            <motion.span
              key={`ff-${skipPulse.ff}`}
              initial={skipPulse.ff > 0 ? { rotate: 22 } : false}
              animate={{ rotate: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 20 }}
              style={{ display: "inline-flex" }}
            >
              <IconSkipForward size={iconSz + 2} label={String(skipSeconds)} />
            </motion.span>
          </motion.button>

          {showEpisodeNav ? (
            <motion.button
              type="button"
              whileTap={nextDisabled ? undefined : { scale: 0.9, x: 1.5 }}
              disabled={nextDisabled}
              onClick={onNextEpisode}
              aria-label="Next episode"
              className="sc-ctrl-btn"
            >
              <IconNextEp size={17} />
            </motion.button>
          ) : null}

          {/* Expandable Volume */}
          <div
            className={`sc-vol-group ${volumeHovered || isDraggingVolume ? "is-open" : ""}`}
            onMouseEnter={() => {
              setVolumeHovered(true);
              onVolumeHoverChange?.(true);
            }}
            onMouseLeave={() => {
              setVolumeHovered(false);
              onVolumeHoverChange?.(false);
            }}
            onWheel={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onChangeVolume(Math.min(100, Math.max(0, effectiveVolume + (e.deltaY < 0 ? 5 : -5))));
            }}
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
              aria-pressed={effectiveVolume === 0}
              onClick={onToggleMute}
              className={`sc-ctrl-btn ${effectiveVolume === 0 ? "is-active" : ""}`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={volKey}
                  initial={{ opacity: 0, scale: 0.78 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.78 }}
                  transition={{ duration: 0.12, ease: EASE }}
                  style={{ display: "inline-flex" }}
                >
                  {effectiveVolume === 0 ? (
                    <IconVolumeMute size={iconSz} />
                  ) : effectiveVolume < 50 ? (
                    <IconVolumeLow size={iconSz} />
                  ) : (
                    <IconVolumeHigh size={iconSz} />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            <div className="sc-vol-drawer">
              <div
                ref={volumeTrackRef}
                role="slider"
                aria-label="Volume"
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={effectiveVolume}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                    e.preventDefault();
                    e.stopPropagation();
                    onChangeVolume(Math.min(100, effectiveVolume + 5));
                  } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                    e.preventDefault();
                    e.stopPropagation();
                    onChangeVolume(Math.max(0, effectiveVolume - 5));
                  }
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  setIsDraggingVolume(true);
                  onChangeVolume(calcVol(e.clientX));
                }}
                onPointerMove={(e) => {
                  if (!isDraggingVolume) return;
                  onChangeVolume(calcVol(e.clientX));
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  setIsDraggingVolume(false);
                }}
                onPointerCancel={() => setIsDraggingVolume(false)}
                className="sc-vol-hit"
              >
                <div className="sc-vol-track">
                  <div className="sc-vol-fill" style={{ width: `${effectiveVolume}%` }} />
                  <div className="sc-vol-thumb" style={{ left: `${effectiveVolume}%` }} />
                </div>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                aria-label={volumeBoost > 1 ? `Volume boost ${volumeBoost}×` : "Cycle volume boost"}
                onClick={() => onChangeVolumeBoost?.(volumeBoost === 1 ? 1.5 : volumeBoost === 1.5 ? 2 : 1)}
                className={`sc-boost-chip ${volumeBoost > 1 ? "is-active" : ""}`}
              >
                {volumeBoost}×
              </motion.button>
            </div>
          </div>

          {/* Inline Timecode */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setShowRemaining((v) => !v)}
            title={showRemaining ? "Show total duration" : "Show remaining time"}
            aria-label={showRemaining ? `Remaining time ${rightTime}` : `Total duration ${rightTime}`}
            className="sc-timecode-btn"
          >
            <span>{formatTime(curNum)}</span>
            <span className="sc-timecode-sep">/</span>
            <span className="sc-timecode-total">{rightTime}</span>
          </motion.button>
        </div>

        {/* CENTER: Info / Episodes Tabs */}
        <div className="sc-zone sc-zone--center">
          <div className="sc-tabs" role="tablist" aria-label="Player content tabs">
            {tabs.map((tab) => {
              const isActive = activePopup === "none" && activeTab === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onSelectTab(tab.id)}
                  className={`sc-tab-btn ${isActive ? "is-active" : ""}`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="sc-active-tab-pill"
                      transition={TAB_SPRING}
                      className="sc-tab-pill"
                    />
                  ) : null}
                  <span className="sc-tab-label">{tab.label}</span>
                </motion.button>
              );
            })}
          </div>

          {isSeries && episodeCount > 0 && typeof onOpenLibrary === "function" ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              aria-label="Open episode library"
              onClick={onOpenLibrary}
              title="All Episodes"
              className="sc-ctrl-btn"
              style={{ width: 34, height: 34 }}
            >
              <IconEpisodes size={15} />
            </motion.button>
          ) : null}
        </div>

        {/* RIGHT: Speed, Captions, Audio, Settings, PiP, Fullscreen */}
        <div className="sc-zone sc-zone--right">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={handleQuickSpeed}
            aria-label={`Playback speed ${Number(playbackRate || 1)}×`}
            title="Click to cycle speed"
            className={`sc-speed-btn ${Math.abs(Number(playbackRate || 1) - 1) > 0.01 ? "is-active" : ""}`}
          >
            <motion.span
              key={Number(playbackRate || 1)}
              initial={{ opacity: 0.4, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, ease: EASE }}
              style={{ display: "inline-block" }}
            >
              {Number(playbackRate || 1)}×
            </motion.span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            aria-expanded={activePopup === "subtitles"}
            onClick={() => onTogglePopup("subtitles")}
            aria-label="Subtitles"
            className={`sc-ctrl-btn ${activePopup === "subtitles" ? "is-active" : ""}`}
          >
            <IconCaptions size={iconSz} active={activePopup === "subtitles"} />
            {subtitleEnabled ? (
              <motion.span
                layoutId="sc-sub-dot"
                className="sc-active-bar"
                aria-hidden="true"
              />
            ) : null}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            aria-expanded={activePopup === "audio"}
            onClick={() => onTogglePopup("audio")}
            aria-label="Audio options"
            className={`sc-ctrl-btn ${activePopup === "audio" ? "is-active" : ""}`}
          >
            <IconAudio size={iconSz} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            aria-expanded={activePopup === "settings"}
            onClick={() => onTogglePopup("settings")}
            aria-label="Playback settings"
            className={`sc-ctrl-btn ${activePopup === "settings" ? "is-active" : ""}`}
          >
            <motion.span
              animate={{ rotate: activePopup === "settings" ? 90 : 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 24 }}
              style={{ display: "inline-flex" }}
            >
              <IconSettings size={iconSz} />
            </motion.span>
          </motion.button>

          {pipSupported ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              aria-label={pipActive ? "Exit picture-in-picture" : "Picture-in-picture"}
              aria-pressed={pipActive}
              onClick={() => onTogglePip?.()}
              className={`sc-ctrl-btn ${pipActive ? "is-active" : ""}`}
            >
              <IconPip size={iconSz} />
            </motion.button>
          ) : null}

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={() => onToggleFullscreen?.()}
            className="sc-ctrl-btn"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isFullscreen ? "exit" : "enter"}
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.78 }}
                transition={{ duration: 0.12, ease: EASE }}
                style={{ display: "inline-flex" }}
              >
                {isFullscreen ? <IconFullscreenExit size={iconSz} /> : <IconFullscreenEnter size={iconSz} />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

export default CinemaControlDeck;
