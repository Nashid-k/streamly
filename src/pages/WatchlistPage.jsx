import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { useAppAuth } from "../context/auth";
import { SystemSymbol } from "../tvos/components/SystemSymbol";
import { FocusProvider } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath, toTopShelfItem } from "../tvos/streamlyBridge";
import { progressPct } from "../utils/resumeProgress";
import { tmdbPosterSrcSet } from "../utils/artwork";

function WatchlistPoster({ src, alt, fallbackTitle }) {
  const [failed, setFailed] = React.useState(false);
  if (!src || failed) {
    return (
      <span
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          padding: "16px",
          textAlign: "center",
          fontSize: "14px",
          fontWeight: 600,
          color: "rgba(255,255,255,0.68)",
          background: "linear-gradient(145deg, #1b202b, #0e1017)",
        }}
      >
        {fallbackTitle}
      </span>
    );
  }
  return (
    <img
      src={src}
      srcSet={tmdbPosterSrcSet(src)}
      sizes="(max-width: 640px) 44vw, 200px"
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
    />
  );
}

export default function WatchlistPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [animateEntrance] = useState(() => location.key !== "default");
  const { myList, continueWatching } = useAppAuth();
  const savedList = Array.isArray(myList) ? myList : [];
  const watching = Array.isArray(continueWatching) ? continueWatching : [];

  /* Same rule as every other tvOS page: a deep link/refresh has no previous
     entry, so Back must land on Home; otherwise it returns where the viewer
     came from instead of always throwing them out of the app's history. */
  const goBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  };

  const openItem = (movie) => {
    const item = toTopShelfItem(movie);
    const { path, state } = buildTitlePath(item);
    navigate(path, { state });
  };

  const resumeItem = (movie) => {
    const item = toTopShelfItem(movie);
    const { path, state } = buildWatchPath(item);
    navigate(path, { state });
  };

  return (
    <FocusProvider initialScope="app">
      <SEO title="Watchlist" />
      <div className="tvos-stage">
        <div
          className="tvos-app-transition tvos-watchlist-page"
          data-anim={animateEntrance ? "entering" : undefined}
          style={{ overflowY: "auto" }}
        >
          <div className="tvos-watchlist-inner" style={{ padding: "var(--tvos-safe-vertical) var(--tvos-safe-horizontal)" }}>
            <div className="tvos-watchlist-heading" style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "36px" }}>
              <button
                type="button"
                className="tv-focusable liquid-glass-pill"
                style={{ width: "52px", height: "52px", padding: 0 }}
                onClick={goBack}
                aria-label="Go back"
              >
                <SystemSymbol name="chevronLeft" size={20} />
              </button>
              <h1 style={{ fontSize: "clamp(28px, 3vw, 44px)", fontWeight: 700 }}>Watchlist</h1>
            </div>

            {watching.length > 0 && (
              <section className="tvos-watchlist-section" style={{ marginBottom: "48px" }}>
                <h2 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "18px" }}>
                  Continue Watching
                </h2>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                    gap: "24px",
                  }}
                >
                  {watching.map((m) => {
                    const pct = progressPct(m);
                    return (
                      <button
                        key={`cw-${m.id}`}
                        type="button"
                        className="tv-focusable tv-media-card tvos-watchlist-card"
                        style={{ aspectRatio: "2 / 3", background: "#161820", border: "none", padding: 0 }}
                        onClick={() => resumeItem(m)}
                      >
                        <WatchlistPoster
                          src={m.posterUrl || m.backdropUrl}
                          alt={m.title}
                          fallbackTitle={m.title}
                        />
                        <span className="tvos-watchlist-card-caption">{m.title}</span>
                        {pct > 0 && (
                          <div
                            className="tvos-home-continue-progress"
                            role="progressbar"
                            aria-label={`${m.title} watched`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(pct)}
                          >
                            <span style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section>
              <h2 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "18px" }}>
                Saved Titles ({savedList.length})
              </h2>
              {savedList.length === 0 ? (
                <div className="tvos-watchlist-empty liquid-glass-surface">
                  <span className="tvos-watchlist-empty-icon" aria-hidden="true">
                    <SystemSymbol name="home" size={28} />
                  </span>
                  <h3>Your watchlist is empty</h3>
                  <p>Saved movies and shows from your library will appear here.</p>
                  <button
                    type="button"
                    className="tv-focusable liquid-glass-pill tvos-watchlist-empty-cta"
                    onClick={() => navigate(ROUTES.HOME)}
                  >
                    Browse Home
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                    gap: "24px",
                  }}
                >
                  {savedList.map((m) => (
                    <button
                      key={`ul-${m.id}`}
                      type="button"
                      className="tv-focusable tv-media-card tvos-watchlist-card"
                      style={{ aspectRatio: "2 / 3", background: "#161820", border: "none", padding: 0 }}
                      onClick={() => openItem(m)}
                    >
                      <WatchlistPoster
                        src={m.posterUrl || m.backdropUrl}
                        alt={m.title}
                        fallbackTitle={m.title}
                      />
                      <span className="tvos-watchlist-card-caption">{m.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </FocusProvider>
  );
}
