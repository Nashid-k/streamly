import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { PRESS_SCALE } from "../constants/motion";
import { MotionLeaf } from "./MotionLeaf";
import { ChevronUp } from "lucide-react";
import { isTitleRoute } from "../constants/routes";

/**
 * BackToTop button — appears after scrolling 600px down, but stays hidden
 * while the video player is open (matches GlobalShortcuts' player detection)
 * so it never overlaps the player UI.
 */
const SCROLL_THRESHOLD = 600;

export default function BackToTop() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const L = MotionLeaf();
  const isPlayerActive = isTitleRoute(pathname);
  const scrollBehavior = L.reduced ? "auto" : "smooth";

  useEffect(() => {
    let frameId = 0;

    const startPlayerCheck = () => {
      if (window.scrollY > SCROLL_THRESHOLD) {
        const nextVisible = !isPlayerActive;
        setVisible((prev) => (prev === nextVisible ? prev : nextVisible));
      } else {
        setVisible((prev) => (prev ? false : prev));
      }
    };

    const handleScroll = () => {
      if (frameId) return;
      frameId = window.requestAnimationFrame(() => {
        startPlayerCheck();
        frameId = 0;
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    startPlayerCheck();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [isPlayerActive]);

  return (
    <>
      {visible && (
        <button






          onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior })}
          aria-label="Back to top"
          className="back-to-top-btn"

        >
          <ChevronUp size={20} />
        </button>
      )}
    </>
  );
}
