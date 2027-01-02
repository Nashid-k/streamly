import React from "react";

export function SkeletonHero() {
  return (
    <div
      className="st-hero"
      aria-busy="true"
      aria-label="Loading featured titles"
      style={{ paddingBottom: 52 }}
    >
      <div className="st-container" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="st-skel" style={{ width: 120, height: 22 }} />
        <div className="st-skel" style={{ width: "min(480px, 72vw)", height: 56 }} />
        <div className="st-skel" style={{ width: "min(420px, 64vw)", height: 18 }} />
        <div className="st-skel" style={{ width: "min(360px, 52vw)", height: 18 }} />
        <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
          <div className="st-skel" style={{ width: 148, height: 48 }} />
          <div className="st-skel" style={{ width: 132, height: 48 }} />
        </div>
      </div>
    </div>
  );
}

export function SkeletonShelf({ count = 7 }) {
  return (
    <div className="st-shelf" aria-hidden="true">
      <div className="st-container">
        <div className="st-skel" style={{ width: 210, height: 24, marginBottom: 18 }} />
        <div style={{ display: "flex", gap: 14, overflow: "hidden" }}>
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} style={{ width: 184, flexShrink: 0 }}>
              <div className="st-skel" style={{ width: "100%", aspectRatio: "2 / 3" }} />
              <div className="st-skel" style={{ width: "75%", height: 14, marginTop: 10 }} />
              <div className="st-skel" style={{ width: "42%", height: 11, marginTop: 6 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div aria-hidden="true">
      <div className="st-skel" style={{ width: "100%", aspectRatio: "2 / 3" }} />
      <div className="st-skel" style={{ width: "75%", height: 14, marginTop: 10 }} />
      <div className="st-skel" style={{ width: "42%", height: 11, marginTop: 6 }} />
    </div>
  );
}

export function SkeletonGrid({ count = 12 }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
        gap: 16,
      }}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="st-skel" style={{ width: "100%", aspectRatio: "2 / 3" }} />
          <div className="st-skel" style={{ width: "70%", height: 14, marginTop: 10 }} />
        </div>
      ))}
    </div>
  );
}
