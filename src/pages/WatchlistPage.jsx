import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, Compass, Play } from "lucide-react";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { useAppAuth } from "../context/auth";
import { buildTitlePath, buildWatchPath, toTopShelfItem } from "../tvos/streamlyBridge";
import { progressPct } from "../utils/resumeProgress";
import { MediaCard, PageBanner } from "../ui";

export default function WatchlistPage() {
  const navigate = useNavigate();
  const { myList, continueWatching } = useAppAuth();
  const savedList = useMemo(() => (Array.isArray(myList) ? myList : []), [myList]);
  const watching = useMemo(
    () => (Array.isArray(continueWatching) ? continueWatching : []),
    [continueWatching],
  );

  const handleSelect = (item) => {
    const { path, state } = buildTitlePath(item);
    navigate(path, { state });
  };

  const handlePlay = (item) => {
    const { path, state } = buildWatchPath(item);
    navigate(path, { state });
  };

  const bannerBackdrop =
    watching.find((e) => e?.backdropUrl)?.backdropUrl ||
    savedList.find((e) => e?.backdropUrl)?.backdropUrl ||
    "";

  return (
    <div className="st-page-with-banner">
      <SEO title="Watchlist" />

      <PageBanner
        compact
        eyebrow="Your Library"
        title="Watchlist"
        subtitle="Saved films and series ready whenever you are, plus titles you are currently watching."
        backdropUrl={bannerBackdrop}
        meta={
          <>
            <span className="st-badge">{savedList.length} Saved</span>
            {watching.length > 0 && <span className="st-badge st-badge-accent">{watching.length} In Progress</span>}
          </>
        }
      />

      <div className="st-page-body">

      {watching.length > 0 && (
        <section style={{ marginBottom: 48 }} aria-label="Continue Watching">
          <h2 className="st-shelf-title" style={{ marginBottom: 16 }}>Continue Watching</h2>
          <div className="st-media-grid-landscape">
            {watching.map((entry) => {
              const item = toTopShelfItem(entry);
              return (
                <MediaCard
                  key={`cw-${entry.id}`}
                  item={{ ...item, progress: progressPct(entry) }}
                  variant="landscape"
                  onSelect={handleSelect}
                  onPlay={handlePlay}
                />
              );
            })}
          </div>
        </section>
      )}

      <section aria-label="Saved titles">
        <h2 className="st-shelf-title" style={{ marginBottom: 16 }}>Saved for Later</h2>
        {savedList.length > 0 ? (
          <div className="st-media-grid">
            {savedList.map((entry) => {
              const item = toTopShelfItem(entry);
              return (
                <MediaCard
                  key={`wl-${entry.id}`}
                  item={item}
                  variant="poster"
                  onSelect={handleSelect}
                  onPlay={handlePlay}
                />
              );
            })}
          </div>
        ) : (
          <div className="st-empty-state">
            <Bookmark size={28} style={{ color: "var(--st-ink-muted)" }} aria-hidden="true" />
            <h2>Your watchlist is empty</h2>
            <p>Save movies and series as you browse to keep them all in one place.</p>
            <div style={{ display: "flex", gap: 10 }}>
              <Link to={ROUTES.DISCOVER} className="st-btn st-btn-primary st-btn-md">
                <Compass size={15} />
                Explore Catalog
              </Link>
              <Link to={ROUTES.HOME} className="st-btn st-btn-ghost st-btn-md">
                <Play size={14} />
                Go Home
              </Link>
            </div>
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
