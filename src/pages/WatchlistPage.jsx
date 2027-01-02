import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Bookmark, Clock, Compass, Film, Play, Sparkles, Tv } from "lucide-react";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { useAppAuth } from "../context/auth";
import {
  SPRING_SNAPPY,
  fadeUpItem,
  staggerFast,
} from "../design-system/motion";
import { buildTitlePath, buildWatchPath, toTopShelfItem } from "../tvos/streamlyBridge";
import { progressPct } from "../utils/resumeProgress";
import { MediaCard, PageBanner } from "../ui";

const FILTER_TABS = [
  { id: "all", label: "All Library" },
  { id: "watching", label: "In Progress" },
  { id: "movies", label: "Movies" },
  { id: "series", label: "TV Shows" },
];

export default function WatchlistPage() {
  const navigate = useNavigate();
  const { myList, continueWatching } = useAppAuth();
  const [filter, setFilter] = useState("all");

  const savedList = useMemo(() => (Array.isArray(myList) ? myList : []), [myList]);
  const watching = useMemo(
    () => (Array.isArray(continueWatching) ? continueWatching : []),
    [continueWatching],
  );

  const isSeriesEntry = (entry) =>
    Boolean(
      entry?.isSeries ||
        entry?.mediaType === "tv" ||
        entry?.type === "tv" ||
        String(entry?.id || "").startsWith("tmdb-tv-"),
    );

  const movieCount = useMemo(
    () => savedList.filter((e) => !isSeriesEntry(e)).length,
    [savedList],
  );
  const seriesCount = useMemo(
    () => savedList.filter((e) => isSeriesEntry(e)).length,
    [savedList],
  );

  const filteredSaved = useMemo(() => {
    if (filter === "movies") return savedList.filter((e) => !isSeriesEntry(e));
    if (filter === "series") return savedList.filter((e) => isSeriesEntry(e));
    return savedList;
  }, [savedList, filter]);

  const showWatching = (filter === "all" || filter === "watching") && watching.length > 0;
  const showSaved = filter !== "watching";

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

  const tabCounts = {
    all: savedList.length + watching.length,
    watching: watching.length,
    movies: movieCount,
    series: seriesCount,
  };

  return (
    <div className="st-page-with-banner">
      <SEO title="Watchlist" />

      <PageBanner
        eyebrow={
          <>
            <Sparkles size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
            Your Library
          </>
        }
        title="Watchlist"
        subtitle="Saved films and series ready whenever you are, plus titles you are actively watching."
        backdropUrl={bannerBackdrop}
        meta={
          <div className="st-wl-stats">
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{savedList.length}</span>
              <span className="st-wl-stat-lbl">Saved</span>
            </div>
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{watching.length}</span>
              <span className="st-wl-stat-lbl">Active</span>
            </div>
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{movieCount}</span>
              <span className="st-wl-stat-lbl">Films</span>
            </div>
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{seriesCount}</span>
              <span className="st-wl-stat-lbl">Series</span>
            </div>
          </div>
        }
      >
        <div className="st-wl-tabs" role="tablist" aria-label="Filter library">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`st-wl-tab${active ? " is-active" : ""}`}
                onClick={() => setFilter(tab.id)}
              >
                {active && (
                  <motion.span
                    layoutId="st-wl-tab-pill"
                    transition={SPRING_SNAPPY}
                    className="st-wl-tab-bg"
                  />
                )}
                <span className="st-wl-tab-label">{tab.label}</span>
                {tabCounts[tab.id] > 0 && (
                  <span className="st-wl-tab-count st-mono">{tabCounts[tab.id]}</span>
                )}
              </button>
            );
          })}
        </div>
      </PageBanner>

      <div className="st-page-body">
        {showWatching && (
          <section className="st-wl-section" aria-label="Continue Watching">
            <div className="st-wl-section-head">
              <div>
                <span className="st-eyebrow">
                  <Clock size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
                  Resume Playback
                </span>
                <h2 className="st-shelf-title" style={{ marginTop: 4 }}>Continue Watching</h2>
              </div>
              <span className="st-mono st-disc-count-pill">{watching.length} in progress</span>
            </div>
            <motion.div
              className="st-media-grid-landscape"
              variants={staggerFast}
              initial="hidden"
              animate="show"
            >
              {watching.map((entry) => {
                const item = toTopShelfItem(entry);
                return (
                  <motion.div key={`cw-${entry.id}`} variants={fadeUpItem}>
                    <MediaCard
                      item={item}
                      progress={progressPct(entry)}
                      variant="landscape"
                      onSelect={handleSelect}
                      onPlay={handlePlay}
                    />
                  </motion.div>
                );
              })}
            </motion.div>
          </section>
        )}

        {showSaved && (
          <section className="st-wl-section" aria-label="Saved titles">
            <div className="st-wl-section-head">
              <div>
                <span className="st-eyebrow">
                  {filter === "movies" ? (
                    <Film size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
                  ) : filter === "series" ? (
                    <Tv size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
                  ) : (
                    <Bookmark size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
                  )}
                  Personal Queue
                </span>
                <h2 className="st-shelf-title" style={{ marginTop: 4 }}>
                  {filter === "movies"
                    ? "Saved Films"
                    : filter === "series"
                      ? "Saved Series"
                      : "Saved for Later"}
                </h2>
              </div>
              {filteredSaved.length > 0 && (
                <span className="st-mono st-disc-count-pill">
                  {filteredSaved.length} {filteredSaved.length === 1 ? "title" : "titles"}
                </span>
              )}
            </div>

            {filteredSaved.length > 0 ? (
              <motion.div
                key={`wl-${filter}`}
                className="st-wl-queue-grid"
                variants={staggerFast}
                initial="hidden"
                animate="show"
              >
                {filteredSaved.map((entry) => {
                  const item = toTopShelfItem(entry);
                  const isSeries = isSeriesEntry(entry);
                  const poster = item.posterUrl || item.backdropUrl || "";
                  const title = item.title || item.name || "Untitled";
                  const year = item.releaseYear || item.year || "";
                  const overview = item.overview || item.subtitle || "";
                  return (
                    <motion.article
                      key={`wl-${entry.id}`}
                      variants={fadeUpItem}
                      className="st-wl-ticket"
                      role="button"
                      tabIndex={0}
                      aria-label={title}
                      onClick={() => handleSelect(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelect(item);
                        }
                      }}
                    >
                      <div className="st-wl-ticket-poster" aria-hidden="true">
                        {poster && <img src={poster} alt="" loading="lazy" />}
                      </div>
                      <div className="st-wl-ticket-body">
                        <div className="st-wl-ticket-top st-mono">
                          <span className="st-wl-ticket-type">
                            {isSeries ? "Series" : "Film"}
                          </span>
                          {year && <span className="st-wl-ticket-year">{year}</span>}
                        </div>
                        <h3 className="st-wl-ticket-title">{title}</h3>
                        {overview && <p className="st-wl-ticket-sub">{overview}</p>}
                        <div className="st-wl-ticket-actions">
                          <button
                            type="button"
                            className="st-wl-ticket-btn st-wl-ticket-btn--play"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePlay(item);
                            }}
                          >
                            <Play size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                            Watch Now
                          </button>
                          <button
                            type="button"
                            className="st-wl-ticket-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelect(item);
                            }}
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
            ) : (
              <div className="st-empty-state">
                <Bookmark size={28} style={{ color: "var(--st-ink-muted)" }} aria-hidden="true" />
                <h2>
                  {filter === "all"
                    ? "Your watchlist is empty"
                    : `No saved ${filter === "movies" ? "films" : "series"} yet`}
                </h2>
                <p>Save movies and series as you browse to keep them all in one place.</p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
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
        )}

        {filter === "watching" && watching.length === 0 && (
          <div className="st-empty-state">
            <Clock size={28} style={{ color: "var(--st-ink-muted)" }} aria-hidden="true" />
            <h2>Nothing in progress</h2>
            <p>Start watching a film or series and it will appear here to resume anytime.</p>
            <Link to={ROUTES.DISCOVER} className="st-btn st-btn-primary st-btn-md">
              <Compass size={15} />
              Explore Catalog
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}