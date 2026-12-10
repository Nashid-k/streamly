import React from "react";

/* One person skeleton, used by both the page's in-flight state and the lazy
   route fallback. The shape mirrors the `.pp-root` hero + filmography rail so
   the real page lands without a layout jump. */
export default function PersonSkeleton({ label = "Loading person" }) {
  return (
    <div className="pp-root" aria-busy="true" aria-label={label}>
      <div className="pp-inner">
        <div className="pp-skel pp-skel-back" />
        <div className="pp-hero pp-hero--skeleton">
          <div className="pp-skel pp-skel-portrait" />
          <div className="pp-skel-copy">
            <div className="pp-skel pp-skel-kicker" />
            <div className="pp-skel pp-skel-name" />
            <div className="pp-skel pp-skel-chips" />
            <div className="pp-skel pp-skel-bio" />
            <div className="pp-skel pp-skel-bio pp-skel-bio--short" />
          </div>
        </div>
        <div className="pp-section">
          <div className="pp-skel pp-skel-heading" />
          <div className="pp-rail pp-rail--skeleton">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="pp-skel pp-skel-card" key={index} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
