import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Captions,
  LayoutGrid,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  BUTTON_LIQUID_SPRING,
  FLUID_MORPH_SPRING,
  LIQUID_EASE,
  LIQUID_SPRING,
  PILL_GLIDE_SPRING,
  liquidButtonMotion,
} from "./motion";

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

/* Studio v3 floating matte obsidian transport dock:
 * Full-width precision scrubber at the top of the dock, clean 3-zone
 * transport row beneath (Playback & Volume · Tabs · Speed & Utilities).
 */
export function TransportBar({
  title,
  metaLabel,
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
  focusedId,
  onFocusId,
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
  const [showRemaining, setShowRemaining] = useState(true);
  const [rwPulse, setRwPulse] = useState(0);
  const [ffPulse, setFfPulse] = useState(0);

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
    pointerPercent !== null ? Math.min(90, Math.max(10, pointerPercent)) : 50;

  const calcVolumeFromHorizontalPointer = (clientX) => {
    const el = volumeTrackRef.current;
    if (!el) return effectiveVolume;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return effectiveVolume;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return Math.round(ratio * 100);
  };

  const iconSz = iconSize === "sm" ? 16 : iconSize === "lg" ? 21 : 18;
  const playSz = iconSize === "sm" ? 18 : iconSize === "lg" ? 24 : 20;

  const VolumeIcon =
    effectiveVolume === 0 ? VolumeX : effectiveVolume < 50 ? Volume1 : Volume2;

  const isVolumeExpanded =
    volumeHovered || isDraggingVolume || focusedId === "volume";

  const scrubberTransition = isDragging
    ? { duration: 0.03, ease: "linear" }
    : { type: "spring", stiffness: 260, damping: 30, mass: 0.85 };

  const handleScrubberPointerDown = (e) => {
    setIsDragging(true);
    onScrubDown?.(e);
    const el = scrubberRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setHoverPercent(Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)));
      }
    }
  };

  const handleScrubberPointerMove = (e) => {
    const el = scrubberRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setHoverPercent(Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)));
      }
    }
    onScrubMove?.(e);
  };

  const handleScrubberPointerEnd = (e) => {
    setIsDragging(false);
    onScrubUp?.(e);
  };

  const handleQuickSpeed = () => {
    if (typeof onCycleSpeed === "function") {
      const idx = SPEED_CYCLE.findIndex((s) => Math.abs(s - Number(playbackRate || 1)) < 0.05);
      const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
      onCycleSpeed(next);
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

  const rightTimeLabel = showRemaining
    ? `-${formatTime(Math.max(0, durNum - curNum))}`
    : formatTime(durNum);

  return (
    <div className="ap-transport-bar st-dock pointer-events-none">
      {/* Subtle title echo on narrow viewports or when scrolled into dock */}
      <div className="st-dock-title-sr" aria-hidden="false">
        {metaLabel ? <span className="ap-title-meta">{metaLabel}</span> : null}
        <h1>{title}</h1>
      </div>

      <div className="st-dock-surface" data-player-control-surface="true">
        {/* Popup anchor positioned cleanly above the right side of the dock */}
        <div className="ap-popup-anchor st-popup-anchor">{popupSlot}</div>

        {/* Precision Timeline Scrubber */}
        <div className="ap-scrubber-row st-scrubber-row">
          <span className="font-mono text-mono-time st-timecode">
            {formatTime(curNum)}
          </span>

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
            onPointerDown={handleScrubberPointerDown}
            onPointerMove={handleScrubberPointerMove}
            onPointerUp={handleScrubberPointerEnd}
            onPointerCancel={(e) => {
              setIsDragging(false);
              onScrubCancel?.(e);
            }}
            onPointerLeave={() => {
              if (!isDragging) setHoverPercent(null);
              onScrubLeave?.();
            }}
            className={`ap-scrubber-hit st-scrubber-hit group ${isDragging || scrubDragging ? "is-dragging" : ""}`}
          >
            <div className="ap-scrubber-track st-scrubber-track">
              <motion.div
                animate={{ width: `${bufferedPercent}%` }}
                transition={LIQUID_SPRING}
                className="ap-scrubber-buffer st-scrubber-buffer pointer-events-none"
              />
              <motion.div
                animate={{ width: `${progressPercent}%` }}
                transition={scrubberTransition}
                className="ap-scrub-fill st-scrub-fill pointer-events-none"
              />

              {/* Hover playhead guide line */}
              {pointerPercent !== null ? (
                <span
                  className="st-scrub-ghost-line pointer-events-none"
                  style={{ left: `${pointerPercent}%` }}
                  aria-hidden="true"
                />
              ) : null}

              {/* Chapter / credits tick markers */}
              {chapters
                .filter((ch) => ch.start > 0 && durNum > 0)
                .map((ch, idx) => {
                  const isCredits = /credit/i.test(String(ch.title || ""));
                  return (
                    <span
                      key={`ch-${idx}-${ch.start}`}
                      title={ch.title}
                      className={`st-chapter-tick pointer-events-none ${
                        isCredits ? "ap-credit-marker is-credits" : ""
                      }`}
                      style={{ left: `${(ch.start / durNum) * 100}%` }}
                    />
                  );
                })}

              {/* Floating thumbnail preview card */}
              <AnimatePresence>
                {pointerPercent !== null && hoverSeconds !== null ? (
                  <motion.div
                    key="scrubber-thumbnail-preview"
                    initial={{ opacity: 0, x: "-50%", y: 8, scale: 0.94 }}
                    animate={{
                      opacity: 1,
                      x: "-50%",
                      y: 0,
                      scale: 1,
                      left: `${clampedPreviewLeft}%`,
                    }}
                    exit={{ opacity: 0, x: "-50%", y: 6, scale: 0.95 }}
                    transition={{
                      left: { type: "spring", stiffness: 460, damping: 36, mass: 0.7 },
                      y: FLUID_MORPH_SPRING,
                      scale: FLUID_MORPH_SPRING,
                      opacity: { duration: 0.14, ease: LIQUID_EASE },
                    }}
                    className="ap-scrubber-preview st-scrubber-preview"
                  >
                    <div className="st-preview-frame">
                      {previewUrl && previewBox ? (
                        <div
                          className="absolute inset-0"
                          style={{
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
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      ) : (
                        <div className="st-preview-placeholder" />
                      )}
                      <span className="st-preview-time font-mono">
                        {formatTime(hoverSeconds)}
                      </span>
                    </div>
                    {hoveredChapter?.title ? (
                      <p className="st-preview-chapter truncate">
                        {hoveredChapter.title}
                      </p>
                    ) : null}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <motion.div
                animate={{
                  left: `${progressPercent}%`,
                  scale: isDragging || scrubDragging ? 1.3 : pointerPercent !== null ? 1.1 : 0.92,
                }}
                transition={{ left: scrubberTransition, scale: BUTTON_LIQUID_SPRING }}
                className="ap-scrub-thumb st-scrub-thumb pointer-events-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowRemaining((v) => !v)}
            title={showRemaining ? "Show total duration" : "Show remaining time"}
            aria-label={showRemaining ? `Remaining time ${rightTimeLabel}` : `Total duration ${rightTimeLabel}`}
            className="font-mono text-mono-time st-timecode st-timecode--toggle"
          >
            {rightTimeLabel}
          </button>
        </div>

        {/* 3-Zone Transport Controls Row */}
        <div className="ap-transport-row st-transport-row">
          {/* LEFT: Core Playback + Inline Volume */}
          <div className="st-zone st-zone--left">
            <motion.button
              type="button"
              data-focus-id="play"
              data-kbd="Space"
              {...liquidButtonMotion}
              onClick={() => {
                onFocusId?.("");
                onTogglePlay();
              }}
              aria-label={isPlaying ? "Pause" : "Play"}
              className={`tv-focus st-play-btn ${focusedId === "play" ? "is-focused" : ""}`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isPlaying ? "pause" : "play"}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.13, ease: LIQUID_EASE }}
                  className="flex items-center"
                >
                  {isPlaying ? (
                    <Pause size={playSz} fill="currentColor" />
                  ) : (
                    <Play size={playSz} fill="currentColor" />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            <motion.button
              type="button"
              data-focus-id="rw"
              data-kbd="←"
              {...liquidButtonMotion}
              onClick={() => {
                onFocusId?.("");
                setRwPulse((n) => n + 1);
                onRewind10();
              }}
              aria-label={`Rewind ${skipSeconds} seconds`}
              className={`tv-focus st-skip-icon-btn ${focusedId === "rw" ? "is-focused" : ""}`}
            >
              <motion.span
                key={rwPulse}
                initial={rwPulse > 0 ? { rotate: -32, scale: 0.88 } : false}
                animate={{ rotate: 0, scale: 1 }}
                transition={PILL_GLIDE_SPRING}
                className="flex items-center"
              >
                <RotateCcw size={iconSz} />
              </motion.span>
              <span className="st-skip-num font-mono">{skipSeconds}</span>
            </motion.button>

            <motion.button
              type="button"
              data-focus-id="ff"
              data-kbd="→"
              {...liquidButtonMotion}
              onPointerDown={(e) => onForwardHoldStart?.(e)}
              onPointerUp={(e) => onForwardHoldEnd?.(e)}
              onPointerLeave={(e) => onForwardHoldEnd?.(e)}
              onPointerCancel={(e) => onForwardHoldEnd?.(e)}
              onClick={() => {
                onFocusId?.("");
                setFfPulse((n) => n + 1);
                onForward10();
              }}
              aria-label={`Forward ${skipSeconds} seconds`}
              className={`tv-focus st-skip-icon-btn ${focusedId === "ff" ? "is-focused" : ""}`}
            >
              <motion.span
                key={ffPulse}
                initial={ffPulse > 0 ? { rotate: 32, scale: 0.88 } : false}
                animate={{ rotate: 0, scale: 1 }}
                transition={PILL_GLIDE_SPRING}
                className="flex items-center"
              >
                <RotateCw size={iconSz} />
              </motion.span>
              <span className="st-skip-num font-mono">{skipSeconds}</span>
            </motion.button>

            {/* Expandable Inline Volume Control */}
            <div
              className={`st-vol-group ${isVolumeExpanded ? "is-open" : ""}`}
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
                const delta = e.deltaY < 0 ? 5 : -5;
                onChangeVolume(Math.min(100, Math.max(0, effectiveVolume + delta)));
              }}
            >
              <motion.button
                type="button"
                data-focus-id="volume"
                data-kbd="M"
                aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
                aria-pressed={effectiveVolume === 0}
                {...liquidButtonMotion}
                onClick={() => {
                  onFocusId?.("");
                  onToggleMute();
                }}
                className={`tv-focus st-ctrl-btn ${
                  focusedId === "volume" ? "is-focused" : ""
                } ${effectiveVolume === 0 ? "is-muted" : ""}`}
              >
                <VolumeIcon size={iconSz} />
              </motion.button>

              <div className="st-vol-slider-wrap">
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
                    onChangeVolume(calcVolumeFromHorizontalPointer(e.clientX));
                  }}
                  onPointerMove={(e) => {
                    if (!isDraggingVolume) return;
                    onChangeVolume(calcVolumeFromHorizontalPointer(e.clientX));
                  }}
                  onPointerUp={(e) => {
                    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    setIsDraggingVolume(false);
                  }}
                  onPointerCancel={() => setIsDraggingVolume(false)}
                  className="st-vol-track-hit"
                >
                  <div className="st-vol-track">
                    <motion.div
                      animate={{ width: `${effectiveVolume}%` }}
                      transition={
                        isDraggingVolume ? { duration: 0.03, ease: "linear" } : PILL_GLIDE_SPRING
                      }
                      className="st-vol-fill"
                    />
                    <motion.div
                      animate={{
                        left: `${effectiveVolume}%`,
                        scale: isDraggingVolume ? 1.2 : 1,
                      }}
                      transition={
                        isDraggingVolume ? { duration: 0.03, ease: "linear" } : PILL_GLIDE_SPRING
                      }
                      className="st-vol-thumb"
                    />
                  </div>
                </div>
                <span className="st-vol-pct font-mono" aria-hidden="true">
                  {effectiveVolume}
                </span>
                <button
                  type="button"
                  aria-label={volumeBoost > 1 ? `Volume boost ${volumeBoost}×` : "Cycle volume boost"}
                  onClick={() => {
                    const next = volumeBoost === 1 ? 1.5 : volumeBoost === 1.5 ? 2 : 1;
                    onChangeVolumeBoost?.(next);
                  }}
                  className={`st-boost-chip font-mono ${volumeBoost > 1 ? "is-active" : ""}`}
                >
                  {volumeBoost}×
                </button>
              </div>
            </div>
          </div>

          {/* CENTER: Content Tabs */}
          <div className="st-zone st-zone--center">
            <div
              role="tablist"
              aria-label="Player content tabs"
              className="st-tabs-bar"
            >
              {tabs.map((tab) => {
                const isActive = activePopup === "none" && activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-focus-id={`tab-${tab.id}`}
                    aria-selected={isActive}
                    onClick={() => {
                      onFocusId?.("");
                      onSelectTab(tab.id);
                    }}
                    className={`tv-focus st-tab-btn ${
                      focusedId === `tab-${tab.id}` || isActive ? "is-active" : ""
                    }`}
                  >
                    <span>{tab.label}</span>
                    {isActive ? (
                      <motion.span
                        layoutId="st-transport-tab-indicator"
                        transition={PILL_GLIDE_SPRING}
                        className="st-tab-underline"
                      />
                    ) : null}
                  </button>
                );
              })}

              {isSeries && episodeCount > 0 && typeof onOpenLibrary === "function" ? (
                <button
                  type="button"
                  aria-label="Open episode library"
                  onClick={onOpenLibrary}
                  className="tv-focus st-ctrl-btn st-ctrl-btn--sm"
                  title="All Episodes"
                >
                  <LayoutGrid size={15} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {/* RIGHT: Utility Controls */}
          <div className="st-zone st-zone--right">
            <button
              type="button"
              onClick={handleQuickSpeed}
              aria-label={`Playback speed ${Number(playbackRate || 1)}×`}
              title="Click to cycle speed"
              className={`tv-focus st-speed-chip font-mono ${
                Math.abs(Number(playbackRate || 1) - 1) > 0.01 ? "is-active" : ""
              }`}
            >
              {Number(playbackRate || 1)}×
            </button>

            <motion.button
              type="button"
              data-focus-id="cc"
              data-kbd="C"
              aria-expanded={activePopup === "subtitles"}
              {...liquidButtonMotion}
              onClick={() => {
                onFocusId?.("");
                onTogglePopup("subtitles");
              }}
              aria-label="Subtitles"
              className={`tv-focus st-ctrl-btn ${
                focusedId === "cc" || activePopup === "subtitles" ? "is-focused" : ""
              }`}
            >
              <Captions size={iconSz} fill={activePopup === "subtitles" ? "currentColor" : "none"} />
              {subtitleEnabled ? <span className="st-active-dot" aria-hidden="true" /> : null}
            </motion.button>

            <motion.button
              type="button"
              data-focus-id="audio"
              aria-expanded={activePopup === "audio"}
              {...liquidButtonMotion}
              onClick={() => {
                onFocusId?.("");
                onTogglePopup("audio");
              }}
              aria-label="Audio options"
              className={`tv-focus st-ctrl-btn ${
                focusedId === "audio" || activePopup === "audio" ? "is-focused" : ""
              }`}
            >
              <AudioLines size={iconSz} />
            </motion.button>

            <motion.button
              type="button"
              data-focus-id="settings"
              aria-expanded={activePopup === "settings"}
              {...liquidButtonMotion}
              onClick={() => {
                onFocusId?.("");
                onTogglePopup("settings");
              }}
              aria-label="Playback settings"
              className={`tv-focus st-ctrl-btn ${
                focusedId === "settings" || activePopup === "settings" ? "is-focused" : ""
              }`}
            >
              <motion.span
                animate={{ rotate: activePopup === "settings" ? 90 : 0 }}
                transition={LIQUID_SPRING}
                className="flex items-center"
              >
                <SlidersHorizontal size={iconSz} />
              </motion.span>
            </motion.button>

            {pipSupported ? (
              <motion.button
                type="button"
                data-focus-id="pip"
                aria-label={pipActive ? "Exit picture-in-picture" : "Picture-in-picture"}
                aria-pressed={pipActive}
                {...liquidButtonMotion}
                onClick={() => {
                  onFocusId?.("");
                  onTogglePip?.();
                }}
                className={`tv-focus st-ctrl-btn ${
                  focusedId === "pip" || pipActive ? "is-focused" : ""
                }`}
              >
                <PictureInPicture2 size={iconSz} />
              </motion.button>
            ) : null}

            <motion.button
              type="button"
              data-focus-id="fullscreen"
              data-kbd="F"
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              {...liquidButtonMotion}
              onClick={() => {
                onFocusId?.("");
                onToggleFullscreen?.();
              }}
              className={`tv-focus st-ctrl-btn ${
                focusedId === "fullscreen" ? "is-focused" : ""
              }`}
            >
              {isFullscreen ? <Minimize size={iconSz} /> : <Maximize size={iconSz} />}
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TransportBar;
