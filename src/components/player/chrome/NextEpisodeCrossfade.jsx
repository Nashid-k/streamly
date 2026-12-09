/* ── Next Episode Crossfade ────────────────────────────────────────────────
   Seamless transition between episodes. The outgoing video crossfades to
   the incoming video while a "Next Episode" card slides up. Uses spring
   choreography for a fluid, cinematic feel. */

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SPRING, PRESS_SCALE, EASE_OUT, useMotionTokens, motionSafe } from "../../../constants/motion";
import { IconPlay, IconSkipForward, IconClose, IconReplay } from "./icons";

const CROSSFADE_DURATION = 1200;
const CARD_DELAY = 200;
const AUTO_PLAY_DELAY = 5000;

function NextEpisodeCard({
  episode,
  onPlay,
  onDismiss,
  onReplay,
  prefersReduced,
  motionTokens,
}) {
  const spring = motionSafe(prefersReduced, SPRING.SHEET);
  const fastSpring = motionSafe(prefersReduced, SPRING.LIFT);
  const pressScale = PRESS_SCALE.CONTROL;

  return (
    <motion.div
      className="np-next-episode-card"
      initial={{ opacity: 0, y: 60, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -30, scale: 0.98 }}
      transition={spring}
      role="dialog"
      aria-label="Next episode"
      aria-modal="true"
    >
      <div className="np-next-episode-backdrop" />

      <motion.div className="np-next-episode-content" transition={fastSpring}>
        <div className="np-next-episode-header">
          <span className="np-next-episode-label">Next Episode</span>
          <motion.button
            className="np-next-episode-close"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: pressScale }}
            onClick={onDismiss}
            aria-label="Dismiss"
            type="button"
          >
            <IconClose size={20} aria-hidden="true" />
          </motion.button>
        </div>

        <div className="np-next-episode-body">
          <div className="np-next-episode-poster-wrapper">
            {episode.poster && (
              <img
                src={episode.poster}
                alt=""
                className="np-next-episode-poster"
                loading="lazy"
              />
            )}
            <motion.button
              className="np-next-episode-play-overlay"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: pressScale }}
              onClick={onPlay}
              aria-label={`Play ${episode.title}`}
              type="button"
            >
              <IconPlay size={48} className="np-next-episode-play-icon" aria-hidden="true" />
            </motion.button>
          </div>

          <div className="np-next-episode-info">
            {episode.seasonNumber && episode.episodeNumber && (
              <span className="np-next-episode-ep-badge">
                S{episode.seasonNumber} E{episode.episodeNumber}
              </span>
            )}
            <h3 className="np-next-episode-title">{episode.title}</h3>
            {episode.overview && (
              <p className="np-next-episode-overview">{episode.overview}</p>
            )}
            <div className="np-next-episode-meta">
              {episode.runtime && <span>{episode.runtime}m</span>}
              {episode.rating && <span>★ {episode.rating}</span>}
              {episode.year && <span>{episode.year}</span>}
            </div>
          </div>
        </div>

        <div className="np-next-episode-actions">
          <motion.button
            className="np-next-episode-btn np-next-episode-btn--primary"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: pressScale }}
            onClick={onPlay}
            type="button"
          >
            <IconPlay size={18} aria-hidden="true" />
            <span>Play Now</span>
          </motion.button>
          <motion.button
            className="np-next-episode-btn np-next-episode-btn--secondary"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: pressScale }}
            onClick={onReplay}
            type="button"
          >
            <IconReplay size={18} aria-hidden="true" />
            <span>Replay Current</span>
          </motion.button>
          <motion.button
            className="np-next-episode-btn np-next-episode-btn--ghost"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: pressScale }}
            onClick={onDismiss}
            type="button"
          >
            <IconClose size={18} aria-hidden="true" />
            <span>Dismiss</span>
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function NextEpisodeCrossfade({
  isActive,
  currentEpisode,
  nextEpisode,
  onPlayNext,
  onDismiss,
  onReplayCurrent,
  prefersReduced = false,
  reducedMotion = false,
  autoPlay = false,
}) {
  const { motionTokens, prefersReduced: globalReduced } = useRef({
    current: { motionTokens: {}, prefersReduced: false }
  }).current;
  const effectiveReduced = prefersReduced || reducedMotion || globalReduced;
  const [showCard, setShowCard] = useState(false);
  const [crossfadeProgress, setCrossfadeProgress] = useState(0);
  const [outgoingOpacity, setOutgoingOpacity] = useState(1);
  const [incomingOpacity, setIncomingOpacity] = useState(0);
  const autoPlayTimerRef = useRef(null);
  const crossfadeTimerRef = useRef(null);

  const startCrossfade = useCallback(() => {
    if (effectiveReduced) {
      setOutgoingOpacity(0);
      setIncomingOpacity(1);
      setCrossfadeProgress(1);
      setShowCard(true);
      return;
    }

    crossfadeTimerRef.current = setInterval(() => {
      setCrossfadeProgress((prev) => {
        const next = prev + 16 / CROSSFADE_DURATION;
        if (next >= 1) {
          clearInterval(crossfadeTimerRef.current);
          setOutgoingOpacity(0);
          setIncomingOpacity(1);
          setShowCard(true);
          return 1;
        }
        const eased = 1 - Math.pow(1 - next, 3);
        setOutgoingOpacity(1 - eased);
        setIncomingOpacity(eased);
        return next;
      });
    }, 16);
  }, [effectiveReduced]);

  const resetCrossfade = useCallback(() => {
    if (crossfadeTimerRef.current) clearInterval(crossfadeTimerRef.current);
    if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    setCrossfadeProgress(0);
    setOutgoingOpacity(1);
    setIncomingOpacity(0);
    setShowCard(false);
  }, []);

  useEffect(() => {
    if (isActive && nextEpisode) {
      startCrossfade();
      if (autoPlay) {
        autoPlayTimerRef.current = setTimeout(() => {
          onPlayNext?.();
        }, AUTO_PLAY_DELAY);
      }
    } else {
      resetCrossfade();
    }
    return () => {
      if (crossfadeTimerRef.current) clearInterval(crossfadeTimerRef.current);
      if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    };
  }, [isActive, nextEpisode, startCrossfade, resetCrossfade, autoPlay, onPlayNext]);

  const handlePlayNext = useCallback(() => {
    if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    onPlayNext?.();
    resetCrossfade();
  }, [onPlayNext, resetCrossfade]);

  const handleDismiss = useCallback(() => {
    if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    onDismiss?.();
    resetCrossfade();
  }, [onDismiss, resetCrossfade]);

  const handleReplay = useCallback(() => {
    if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    onReplayCurrent?.();
    resetCrossfade();
  }, [onReplayCurrent, resetCrossfade]);

  if (!isActive || !nextEpisode) return null;

  return (
    <div className="np-crossfade-overlay" data-active={isActive}>
      <div
        className="np-crossfade-outgoing"
        style={{ opacity: outgoingOpacity }}
        aria-hidden="true"
      />
      <div
        className="np-crossfade-incoming"
        style={{ opacity: incomingOpacity }}
        aria-hidden="true"
      />

      <AnimatePresence mode="popLayout">
        {showCard && (
          <NextEpisodeCard
            episode={nextEpisode}
            onPlay={handlePlayNext}
            onDismiss={handleDismiss}
            onReplay={handleReplay}
            prefersReduced={effectiveReduced}
            motionTokens={motionTokens}
          />
        )}
      </AnimatePresence>

      {autoPlay && showCard && (
        <div className="np-crossfade-autoplay" role="timer" aria-live="polite">
          <div className="np-crossfade-autoplay-bar" style={{ "--auto-duration": `${AUTO_PLAY_DELAY}ms` }} />
          <span className="np-crossfade-autoplay-text">Auto-play in {Math.ceil((AUTO_PLAY_DELAY - crossfadeProgress * CROSSFADE_DURATION) / 1000)}s</span>
        </div>
      )}
    </div>
  );
}

export default NextEpisodeCrossfade;