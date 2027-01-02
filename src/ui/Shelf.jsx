import React, { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "./Button";

export function Shelf({ title, subtitle, action, children, className = "" }) {
  const trackRef = useRef(null);

  const scrollByDirection = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(360, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: "smooth" });
  };

  return (
    <section className={`st-shelf ${className}`.trim()}>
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
    </section>
  );
}
