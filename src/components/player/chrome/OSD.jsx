/* ── On-Screen Display (OSD) ───────────────────────────────────────────────
   Polished toast-like overlays for player state changes: volume, speed,
   quality, skip, subtitles, audio track, etc. Uses spring-choreographed
   entrance/exit with auto-dismiss timer. */

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HUD_POP, SPRING, PRESS_SCALE, EASE_OUT, useMotionTokens, motionSafe } from "../../../constants/motion";
import { IconVolumeUp, IconVolumeDown, IconMute, IconSpeed, IconQuality, IconSubtitles, IconAudioTrack, IconSkipForward, IconSkipBack, IconFullscreen, IconPip, IconSettings } from "./icons";

const OSD_TYPES = {
  VOLUME: "volume",
  SPEED: "speed",
  QUALITY: "quality",
  SUBTITLES: "subtitles",
  AUDIO_TRACK: "audioTrack",
  SKIP: "skip",
  FULLSCREEN: "fullscreen",
  PIP: "pip",
  SETTINGS: "settings",
  CUSTOM: "custom",
};

const ICON_MAP = {
  [OSD_TYPES.VOLUME]: { up: IconVolumeUp, down: IconVolumeDown, mute: IconMute },
  [OSD_TYPES.SPEED]: IconSpeed,
  [OSD_TYPES.QUALITY]: IconQuality,
  [OSD_TYPES.SUBTITLES]: IconSubtitles,
  [OSD_TYPES.AUDIO_TRACK]: IconAudioTrack,
  [OSD_TYPES.SKIP]: { forward: IconSkipForward, back: IconSkipBack },
  [OSD_TYPES.FULLSCREEN]: IconFullscreen,
  [OSD_TYPES.PIP]: IconPip,
  [OSD_TYPES.SETTINGS]: IconSettings,
};

const DEFAULT_DURATION = 1800;

function OSDItem({ item, index, prefersReduced, motionTokens, onDismiss }) {
  const { type, value, label, icon, direction, duration = DEFAULT_DURATION, persistent = false } = item;
  const spring = motionSafe(prefersReduced, SPRING.SNAPPY);
  const pressScale = PRESS_SCALE.CONTROL;

  const getIcon = useMemo(() => {
    if (icon) return icon;
    const map = ICON_MAP[type];
    if (!map) return null;
    if (typeof map === "object" && direction) {
      return map[direction] || map.up || map.forward;
    }
    return map;
  }, [type, icon, direction]);

  const Icon = getIcon;

  const content = useMemo(() => {
    switch (type) {
      case OSD_TYPES.VOLUME:
        return (
          <>
            <div className="np-osd-bar" role="img" aria-label={`Volume ${value}%`}>
              <div className="np-osd-bar-fill" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
            </div>
            <span className="np-osd-value">{value}%</span>
          </>
        );
      case OSD_TYPES.SPEED:
        return (
          <>
            <span className="np-osd-speed-badge">{value}x</span>
            <span className="np-osd-label">{label || "Speed"}</span>
          </>
        );
      case OSD_TYPES.QUALITY:
        return (
          <>
            <span className="np-osd-quality-badge">{value}</span>
            <span className="np-osd-label">{label || "Quality"}</span>
          </>
        );
      case OSD_TYPES.SUBTITLES:
        return (
          <>
            <span className="np-osd-badge">{value}</span>
            <span className="np-osd-label">{label || "Subtitles"}</span>
          </>
        );
      case OSD_TYPES.AUDIO_TRACK:
        return (
          <>
            <span className="np-osd-badge">{value}</span>
            <span className="np-osd-label">{label || "Audio"}</span>
          </>
        );
      case OSD_TYPES.SKIP:
        return (
          <>
            <span className="np-osd-skip-label">{direction === "forward" ? "+30s" : "-10s"}</span>
            <span className="np-osd-label">{label || "Skip"}</span>
          </>
        );
      default:
        return (
          <>
            <span className="np-osd-label">{label || value || ""}</span>
          </>
        );
    }
  }, [type, value, label, direction]);

  return (
    <AnimatePresence mode="popLayout">
      <motion.div
        className={`np-osd-item np-osd-item--${type} ${persistent ? "np-osd-item--persistent" : ""}`}
        initial={{ opacity: 0, y: 12, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.95 }}
        transition={spring}
        style={{ transitionDelay: `${index * 0.04}s` }}
        onMouseEnter={() => onDismiss?.(item.id, true)}
        onMouseLeave={() => onDismiss?.(item.id, false)}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="np-osd-content">
          {Icon && <Icon size={28} className="np-osd-icon" aria-hidden="true" />}
          <div className="np-osd-main">{content}</div>
        </div>
        {!persistent && (
          <motion.div
            className="np-osd-progress"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: duration / 1000, ease: EASE_OUT }}
            style={{ transformOrigin: "left center" }}
            aria-hidden="true"
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}

export function OSDContainer({ prefersReduced, motionTokens, reducedMotion = false }) {
  const [items, setItems] = useState([]);
  const timersRef = useRef({});
  const hoverRef = useRef(new Set());

  const addItem = useCallback((item) => {
    const id = item.id || `${item.type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newItem = { ...item, id };
    setItems((prev) => [...prev, newItem]);

    if (!item.persistent) {
      const timer = setTimeout(() => {
        if (!hoverRef.current.has(id)) {
          dismissItem(id);
        }
      }, item.duration || DEFAULT_DURATION);
      timersRef.current[id] = timer;
    }
  }, []);

  const dismissItem = useCallback((id, isHover = false) => {
    if (isHover) {
      hoverRef.current.add(id);
      return;
    }
    hoverRef.current.delete(id);
    const timer = timersRef.current[id];
    if (timer) clearTimeout(timer);
    delete timersRef.current[id];
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    Object.values(timersRef.current).forEach(clearTimeout);
    timersRef.current = {};
    hoverRef.current.clear();
    setItems([]);
  }, []);

  const updateItem = useCallback((id, updates) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...updates } : i)));
  }, []);

  const shortcuts = useMemo(() => ({
    volume: (value, muted) => addItem({ type: OSD_TYPES.VOLUME, value: muted ? 0 : value, label: muted ? "Muted" : "Volume", direction: muted ? "mute" : value > 50 ? "up" : "down" }),
    speed: (value) => addItem({ type: OSD_TYPES.SPEED, value: value.toFixed(2), label: "Speed" }),
    quality: (value, label) => addItem({ type: OSD_TYPES.QUALITY, value, label }),
    subtitles: (value, label) => addItem({ type: OSD_TYPES.SUBTITLES, value, label }),
    audioTrack: (value, label) => addItem({ type: OSD_TYPES.AUDIO_TRACK, value, label }),
    skip: (direction) => addItem({ type: OSD_TYPES.SKIP, direction, label: "Skip" }),
    fullscreen: (isFullscreen) => addItem({ type: OSD_TYPES.FULLSCREEN, value: isFullscreen ? "On" : "Off", label: "Fullscreen" }),
    pip: (isActive) => addItem({ type: OSD_TYPES.PIP, value: isActive ? "On" : "Off", label: "Picture-in-Picture" }),
    custom: (options) => addItem({ type: OSD_TYPES.CUSTOM, ...options }),
  }), [addItem]);

  return (
    <>
      <div className="np-osd-container" role="region" aria-label="Player notifications" aria-live="polite">
        <AnimatePresence>
          {items.map((item, index) => (
            <OSDItem
              key={item.id}
              item={item}
              index={index}
              prefersReduced={prefersReduced || reducedMotion}
              motionTokens={motionTokens}
              onDismiss={dismissItem}
            />
          ))}
        </AnimatePresence>
      </div>
      <OSDContext.Provider value={{ addItem, dismissItem, dismissAll, updateItem, shortcuts, items }}>
        {null}
      </OSDContext.Provider>
    </>
  );
}

const OSDContext = React.createContext(null);

export function useOSD() {
  const ctx = React.useContext(OSDContext);
  if (!ctx) throw new Error("useOSD must be used within OSDContainer");
  return ctx;
}

export { OSD_TYPES, DEFAULT_DURATION };
export default OSDContainer;