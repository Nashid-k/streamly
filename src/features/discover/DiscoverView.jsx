import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Clapperboard,
  Compass,
  Film,
  Flame,
  Info,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tv,
} from "lucide-react";
import { fetchCatalogRailPage } from "../../tvos/services/tmdb";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  TAP_BUTTON,
  VIEWPORT_ONCE,
  fadeUpItem,
  staggerFast,
} from "../../design-system/motion";
import {
  Badge,
  BentoSpotlight,
  Button,
  InlineSpinner,
  RatingBadge,
  SkeletonFeatureGrid,
} from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const MODE_TABS = [
  { id: "home", label: "Discover", icon: Compass },
  { id: "movies", label: "Movies", icon: Film },
  { id: "tv", label: "TV Shows", icon: Tv },
];

const SORT_OPTIONS = [
  { id: "popularity.desc", label: "Most Popular", icon: Flame },
  { id: "vote_average.desc", label: "Top Rated", icon: Star },
  { id: "newest", label: "Newest Releases", icon: Sparkles },
];

const MOVIE_GENRES = [
  { id: null, label: "All Genres" },
  { id: 28, label: "Action" },
  { id: 12, label: "Adventure" },
  { id: 16, label: "Animation" },
  { id: 35, label: "Comedy" },
  { id: 80, label: "Crime" },
  { id: 99, label: "Documentary" },
  { id: 18, label: "Drama" },
  { id: 27, label: "Horror" },
  { id: 878, label: "Sci-Fi" },
  { id: 53, label: "Thriller" },
];

const TV_GENRES = [
  { id: null, label: "All Genres" },
  { id: 10759, label: "Action & Adventure" },
  { id: 16, label: "Animation" },
  { id: 35, label: "Comedy" },
  { id: 80, label: "Crime" },
  { id: 99, label: "Documentary" },
  { id: 18, label: "Drama" },
  { id: 9648, label: "Mystery" },
  { id: 10765, label: "Sci-Fi & Fantasy" },
];

const itemKey = (item) => `${item?.mediaType || "movie"}-${item?.id ?? item?.tmdbId}`;

export function DiscoverView({
  mode = "all",
  onTabChange,
  onSelectTitle,
  onPlayTitle,
}) {
  const activeTab = mode === "movies" ? "movies" : mode === "series" ? "tv" : "home";
  const mediaType = activeTab === "movies" ? "movie" : activeTab === "tv" ? "tv" : "all";
  const genres = activeTab === "tv" ? TV_GENRES : MOVIE_GENRES;

  const [selectedGenre, setSelectedGenre] = useState(null);
  const [sortBy, setSortBy] = useState("popularity.desc");
  const [sortOpen, setSortOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const sortRef = useRef(null);

  useEffect(() => {
    setSelectedGenre(null);
    setPage(1);
  }, [activeTab]);

  useEffect(() => {
    if (!sortOpen) return undefined;
    const onPointerDown = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSortOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [sortOpen]);

  const query = useMemo(() => {
    if (mediaType === "all" && !selectedGenre && sortBy === "popularity.desc") {
      return { kind: "trending", mediaType: "all", timeWindow: "week" };
    }
    const targetMedia = mediaType === "all" ? "movie" : mediaType;
    if (sortBy === "vote_average.desc" && !selectedGenre) {
      return { kind: "top_rated", mediaType: targetMedia };
    }
    const sortKey =
      sortBy === "newest"
        ? targetMedia === "tv"
          ? "first_air_date.desc"
          : "primary_release_date.desc"
        : sortBy;
    return {
      kind: "discover",
      mediaType: targetMedia,
      sortBy: sortKey,
      genreId: selectedGenre || undefined,
      voteCountGte: sortBy === "vote_average.desc" ? 120 : sortBy === "newest" ? 10 : undefined,
    };
  }, [mediaType, selectedGenre, sortBy]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPage(1);

    fetchCatalogRailPage(query, 1)
      .then((res) => {
        if (cancelled) return;
        setItems(res.items || []);
        setHasMore(Boolean(res.hasMore));
      })
      .catch((err) => {
        logWarn("discover-v3", "Failed to load discover catalog", { message: err?.message });
        if (!cancelled) {
          setItems([]);
          setHasMore(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetchCatalogRailPage(query, nextPage);
      setItems((prev) => {
        const seen = new Set(prev.map(itemKey));
        const next = [...prev];
        for (const item of res.items || []) {
          const key = itemKey(item);
          if (!seen.has(key)) {
            seen.add(key);
            next.push(item);
          }
        }
        return next;
      });
      setPage(nextPage);
      setHasMore(Boolean(res.hasMore));
    } catch (err) {
      logWarn("discover-v3", "Failed to load more discover items", { message: err?.message });
    } finally {
      setLoadingMore(false);
    }
  };

  const pageTitle =
    activeTab === "movies" ? "Movies" : activeTab === "tv" ? "TV Shows" : "Discover";
  const pageSubtitle =
    activeTab === "movies"
      ? "Feature films, festival winners, and new cinema releases."
      : activeTab === "tv"
        ? "Ongoing dramas, limited series, and acclaimed shows."
        : "Curated cinema and series across every genre, updated live.";

  const activeGenreObj = genres.find((g) => g.id === selectedGenre) || genres[0];
  const activeSortObj = SORT_OPTIONS.find((s) => s.id === sortBy) || SORT_OPTIONS[0];
  const ActiveSortIcon = activeSortObj.icon;

  // Featured showcase item & optional Bento trio when browsing unfiltered
  const spotlightItem = useMemo(
    () => items.find((i) => i?.backdropUrl) || items[0] || null,
    [items],
  );
  const showEditorialBento = !loading && !selectedGenre && items.length >= 6;
  const bentoItems = useMemo(() => {
    if (!showEditorialBento) return [];
    const rest = items.filter((i) => i !== spotlightItem);
    return rest.slice(0, 3);
  }, [items, showEditorialBento, spotlightItem]);

  const gridItems = useMemo(() => {
    if (!showEditorialBento) return items;
    const used = new Set([spotlightItem, ...bentoItems].filter(Boolean).map(itemKey));
    return items.filter((i) => !used.has(itemKey(i)));
  }, [items, showEditorialBento, spotlightItem, bentoItems]);

  const spotlightBackdrop = spotlightItem?.backdropUrl || spotlightItem?.posterUrl || "";
  const isFiltered = selectedGenre != null || sortBy !== "popularity.desc";

  return (
    <div className="st-disc-page">
      {/* ── Cinematic Spotlight Masthead ─────────────────────────────────── */}
      <section className="st-disc-hero" aria-label={pageTitle}>
        <div className="st-disc-hero-media" aria-hidden="true">
          <AnimatePresence mode="sync">
            {spotlightBackdrop && (
              <motion.img
                key={spotlightBackdrop}
                src={spotlightBackdrop}
                alt=""
                className="st-disc-hero-img"
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 0.52, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: EASE_EDITORIAL }}
              />
            )}
          </AnimatePresence>
          <div className="st-disc-hero-grid" />
          <div className="st-disc-hero-scrim-left" />
          <div className="st-disc-hero-scrim-bottom" />
        </div>

        <div className="st-disc-hero-inner">
          {/* Left column: Section title + segmented mode switcher */}
          <motion.div
            className="st-disc-hero-main"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
          >
            <div className="st-disc-hero-top-row">
              <span className="st-eyebrow st-disc-eyebrow">
                <Clapperboard size={12} aria-hidden="true" />
                Catalog Explorer
              </span>

              <div className="st-disc-mode-tabs" role="group" aria-label="Catalog section">
                {MODE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = tab.id === activeTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-selected={isActive ? "true" : undefined}
                      aria-pressed={isActive}
                      className={`st-disc-mode-tab${isActive ? " is-active" : ""}`}
                      onClick={() => onTabChange?.(tab.id)}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="st-discover-tab-pill"
                          transition={SPRING_SNAPPY}
                          className="st-disc-mode-pill"
                        />
                      )}
                      <span className="st-disc-mode-label">
                        <Icon size={13} aria-hidden="true" />
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="st-disc-hero-split">
              <div className="st-disc-hero-heading-col">
                <h1 className="st-disc-title">{pageTitle}</h1>
                <p className="st-disc-subtitle">{pageSubtitle}</p>

                <div className="st-disc-stats st-mono">
                  <span className="st-disc-stat">
                    <span className="st-disc-stat-dot" />
                    {activeGenreObj.label}
                  </span>
                  <span className="st-disc-stat">{activeSortObj.label}</span>
                  {!loading && items.length > 0 && (
                    <span className="st-disc-stat">{items.length} loaded</span>
                  )}
                </div>
              </div>

              {/* Right column: Featured spotlight pick card */}
              {spotlightItem && (
                <motion.article
                  key={`spot-${itemKey(spotlightItem)}`}
                  className="st-disc-spotlight-card"
                  initial={{ opacity: 0, y: 16, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.48, delay: 0.08, ease: EASE_EDITORIAL }}
                >
                  <div className="st-disc-spot-top">
                    <Badge accent>#1 Trending</Badge>
                    <RatingBadge value={spotlightItem.voteAverage} />
                    {spotlightItem.releaseYear && (
                      <span className="st-mono st-disc-spot-year">
                        {spotlightItem.releaseYear}
                      </span>
                    )}
                  </div>
                  <h2 className="st-disc-spot-title">
                    {spotlightItem.title || spotlightItem.name}
                  </h2>
                  {spotlightItem.overview && (
                    <p className="st-disc-spot-overview">{spotlightItem.overview}</p>
                  )}
                  <div className="st-disc-spot-actions">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onPlayTitle?.(spotlightItem)}
                    >
                      <Play size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                      Watch Now
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSelectTitle?.(spotlightItem)}
                    >
                      <Info size={13} aria-hidden="true" />
                      Details
                    </Button>
                  </div>
                </motion.article>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Editorial Filter & Sort Studio Bar ───────────────────────────── */}
      <div className="st-disc-toolbar-wrap">
        <div className="st-disc-toolbar">
          <div className="st-disc-genres st-no-scrollbar" role="group" aria-label="Filter by genre">
            {genres.map((genre) => {
              const isActive = selectedGenre === genre.id;
              return (
                <motion.button
                  key={genre.id ?? "all"}
                  type="button"
                  whileTap={TAP_BUTTON}
                  className={`st-disc-genre-pill${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  onClick={() => setSelectedGenre(genre.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="st-disc-genre-bg"
                      transition={SPRING_SNAPPY}
                      className="st-disc-genre-bg"
                    />
                  )}
                  <span className="st-disc-genre-label">{genre.label}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="st-disc-toolbar-right">
            {isFiltered && (
              <button
                type="button"
                className="st-disc-reset-btn st-mono"
                onClick={() => {
                  setSelectedGenre(null);
                  setSortBy("popularity.desc");
                }}
              >
                <RotateCcw size={12} />
                Reset
              </button>
            )}

            {/* Animated Sort Dropdown Pill */}
            <div ref={sortRef} className="st-disc-sort-dd">
              <button
                type="button"
                className={`st-disc-sort-trigger${sortOpen ? " is-open" : ""}`}
                aria-haspopup="listbox"
                aria-expanded={sortOpen}
                onClick={() => setSortOpen((v) => !v)}
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <ActiveSortIcon size={13} className="st-disc-sort-accent" aria-hidden="true" />
                <span>{activeSortObj.label}</span>
                <motion.span
                  className="st-disc-sort-chevron"
                  animate={{ rotate: sortOpen ? 180 : 0 }}
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                >
                  <ChevronDown size={13} />
                </motion.span>
              </button>

              <AnimatePresence>
                {sortOpen && (
                  <motion.div
                    role="listbox"
                    aria-label="Sort titles"
                    className="st-disc-sort-menu"
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                  >
                    {SORT_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = opt.id === sortBy;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          className={`st-disc-sort-option${active ? " is-active" : ""}`}
                          onClick={() => {
                            setSortBy(opt.id);
                            setSortOpen(false);
                          }}
                        >
                          <Icon size={13} aria-hidden="true" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* ── Curated Bento Trio (unfiltered state) ────────────────────────── */}
      {showEditorialBento && bentoItems.length === 3 && (
        <div className="st-disc-bento-wrap">
          <BentoSpotlight
            title={
              activeTab === "movies"
                ? "Cinema Highlights"
                : activeTab === "tv"
                  ? "Series Highlights"
                  : "Top Picks Right Now"
            }
            items={bentoItems}
            onSelect={onSelectTitle}
            onPlay={onPlayTitle}
          />
        </div>
      )}

      {/* ── Catalog Grid ─────────────────────────────────────────────────── */}
      <div className="st-page-body st-disc-body">
        <div className="st-disc-grid-head">
          <div>
            <span className="st-eyebrow">
              {selectedGenre != null ? activeGenreObj.label : "Full Catalog"}
            </span>
            <h2 className="st-shelf-title" style={{ marginTop: 4 }}>
              {selectedGenre != null
                ? `${activeGenreObj.label} ${activeTab === "tv" ? "Series" : "Titles"}`
                : activeTab === "movies"
                  ? "Browse All Films"
                  : activeTab === "tv"
                    ? "Browse All Series"
                    : "Trending & Noteworthy"}
            </h2>
          </div>
          {!loading && gridItems.length > 0 && (
            <span className="st-mono st-disc-count-pill">
              {gridItems.length} {gridItems.length === 1 ? "title" : "titles"}
            </span>
          )}
        </div>

        {loading ? (
          <SkeletonFeatureGrid count={9} />
        ) : gridItems.length > 0 ? (
          <>
            <motion.div
              key={`${activeTab}-${selectedGenre ?? "all"}-${sortBy}`}
              className="st-disc-index-grid"
              variants={staggerFast}
              initial="hidden"
              animate="show"
            >
              {gridItems.map((item, idx) => {
                const art = item.backdropUrl || item.posterUrl || "";
                const title = item.title || item.name || "Untitled";
                const score = Number(item.voteAverage || 0);
                const typeLabel = item.mediaType === "tv" ? "Series" : "Film";
                return (
                  <motion.article
                    key={itemKey(item)}
                    variants={fadeUpItem}
                    className="st-disc-card"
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
                    <div className="st-disc-card-media" aria-hidden="true">
                      {art && <img src={art} alt="" loading="lazy" />}
                    </div>
                    <div className="st-disc-card-scrim" aria-hidden="true" />
                    <div className="st-disc-card-sweep" aria-hidden="true" />

                    <div className="st-disc-card-top">
                      <span className="st-disc-card-idx st-mono">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="st-disc-card-pills st-mono">
                        {item.releaseYear && (
                          <span className="st-disc-card-pill">{item.releaseYear}</span>
                        )}
                        {score > 0 && (
                          <span className="st-disc-card-pill st-disc-card-pill--rating">
                            ★ {score.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="st-disc-card-content">
                      <span className="st-disc-card-type st-mono">{typeLabel}</span>
                      <h3 className="st-disc-card-title">{title}</h3>
                      {item.overview && (
                        <p className="st-disc-card-overview">{item.overview}</p>
                      )}
                      <div className="st-disc-card-actions">
                        <button
                          type="button"
                          className="st-disc-card-btn st-disc-card-btn--primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlayTitle?.(item);
                          }}
                        >
                          <Play size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                          Watch
                        </button>
                        <button
                          type="button"
                          className="st-disc-card-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTitle?.(item);
                          }}
                        >
                          <Info size={12} aria-hidden="true" />
                          Details
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>

            {hasMore && (
              <motion.div
                className="st-load-more"
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT_ONCE}
              >
                <Button variant="ghost" size="lg" onClick={handleLoadMore} disabled={loadingMore}>
                  {loadingMore ? (
                    <>
                      <InlineSpinner size={14} />
                      <span>Loading more…</span>
                    </>
                  ) : (
                    "Load More Titles"
                  )}
                </Button>
              </motion.div>
            )}
          </>
        ) : (
          <div className="st-empty-state">
            <h2>No titles found</h2>
            <p>
              Try adjusting your filters or check your connection to reload the catalog.
            </p>
            {selectedGenre != null && (
              <Button variant="ghost" size="md" onClick={() => setSelectedGenre(null)}>
                Clear genre filter
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}