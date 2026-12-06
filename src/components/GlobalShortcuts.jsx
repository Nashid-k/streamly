import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MotionFade, MotionLeaf } from "../components/MotionLeaf";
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

  // Unconditional: the dialog mounts inside `{isOpen && ...}`, so the leaf must
  // be built before the branch, not inside it.
  const L = new MotionLeaf();

  return (
    <>
      {isOpen && (
        <MotionFade
          className="modal-overlay"

          onClick={() => setIsOpen(false)}
        >
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard Shortcuts"
            tabIndex={-1}




            onClick={(e) => e.stopPropagation()}

            className="modal-container shortcuts-panel"
          >
            <div

            >
              <h2

              >
                <Keyboard size={20} color="var(--accent-secondary, #5ce21c)" />
                Keyboard Shortcuts
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close keyboard shortcuts"

                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(255,255,255,0.1)";
                  e.currentTarget.style.color = "var(--white)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.color = "var(--text-secondary)";
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div

            >
              {shortcuts.map((s, i) => (
                <div
                  key={i}

                >
                  <div

                  >
                    <div>{s.icon}</div>
                    {s.desc}
                  </div>
                  <div>
                    {s.key.split(" + ").map((k, j) => (
                      <span
                        key={j}

                      >
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <p

            >
              Press Esc to close
            </p>
          </div>
        </MotionFade>
      )}
    </>
  );
}
