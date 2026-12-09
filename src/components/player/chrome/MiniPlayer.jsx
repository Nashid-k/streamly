/* ── Mini Player ───────────────────────────────────────────────────────────
   Persistent, draggable mini-player that appears when navigating away from
   fullscreen playback. Shows artwork, progress, and essential controls. */

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SPRING, PRESS_SCALE, EASE_OUT, useMotionTokens, motionSafe } from "../../../constants/motion";
import { useContentAwareTheme, PALETTE_COLORS } from "./ContentAwareTheme";
import { IconPlay, IconPause, IconSkipForward, IconSkipBack, IconClose, IconExpand, IconPip } from "./icons";

const MINI_PLAYER_WIDTH = 380;
const MINI_PLAYER_HEIGHT = 96;
const EXPANDED_HEIGHT = 180;

export function MiniPlayer({
  isOpen,
  onClose,
  onMaximize,
  onPip,
  media,
  currentTime = 0,
  duration = 0,
  isPlaying = false,
  volume = 1,
  isMuted = false,
  playbackRate = 1,
  onPlayPause,
  onSkipForward,
  onSkipBack,
  onVolumeChange,
  onSeek,
  onRateChange,
  reducedMotion = false,
  position = "bottom-right",
}) {
  const { motionTokens, prefersReduced } = useRef({
    current: { motionTokens: {}, prefersReduced: false }
  }).current;
  const effectiveReduced = prefersReduced || reducedMotion;
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef(null);
  const progressRef = useRef(null);
  const { palette, cssVars } = useContentAwareTheme();

  const spring = motionSafe(effectiveReduced, SPRING.SHEET);
  const fastSpring = motionSafe(effectiveReduced, SPRING.LIFT);
  const pressScale = PRESS_SCALE.CONTROL;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const buffered = 0; // Would come from player

  const formatTime = useCallback((seconds) => {
    if (!isFinite(seconds) || seconds < 0) return "0:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return h > 0 ? `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}` : `${m}:${s.toString().padStart(2, "0")}`;
  }, []);

  const handleProgressClick = useCallback((e) => {
    if (!progressRef.current) return;
    const rect = progressRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek?.(percent * duration);
  }, [duration, onSeek]);

  const handleKeyDown = useCallback((e) => {
    switch (e.key) {
      case " ":
      case "k":
        e.preventDefault();
        onPlayPause?.();
        break;
      case "ArrowRight":
        e.preventDefault();
        onSkipForward?.();
        break;
      case "ArrowLeft":
        e.preventDefault();
        onSkipBack?.();
        break;
      case "ArrowUp":
        e.preventDefault();
        onVolumeChange?.(Math.min(1, volume + 0.1));
        break;
      case "ArrowDown":
        e.preventDefault();
        onVolumeChange?.(Math.max(0, volume - 0.1));
        break;
      case "m":
        e.preventDefault();
        onVolumeChange?.(isMuted ? volume : 0);
        break;
      case "Escape":
        onClose?.();
        break;
      case "f":
        onMaximize?.();
        break;
    }
  }, [onPlayPause, onSkipForward, onSkipBack, onVolumeChange, volume, isMuted, onClose, onMaximize]);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }
  }, [isOpen, handleKeyDown]);

  // Drag handlers
  const onDragStart = useCallback((e) => {
    if (e.target.closest("button, input, [role=slider]")) return;
    setIsDragging(true);
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setDragPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
    e.preventDefault();
  }, []);

  const onDragMove = useCallback((e) => {
    if (!isDragging) return;
    const x = e.clientX - dragPos.x;
    const y = e.clientY - dragPos.y;
    // Constrain to viewport
    const maxX = window.innerWidth - MINI_PLAYER_WIDTH;
    const maxY = window.innerHeight - (isExpanded ? EXPANDED_HEIGHT : MINI_PLAYER_HEIGHT);
    setDragPos((prev) => ({
      x: Math.max(0, Math.min(maxX, x)),
      y: Math.max(0, Math.min(maxY, y)),
    }));
  }, [isDragging, dragPos, isExpanded]);

  const onDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener("mousemove", onDragMove);
      document.addEventListener("mouseup", onDragEnd);
      document.body.style.userSelect = "none";
      document.body.style.cursor = "grabbing";
    }
    return () => {
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [isDragging, onDragMove, onDragEnd]);

  const baseStyle = useMemo(() => ({
    ...cssVars,
    "--mini-width": `${MINI_PLAYER_WIDTH}px`,
    "--mini-height": `${isExpanded ? EXPANDED_HEIGHT : MINI_PLAYER_HEIGHT}px`,
    transform: isDragging
      ? `translate(${dragPos.x}px, ${dragPos.y}px)`
      : position === "bottom-right"
      ? `translate(calc(100vw - ${MINI_PLAYER_WIDTH}px - 24px), calc(100vh - ${isExpanded ? EXPANDED_HEIGHT : MINI_PLAYER_HEIGHT}px - 24px))`
      : position === "bottom-left"
      ? `translate(24px, calc(100vh - ${isExpanded ? EXPANDED_HEIGHT : MINI_PLAYER_HEIGHT}px - 24px))`
      : "none",
  }), [cssVars, isExpanded, isDragging, dragPos, position]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        ref={containerRef}
        className={`np-mini-player ${isExpanded ? "np-mini-player--expanded" : ""} ${isDragging ? "np-mini-player--dragging" : ""}`}
        style={baseStyle}
        initial={{ opacity: 0, y: 40, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.97 }}
        transition={spring}
        onMouseDown={onDragStart}
        role="region"
        aria-label="Mini player"
        tabIndex={0}
      >
        <div className="np-mini-player-backdrop" style={cssVars} />

        <div className="np-mini-player-content">
          <div className="np-mini-player-poster-wrapper">
            {media?.poster && (
              <img
                src={media.poster}
                alt=""
                className="np-mini-player-poster"
                loading="lazy"
              />
            )}
            <div className="np-mini-player-play-indicator" data-playing={isPlaying} />
          </div>

          <div className="np-mini-player-info">
            <div className="np-mini-player-title-row">
              <h3 className="np-mini-player-title">{media?.title || "Playing..."}</h3>
              {media?.episodeInfo && (
                <span className="np-mini-player-episode">{media.episodeInfo}</span>
              )}
            </div>
            <div className="np-mini-player-progress" ref={progressRef} onClick={handleProgressClick} role="slider" aria-label="Playback progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} tabIndex={0}>
              <div className="np-mini-player-buffered" style={{ width: `${buffered}%` }} aria-hidden="true" />
              <div className="np-mini-player-played" style={{ width: `${progress}%` }} aria-hidden="true" />
              <div className="np-mini-player-thumb" style={{ left: `${progress}%` }} aria-hidden="true" />
            </div>
            <div className="np-mini-player-time">
              <span>{formatTime(currentTime)}</span>
              <span>/</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="np-mini-player-controls">
            <div className="np-mini-player-main-controls">
              <motion.button
                className="np-mini-btn np-mini-btn--skip-back"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: pressScale }}
                onClick={onSkipBack}
                aria-label="Skip back 10s"
                type="button"
              >
                <IconSkipBack size={20} aria-hidden="true" />
              </motion.button>
              <motion.button
                className="np-mini-btn np-mini-btn--play-pause"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: pressScale }}
                onClick={onPlayPause}
                aria-label={isPlaying ? "Pause" : "Play"}
                type="button"
              >
                {isPlaying ? <IconPause size={28} aria-hidden="true" /> : <IconPlay size={28} aria-hidden="true" />}
              </motion.button>
              <motion.button
                className="np-mini-btn np-mini-btn--skip-forward"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: pressScale }}
                onClick={onSkipForward}
                aria-label="Skip forward 30s"
                type="button"
              >
                <IconSkipForward size={20} aria-hidden="true" />
              </motion.button>
            </div>

            <div className="np-mini-player-secondary-controls">
              <motion.button
                className="np-mini-btn np-mini-btn--volume"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: pressScale }}
                onClick={() => onVolumeChange?.(isMuted ? volume : 0)}
                aria-label={isMuted ? "Unmute" : "Mute"}
                type="button"
              >
                {isMuted || volume === 0 ? <IconClose size={18} aria-hidden="true" className="np-volume-mute-icon" /> : <span className="np-volume-level" style={{ "--vol": volume }} />}
              </motion.button>
              <motion.button
                className="np-mini-btn np-mini-btn--speed"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: pressScale }}
                onClick={() => {
                  const rates = [0.5, 0.75, 1, 1.25, 1.5, 2];
                  const idx = rates.indexOf(playbackRate);
                  onRateChange?.(rates[(idx + 1) % rates.length]);
                }}
                aria-label={`Speed: ${playbackRate}x`}
                type="button"
              >
                <span className="np-speed-badge">{playbackRate}x</span>
              </motion.button>
              <motion.button
                className="np-mini-btn np-mini-btn--pip"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: pressScale }}
                onClick={onPip}
                aria-label="Picture-in-Picture"
                type="button"
              >
                <IconPip size={18} aria-hidden="true" />
              </motion.button>
              <motion.button
                className="np-mini-btn np-mini-btn--expand"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: pressScale }}
                onClick={onMaximize}
                aria-label="Expand to full player"
                type="button"
              >
                <IconExpand size={18} aria-hidden="true" />
              </motion.button>
              <motion.button
                className="np-mini-btn np-mini-btn--close"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: pressScale }}
                onClick={onClose}
                aria-label="Close mini player"
                type="button"
              >
                <IconClose size={18} aria-hidden="true" />
              </motion.button>
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="np-mini-player-expanded" style={cssVars}>
            <div className="np-mini-player-expanded-content">
              <div className="np-mini-player-chapters">
                <h4>Chapters</h4>
                <div className="np-mini-chapters-list">
                  {media?.chapters?.map((ch, i) => (
                    <motion.button
                      key={ch.startTime}
                      className={`np-mini-chapter ${currentTime >= ch.startTime && currentTime < (media.chapters[i + 1]?.startTime || duration) ? "active" : ""}`}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: pressScale }}
                      onClick={() => onSeek?.(ch.startTime)}
                      type="button"
                    >
                      <span className="np-mini-chapter-time">{formatTime(ch.startTime)}</span>
                      <span className="np-mini-chapter-title">{ch.title}</span>
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="np-mini-player-handle" aria-hidden="true" />
      </motion.div>
    </AnimatePresence>
  );
}

export default MiniPlayer;