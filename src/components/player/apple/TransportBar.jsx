import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Captions,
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

/* The tvOS transport: title block, 10-foot scrubber with chapter markers and a
   floating preview, Info/Chapters tabs and the focusable control row.
 *
 * The scrubber deliberately drives the engine's own scrub handlers (and reuses
 * its `scrubRef`), so drag arbitration, preview decoding and the one-seek-on-
 * release contract are unchanged from the previous transport. */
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
}) {
  // The engine owns `scrubRef` for hit-testing; the transport only attaches it.
  const scrubberRef = scrubRef;
  const volumeTrackRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverPercent, setHoverPercent] = useState(null);
  const [volumeHovered, setVolumeHovered] = useState(false);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [rwPulse, setRwPulse] = useState(0);
  const [ffPulse, setFfPulse] = useState(0);

  const durNum = Number(duration) || 0;
  const curNum = Number(currentSeconds) || 0;
  const effectiveVolume = isMuted ? 0 : Math.round((Number(volume) || 0) * 100);

  const progressPercent = durNum > 0 ? Math.min(100, Math.max(0, (curNum / durNum) * 100)) : 0;
  const bufferedPercent = Math.min(100, Math.max(progressPercent, (Number(bufferedRatio) || 0) * 100));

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

  const calcVolumeFromVerticalPointer = (clientY) => {
    const el = volumeTrackRef.current;
    if (!el) return effectiveVolume;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return effectiveVolume;
    const ratio = Math.min(1, Math.max(0, (rect.bottom - clientY) / rect.height));
    return Math.round(ratio * 100);
  };

  const transportIconSize = iconSize === "sm" ? 20 : iconSize === "lg" ? 28 : 24;
  const playIconSize = iconSize === "sm" ? 22 : iconSize === "lg" ? 34 : 30;
  const utilityIconSize = iconSize === "sm" ? 18 : iconSize === "lg" ? 28 : 22;

  const volumeIcon =
    effectiveVolume === 0 ? VolumeX : effectiveVolume < 50 ? Volume1 : Volume2;

  const isVolumePopoverOpen =
    activePopup === "none" && (volumeHovered || isDraggingVolume || focusedId === "volume");

  const scrubberTransition = isDragging
    ? { duration: 0.04, ease: "linear" }
    : { type: "spring", stiffness: 220, damping: 28, mass: 0.9 };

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

  const VolumeIcon = volumeIcon;

  return (
    <div className="ap-transport-bar relative z-20 flex flex-col gap-4 pointer-events-none">
      <div className="flex items-end justify-between">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${title}-${metaLabel}`}
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
            transition={{ duration: 0.3, ease: LIQUID_EASE }}
            className="min-w-0 max-w-full"
          >
            {metaLabel ? (
              <p className="font-label text-label-lg ap-title-meta truncate">{metaLabel}</p>
            ) : null}
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-dark-on-surface truncate">
              {title}
            </h1>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Scrubber */}
      <div data-player-control-surface="true" className="ap-scrubber-row">
        <span className="font-mono text-mono-time text-dark-on-surface tabular-nums min-w-14 shrink-0">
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
          className="ap-scrubber-hit group"
        >
          <div className="ap-scrubber-track">
            <motion.div
              animate={{ width: `${bufferedPercent}%` }}
              transition={LIQUID_SPRING}
              className="absolute left-0 top-0 bottom-0 rounded-full bg-dark-on-surface-variant/35 pointer-events-none"
            />
            <motion.div
              animate={{ width: `${progressPercent}%` }}
              transition={scrubberTransition}
              className="absolute left-0 top-0 bottom-0 rounded-full bg-dark-on-surface pointer-events-none"
            />

            {/* Chapter boundaries stay on the progress bar for series too, even
                though the tab lists episodes there: the opening- and
                closing-credits cuts are the most useful jumps in an episode. */}
            {chapters
              .filter((ch) => ch.start > 0 && durNum > 0)
              .map((ch, idx) => {
                const isCredits = /credit/i.test(String(ch.title || ""));
                return (
                  <span
                    key={`ch-${idx}-${ch.start}`}
                    title={ch.title}
                    className={`absolute top-0 bottom-0 z-10 pointer-events-none ${
                      isCredits
                        ? "ap-credit-marker w-[3px] bg-dark-primary"
                        : "w-0.5 bg-white/80 shadow-[0_0_4px_rgba(0,0,0,0.65)]"
                    }`}
                    style={{ left: `${(ch.start / durNum) * 100}%` }}
                  />
                );
              })}

            <AnimatePresence>
              {pointerPercent !== null && hoverSeconds !== null ? (
                <motion.div
                  key="scrubber-thumbnail-preview"
                  initial={{ opacity: 0, x: "-50%", y: 12, scale: 0.9, filter: "blur(8px)" }}
                  animate={{
                    opacity: 1,
                    x: "-50%",
                    y: 0,
                    scale: 1,
                    filter: "blur(0px)",
                    left: `${clampedPreviewLeft}%`,
                  }}
                  exit={{ opacity: 0, x: "-50%", y: 10, scale: 0.92, filter: "blur(8px)" }}
                  transition={{
                    left: { type: "spring", stiffness: 360, damping: 32, mass: 0.8 },
                    y: FLUID_MORPH_SPRING,
                    scale: FLUID_MORPH_SPRING,
                    opacity: { duration: 0.22, ease: LIQUID_EASE },
                    filter: { duration: 0.24, ease: LIQUID_EASE },
                  }}
                  className="liquid-glass ap-scrubber-preview"
                >
                  <div className="relative w-full aspect-video rounded-sm overflow-hidden bg-dark-surface-container-lowest">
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
                      <div className="absolute inset-0 bg-gradient-to-br from-[#1b2333] to-[#0e0e10]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest/85 via-transparent to-transparent" />
                    <span className="ap-scrubber-time-badge font-mono text-[11px] text-dark-on-surface tabular-nums">
                      {formatTime(hoverSeconds)}
                    </span>
                  </div>
                  {hoveredChapter?.title ? (
                    <p className="ap-scrubber-chapter-label font-label text-label-sm truncate">
                      {hoveredChapter.title}
                    </p>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>

            <motion.div
              animate={{
                left: `${progressPercent}%`,
                scale: isDragging || scrubDragging ? 1.32 : pointerPercent !== null ? 1.18 : 1,
              }}
              transition={{ left: scrubberTransition, scale: BUTTON_LIQUID_SPRING }}
              className="absolute w-4 h-4 rounded-full bg-dark-on-surface shadow-lg -translate-x-1/2 z-20 pointer-events-none"
            />
          </div>
        </div>

        <span className="font-mono text-mono-time text-dark-on-surface-variant tabular-nums min-w-16 text-right shrink-0">
          -{formatTime(Math.max(0, durNum - curNum))}
        </span>
      </div>

      {/* Tabs + controls */}
      <div className="ap-transport-row">
        <div
          role="tablist"
          aria-label="Player content tabs"
          data-player-control-surface="true"
          className="ap-transport-tabs"
        >
          {[
            { id: "info", label: "Info" },
            ...(chapters.length > 0 || (isSeries && episodeCount > 0)
              ? [{ id: "chapters", label: isSeries ? "Episodes" : "Chapters" }]
              : []),
          ].map((tab) => {
            const isActive = activePopup === "none" && activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                role="tab"
                data-focus-id={`tab-${tab.id}`}
                aria-selected={isActive}
                {...liquidButtonMotion}
                onClick={() => {
                  onFocusId?.("");
                  onSelectTab(tab.id);
                }}
                className={`tv-focus liquid-glass ap-pill-btn font-label text-label-lg ${
                  focusedId === `tab-${tab.id}` || isActive ? "is-focused" : ""
                }`}
              >
                {tab.label}
              </motion.button>
            );
          })}
        </div>

        <div data-player-control-surface="true" className="ap-transport-actions">
          <div className="ap-popup-anchor">{popupSlot}</div>

          <motion.button
            type="button"
            data-focus-id="rw"
            {...liquidButtonMotion}
            onClick={() => {
              onFocusId?.("");
              setRwPulse((n) => n + 1);
              onRewind10();
            }}
            aria-label={`Rewind ${skipSeconds} seconds`}
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
              focusedId === "rw" ? "is-focused" : ""
            }`}
          >
            <motion.span
              key={rwPulse}
              initial={rwPulse > 0 ? { rotate: -34, scale: 0.88 } : false}
              animate={{ rotate: 0, scale: 1 }}
              transition={PILL_GLIDE_SPRING}
              className="flex items-center"
            >
              <RotateCcw size={transportIconSize} />
            </motion.span>
          </motion.button>

          <motion.button
            type="button"
            data-focus-id="play"
            {...liquidButtonMotion}
            onClick={() => {
              onFocusId?.("");
              onTogglePlay();
            }}
            aria-label={isPlaying ? "Pause" : "Play"}
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--lg ${
              focusedId === "play" ? "is-focused" : ""
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isPlaying ? "pause" : "play"}
                initial={{ opacity: 0, scale: 0.65, rotate: -18 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.65, rotate: 18 }}
                transition={{ duration: 0.16, ease: LIQUID_EASE }}
                className="flex items-center"
              >
                {isPlaying ? (
                  <Pause size={playIconSize} fill="currentColor" />
                ) : (
                  <Play size={playIconSize} fill="currentColor" />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          <motion.button
            type="button"
            data-focus-id="ff"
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
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
              focusedId === "ff" ? "is-focused" : ""
            }`}
          >
            <motion.span
              key={ffPulse}
              initial={ffPulse > 0 ? { rotate: 34, scale: 0.88 } : false}
              animate={{ rotate: 0, scale: 1 }}
              transition={PILL_GLIDE_SPRING}
              className="flex items-center"
            >
              <RotateCw size={transportIconSize} />
            </motion.span>
          </motion.button>

          {/* Volume */}
          <div
            className="relative flex items-center justify-center"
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
            <AnimatePresence>
              {isVolumePopoverOpen ? (
                <motion.div
                  key="volume-vertical-popover"
                  initial={{ opacity: 0, x: "-50%", y: 12, scale: 0.88, filter: "blur(8px)" }}
                  animate={{ opacity: 1, x: "-50%", y: 0, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, x: "-50%", y: 10, scale: 0.9, filter: "blur(8px)" }}
                  transition={{
                    ...FLUID_MORPH_SPRING,
                    opacity: { duration: 0.24, ease: LIQUID_EASE },
                    filter: { duration: 0.26, ease: LIQUID_EASE },
                  }}
                  style={{ transformOrigin: "bottom center" }}
                  className="ap-volume-popover"
                >
                  <div className="liquid-glass ap-volume-pill">
                    <span className="font-mono text-[11px] text-dark-on-surface/90 tabular-nums leading-none">
                      {effectiveVolume}
                      {volumeBoost > 1 ? ` · ${volumeBoost}×` : ""}
                    </span>
                    <div
                      ref={volumeTrackRef}
                      role="slider"
                      aria-label="Volume"
                      aria-orientation="vertical"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={effectiveVolume}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp") {
                          e.preventDefault();
                          e.stopPropagation();
                          onChangeVolume(Math.min(100, effectiveVolume + 5));
                        } else if (e.key === "ArrowDown") {
                          e.preventDefault();
                          e.stopPropagation();
                          onChangeVolume(Math.max(0, effectiveVolume - 5));
                        }
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        setIsDraggingVolume(true);
                        onChangeVolume(calcVolumeFromVerticalPointer(e.clientY));
                      }}
                      onPointerMove={(e) => {
                        if (!isDraggingVolume) return;
                        onChangeVolume(calcVolumeFromVerticalPointer(e.clientY));
                      }}
                      onPointerUp={(e) => {
                        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                        setIsDraggingVolume(false);
                      }}
                      onPointerCancel={() => setIsDraggingVolume(false)}
                      className="relative w-6 h-24 flex items-center justify-center cursor-pointer"
                    >
                      <div className="relative w-1.5 h-full rounded-full bg-dark-surface-bright/80">
                        <motion.div
                          animate={{ height: `${effectiveVolume}%` }}
                          transition={
                            isDraggingVolume ? { duration: 0.03, ease: "linear" } : PILL_GLIDE_SPRING
                          }
                          className="absolute inset-x-0 bottom-0 rounded-full bg-dark-on-surface pointer-events-none"
                        />
                        <motion.div
                          animate={{
                            bottom: `${effectiveVolume}%`,
                            scale: isDraggingVolume ? 1.25 : 1,
                          }}
                          transition={
                            isDraggingVolume ? { duration: 0.03, ease: "linear" } : PILL_GLIDE_SPRING
                          }
                          className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 w-3.5 h-3.5 rounded-full bg-dark-on-surface shadow-md pointer-events-none"
                        />
                      </div>
                    </div>
                    <div className="ap-volume-boost" role="group" aria-label="Volume boost">
                      {[1, 1.5, 2].map((level) => (
                        <button
                          key={level}
                          type="button"
                          aria-pressed={volumeBoost === level}
                          aria-label={level === 1 ? "No boost" : `${level} times volume`}
                          onClick={() => onChangeVolumeBoost?.(level)}
                          className={`ap-volume-boost__btn font-label text-[11px] ${
                            volumeBoost === level ? "is-active" : ""
                          }`}
                        >
                          {level}×
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <motion.button
              type="button"
              data-focus-id="volume"
              aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
              aria-pressed={effectiveVolume === 0}
              {...liquidButtonMotion}
              onClick={() => {
                onFocusId?.("");
                onToggleMute();
              }}
              className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
                focusedId === "volume" ? "is-focused" : ""
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={volumeIcon.displayName || volumeIcon.name || "vol"}
                  initial={{ opacity: 0, scale: 0.68 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.68 }}
                  transition={{ duration: 0.16, ease: LIQUID_EASE }}
                  className={`flex items-center ${effectiveVolume === 0 ? "ap-muted-icon" : ""}`}
                >
                  <VolumeIcon size={utilityIconSize} />
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>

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
              className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
                focusedId === "pip" || pipActive ? "is-focused" : ""
              }`}
            >
              <PictureInPicture2 size={utilityIconSize} />
            </motion.button>
          ) : null}

          <motion.button
            type="button"
            data-focus-id="fullscreen"
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            {...liquidButtonMotion}
            onClick={() => {
              onFocusId?.("");
              onToggleFullscreen?.();
            }}
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
              focusedId === "fullscreen" ? "is-focused" : ""
            }`}
          >
            {isFullscreen ? <Minimize size={utilityIconSize} /> : <Maximize size={utilityIconSize} />}
          </motion.button>

          <motion.button
            type="button"
            data-focus-id="cc"
            aria-expanded={activePopup === "subtitles"}
            {...liquidButtonMotion}
            onClick={() => {
              onFocusId?.("");
              onTogglePopup("subtitles");
            }}
            aria-label="Subtitles"
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
              focusedId === "cc" || activePopup === "subtitles" ? "is-focused" : ""
            }`}
          >
            <Captions size={utilityIconSize} fill={activePopup === "subtitles" ? "currentColor" : "none"} />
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
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
              focusedId === "audio" || activePopup === "audio" ? "is-focused" : ""
            }`}
          >
            <motion.span
              animate={{ scaleY: activePopup === "audio" ? 1.1 : 1 }}
              transition={BUTTON_LIQUID_SPRING}
              className="flex items-center"
            >
              <AudioLines size={utilityIconSize} />
            </motion.span>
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
            className={`tv-focus liquid-glass ap-orb-btn ap-orb-btn--md ${
              focusedId === "settings" || activePopup === "settings"
                ? "is-focused"
                : ""
            }`}
          >
            <motion.span
              animate={{ rotate: activePopup === "settings" ? 90 : 0 }}
              transition={LIQUID_SPRING}
              className="flex items-center"
            >
              <SlidersHorizontal size={utilityIconSize} />
            </motion.span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

export default TransportBar;
