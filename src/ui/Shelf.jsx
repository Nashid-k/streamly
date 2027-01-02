import React, { useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EASE_EDITORIAL, VIEWPORT_ONCE } from "../design-system/motion";
import { IconButton } from "./Button";

export function Shelf({ title, subtitle, action, children, className = "" }) {
  const trackRef = useRef(null);

  const scrollByDirection = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(360, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: "smooth" });
  };

  const supportsIO = typeof IntersectionObserver !== "undefined";

  return (
    <motion.section
      className={`st-shelf ${className}`.trim()}
      initial={supportsIO ? { opacity: 0, y: 18 } : false}
      whileInView={supportsIO ? { opacity: 1, y: 0 } : undefined}
      animate={supportsIO ? undefined : { opacity: 1, y: 0 }}
      viewport={supportsIO ? VIEWPORT_ONCE : undefined}
      transition={{ duration: 0.48, ease: EASE_EDITORIAL }}
    >
      <div className="st-container">
        <div className="st-shelf-header">
          <div>
            <h2 className="st-shelf-title">{title}</h2>
            {subtitle && <p className="st-shelf-subtitle">{subtitle}</p>}
          </div>
          <div className="st-shelf-controls">
            {action}
            <IconButton label={`Scroll ${title} left`} bordered onClick={() => scrollByDirection(-1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton label={`Scroll ${title} right`} bordered onClick={() => scrollByDirection(1)}>
              <ChevronRight size={16} />
            </IconButton>
          </div>
        </div>

        <div className="st-shelf-wrap">
          <div ref={trackRef} className="st-shelf-track st-no-scrollbar">
            {children}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
