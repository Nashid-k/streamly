/* ── Transport Controls: Play/Pause, Volume, Speed, Utilities ────────────────
   Extracted from PlayerTransport/BottomChrome to work alongside ImmersiveTimeline.
   This is the "ctl" row from the Apple TV deck — now a standalone component. */

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { IS_TOUCH } from "./constants";
import { CHROME, EASE_CHROME, motionSafe, useMotionTokens } from "../../../constants/motion";
import { PLAYER_SPEEDS, HOLD_SPEED } from "../../../constants/playerUi";

const SETTINGS_PANELS = new Set([
  "settings", "servers", "audio", "subs", "video", "playback", "appearance", "sourcequality",
]);

function formatFinishAt(remainingSeconds) {
  const finish = new Date(Date.now() + remainingSeconds * 1000);
  return finish.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function TransportControls({
  visible,
  panelOpener,
  playing,
  onTogglePlay,
  onBack10,
  onForward10,
  onForwardHoldStart,
  onForwardHoldRelease,
  skipSeconds = 10,
  muted,
  volume = 1,
  volHover,
  onToggleMute,
  onVolHoverChange,
  onVolumeChange,
  showEpisodesButton,
  showSubsButton,
  panel,
  onTogglePanel,
  onToggleSettings,
  pipSupported,
  pipActive,
  onTogglePip,
  isFullscreen,
  onFullscreen,
  playbackRate = 1,
  onPickPlaybackRate,
  prefersReducedMotion = false,
}) {
  const _motionTokens = useMotionTokens(prefersReducedMotion);
  const prefersReduced = useReducedMotion() || prefersReducedMotion;
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const speedMenuRef = useRef(null);

  const isMuted = muted || volume === 0;
  const volFill = isMuted ? 0 : volume;
  const isSettingsOpener = panelOpener === "settings";
  const isSubsOpener = panelOpener === "subs";
  const isEpisodesOpener = panelOpener === "episodes";

  const settingsOpen = isSettingsOpener || (Boolean(panel) && SETTINGS_PANELS.has(panel) && !isSubsOpener && panel !== "subs");
  const subsOpen = isSubsOpener || (panel === "subs" && !isSettingsOpener);
  const episodesOpen = isEpisodesOpener || (panel === "episodes" && !isSettingsOpener);

  // Close speed menu on outside click
  useEffect(() => {
    if (!speedMenuOpen) return;
    const handleClickOutside = (e) => {
      if (speedMenuRef.current?.contains(e.target)) return;
      setSpeedMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [speedMenuOpen]);

  // Wheel volume control
  const onWheelVolume = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    const next = Math.min(1, Math.max(0, volume + delta));
    onVolumeChange?.(next);
  }, [volume, onVolumeChange]);

  const transition = motionSafe(prefersReduced, CHROME.REVEAL);
  const exitTransition = motionSafe(prefersReduced, CHROME.HIDE);

  if (!visible) return null;

  return (
    <motion.div className="np-transport-controls" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={exitTransition}>
      <div className="np-ctl">
        {/* Left: Volume */}
        <motion.div className="np-ctl-side np-ctl-left" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ ...transition, delay: 0 }}>
          <span className={["volg", "volb", volHover ? "expanded" : ""].filter(Boolean).join(" ")} onMouseEnter={() => onVolHoverChange?.(true)} onMouseLeave={() => onVolHoverChange?.(false)} onFocus={() => onVolHoverChange?.(true)} onBlur={(e) => { if (e.currentTarget.contains(e.relatedTarget)) return; onVolHoverChange?.(false); }} onWheel={onWheelVolume}>
            <button type="button" className="btn" id="vol" aria-label={isMuted ? "Unmute" : "Mute"} aria-pressed={isMuted} onClick={onToggleMute}>
              <span className="morph m-vol">
                <svg className="ic a"><use href="#i-vol" /></svg>
                <svg className="ic b"><use href="#i-mute" /></svg>
              </span>
            </button>
            {!IS_TOUCH && (
              <input className="vs" id="vs" type="range" min={0} max={1} step={0.05} value={isMuted ? 0 : volume} onChange={(e) => onVolumeChange(parseFloat(e.target.value))} onClick={(e) => e.stopPropagation()} style={{ "--p": `${volFill * 100}%` }} aria-label="Volume" />
            )}
          </span>
        </motion.div>

        {/* Center: Transport + Speed */}
        <motion.div className="np-ctl-primary" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ ...transition, delay: CHROME.STAGGER * 1 }}>
          <button type="button" className="btn nb" id="rew" aria-label={`Rewind ${skipSeconds} seconds`} onClick={onBack10}>
            <svg className="ic lg"><use href="#i-rew" /></svg>
          </button>

          <motion.button type="button" className="btn np-pp" id="pp" aria-label={playing ? "Pause" : "Play"} onClick={onTogglePlay} whileTap={{ scale: 0.92 }} initial={false} animate={{ scale: 1 }} transition={motionSafe(prefersReduced, { type: "spring", stiffness: 400, damping: 20 })}>
            <span className="morph m-pp">
              <svg className="ic a"><use href="#i-pause" /></svg>
              <svg className="ic b"><use href="#i-play" /></svg>
            </span>
          </motion.button>

          <button type="button" className="btn nb" id="fwd" aria-label={`Forward ${skipSeconds} seconds`} onClick={onForward10} onPointerDown={onForwardHoldStart} onPointerUp={onForwardHoldRelease} onPointerLeave={onForwardHoldRelease} onPointerCancel={onForwardHoldRelease}>
            <svg className="ic lg"><use href="#i-fwd" /></svg>
          </button>

          {/* Speed menu */}
          <div className="np-speed-menu-wrap" ref={speedMenuRef}>
            <button type="button" className={["btn", "speed-btn", speedMenuOpen ? "open" : ""].filter(Boolean).join(" ")} id="spd" aria-label="Playback speed" aria-expanded={speedMenuOpen} aria-haspopup="listbox" onClick={() => setSpeedMenuOpen(!speedMenuOpen)}>
              <span className="speed-label">{playbackRate}×</span>
              <svg className="np-speed-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <AnimatePresence>
              {speedMenuOpen && (
                <motion.div className="np-speed-menu" role="listbox" aria-label="Playback speed" initial={{ opacity: 0, y: -8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.95 }} transition={motionSafe(prefersReduced, { duration: 0.15, ease: EASE_CHROME.OUT_QUART })}>
                  {PLAYER_SPEEDS.map((speed) => (
                    <button key={speed} type="button" role="option" aria-selected={playbackRate === speed} className={playbackRate === speed ? "active" : ""} onClick={() => { onPickPlaybackRate?.(speed); setSpeedMenuOpen(false); }}>
                      {speed === HOLD_SPEED ? "2× (Hold)" : `${speed}×`}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Right: Utilities */}
        <motion.div className="np-ctl-side np-ctl-right" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ ...transition, delay: CHROME.STAGGER * 4 }}>
          {showEpisodesButton && (
            <button type="button" className={["btn", episodesOpen ? "active" : ""].filter(Boolean).join(" ")} id="epb" data-open aria-label="Episodes" aria-haspopup="dialog" aria-expanded={episodesOpen} onClick={() => onTogglePanel("episodes")}>
              <svg className="ic"><use href="#i-ep" /></svg>
            </button>
          )}

          {pipSupported && (
            <button type="button" className={["btn", "pipb", pipActive ? "active" : ""].filter(Boolean).join(" ")} id="pip" aria-label="Picture in picture" aria-pressed={pipActive} onClick={onTogglePip}>
              <svg className="ic"><use href="#i-pip" /></svg>
            </button>
          )}

          {showSubsButton && (
            <button type="button" className={["btn", subsOpen ? "active" : ""].filter(Boolean).join(" ")} id="subb" data-open aria-label="Subtitles" aria-haspopup="dialog" aria-expanded={subsOpen} onClick={() => onTogglePanel("subs")}>
              <svg className="ic"><use href="#i-subs" /></svg>
            </button>
          )}

          <button type="button" className={["btn", "gear", settingsOpen ? "open" : ""].filter(Boolean).join(" ")} id="gear" data-open aria-label="Settings" aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={onToggleSettings}>
            <svg className="ic"><use href="#i-gear" /></svg>
          </button>

          <button type="button" className="btn" id="fs" aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={onFullscreen}>
            <span className="morph m-fs">
              <svg className="ic a"><use href="#i-fs" /></svg>
              <svg className="ic b"><use href="#i-fsx" /></svg>
            </span>
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}