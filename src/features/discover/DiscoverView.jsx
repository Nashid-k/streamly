import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Film,
  Flame,
  LayoutGrid,
  List,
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
  fadeUpItem,
  staggerFast,
} from "../../design-system/motion";
import {
  Button,
  InlineSpinner,
  SkeletonIndexList,
  SkeletonWallGrid,
} from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const MODE_TABS = [
  { id: "home", label: "Discover", icon: Compass },
  { id: "movies", label: "Movies", icon: Film },
  { id: "tv", label: "TV Shows", icon: Tv },
];

const SORT_OPTIONS = [
  { id: "popularity.desc", label: "Popular", icon: Flame },
  { id: "vote_average.desc", label: "Top Rated", icon: Star },
  { id: "newest", label: "Newest", icon: Sparkles },
];

const VIEW_MODES = [
  { id: "wall", label: "Wall", icon: LayoutGrid },
  { id: "index", label: "Index", icon: List },
];

const MOVIE_GENRES = [
  { id: null, label: "All" },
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
  { id: null, label: "All" },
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

function getItemYear(item) {
  if (item?.releaseYear) return String(item.releaseYear);
  const raw = item?.year || item?.releaseDate || item?.firstAirDate || "";
  const m = String(raw).match(/\d{4}/);
  return m ? m[0] : "";
}

function getItemScore(item) {
  const n = Number(item?.voteAverage ?? item?.rating ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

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
  const [viewMode, setViewMode] = useState("wall");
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
        : "Compact catalog index across cinema and series.";

  const activeGenreObj = genres.find((g) => g.id === selectedGenre) || genres[0];
  const activeSortObj = SORT_OPTIONS.find((s) => s.id === sortBy) || SORT_OPTIONS[0];
  const ActiveSortIcon = activeSortObj.icon;
  const ambientBackdrop = items.find((i) => i?.backdropUrl)?.backdropUrl || "";
  const isFiltered = selectedGenre != null || sortBy !== "popularity.desc";

  return (
    <div className="st-cat-page">
      {/* ── Compact Editorial Masthead ─────────────────────────────────── */}
      <header className="st-cat-masthead" aria-label={pageTitle}>
        <div className="st-cat-masthead-media" aria-hidden="true">
          <AnimatePresence mode="sync">
            {ambientBackdrop && (
              <motion.img
                key={ambientBackdrop}
                src={ambientBackdrop}
                alt=""
                className="st-cat-masthead-img"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.28 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
              />
            )}
          </AnimatePresence>
          <div className="st-cat-masthead-scrim" />
        </div>

        <div className="st-cat-masthead-inner">
          <div className="st-cat-masthead-left">
            <span className="st-cat-eyebrow st-mono">
              <span className="st-cat-eyebrow-dot" />
              Catalog Explorer
            </span>
            <h1 className="st-cat-title">{pageTitle}</h1>
            <p className="st-cat-subtitle">{pageSubtitle}</p>
          </div>

          <div className="st-cat-masthead-right">
            <div className="st-cat-mode-tabs" role="group" aria-label="Catalog section">
              {MODE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-selected={isActive ? "true" : undefined}
                    aria-pressed={isActive}
                    className={`st-cat-mode-tab${isActive ? " is-active" : ""}`}
                    onClick={() => onTabChange?.(tab.id)}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="st-discover-tab-pill"
                        transition={SPRING_SNAPPY}
                        className="st-cat-mode-pill"
                      />
                    )}
                    <span className="st-cat-mode-label">
                      <Icon size={13} aria-hidden="true" />
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {!loading && items.length > 0 && (
              <div className="st-cat-meta-strip st-mono">
                <span>{items.length} loaded</span>
                <span aria-hidden="true">·</span>
                <span>{activeGenreObj.label}</span>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Sticky Compact Filter / Sort / View Toolbar ────────────────── */}
      <div className="st-cat-toolbar-wrap">
        <div className="st-cat-toolbar">
          <div className="st-cat-chips st-no-scrollbar" role="group" aria-label="Filter by genre">
            {genres.map((genre) => {
              const isActive = selectedGenre === genre.id;
              return (
                <motion.button
                  key={genre.id ?? "all"}
                  type="button"
                  whileTap={TAP_BUTTON}
                  className={`st-cat-chip${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  onClick={() => setSelectedGenre(genre.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="st-disc-genre-bg"
                      transition={SPRING_SNAPPY}
                      className="st-cat-chip-bg"
                    />
                  )}
                  <span className="st-cat-chip-label">{genre.label}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="st-cat-toolbar-right">
            {isFiltered && (
              <button
                type="button"
                className="st-cat-reset-btn st-mono"
                onClick={() => {
                  setSelectedGenre(null);
                  setSortBy("popularity.desc");
                }}
              >
                <RotateCcw size={12} aria-hidden="true" />
                Reset
              </button>
            )}

            {/* Animated Sort Dropdown Pill */}
            <div ref={sortRef} className="st-cat-sort-dd">
              <button
                type="button"
                className={`st-cat-sort-trigger${sortOpen ? " is-open" : ""}`}
                aria-haspopup="listbox"
                aria-expanded={sortOpen}
                onClick={() => setSortOpen((v) => !v)}
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                <ActiveSortIcon size={12} className="st-cat-sort-accent" aria-hidden="true" />
                <span>{activeSortObj.label}</span>
                <motion.span
                  className="st-cat-sort-chevron"
                  animate={{ rotate: sortOpen ? 180 : 0 }}
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                >
                  <ChevronDown size={12} />
                </motion.span>
              </button>

              <AnimatePresence>
                {sortOpen && (
                  <motion.div
                    role="listbox"
                    aria-label="Sort titles"
                    className="st-cat-sort-menu"
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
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
                          className={`st-cat-sort-option${active ? " is-active" : ""}`}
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

            {/* Wall / Index View Toggle */}
            <div className="st-cat-view-toggle" role="group" aria-label="View layout">
              {VIEW_MODES.map((vm) => {
                const Icon = vm.icon;
                const active = viewMode === vm.id;
                return (
                  <button
                    key={vm.id}
                    type="button"
                    aria-pressed={active}
                    className={`st-cat-view-btn${active ? " is-active" : ""}`}
                    title={`${vm.label} view`}
                    onClick={() => setViewMode(vm.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="st-disc-view-pill"
                        transition={SPRING_SNAPPY}
                        className="st-cat-view-pill"
                      />
                    )}
                    <span className="st-cat-view-label">
                      <Icon size={13} aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── Dense Catalog Content (Wall or Index) ──────────────────────── */}
      <main className="st-cat-body">
        {loading ? (
          viewMode === "index" ? (
            <SkeletonIndexList count={12} />
          ) : (
            <SkeletonWallGrid count={18} />
          )
        ) : items.length > 0 ? (
          <>
            {viewMode === "wall" ? (
              <motion.div
                key={`wall-${activeTab}-${selectedGenre ?? "all"}-${sortBy}`}
                className="st-wall-grid"
                variants={staggerFast}
                initial="hidden"
                animate="show"
              >
                {items.map((item) => {
                  const art = item.posterUrl || item.backdropUrl || "";
                  const title = item.title || item.name || "Untitled";
                  const year = getItemYear(item);
                  const score = getItemScore(item);
                  const typeLabel = item.mediaType === "tv" ? "Series" : "Film";
                  return (
                    <motion.article
                      key={itemKey(item)}
                      variants={fadeUpItem}
                      className="st-wall-tile"
                      role="button"
                      tabIndex={0}
                      aria-label={`${title}${year ? ` (${year})` : ""}`}
                      onClick={() => onSelectTitle?.(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectTitle?.(item);
                        }
                      }}
                    >
                      <div className="st-wall-art">
                        {art ? (
                          <img src={art} alt="" loading="lazy" />
                        ) : (
                          <div className="st-wall-fallback st-mono">{title.slice(0, 2)}</div>
                        )}
                        <div className="st-wall-scrim" aria-hidden="true" />
                        {score > 0 && (
                          <span className="st-wall-rating st-mono">
                            {score.toFixed(1)}
                          </span>
                        )}
                        <button
                          type="button"
                          className="st-wall-play"
                          aria-label={`Play ${title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlayTitle?.(item);
                          }}
                        >
                          <Play size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="st-wall-meta">
                        <h3 className="st-wall-title">{title}</h3>
                        <span className="st-wall-sub st-mono">
                          {year ? `${year} · ` : ""}
                          {typeLabel}
                        </span>
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
            ) : (
              <div className="st-index-wrap">
                <div className="st-index-head st-mono" aria-hidden="true">
                  <span>#</span>
                  <span />
                  <span>Title</span>
                  <span className="st-index-col-hide-sm">Type</span>
                  <span className="st-index-col-hide-sm">Year</span>
                  <span className="st-index-col-hide-md">Rating</span>
                  <span />
                </div>
                <motion.div
                  key={`idx-${activeTab}-${selectedGenre ?? "all"}-${sortBy}`}
                  className="st-index-list"
                  variants={staggerFast}
                  initial="hidden"
                  animate="show"
                >
                  {items.map((item, idx) => {
                    const thumb = item.posterUrl || item.backdropUrl || "";
                    const title = item.title || item.name || "Untitled";
                    const year = getItemYear(item);
                    const score = getItemScore(item);
                    const pct = Math.min(100, Math.max(0, Math.round(score * 10)));
                    const typeLabel = item.mediaType === "tv" ? "Series" : "Film";
                    return (
                      <motion.div
                        key={itemKey(item)}
                        variants={fadeUpItem}
                        className="st-index-row"
                        role="button"
                        tabIndex={0}
                        aria-label={`${title}${year ? ` (${year})` : ""}`}
                        onClick={() => onSelectTitle?.(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectTitle?.(item);
                          }
                        }}
                      >
                        <span className="st-index-num st-mono">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="st-index-thumb">
                          {thumb ? (
                            <img src={thumb} alt="" loading="lazy" />
                          ) : (
                            <span className="st-mono">{title.slice(0, 1)}</span>
                          )}
                        </div>
                        <div className="st-index-main">
                          <span className="st-index-title">{title}</span>
                          {item.overview && (
                            <span className="st-index-overview">{item.overview}</span>
                          )}
                        </div>
                        <span className="st-index-type st-mono st-index-col-hide-sm">
                          {typeLabel}
                        </span>
                        <span className="st-index-year st-mono st-index-col-hide-sm">
                          {year || "—"}
                        </span>
                        <div className="st-index-rating st-index-col-hide-md">
                          {score > 0 ? (
                            <>
                              <span className="st-index-bar" aria-hidden="true">
                                <span
                                  className="st-index-bar-fill"
                                  style={{ width: `${pct}%` }}
                                />
                              </span>
                              <span className="st-mono st-index-score">{score.toFixed(1)}</span>
                            </>
                          ) : (
                            <span className="st-mono st-index-score-empty">—</span>
                          )}
                        </div>
                        <div className="st-index-actions">
                          <button
                            type="button"
                            className="st-index-play"
                            aria-label={`Play ${title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlayTitle?.(item);
                            }}
                          >
                            <Play size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                          </button>
                          <ChevronRight size={15} className="st-index-chevron" aria-hidden="true" />
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </div>
            )}

            {hasMore && (
              <div className="st-cat-load-more">
                <Button variant="ghost" size="md" onClick={handleLoadMore} disabled={loadingMore}>
                  {loadingMore ? (
                    <>
                      <InlineSpinner size={14} />
                      <span>Loading more…</span>
                    </>
                  ) : (
                    "Load More Titles"
                  )}
                </Button>
              </div>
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
      </main>
    </div>
  );
}
