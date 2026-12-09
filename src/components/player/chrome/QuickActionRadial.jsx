/* ── Quick Action Radial Menu ──────────────────────────────────────────────
   A spring-choreographed radial menu for quick player actions.
   Opens on right-click or 'Q' key, positioned at cursor/focus point.
   Actions radiate outward with staggered spring entrances. */

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useChromeReveal } from "./ChromeReveal";
import { SPRING, PRESS_SCALE, EASE_OUT, useMotionTokens, motionSafe } from "../../../constants/motion";
import { IconPlay, IconPause, IconSkipForward, IconSkipBack, IconVolumeUp, IconVolumeDown, IconSpeed, IconFullscreen, IconPip, IconSettings, IconQuality, IconMute } from "./icons";

const ACTIONS = [
  { id: "play-pause", icon: IconPlay, altIcon: IconPause, label: "Play/Pause", shortcut: "Space" },
  { id: "skip-back", icon: IconSkipBack, label: "Skip Back 10s", shortcut: "←" },
  { id: "skip-forward", icon: IconSkipForward, label: "Skip Forward 30s", shortcut: "→" },
  { id: "volume-down", icon: IconVolumeDown, altIcon: IconMute, label: "Volume Down", shortcut: "↓" },
  { id: "volume-up", icon: IconVolumeUp, label: "Volume Up", shortcut: "↑" },
  { id: "speed", icon: IconSpeed, label: "Playback Speed", shortcut: "S" },
  { id: "pip", icon: IconPip, label: "Picture-in-Picture", shortcut: "P" },
  { id: "fullscreen", icon: IconFullscreen, label: "Fullscreen", shortcut: "F" },
  { id: "quality", icon: IconQuality, label: "Quality", shortcut: "Q" },
  { id: "settings", icon: IconSettings, label: "Settings", shortcut: "," },
];

const RADIUS = 112;
const CENTER_SIZE = 56;
const ITEM_SIZE = 48;

function angleForIndex(index, total) {
  const startAngle = -Math.PI / 2;
  const slice = (2 * Math.PI) / total;
  return startAngle + index * slice;
}

function getItemPosition(index, total) {
  const angle = angleForIndex(index, total);
  return {
    x: Math.cos(angle) * RADIUS,
    y: Math.sin(angle) * RADIUS,
    angle: angle * (180 / Math.PI),
  };
}

export function QuickActionRadial({
  isOpen,
  onClose,
  onAction,
  triggerRef,
  playerRef,
  isPlaying,
  isMuted,
  playbackRate,
  qualities,
  currentQuality,
  onQualityChange,
  onPipClick,
  onFullscreenClick,
  onSettingsClick,
  reducedMotion = false,
}) {
  const { motionTokens, prefersReduced } = useChromeReveal();
  const containerRef = useRef(null);
  const [hoveredIndex, setHoveredIndex] = useState(-1);
  const [keyboardIndex, setKeyboardIndex] = useState(0);
  const isKeyboardNav = useRef(false);

  const items = useMemo(() => ACTIONS.map((a, i) => ({
    ...a,
    pos: getItemPosition(i, ACTIONS.length),
    delay: prefersReduced ? 0 : i * 0.03,
  })), [prefersReduced]);

  const spring = motionSafe(prefersReduced || reducedMotion, SPRING.POPOVER);
  const springFast = motionSafe(prefersReduced || reducedMotion, SPRING.POP);
  const pressScale = PRESS_SCALE.ICON;

  const handleAction = useCallback((actionId, e) => {
    e?.stopPropagation();
    onAction?.(actionId);
    onClose?.();
  }, [onAction, onClose]);

  const handleKeyDown = useCallback((e) => {
    if (!isOpen) return;
    isKeyboardNav.current = true;
    const total = items.length;
    switch (e.key) {
      case "ArrowRight":
        e.preventDefault();
        setKeyboardIndex((i) => (i + 1) % total);
        break;
      case "ArrowLeft":
        e.preventDefault();
        setKeyboardIndex((i) => (i - 1 + total) % total);
        break;
      case "ArrowUp":
        e.preventDefault();
        setKeyboardIndex((i) => (i - 3 + total) % total);
        break;
      case "ArrowDown":
        e.preventDefault();
        setKeyboardIndex((i) => (i + 3) % total);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        handleAction(items[keyboardIndex].id, e);
        break;
      case "Escape":
        e.preventDefault();
        onClose?.();
        break;
      default:
        isKeyboardNav.current = false;
    }
  }, [isOpen, items, keyboardIndex, handleAction, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const centerX = triggerRef?.current?.getBoundingClientRect().left
    ? triggerRef.current.getBoundingClientRect().left + triggerRef.current.getBoundingClientRect().width / 2
    : window.innerWidth / 2;
  const centerY = triggerRef?.current?.getBoundingClientRect().top
    ? triggerRef.current.getBoundingClientRect().top + triggerRef.current.getBoundingClientRect().height / 2
    : window.innerHeight / 2;

  return (
    <AnimatePresence>
      <motion.div
        ref={containerRef}
        className="np-radial-root"
        style={{
          "--radial-center-x": `${centerX}px`,
          "--radial-center-y": `${centerY}px`,
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={motionSafe(prefersReduced, { duration: 0.15, ease: EASE_OUT })}
        role="menu"
        aria-label="Quick actions"
      >
        <motion.div
          className="np-radial-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={motionSafe(prefersReduced, { duration: 0.1, ease: EASE_OUT })}
          onClick={onClose}
          aria-hidden="true"
        />

        <div className="np-radial-items" role="none">
          {items.map((item, i) => {
            const isHovered = hoveredIndex === i;
            const isKeyboardSelected = isKeyboardNav.current && keyboardIndex === i;
            const isActive = isHovered || isKeyboardSelected;
            const isPlayPause = item.id === "play-pause";
            const isVolumeDown = item.id === "volume-down";

            const Icon = isPlayPause && isPlaying ? IconPause : item.icon;
            const AltIcon = isVolumeDown && isMuted ? IconMute : item.altIcon;
            const currentIcon = (isPlayPause && isPlaying) || (isVolumeDown && isMuted) ? AltIcon : Icon;

            return (
              <motion.div
                key={item.id}
                className={`np-radial-item ${isActive ? "np-radial-item--active" : ""} ${isKeyboardSelected ? "np-radial-item--keyboard" : ""}`}
                style={{
                  "--item-angle": `${item.pos.angle}deg`,
                  "--item-radius": `${RADIUS}px`,
                  "--item-delay": `${item.delay}s`,
                }}
                initial={{ opacity: 0, scale: 0.6, rotate: -item.pos.angle }}
                animate={{ opacity: 1, scale: 1, rotate: -item.pos.angle }}
                exit={{ opacity: 0, scale: 0.6, rotate: -item.pos.angle }}
                transition={spring}
                whileHover={{ scale: 1.12, zIndex: 10 }}
                whileTap={{ scale: pressScale }}
                onMouseEnter={() => { setHoveredIndex(i); isKeyboardNav.current = false; }}
                onMouseLeave={() => setHoveredIndex(-1)}
                onClick={(e) => handleAction(item.id, e)}
                role="menuitem"
                tabIndex={isKeyboardSelected ? 0 : -1}
                aria-label={`${item.label}${item.shortcut ? ` (${item.shortcut})` : ""}`}
                data-action={item.id}
              >
                <div className="np-radial-item-inner">
                  <currentIcon size={22} className="np-radial-icon" aria-hidden="true" />
                  <span className="np-radial-label">{item.label}</span>
                  {item.shortcut && <kbd className="np-radial-shortcut">{item.shortcut}</kbd>}
                </div>
              </motion.div>
            );
          })}
        </div>

        <motion.button
          className="np-radial-center"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={springFast}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: pressScale }}
          onClick={onClose}
          aria-label="Close quick actions"
          type="button"
        >
          <IconSettings size={24} className="np-radial-center-icon" aria-hidden="true" />
        </motion.button>

        <div className="np-radial-hint" aria-hidden="true">
          Click outside or press Esc to close
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default QuickActionRadial;