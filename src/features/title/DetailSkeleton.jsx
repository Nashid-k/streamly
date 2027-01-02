import React from "react";

export function DetailSkeleton() {
  return (
    <div className="st-td-page" aria-busy="true" aria-label="Loading title details">
      {/* Hero Skeleton */}
      <section className="st-td-hero">
        <div className="st-td-hero-scrim-left" />
        <div className="st-td-hero-scrim-bottom" />
        <div className="st-td-hero-inner">
          <div className="st-td-poster-col">
            <div className="st-skel st-td-poster-skel" />
          </div>
          <div className="st-td-hero-copy">
            <div className="st-skel" style={{ width: 88, height: 28, borderRadius: 999 }} />
            <div className="st-td-telemetry-row" style={{ marginTop: 14 }}>
              <div className="st-skel" style={{ width: 64, height: 22 }} />
              <div className="st-skel" style={{ width: 52, height: 22 }} />
              <div className="st-skel" style={{ width: 72, height: 22 }} />
              <div className="st-skel" style={{ width: 86, height: 22 }} />
            </div>
            <div className="st-skel" style={{ width: "min(520px, 85%)", height: 58, marginTop: 14 }} />
            <div className="st-skel" style={{ width: "min(340px, 60%)", height: 18, marginTop: 12 }} />
            <div className="st-skel" style={{ width: "min(680px, 95%)", height: 16, marginTop: 18 }} />
            <div className="st-skel" style={{ width: "min(600px, 85%)", height: 16, marginTop: 8 }} />
            <div className="st-skel" style={{ width: "min(440px, 65%)", height: 16, marginTop: 8 }} />
            <div className="st-td-actions" style={{ marginTop: 26 }}>
              <div className="st-skel" style={{ width: 176, height: 48, borderRadius: 8 }} />
              <div className="st-skel" style={{ width: 158, height: 48, borderRadius: 8 }} />
              <div className="st-skel" style={{ width: 140, height: 48, borderRadius: 8 }} />
            </div>
          </div>
        </div>
      </section>

      {/* Subnav Skeleton */}
      <div className="st-td-subnav-wrap">
        <div className="st-td-subnav">
          {[92, 84, 96, 80].map((w, i) => (
            <div key={i} className="st-skel" style={{ width: w, height: 28, borderRadius: 6 }} />
          ))}
        </div>
      </div>

      {/* Body Skeleton */}
      <div className="st-td-body">
        <div className="st-td-dossier-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="st-skel" style={{ height: 78, borderRadius: 10 }} />
          ))}
        </div>
        <div>
          <div className="st-skel" style={{ width: 140, height: 24, marginBottom: 18 }} />
          <div className="st-td-cast-grid">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="st-skel" style={{ aspectRatio: "3 / 4", borderRadius: 10 }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
