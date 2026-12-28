import { useEffect, useState, useRef } from "react";
import { MotionFade } from "../components/MotionLeaf";
import { Keyboard, X, Search, ArrowLeft, Play } from "lucide-react";
import useDialogA11y from "../hooks/useDialogA11y";

export default function GlobalShortcuts() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Skip if the video player is active (it handles its own shortcuts)
      const playerActive = !!document.querySelector('iframe[src*="cinesrc"], iframe[src*="vidlink"], iframe[src*="vidsrc"], iframe[src*="vidcore"], iframe[src*="peachify"], iframe[src*="vidup"], iframe[src*="smashystream"], iframe[src*="zxcstream"]');
      const target = e.target;
      const isTyping = target instanceof HTMLElement &&
        (target.matches("input, textarea, select") || target.isContentEditable);

      // Shortcuts modal (Shift + ?)
      if (e.shiftKey && e.key === "?" && !isTyping) {
        // Don't open global shortcuts if player is active — player has its own
        if (!playerActive) {
          e.preventDefault();
          setIsOpen((prev) => !prev);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Allow other UI (e.g. the footer hint) to surface the help overlay.
  useEffect(() => {
    const openShortcuts = () => setIsOpen(true);
    window.addEventListener("streamly:open-shortcuts", openShortcuts);
    return () => window.removeEventListener("streamly:open-shortcuts", openShortcuts);
  }, []);

  const shortcuts = [
    { key: "Ctrl / Cmd + K", desc: "Global Search", icon: <Search size={16} /> },
    {
      key: "Shift + ?",
      desc: "Show Keyboard Shortcuts",
      icon: <Keyboard size={16} />,
    },
    { key: "Esc", desc: "Close Modal / Player", icon: <X size={16} /> },
    {
      key: "Space",
      desc: "Play / Pause (In Player)",
      icon: <Play size={16} />,
    },
    {
      key: "Arrows",
      desc: "Navigate Dropdowns",
      icon: <ArrowLeft size={16} />,
    },
  ];

  // The shortcuts sheet is a modal like any other: Escape closes, Tab stays in
  // the panel, the page behind cannot scroll, and focus returns to whatever
  // opened it (the Shift+? keystroke, the footer hint, or the nav button).
  // This was the third hand-rolled focus trap in the app.
  const panelRef = useRef(null);
  useDialogA11y(isOpen, panelRef, () => setIsOpen(false));

  return (
    <>
      {isOpen && (
        <MotionFade className="modal-overlay" onClick={() => setIsOpen(false)}>
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard Shortcuts"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="modal-container shortcuts-panel"
          >
            <div className="shortcuts-header">
              <h2 className="shortcuts-title">
                <Keyboard size={20} strokeWidth={2} aria-hidden="true" />
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                className="shortcuts-close"
                onClick={() => setIsOpen(false)}
                aria-label="Close keyboard shortcuts"
              >
                <X size={18} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>

            <div className="shortcuts-list">
              {shortcuts.map((s, i) => (
                <div key={i} className="shortcuts-row">
                  <div className="shortcuts-desc">
                    <span className="shortcuts-icon" aria-hidden="true">{s.icon}</span>
                    <span>{s.desc}</span>
                  </div>
                  <div className="shortcuts-keys">
                    {s.key.split(" + ").map((k, j) => (
                      <kbd key={j} className="kbd-chip">{k}</kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <p className="shortcuts-hint">Press Esc to close</p>
          </div>
        </MotionFade>
      )}
    </>
  );
}
