import React from "react";

const delayStyle = (i, step = 45) => ({ "--skel-delay": `${Math.min(i * step, 420)}ms` });

export function TopProgressBar({ label = "Loading" }) {
  return (
    <div
      className="st-top-progress"
      role="progressbar"
      aria-label={label}
      aria-busy="true"
    />
  );
}

export function SignalLoader({ label = "Loading", className = "" }) {
  return (
    <span
      className={`st-signal-loader ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      <span className="st-signal-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {label && <span>{label}</span>}
    </span>
  );
}

export function InlineSpinner({ size = 14, className = "" }) {
  return (
    <span
      className={`st-inline-spinner ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function SkeletonHero() {
  return (
    <div
      className="st-hero"
      aria-busy="true"
      aria-label="Loading featured titles"
      style={{ paddingBottom: 52 }}
    >
      <div
        className="st-container st-skel-enter"
        style={{ display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div className="st-skel st-skel-pill" style={{ width: 124, height: 22 }} />
        <div className="st-skel" style={{ width: "min(480px, 72vw)", height: 56, ...delayStyle(1) }} />
        <div className="st-skel" style={{ width: "min(420px, 64vw)", height: 18, ...delayStyle(2) }} />
        <div className="st-skel" style={{ width: "min(340px, 48vw)", height: 18, ...delayStyle(3) }} />
        <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
          <div className="st-skel st-skel-pill" style={{ width: 148, height: 48, ...delayStyle(4) }} />
          <div className="st-skel st-skel-pill" style={{ width: 132, height: 48, ...delayStyle(5) }} />
        </div>
      </div>
    </div>
  );
}

export function SkeletonShelf({ count = 7 }) {
  return (
    <div className="st-shelf" aria-hidden="true">
      <div className="st-container">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <div className="st-skel" style={{ width: 210, height: 24 }} />
          <div className="st-skel st-skel-pill" style={{ width: 72, height: 20 }} />
        </div>
        <div style={{ display: "flex", gap: 14, overflow: "hidden" }}>
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="st-skel-enter" style={{ width: 184, flexShrink: 0, ...delayStyle(i) }}>
              <div className="st-skel" style={{ width: "100%", aspectRatio: "2 / 3", ...delayStyle(i) }} />
              <div className="st-skel" style={{ width: "75%", height: 14, marginTop: 10, ...delayStyle(i) }} />
              <div className="st-skel" style={{ width: "42%", height: 11, marginTop: 6, ...delayStyle(i) }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SkeletonCard({ index = 0 }) {
  return (
    <div className="st-skel-enter" style={delayStyle(index)} aria-hidden="true">
      <div className="st-skel" style={{ width: "100%", aspectRatio: "2 / 3", ...delayStyle(index) }} />
      <div className="st-skel" style={{ width: "75%", height: 14, marginTop: 10, ...delayStyle(index) }} />
      <div className="st-skel" style={{ width: "42%", height: 11, marginTop: 6, ...delayStyle(index) }} />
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
        <SkeletonCard key={i} index={i} />
      ))}
    </div>
  );
}

/* Discover: 16:10 Editorial Feature Index Cards */
export function SkeletonFeatureGrid({ count = 9 }) {
  return (
    <div className="st-skel-feature-grid" aria-busy="true" aria-label="Loading titles">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-skel-feature-card st-skel-enter"
          style={delayStyle(i, 40)}
          aria-hidden="true"
        >
          <div className="st-skel-feature-top">
            <div className="st-skel st-skel-pill" style={{ width: 42, height: 22, ...delayStyle(i) }} />
            <div className="st-skel st-skel-pill" style={{ width: 52, height: 22, ...delayStyle(i) }} />
          </div>
          <div className="st-skel-feature-bottom">
            <div className="st-skel" style={{ width: i % 2 === 0 ? "68%" : "56%", height: 20, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "42%", height: 12, ...delayStyle(i) }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* Search: Editorial Split Ticket Rows */
export function SkeletonTicketList({ count = 8 }) {
  return (
    <div className="st-skel-ticket-list" aria-busy="true" aria-label="Searching catalog">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-skel-ticket-row st-skel-enter"
          style={delayStyle(i, 38)}
          aria-hidden="true"
        >
          <div className="st-skel" style={{ width: 76, height: 108, borderRadius: 10, ...delayStyle(i) }} />
          <div className="st-skel-ticket-body">
            <div className="st-skel" style={{ width: "66%", height: 16, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "44%", height: 12, ...delayStyle(i) }} />
            <div className="st-skel st-skel-pill" style={{ width: "78%", height: 4, marginTop: 4, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "90%", height: 11, ...delayStyle(i) }} />
          </div>
          <div className="st-skel st-skel-circle" style={{ width: 32, height: 32, ...delayStyle(i) }} />
        </div>
      ))}
    </div>
  );
}

/* Search idle: Ranked Trending Strips */
export function SkeletonTrendStrips({ count = 9 }) {
  return (
    <div className="st-skel-trend-grid" aria-busy="true" aria-label="Loading trending titles">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-skel-trend-card st-skel-enter"
          style={delayStyle(i, 35)}
          aria-hidden="true"
        >
          <div className="st-skel" style={{ width: 26, height: 22, ...delayStyle(i) }} />
          <div className="st-skel" style={{ width: 56, height: 76, borderRadius: 8, ...delayStyle(i) }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            <div className="st-skel" style={{ width: "76%", height: 14, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "48%", height: 11, ...delayStyle(i) }} />
          </div>
          <div className="st-skel st-skel-circle" style={{ width: 16, height: 16, ...delayStyle(i) }} />
        </div>
      ))}
    </div>
  );
}

/* Watchlist: Personal Library Queue Tickets */
export function SkeletonQueueGrid({ count = 6 }) {
  return (
    <div className="st-skel-queue-grid" aria-busy="true" aria-label="Loading watchlist">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-skel-queue-card st-skel-enter"
          style={delayStyle(i, 45)}
          aria-hidden="true"
        >
          <div className="st-skel" style={{ width: 92, height: 132, borderRadius: 10, ...delayStyle(i) }} />
          <div className="st-skel-queue-body">
            <div className="st-skel st-skel-pill" style={{ width: 64, height: 16, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "78%", height: 18, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "52%", height: 12, ...delayStyle(i) }} />
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <div className="st-skel st-skel-pill" style={{ width: 88, height: 28, ...delayStyle(i) }} />
              <div className="st-skel st-skel-pill" style={{ width: 68, height: 28, ...delayStyle(i) }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* History: Cinematic Timeline Ledger */
export function SkeletonTimelineLedger({ count = 6 }) {
  return (
    <div className="st-skel-timeline" aria-busy="true" aria-label="Loading watch history">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-skel-timeline-row st-skel-enter"
          style={delayStyle(i, 45)}
          aria-hidden="true"
        >
          <span className="st-skel-timeline-node" style={delayStyle(i, 120)} />
          <div className="st-skel" style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 10, ...delayStyle(i) }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="st-skel" style={{ width: "58%", height: 17, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "36%", height: 12, ...delayStyle(i) }} />
            <div className="st-skel st-skel-pill" style={{ width: 120, height: 18, ...delayStyle(i) }} />
          </div>
          <div className="st-skel st-skel-pill" style={{ width: 82, height: 32, ...delayStyle(i) }} />
        </div>
      ))}
    </div>
  );
}

/* Person: Hero Profile + Year-Anchored Filmography Ledger */
export function SkeletonPersonLedger({ count = 8 }) {
  return (
    <div aria-busy="true" aria-label="Loading person profile">
      <div
        className="st-skel-enter"
        style={{ display: "flex", gap: 28, flexWrap: "wrap", marginBottom: 40, alignItems: "flex-end" }}
      >
        <div className="st-skel" style={{ width: 200, height: 268, borderRadius: 16 }} />
        <div style={{ flex: 1, minWidth: 260, display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="st-skel st-skel-pill" style={{ width: 96, height: 20, ...delayStyle(1) }} />
          <div className="st-skel" style={{ width: "min(320px, 70vw)", height: 44, ...delayStyle(2) }} />
          <div className="st-skel" style={{ width: "min(560px, 88%)", height: 15, ...delayStyle(3) }} />
          <div className="st-skel" style={{ width: "min(480px, 74%)", height: 15, ...delayStyle(4) }} />
          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            <div className="st-skel st-skel-pill" style={{ width: 108, height: 32, ...delayStyle(5) }} />
            <div className="st-skel st-skel-pill" style={{ width: 124, height: 32, ...delayStyle(6) }} />
          </div>
        </div>
      </div>

      <div className="st-skel-person-rows">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="st-skel-person-row st-skel-enter"
            style={delayStyle(i, 36)}
            aria-hidden="true"
          >
            <div className="st-skel" style={{ width: 44, height: 16, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: 44, height: 60, borderRadius: 8, ...delayStyle(i) }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="st-skel" style={{ width: "52%", height: 15, ...delayStyle(i) }} />
              <div className="st-skel" style={{ width: "30%", height: 11, ...delayStyle(i) }} />
            </div>
            <div className="st-skel st-skel-pill" style={{ width: 52, height: 22, ...delayStyle(i) }} />
            <div className="st-skel st-skel-circle" style={{ width: 16, height: 16, ...delayStyle(i) }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* Category / Genre / PublicCollection: 4:5 Ranked Editorial Index Cards */
export function SkeletonRankGrid({ count = 12 }) {
  return (
    <div className="st-skel-rank-grid" aria-busy="true" aria-label="Loading titles">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-skel-rank-card st-skel-enter"
          style={delayStyle(i, 38)}
          aria-hidden="true"
        >
          <div className="st-skel" style={{ width: "100%", aspectRatio: "4 / 5", borderRadius: 0, border: "none", ...delayStyle(i) }} />
          <div className="st-skel-rank-body">
            <div className="st-skel" style={{ width: "74%", height: 14, ...delayStyle(i) }} />
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div className="st-skel" style={{ width: "34%", height: 11, ...delayStyle(i) }} />
              <div className="st-skel" style={{ width: "22%", height: 11, ...delayStyle(i) }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* Discover / Provider: Dense 2:3 Borderless Poster Wall */
export function SkeletonWallGrid({ count = 18 }) {
  return (
    <div className="st-wall-grid" aria-busy="true" aria-label="Loading titles">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-wall-skel-tile st-skel-enter"
          style={delayStyle(i, 28)}
          aria-hidden="true"
        >
          <div
            className="st-skel"
            style={{ width: "100%", aspectRatio: "2 / 3", borderRadius: 10, ...delayStyle(i, 28) }}
          />
          <div className="st-skel" style={{ width: i % 2 === 0 ? "82%" : "64%", height: 12, marginTop: 8, ...delayStyle(i, 28) }} />
          <div className="st-skel" style={{ width: "46%", height: 10, marginTop: 5, ...delayStyle(i, 28) }} />
        </div>
      ))}
    </div>
  );
}

/* Discover / Provider: Flat Hairline-Ruled Index Table */
export function SkeletonIndexList({ count = 10 }) {
  return (
    <div className="st-index-list" aria-busy="true" aria-label="Loading catalog index">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-index-row st-index-row--skel st-skel-enter"
          style={delayStyle(i, 30)}
          aria-hidden="true"
        >
          <div className="st-skel" style={{ width: 22, height: 12, ...delayStyle(i, 30) }} />
          <div className="st-skel" style={{ width: 40, height: 60, borderRadius: 6, ...delayStyle(i, 30) }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
            <div className="st-skel" style={{ width: i % 2 === 0 ? "46%" : "38%", height: 14, ...delayStyle(i, 30) }} />
            <div className="st-skel" style={{ width: "72%", height: 10, ...delayStyle(i, 30) }} />
          </div>
          <div className="st-skel st-skel-pill" style={{ width: 46, height: 18, ...delayStyle(i, 30) }} />
          <div className="st-skel" style={{ width: 34, height: 12, ...delayStyle(i, 30) }} />
          <div className="st-skel st-skel-pill" style={{ width: 72, height: 6, ...delayStyle(i, 30) }} />
          <div className="st-skel st-skel-circle" style={{ width: 28, height: 28, ...delayStyle(i, 30) }} />
        </div>
      ))}
    </div>
  );
}

/* ExploreCollections: Showcase Cards */
export function SkeletonShowcaseGrid({ count = 6 }) {
  return (
    <div className="st-skel-showcase-grid" aria-busy="true" aria-label="Loading collections">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="st-skel-showcase-card st-skel-enter"
          style={delayStyle(i, 45)}
          aria-hidden="true"
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div className="st-skel st-skel-pill" style={{ width: 40, height: 22, ...delayStyle(i) }} />
            <div className="st-skel st-skel-circle" style={{ width: 28, height: 28, ...delayStyle(i) }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="st-skel" style={{ width: "70%", height: 20, ...delayStyle(i) }} />
            <div className="st-skel" style={{ width: "44%", height: 12, ...delayStyle(i) }} />
          </div>
        </div>
      ))}
    </div>
  );
}