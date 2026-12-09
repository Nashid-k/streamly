/* ── Keyboard Shortcuts Hook ───────────────────────────────────────────────
   Centralized keyboard handling for the player. All shortcuts are defined
   here with their default keys and can be customized via user preferences. */

import { useEffect, useCallback, useRef, useMemo } from "react";

export const DEFAULT_SHORTCUTS = Object.freeze({
  playPause: "Space",
  mute: "KeyM",
  volumeUp: "ArrowUp",
  volumeDown: "ArrowDown",
  skipForward: "ArrowRight",
  skipBack: "ArrowLeft",
  speedUp: "KeyD",
  speedDown: "KeyS",
  speedReset: "KeyR",
  fullscreen: "KeyF",
  pip: "KeyP",
  settings: "Comma",
  quality: "KeyQ",
  quickActions: "KeyQ", // With Shift or context menu
  nextEpisode: "KeyN",
  prevEpisode: "KeyB",
  frameForward: "Period",
  frameBack: "Comma",
  subtitleToggle: "KeyC",
  audioTrackCycle: "KeyA",
  focusTimeline: "KeyT",
  focusSearch: "Slash",
});

export const SHORTCUT_ACTIONS = Object.freeze({
  playPause: "playPause",
  mute: "mute",
  volumeUp: "volumeUp",
  volumeDown: "volumeDown",
  skipForward: "skipForward",
  skipBack: "skipBack",
  speedUp: "speedUp",
  speedDown: "speedDown",
  speedReset: "speedReset",
  fullscreen: "fullscreen",
  pip: "pip",
  settings: "settings",
  quality: "quality",
  quickActions: "quickActions",
  nextEpisode: "nextEpisode",
  prevEpisode: "prevEpisode",
  frameForward: "frameForward",
  frameBack: "frameBack",
  subtitleToggle: "subtitleToggle",
  audioTrackCycle: "audioTrackCycle",
  focusTimeline: "focusTimeline",
  focusSearch: "focusSearch",
});

export function useKeyboardShortcuts({
  enabled = true,
  shortcuts = DEFAULT_SHORTCUTS,
  onAction,
  targetRef,
  excludedSelectors = "input, textarea, [contenteditable=true], select",
}) {
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;

  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const targetRefRef = useRef(targetRef);
  targetRefRef.current = targetRef;

  const isTargetElement = useCallback((element) => {
    if (!targetRefRef.current) return false;
    return targetRefRef.current.contains(element);
  }, []);

  const isExcludedElement = useCallback((element) => {
    if (!element) return false;
    if (element.matches(excludedSelectors)) return true;
    let parent = element.parentElement;
    while (parent) {
      if (parent.matches(excludedSelectors)) return true;
      parent = parent.parentElement;
    }
    return false;
  }, [excludedSelectors]);

  const handleKeyDown = useCallback((e) => {
    if (!enabled) return;
    if (isExcludedElement(e.target)) return;
    if (targetRefRef.current && !isTargetElement(e.target)) return;

    const { code, key, shiftKey } = e;
    const shortcuts = shortcutsRef.current;

    let action = null;
    for (const [actionKey, shortcut] of Object.entries(shortcuts)) {
      if (shortcut === code || shortcut === key) {
        if (actionKey === "quickActions" && !shiftKey && e.type !== "contextmenu") continue;
        if (actionKey === "frameForward" && !shiftKey) continue;
        if (actionKey === "frameBack" && !shiftKey) continue;
        action = actionKey;
        break;
      }
    }

    if (action) {
      e.preventDefault();
      e.stopPropagation();
      onActionRef.current?.(SHORTCUT_ACTIONS[action], e);
    }
  }, [enabled, isExcludedElement, isTargetElement]);

  const handleContextMenu = useCallback((e) => {
    if (!enabled) return;
    if (isExcludedElement(e.target)) return;
    if (targetRefRef.current && !isTargetElement(e.target)) return;

    if (shortcutsRef.current.quickActions) {
      e.preventDefault();
      onActionRef.current?.(SHORTCUT_ACTIONS.quickActions, e);
    }
  }, [enabled, isExcludedElement, isTargetElement]);

  useEffect(() => {
    if (!enabled) return;
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("contextmenu", handleContextMenu, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("contextmenu", handleContextMenu, true);
    };
  }, [enabled, handleKeyDown, handleContextMenu]);

  const getShortcutLabel = useCallback((actionKey) => {
    return shortcuts[actionKey] || "";
  }, [shortcuts]);

  const getAllShortcuts = useMemo(() => {
    const result = {};
    for (const [actionKey, shortcut] of Object.entries(shortcuts)) {
      result[SHORTCUT_ACTIONS[actionKey]] = shortcut;
    }
    return result;
  }, [shortcuts]);

  return {
    handleKeyDown,
    handleContextMenu,
    getShortcutLabel,
    getAllShortcuts,
  };
}

export default useKeyboardShortcuts;