import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { MotionLeaf } from "./MotionLeaf";
import { ChevronUp } from "lucide-react";
import { isTitleRoute } from "../constants/routes";

/**
 * BackToTop button — appears after scrolling 600px down inside the web scroll
 * container (`.app-container`, falling back to `window`), and stays hidden
 * while the video player is open so it never overlaps player controls.
 */
const SCROLL_THRESHOLD = 600;

function getScrollRoot() {
  return document.querySelector(".app-container") || window;
}

function getScrollTop(root) {
  return root === window ? window.scrollY : root.scrollTop;
}

export default function BackToTop() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const L = MotionLeaf();
  const isPlayerActive = isTitleRoute(pathname);
  const scrollBehavior = L.reduced ? "auto" : "smooth";

  useEffect(() => {
    const root = getScrollRoot();
    let frameId = 0;

    const updateVisibility = () => {
      const nextVisible = !isPlayerActive && getScrollTop(root) > SCROLL_THRESHOLD;
      setVisible((prev) => (prev === nextVisible ? prev : nextVisible));
    };

    const handleScroll = () => {
      if (frameId) return;
      frameId = window.requestAnimationFrame(() => {
        updateVisibility();
        frameId = 0;
      });
    };

    root.addEventListener("scroll", handleScroll, { passive: true });
    updateVisibility();
    return () => {
      root.removeEventListener("scroll", handleScroll);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [isPlayerActive, pathname]);

  if (!visible) return null;

  const scrollToTop = () => {
    const root = getScrollRoot();
    if (root === window) {
      window.scrollTo({ top: 0, behavior: scrollBehavior });
    } else {
      root.scrollTo({ top: 0, behavior: scrollBehavior });
    }
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      title="Back to top"
      className="back-to-top-btn"
    >
      <ChevronUp size={20} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
