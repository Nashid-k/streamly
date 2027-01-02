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
                initial={{ opacity: 0, y: 6, scale: 0.95, x: "-50%" }}
                animate={{ opacity: 1, y: 0, scale: 1, x: "-50%", left: `${clampedPreviewLeft}%` }}
                exit={{ opacity: 0, y: 4, scale: 0.96, x: "-50%" }}
                transition={{ duration: 0.14, ease: EASE }}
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
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="sc-play-btn"
          >
            {isPlaying ? <IconPause size={playSz} /> : <IconPlay size={playSz} />}
          </button>

          {showEpisodeNav ? (
            <button
              type="button"
              disabled={prevDisabled}
              onClick={onPrevEpisode}
              aria-label="Previous episode"
              className="sc-ctrl-btn"
            >
              <IconPrevEp size={17} />
            </button>
          ) : null}

          <button
            type="button"
            onClick={onRewind10}
            aria-label={`Rewind ${skipSeconds} seconds`}
            className="sc-ctrl-btn"
          >
            <IconSkipBack size={iconSz + 2} label={String(skipSeconds)} />
          </button>

          <button
            type="button"
            onPointerDown={(e) => onForwardHoldStart?.(e)}
            onPointerUp={(e) => onForwardHoldEnd?.(e)}
            onPointerLeave={(e) => onForwardHoldEnd?.(e)}
            onPointerCancel={(e) => onForwardHoldEnd?.(e)}
            onClick={onForward10}
            aria-label={`Forward ${skipSeconds} seconds`}
            className="sc-ctrl-btn"
          >
            <IconSkipForward size={iconSz + 2} label={String(skipSeconds)} />
          </button>

          {showEpisodeNav ? (
            <button
              type="button"
              disabled={nextDisabled}
              onClick={onNextEpisode}
              aria-label="Next episode"
              className="sc-ctrl-btn"
            >
              <IconNextEp size={17} />
            </button>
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
            <button
              type="button"
              aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
              aria-pressed={effectiveVolume === 0}
              onClick={onToggleMute}
              className={`sc-ctrl-btn ${effectiveVolume === 0 ? "is-active" : ""}`}
            >
              {effectiveVolume === 0 ? (
                <IconVolumeMute size={iconSz} />
              ) : effectiveVolume < 50 ? (
                <IconVolumeLow size={iconSz} />
              ) : (
                <IconVolumeHigh size={iconSz} />
              )}
            </button>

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
              <button
                type="button"
                aria-label={volumeBoost > 1 ? `Volume boost ${volumeBoost}×` : "Cycle volume boost"}
                onClick={() => onChangeVolumeBoost?.(volumeBoost === 1 ? 1.5 : volumeBoost === 1.5 ? 2 : 1)}
                className={`sc-boost-chip ${volumeBoost > 1 ? "is-active" : ""}`}
              >
                {volumeBoost}×
              </button>
            </div>
          </div>

          {/* Inline Timecode */}
          <button
            type="button"
            onClick={() => setShowRemaining((v) => !v)}
            title={showRemaining ? "Show total duration" : "Show remaining time"}
            aria-label={showRemaining ? `Remaining time ${rightTime}` : `Total duration ${rightTime}`}
            className="sc-timecode-btn"
          >
            <span>{formatTime(curNum)}</span>
            <span className="sc-timecode-sep">/</span>
            <span className="sc-timecode-total">{rightTime}</span>
          </button>
        </div>

        {/* CENTER: Info / Episodes Tabs */}
        <div className="sc-zone sc-zone--center">
          <div className="sc-tabs" role="tablist" aria-label="Player content tabs">
            {tabs.map((tab) => {
              const isActive = activePopup === "none" && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectTab(tab.id)}
                  className={`sc-tab-btn ${isActive ? "is-active" : ""}`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="sc-active-tab-pill"
                      transition={{ duration: 0.2, ease: EASE }}
                      className="sc-tab-pill"
                    />
                  ) : null}
                  <span className="sc-tab-label">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {isSeries && episodeCount > 0 && typeof onOpenLibrary === "function" ? (
            <button
              type="button"
              aria-label="Open episode library"
              onClick={onOpenLibrary}
              title="All Episodes"
              className="sc-ctrl-btn"
              style={{ width: 34, height: 34 }}
            >
              <IconEpisodes size={15} />
            </button>
          ) : null}
        </div>

        {/* RIGHT: Speed, Captions, Audio, Settings, PiP, Fullscreen */}
        <div className="sc-zone sc-zone--right">
          <button
            type="button"
            onClick={handleQuickSpeed}
            aria-label={`Playback speed ${Number(playbackRate || 1)}×`}
            title="Click to cycle speed"
            className={`sc-speed-btn ${Math.abs(Number(playbackRate || 1) - 1) > 0.01 ? "is-active" : ""}`}
          >
            {Number(playbackRate || 1)}×
          </button>

          <button
            type="button"
            aria-expanded={activePopup === "subtitles"}
            onClick={() => onTogglePopup("subtitles")}
            aria-label="Subtitles"
            className={`sc-ctrl-btn ${activePopup === "subtitles" ? "is-active" : ""}`}
          >
            <IconCaptions size={iconSz} active={activePopup === "subtitles"} />
            {subtitleEnabled ? <span className="sc-active-bar" aria-hidden="true" /> : null}
          </button>

          <button
            type="button"
            aria-expanded={activePopup === "audio"}
            onClick={() => onTogglePopup("audio")}
            aria-label="Audio options"
            className={`sc-ctrl-btn ${activePopup === "audio" ? "is-active" : ""}`}
          >
            <IconAudio size={iconSz} />
          </button>

          <button
            type="button"
            aria-expanded={activePopup === "settings"}
            onClick={() => onTogglePopup("settings")}
            aria-label="Playback settings"
            className={`sc-ctrl-btn ${activePopup === "settings" ? "is-active" : ""}`}
          >
            <IconSettings size={iconSz} />
          </button>

          {pipSupported ? (
            <button
              type="button"
              aria-label={pipActive ? "Exit picture-in-picture" : "Picture-in-picture"}
              aria-pressed={pipActive}
              onClick={() => onTogglePip?.()}
              className={`sc-ctrl-btn ${pipActive ? "is-active" : ""}`}
            >
              <IconPip size={iconSz} />
            </button>
          ) : null}

          <button
            type="button"
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={() => onToggleFullscreen?.()}
            className="sc-ctrl-btn"
          >
            {isFullscreen ? <IconFullscreenExit size={iconSz} /> : <IconFullscreenEnter size={iconSz} />}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CinemaControlDeck;
