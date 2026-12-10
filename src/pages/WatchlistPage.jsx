import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { useAppAuth } from "../context/auth";
import { SystemSymbol } from "../tvos/components/SystemSymbol";
import { FocusProvider } from "../tvos/focus/FocusManager";
import { buildTitlePath, toTopShelfItem } from "../tvos/streamlyBridge";

export default function WatchlistPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { myList, continueWatching } = useAppAuth();
  const upNext = Array.isArray(myList) ? myList : [];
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

  return (
    <FocusProvider initialScope="app">
      <SEO title="Up Next" />
      <div className="tvos-stage">
        <div className="tvos-app-transition tvos-watchlist-page" data-anim="entering" style={{ overflowY: "auto" }}>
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
              <h1 style={{ fontSize: "clamp(28px, 3vw, 44px)", fontWeight: 700 }}>Up Next</h1>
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
                  {watching.map((m) => (
                    <button
                      key={`cw-${m.id}`}
                      type="button"
                      className="tv-focusable tv-media-card tvos-watchlist-card"
                      style={{ aspectRatio: "2 / 3", background: "#161820", border: "none", padding: 0 }}
                      onClick={() => openItem(m)}
                    >
                      {(m.posterUrl || m.backdropUrl) && (
                        <img
                          src={m.posterUrl || m.backdropUrl}
                          alt={m.title}
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                      )}
                      <span className="tvos-watchlist-card-caption">{m.title}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "18px" }}>
                Watchlist ({upNext.length})
              </h2>
              {upNext.length === 0 ? (
                <div className="tvos-watchlist-empty liquid-glass-surface">
                  <span className="tvos-watchlist-empty-icon" aria-hidden="true">
                    <SystemSymbol name="home" size={28} />
                  </span>
                  <h3>Nothing in Up Next yet</h3>
                  <p>Add movies or shows from a title page and they will appear here.</p>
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
                  {upNext.map((m) => (
                    <button
                      key={`ul-${m.id}`}
                      type="button"
                      className="tv-focusable tv-media-card"
                      style={{ aspectRatio: "2 / 3", background: "#161820", border: "none", padding: 0 }}
                      onClick={() => openItem(m)}
                    >
                      {(m.posterUrl || m.backdropUrl) && (
                        <img
                          src={m.posterUrl || m.backdropUrl}
                          alt={m.title}
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                      )}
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
