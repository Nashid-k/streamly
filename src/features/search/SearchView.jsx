import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Clock,
  Flame,
  Play,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import {
  fetchTrendingAll,
  searchTmdbMulti,
  searchTmdbPeople,
} from "../../tvos/services/tmdb";
import { buildPersonHref, buildProviderHref } from "../../constants/routes";
import { EASE_EDITORIAL, SPRING_SNAPPY, staggerFast, scaleInItem } from "../../design-system/motion";
import {
  BentoSpotlight,
  Button,
  Kbd,
  PageBanner,
  ProviderIcon,
  SkeletonTicketList,
  SkeletonTrendStrips,
} from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV Shows" },
  { id: "people", label: "People" },
  { id: "apps", label: "Providers" },
];

const QUICK_PICKS = [
  "Dune",
  "Severance",
  "Christopher Nolan",
  "Sci-Fi",
  "Thriller",
  "Anime",
  "Documentary",
];

export function SearchView({
  initialQuery = "",
  initialCategory = "all",
  onQueryStateChange,
  onSelectTitle,
  onPlayTitle,
  onOpenPerson,
  searchHistory = [],
  onAddSearch,
  onRemoveSearch,
  onClearSearchHistory,
}) {
  const inputRef = useRef(null);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [mediaResults, setMediaResults] = useState([]);
  const [peopleResults, setPeopleResults] = useState([]);
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  // Press '/' to jump into search box quickly
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = document.activeElement?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Sync URL params
  useEffect(() => {
    const trimmed = query.trim();
    onQueryStateChange?.(trimmed, category);
  }, [query, category, onQueryStateChange]);

  // Load trending fallback when idle
  useEffect(() => {
    let cancelled = false;
    fetchTrendingAll()
      .then((items) => {
        if (!cancelled) setTrending(items.slice(0, 18));
      })
      .catch((err) => {
        logWarn("search-v3", "Failed to load trending fallback", { message: err?.message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced live search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setMediaResults([]);
      setPeopleResults([]);
      setError(null);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      Promise.all([
        searchTmdbMulti(trimmed),
        searchTmdbPeople(trimmed),
      ])
        .then(([media, people]) => {
          if (cancelled) return;
          setMediaResults(media || []);
          setPeopleResults(people || []);
          onAddSearch?.(trimmed);
        })
        .catch((err) => {
          logWarn("search-v3", "Search failed", { message: err?.message });
          if (!cancelled) {
            setError(err?.message || "Could not reach the catalog right now.");
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, onAddSearch, retryTick]);

  const trimmed = query.trim();
  const movieResults = useMemo(() => mediaResults.filter((i) => i.mediaType === "movie"), [mediaResults]);
  const tvResults = useMemo(() => mediaResults.filter((i) => i.mediaType === "tv"), [mediaResults]);

  const filteredMedia = useMemo(() => {
    if (category === "movie") return movieResults;
    if (category === "tv") return tvResults;
    return mediaResults;
  }, [mediaResults, movieResults, tvResults, category]);

  const matchingApps = useMemo(() => {
    const q = trimmed.toLowerCase();
    const list = APPS.filter((a) => a.tmdbProviderId != null);
    if (!q) return list;
    return list.filter((a) => a.name.toLowerCase().includes(q));
  }, [trimmed]);

  const counts = {
    all: mediaResults.length + peopleResults.length + (trimmed ? matchingApps.length : 0),
    movie: movieResults.length,
    tv: tvResults.length,
    people: peopleResults.length,
    apps: matchingApps.length,
  };

  const showMedia = category === "all" || category === "movie" || category === "tv";
  const showPeople = (category === "all" || category === "people") && peopleResults.length > 0;
  const showApps = category === "apps" || (category === "all" && trimmed && matchingApps.length > 0);
  const hasAnyResult =
    (showMedia && filteredMedia.length > 0) ||
    showPeople ||
    (showApps && matchingApps.length > 0);

  const bannerBackdrop =
    (trimmed && mediaResults.find((i) => i?.backdropUrl)?.backdropUrl) ||
    trending.find((i) => i?.backdropUrl)?.backdropUrl ||
    "";

  return (
    <div className="st-page-with-banner st-search-page">
      <PageBanner
        compact
        eyebrow={
          <>
            <Sparkles size={11} style={{ marginRight: 6, verticalAlign: "-1px" }} />
            Search Catalog
          </>
        }
        title="Find anything to watch"
        subtitle="Search across films, series, cast, directors, and every streaming provider in one place."
        backdropUrl={bannerBackdrop}
      >
        <form
          className="st-search-form st-search-form--hero"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed) onAddSearch?.(trimmed);
          }}
        >
          <Search size={19} className="st-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="searchbox"
            aria-label="Search movies, TV shows, people, or providers"
            className="st-search-input"
            placeholder="Movies, TV shows, cast, directors, or providers..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {query ? (
            <button
              type="button"
              className="st-icon-btn"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <X size={16} />
            </button>
          ) : (
            <span className="st-search-hint" aria-hidden="true">
              <Kbd>/</Kbd>
            </span>
          )}
        </form>

        <div className="st-search-tabs" role="tablist" aria-label="Search categories">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            const count = trimmed ? counts[cat.id] : null;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`st-search-tab${active ? " is-active" : ""}`}
                onClick={() => setCategory(cat.id)}
              >
                {active && (
                  <motion.span
                    layoutId="st-search-tab-pill"
                    className="st-search-tab-bg"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <span className="st-search-tab-label">{cat.label}</span>
                {count != null && count > 0 && (
                  <span className="st-search-tab-count">{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </PageBanner>

      <div className="st-page-body">

      {/* Idle Discovery: Quick Picks + Search History */}
      {!trimmed && (
        <div className="st-search-idle-strips">
          <section className="st-search-strip" aria-label="Quick searches">
            <span className="st-eyebrow" style={{ marginBottom: 10 }}>Quick Picks</span>
            <div className="st-chip-row">
              {QUICK_PICKS.map((term) => (
                <button
                  key={term}
                  type="button"
                  className="st-chip"
                  onClick={() => setQuery(term)}
                >
                  {term}
                </button>
              ))}
            </div>
          </section>

          {searchHistory.length > 0 && (
            <section className="st-search-strip" aria-label="Recent searches">
              <div className="st-search-strip-head">
                <span className="st-eyebrow" style={{ margin: 0 }}>Recent Searches</span>
                <button
                  type="button"
                  className="st-btn st-btn-quiet st-btn-sm"
                  onClick={() => onClearSearchHistory?.()}
                >
                  <Trash2 size={13} />
                  Clear all
                </button>
              </div>
              <div className="st-chip-row">
                {searchHistory.slice(0, 10).map((term) => (
                  <span key={term} className="st-history-pill">
                    <button
                      type="button"
                      className="st-history-pill-term"
                      onClick={() => setQuery(term)}
                    >
                      <Clock size={12} />
                      {term}
                    </button>
                    <button
                      type="button"
                      className="st-history-pill-rm"
                      aria-label={`Remove ${term}`}
                      onClick={() => onRemoveSearch?.(term)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Error Banner */}
      {error && trimmed && (
        <div className="st-error-banner" role="alert">
          <span style={{ fontSize: 14, fontWeight: 500 }}>
            Search couldn&apos;t complete: {error}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setRetryTick((t) => t + 1)}>
            <RotateCw size={14} />
            Retry
          </Button>
        </div>
      )}

      {/* Results or Trending */}
      <AnimatePresence mode="wait">
        {trimmed ? (
          loading ? (
            <motion.div
              key="search-loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <SkeletonTicketList count={8} />
            </motion.div>
          ) : hasAnyResult ? (
            <motion.div
              key={`results-${category}-${trimmed}`}
              className="st-search-results"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
            >
              {showApps && matchingApps.length > 0 && (
                <section aria-label="Matching providers">
                  <div className="st-search-section-head">
                    <h2 className="st-shelf-title">Providers</h2>
                    <span className="st-search-count">{matchingApps.length}</span>
                  </div>
                  <div className="st-providers-grid">
                    {matchingApps.map((app) => (
                      <Link
                        key={app.id}
                        to={buildProviderHref(app)}
                        className="st-provider-tile"
                        style={{ "--st-tile-accent": app.brandColor, minHeight: 118 }}
                      >
                        <div className="st-provider-tile-bar" />
                        <div className="st-provider-tile-top">
                          <span className="st-provider-tile-icon st-provider-tile-icon--mono" aria-hidden="true">
                            <ProviderIcon id={app.id} size={18} />
                          </span>
                          <ArrowUpRight size={15} className="st-provider-tile-arrow" />
                        </div>
                        <span className="st-provider-tile-name" style={{ fontSize: 19, marginTop: 12 }}>
                          {app.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {showMedia && filteredMedia.length > 0 && (
                <section aria-label="Title results">
                  <div className="st-search-section-head">
                    <h2 className="st-shelf-title">
                      {category === "movie" ? "Movies" : category === "tv" ? "TV Shows" : "Titles"}
                    </h2>
                    <span className="st-search-count">{filteredMedia.length}</span>
                  </div>
                  <motion.div
                    className="st-sr-list"
                    variants={staggerFast}
                    initial="hidden"
                    animate="show"
                  >
                    {filteredMedia.map((item) => {
                      const score = Number(item.voteAverage || 0);
                      const pct = Math.min(100, Math.max(0, Math.round(score * 10)));
                      const title = item.title || item.name || "Untitled";
                      const art = item.posterUrl || item.backdropUrl || "";
                      const typeLabel = item.mediaType === "tv" ? "Series" : "Film";
                      return (
                        <motion.article
                          key={`${item.mediaType}-${item.id ?? item.tmdbId}`}
                          variants={scaleInItem}
                          className="st-sr-row"
                          role="button"
                          tabIndex={0}
                          aria-label={`${title}${item.releaseYear ? ` (${item.releaseYear})` : ""}`}
                          onClick={() => onSelectTitle?.(item)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelectTitle?.(item);
                            }
                          }}
                        >
                          <div className="st-sr-thumb" aria-hidden="true">
                            {art && <img src={art} alt="" loading="lazy" />}
                          </div>

                          <div className="st-sr-body">
                            <div className="st-sr-meta st-mono">
                              <span className="st-sr-type">{typeLabel}</span>
                              {item.releaseYear && <span>{item.releaseYear}</span>}
                            </div>
                            <h3 className="st-sr-title">{title}</h3>
                            {item.overview && (
                              <p className="st-sr-overview">{item.overview}</p>
                            )}
                            {score > 0 && (
                              <div className="st-sr-meter-wrap">
                                <div className="st-sr-meter" aria-hidden="true">
                                  <div className="st-sr-meter-fill" style={{ width: `${pct}%` }} />
                                </div>
                                <span className="st-sr-score st-mono">{score.toFixed(1)}</span>
                              </div>
                            )}
                          </div>

                          <div className="st-sr-actions">
                            <button
                              type="button"
                              className="st-sr-play-btn"
                              aria-label={`Play ${title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onPlayTitle?.(item);
                              }}
                            >
                              <Play size={14} fill="currentColor" strokeWidth={0} />
                            </button>
                            <ArrowUpRight size={15} className="st-sr-arrow" aria-hidden="true" />
                          </div>
                        </motion.article>
                      );
                    })}
                  </motion.div>
                </section>
              )}

              {showPeople && (
                <section aria-label="People results">
                  <div className="st-search-section-head">
                    <h2 className="st-shelf-title">People</h2>
                    <span className="st-search-count">{peopleResults.length}</span>
                  </div>
                  <div className="st-people-grid">
                    {peopleResults.map((person) => (
                      <Link
                        key={person.id}
                        to={buildPersonHref(person)}
                        className="st-person-card"
                        onClick={(e) => {
                          if (onOpenPerson) {
                            e.preventDefault();
                            onOpenPerson(person);
                          }
                        }}
                      >
                        <div className="st-person-avatar">
                          {person.profileUrl ? (
                            <img src={person.profileUrl} alt={person.name} loading="lazy" />
                          ) : (
                            <User size={28} />
                          )}
                        </div>
                        <span className="st-person-name">{person.name}</span>
                        {person.knownForDepartment && (
                          <span className="st-person-role">{person.knownForDepartment}</span>
                        )}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="search-empty"
              className="st-empty-state"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
            >
              <Search size={28} style={{ color: "var(--st-ink-muted)" }} aria-hidden="true" />
              <h2>No results for &ldquo;{trimmed}&rdquo;</h2>
              <p>Check the spelling or try searching for another movie, show, or actor.</p>
              <Button variant="ghost" size="sm" onClick={() => setQuery("")}>
                Clear search
              </Button>
            </motion.div>
          )
        ) : (
          <motion.section
            key="search-trending"
            aria-label="Trending now"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
          >
            {trending.length >= 3 && (
              <div className="st-search-bento-wrap">
                <BentoSpotlight
                  title="Trending Spotlight"
                  items={trending.slice(0, 3)}
                  onSelect={onSelectTitle}
                  onPlay={onPlayTitle}
                />
              </div>
            )}

            <div className="st-search-section-head">
              <h2 className="st-shelf-title" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Flame size={18} style={{ color: "var(--st-accent)" }} aria-hidden="true" />
                Trending Now
              </h2>
              <span className="st-eyebrow" style={{ margin: 0 }}>Updated daily</span>
            </div>
            {trending.length > 0 ? (
              <div className="st-sr-trend-grid">
                {(trending.length >= 3 ? trending.slice(3) : trending).map((item, idx) => {
                  const title = item.title || item.name || "Untitled";
                  const art = item.posterUrl || item.backdropUrl || "";
                  const score = Number(item.voteAverage || 0);
                  return (
                    <article
                      key={`${item.mediaType}-${item.id ?? item.tmdbId}`}
                      className="st-sr-trend-card"
                      role="button"
                      tabIndex={0}
                      aria-label={`${title}`}
                      onClick={() => onSelectTitle?.(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectTitle?.(item);
                        }
                      }}
                    >
                      <span className="st-sr-trend-rank st-mono">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="st-sr-trend-thumb" aria-hidden="true">
                        {art && <img src={art} alt="" loading="lazy" />}
                      </div>
                      <div className="st-sr-trend-info">
                        <span className="st-sr-trend-title">{title}</span>
                        <span className="st-sr-trend-meta st-mono">
                          {item.mediaType === "tv" ? "Series" : "Film"}
                          {item.releaseYear ? ` · ${item.releaseYear}` : ""}
                          {score > 0 ? ` · ★ ${score.toFixed(1)}` : ""}
                        </span>
                      </div>
                      <ArrowUpRight size={14} className="st-sr-arrow" aria-hidden="true" />
                    </article>
                  );
                })}
              </div>
            ) : (
              <SkeletonTrendStrips count={9} />
            )}
          </motion.section>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
