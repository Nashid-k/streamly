import { AnimatePresence, motion } from "framer-motion";
import { Keyboard, X } from "lucide-react";
import { LIQUID_EASE, LIQUID_SPRING } from "./motion";

const SHORTCUT_GROUPS = [
  {
    heading: "Playback",
    items: [
      { keys: ["Space", "K"], label: "Play / Pause" },
      { keys: ["Hold Space"], label: "2× Speed preview" },
      { keys: ["←", "→"], label: "Seek backward / forward" },
      { keys: ["Shift", "←/→"], label: "Jump larger step" },
    ],
  },
  {
    heading: "Audio & View",
    items: [
      { keys: ["↑", "↓"], label: "Adjust volume" },
      { keys: ["M"], label: "Mute / Unmute" },
      { keys: ["F"], label: "Toggle fullscreen" },
      { keys: ["C"], label: "Toggle subtitles" },
    ],
  },
  {
    heading: "Navigation",
    items: [
      { keys: ["?"], label: "Show shortcuts" },
      { keys: ["Esc"], label: "Close panel / exit" },
    ],
  },
];

export function ShortcutsModal({ open, onClose }) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="st-shortcuts-scrim"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          data-player-control-surface="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: LIQUID_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose?.();
          }}
          className="st-shortcuts-scrim"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={LIQUID_SPRING}
            className="st-shortcuts-card"
          >
            <div className="st-shortcuts-head">
              <div className="st-shortcuts-title-wrap">
                <span className="st-shortcuts-icon" aria-hidden="true">
                  <Keyboard size={16} />
                </span>
                <div>
                  <p className="st-shortcuts-eyebrow">Quick Reference</p>
                  <h2 className="st-shortcuts-title">Keyboard Shortcuts</h2>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close keyboard shortcuts"
                onClick={onClose}
                className="st-icon-btn st-icon-btn--sm"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="st-shortcuts-grid">
              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.heading} className="st-shortcuts-group">
                  <h3 className="st-shortcuts-group-title">{group.heading}</h3>
                  <ul className="st-shortcuts-list">
                    {group.items.map((item) => (
                      <li key={item.label} className="st-shortcuts-row">
                        <span className="st-shortcuts-label">{item.label}</span>
                        <span className="st-shortcuts-keys">
                          {item.keys.map((k) => (
                            <kbd key={k} className="st-kbd">
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export default ShortcutsModal;
