/* ── Immersive Timeline: Advanced Scrubber with Chapters, Skip Segments & Filmstrip ────────────────────────
   Replaces the basic scrubber with a rich timeline showing:
   - Chapter markers (from cueBoundaries)
   - Skip segments (intro, recap, credits) with colored ranges
   - Filmstrip thumbnail preview on hover/drag (3-frame strip)
   - Keyboard scrubbing with OSD
   - Touch-friendly drag anywhere on video  */

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { fmtTime } from "../nativePlayerHelpers";
import { CHROME_ELEMENT, CHROME, EASE_CHROME, motionSafe, useMotionTokens } from "../../../constants/motion";

const THUMB_COUNT = 3; // Number of thumbnails in filmstrip
const THUMB_SPACING = 4; // px between thumbnails

/* ── Skip Segment Types ────────────────────────────────────────────────────── */

const SKIP_SEGMENTS = {
  INTRO: { label: "Intro", color: "rgb(255, 180, 60)", short: "IN" },
  RECAP: { label: "Recap", color: "rgb(60, 160, 255)", short: "RC" },
  CREDITS: { label: "Credits", color: "rgb(200, 100, 255)", short: "CR" },
};

function parseCueBoundaries(cueBoundaries) {
  if (!cueBoundaries || !Array.isArray(cueBoundaries)) return { chapters: [], skips: [] };

  const chapters = [];
  const skips = [];

  for (const cue of cueBoundaries) {
    const start = Number(cue.start) || 0;
    const end = Number(cue.end) || 0;
    if (end <= start) continue;

    const type = (cue.type || "").toLowerCase();
    const title = cue.title || cue.label || "";

    if (type === "chapter" || (type === "" && title)) {
      chapters.push({ start, end, title: title || `Chapter ${chapters.length + 1}` });
    } else if (SKIP_SEGMENTS[type]) {
      skips.push({ start, end, type });
    }
  }

  return { chapters, skips };
}

/* ── Main ImmersiveTimeline Component ──────────────────────────────────────── */

export function ImmersiveTimeline({
  // Core scrubber props
  duration,
  currentTime,
  bufferedRatio = 0,
  hoverRatio = null,
  scrubDragging = false,
  previewUrl,
  previewBox,
  fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`,
  onScrubDown,
  onScrubMove,
  onScrubUp,
  onScrubCancel,
  onScrubLeave,
  onScrubKeyDown,
  onScrubFocus,
  // Chapter/skip data
  cueBoundaries,
  // Theming
  prefersReducedMotion = false,
  // Refs
  scrubRef,
  // Callbacks
  onChapterClick,
  onSkipClick,
}) {
  const motionTokens = useMotionTokens(prefersReducedMotion);
  const prefersReduced = useReducedMotion() || prefersReducedMotion;
  const [hoverTime, setHoverTime] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [previewThumbs, setPreviewThumbs] = useState([]);
  const trackRef = useRef(null);
  const thumbContainerRef = useRef(null);

  const durNum = Number(duration) || 0;
  const curNum = Number(currentTime) || 0;
  const ratio = durNum > 0 ? Math.min(1, Math.max(0, curNum / durNum)) : 0;
  const bufRatio = bufferedRatio == null ? ratio : Math.min(1, Math.max(0, bufferedRatio));
  const hoverPct = hoverRatio != null ? Math.min(100, Math.max(0, hoverRatio * 100)) : 0;

  const { chapters, skips } = useMemo(() => parseCueBoundaries(cueBoundaries), [cueBoundaries]);

  // Generate filmstrip thumbnails for hover position
  useEffect(() => {
    if (!previewUrl || !previewBox || !durNum || hoverRatio == null) {
      setPreviewThumbs([]);
      return;
    }

    const thumbW = previewBox.thumbW || 160;
    const thumbH = previewBox.thumbH || 90;
    const totalFrames = previewBox.totalFrames || THUMB_COUNT;
    const frameInterval = previewBox.frameInterval || 1;

    const thumbs = [];
    const centerFrame = Math.floor(hoverRatio * totalFrames);
    const startFrame = Math.max(0, centerFrame - Math.floor(THUMB_COUNT / 2));

    for (let i = 0; i < THUMB_COUNT; i++) {
      const frameIdx = Math.min(startFrame + i, totalFrames - 1);
      const time = (frameIdx / totalFrames) * durNum;
      // For sprite sheet: calculate x offset
      const cols = previewBox.cols || Math.ceil(Math.sqrt(totalFrames));
      const col = frameIdx % cols;
      const row = Math.floor(frameIdx / cols);
      thumbs.push({
        time,
        x: -col * thumbW,
        y: -row * thumbH,
      });
    }
    setPreviewThumbs(thumbs);
  }, [previewUrl, previewBox, durNum, hoverRatio]);

  // Handle hover on track
  const onTrackPointerMove = useCallback((e) => {
    if (!trackRef.current || scrubDragging) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const time = ratio * durNum;
    setHoverTime(time);
    setShowPreview(true);
    onScrubMove?.(e, ratio);
  }, [durNum, scrubDragging, onScrubMove]);

  const onTrackPointerLeave = useCallback(() => {
    setShowPreview(false);
    onScrubLeave?.();
  }, [onScrubLeave]);

  const onTrackPointerDown = useCallback((e) => {
    onScrubDown?.(e);
    setShowPreview(true);
  }, [onScrubDown]);

  const onTrackPointerUp = useCallback((e) => {
    onScrubUp?.(e);
    // Keep preview for a moment then fade
    setTimeout(() => setShowPreview(false), 500);
  }, [onScrubUp]);

  // Keyboard scrubbing
  const onKeyDown = useCallback((e) => {
    if (!durNum) return;
    let delta = 0;
    switch (e.key) {
      case "ArrowLeft": delta = e.shiftKey ? -30 : -10; break;
      case "ArrowRight": delta = e.shiftKey ? 30 : 10; break;
      case "ArrowUp": delta = 30; break;
      case "ArrowDown": delta = -30; break;
      case "Home": delta = -curNum; break;
      case "End": delta = durNum - curNum; break;
      default: return;
    }
    e.preventDefault();
    const newTime = Math.min(durNum, Math.max(0, curNum + delta));
    onScrubKeyDown?.(e, newTime / durNum);
  }, [durNum, curNum, onScrubKeyDown]);

  // Chapter click - seek to chapter start
  const handleChapterClick = useCallback((chapter) => {
    onChapterClick?.(chapter.start);
  }, [onChapterClick]);

  // Skip segment click - seek to end of skip
  const handleSkipClick = useCallback((skip) => {
    onSkipClick?.(skip.end);
  }, [onSkipClick]);

  const transition = motionSafe(prefersReduced, CHROME.REVEAL);
  const exitTransition = motionSafe(prefersReduced, CHROME.HIDE);

  return (
    <div className="np-immersive-timeline" role="slider" tabIndex={0} aria-label="Playback timeline" aria-valuemin={0} aria-valuemax={Math.floor(durNum)} aria-valuenow={Math.floor(curNum)} aria-valuetext={`${fmtTime(curNum)} of ${fmtTime(durNum)}`} onKeyDown={onKeyDown} onFocus={onScrubFocus} ref={scrubRef}>
      {/* Frosted backdrop */}
      <div className="np-timeline-frost" aria-hidden="true" />

      {/* Main track */}
      <div className="np-timeline-track" ref={trackRef} onPointerMove={onTrackPointerMove} onPointerLeave={onTrackPointerLeave} onPointerDown={onTrackPointerDown} onPointerUp={onTrackPointerUp} onPointerCancel={onScrubCancel}>
        {/* Buffered range */}
        <motion.div className="np-timeline-buffered" style={{ transform: `scaleX(${bufRatio})` }} initial={false} animate={{ scaleX: bufRatio }} transition={transition} aria-hidden="true" />

        {/* Played range */}
        <motion.div className="np-timeline-played" style={{ transform: `scaleX(${ratio})` }} initial={false} animate={{ scaleX: ratio }} transition={transition} aria-hidden="true" />

        {/* Skip segments (intro, recap, credits) */}
        <AnimatePresence mode="popLayout">
          {skips.map((skip, idx) => (
            <motion.div key={`skip-${skip.type}-${idx}`} className="np-timeline-skip" style={{ left: `${(skip.start / durNum) * 100}%`, width: `${((skip.end - skip.start) / durNum) * 100}%`, backgroundColor: SKIP_SEGMENTS[skip.type].color }} initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 0.6, scaleX: 1 }} exit={{ opacity: 0, scaleX: 0 }} transition={{ ...transition, delay: idx * 0.02 }} onClick={(e) => { e.stopPropagation(); handleSkipClick(skip); }} role="button" tabIndex={0} aria-label={`Skip ${SKIP_SEGMENTS[skip.type].label} (${fmtTime(skip.start)}–${fmtTime(skip.end)})`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleSkipClick(skip); } }} />
          ))}
        </AnimatePresence>

        {/* Chapter markers */}
        <AnimatePresence mode="popLayout">
          {chapters.map((chapter, idx) => (
            <motion.button key={`chapter-${idx}`} className="np-timeline-chapter" style={{ left: `${(chapter.start / durNum) * 100}%` }} initial={{ opacity: 0, scale: 0.8, y: 4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8, y: -4 }} transition={{ ...transition, delay: idx * 0.02 }} onClick={(e) => { e.stopPropagation(); handleChapterClick(chapter); }} aria-label={`Chapter: ${chapter.title} at ${fmtTime(chapter.start)}`} title={`${chapter.title} — ${fmtTime(chapter.start)}`}>
              <span className="np-chapter-marker" aria-hidden="true" />
              <span className="np-chapter-tooltip">{chapter.title}</span>
            </motion.button>
          ))}
        </AnimatePresence>

        {/* Scrubber knob */}
        <motion.div className="np-timeline-knob" style={{ left: `${ratio * 100}%` }} initial={false} animate={{ x: scrubDragging ? 0 : 0, scale: scrubDragging ? 1.3 : 1 }} transition={motionSafe(prefersReduced, { type: "spring", stiffness: 400, damping: 20 })} aria-hidden="true">
          <span className="np-knob-dot" aria-hidden="true" />
        </motion.div>

        {/* Hover preview tooltip + filmstrip */}
        {hoverRatio != null && durNum > 0 && showPreview && (
          <motion.div className="np-timeline-preview" style={{ left: `${hoverPct}%` }} initial={{ opacity: 0, y: 8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.95 }} transition={motionSafe(prefersReduced, { duration: 0.15, ease: EASE_CHROME.OUT_QUART })}>
            {previewThumbs.length > 0 && previewUrl && (
              <div className="np-timeline-filmstrip" ref={thumbContainerRef}>
                {previewThumbs.map((thumb, idx) => (
                  <div key={idx} className="np-filmstrip-thumb" style={{ width: previewBox?.thumbW || 160, height: previewBox?.thumbH || 90, backgroundImage: `url("${previewUrl}")`, backgroundSize: `${previewBox?.cols ? previewBox.cols * (previewBox.thumbW || 160) : previewBox?.thumbW * THUMB_COUNT}px`, backgroundPosition: `${thumb.x}px ${thumb.y}px` }} aria-hidden="true" />
                ))}
              </div>
            )}
            <div className="np-timeline-time">
              {fmtTime(hoverTime)}
              {chapters.length > 0 && (
                <span className="np-timeline-chapter-hint">
                  {(() => {
                    const chapter = chapters.find(c => c.start <= hoverTime && hoverTime < c.end);
                    return chapter ? ` · ${chapter.title}` : "";
                  })()}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Time labels */}
      <div className="np-timeline-labels">
        <span className="np-time-current" aria-hidden="true">{fmtTime(curNum)}</span>
        <span className="np-time-duration" aria-hidden="true">{fmtTime(durNum)}</span>
      </div>
    </div>
  );
}

/* ── Scrubber Preview Thumbnail Generator (utility) ────────────────────────── */

export async function generatePreviewThumbnails(videoElement, options = {}) {
  const {
    count = 100,
    width = 160,
    height = 90,
    interval = null, // seconds between frames, null = auto from duration
    format = "image/jpeg",
    quality = 0.7,
  } = options;

  const duration = videoElement.duration;
  if (!duration || !isFinite(duration)) return null;

  const frameInterval = interval || duration / count;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const spriteCanvas = document.createElement("canvas");
  spriteCanvas.width = width * cols;
  spriteCanvas.height = height * rows;
  const spriteCtx = spriteCanvas.getContext("2d");

  const frames = [];

  for (let i = 0; i < count; i++) {
    const time = i * frameInterval;
    await seekToFrame(videoElement, time);
    ctx.drawImage(videoElement, 0, 0, width, height);
    const col = i % cols;
    const row = Math.floor(i / cols);
    spriteCtx.drawImage(canvas, col * width, row * height, width, height);
    frames.push({ time, x: col * width, y: row * height });
  }

  const dataUrl = spriteCanvas.toDataURL(format, quality);

  return {
    previewUrl: dataUrl,
    previewBox: {
      thumbW: width,
      thumbH: height,
      cols,
      rows,
      totalFrames: count,
      frameInterval,
    },
    frames,
  };
}

function seekToFrame(video, time) {
  return new Promise((resolve) => {
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      resolve();
    };
    video.addEventListener("seeked", onSeeked);
    video.currentTime = time;
  });
}

export default ImmersiveTimeline;