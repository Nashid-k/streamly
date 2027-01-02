import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Compass,
  Film,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tv,
} from "lucide-react";
import {
  buildCatalogRail,
  buildHomeRailBlueprints,
  fetchCatalogRailPage,
} from "../../tvos/services/tmdb";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  TAP_BUTTON,
} from "../../design-system/motion";
import {
  Button,
  HeroStage,
  InlineSpinner,
  MediaCard,
  Shelf,
  SkeletonGrid,
  SkeletonHero,
  SkeletonShelf,
  TopTenCard,
} from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const INITIAL_RAILS = 4;
const RAIL_STEP = 4;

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

function buildDiscoverBlueprints(activeTab) {
  const year = new Date().getFullYear();

  if (activeTab === "movies") {
    return [
      { id: "disc-top10-movies", title: "Top 10 Movies Today", subtitle: "The most-watched movies right now", query: { kind: "trending", mediaType: "movie", timeWindow: "day" }, ranked: true, limit: 10 },
      { id: "disc-trending-movies", title: "Trending Movies", subtitle: "Popular films everyone is talking about", query: { kind: "trending", mediaType: "movie", timeWindow: "week" } },
      { id: "disc-top-movies", title: "Top Rated Movies", subtitle: "All-time audience favorites", query: { kind: "top_rated", mediaType: "movie" } },
      { id: "disc-new-movies", title: "New Releases", subtitle: `Fresh feature films from ${year - 1}–${year}`, query: { kind: "discover", mediaType: "movie", sortBy: "primary_release_date.desc", fromYear: year - 1, voteCountGte: 20 } },
      { id: "disc-action-movies", title: "Action & Adventure", subtitle: "Big thrills and high stakes", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 28 } },
      { id: "disc-scifi-movies", title: "Sci-Fi Movies", subtitle: "Futures, frontiers, and big ideas", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 878 } },
      { id: "disc-thriller-movies", title: "Thrillers", subtitle: "Tension, twists, and late-night suspense", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 53 } },
      { id: "disc-comedy-movies", title: "Comedy Movies", subtitle: "Sharp laughs and easy watches", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 35 } },
      { id: "disc-drama-movies", title: "Drama", subtitle: "Character-driven cinema", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 18 } },
      { id: "disc-horror-movies", title: "Horror Movies", subtitle: "For when you want a scare", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 27 } },
      { id: "disc-animation-movies", title: "Animation", subtitle: "Animated favorites for every age", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 16 } },
      { id: "disc-crime-movies", title: "Crime & Noir", subtitle: "Heists, investigations, and underworlds", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 80 } },
      { id: "disc-romance-movies", title: "Romance", subtitle: "Love stories worth watching", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 10749 } },
      { id: "disc-doc-movies", title: "Documentaries", subtitle: "Real stories, real impact", query: { kind: "discover", mediaType: "movie", sortBy: "popularity.desc", genreId: 99 } },
    ];
  }

  if (activeTab === "tv") {
    return [
      { id: "disc-top10-tv", title: "Top 10 Series Today", subtitle: "Series everyone is watching right now", query: { kind: "trending", mediaType: "tv", timeWindow: "day" }, ranked: true, limit: 10 },
      { id: "disc-trending-tv", title: "Trending Series", subtitle: "Shows driving the conversation this week", query: { kind: "trending", mediaType: "tv", timeWindow: "week" } },
      { id: "disc-top-tv", title: "Top Rated Series", subtitle: "Critically acclaimed television", query: { kind: "top_rated", mediaType: "tv" } },
      { id: "disc-new-tv", title: "New Series", subtitle: "Recently premiered shows and new seasons", query: { kind: "discover", mediaType: "tv", sortBy: "first_air_date.desc", fromYear: year - 1, voteCountGte: 20 } },
      { id: "disc-drama-tv", title: "Drama Series", subtitle: "Stories that stay with you", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 18 } },
      { id: "disc-scifi-tv", title: "Sci-Fi & Fantasy", subtitle: "Other worlds and epic sagas", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 10765 } },
      { id: "disc-crime-tv", title: "Crime Series", subtitle: "Mysteries, investigations, and twists", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 80 } },
      { id: "disc-mystery-tv", title: "Mystery", subtitle: "Puzzles built to keep you guessing", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 9648 } },
      { id: "disc-comedy-tv", title: "Comedy Series", subtitle: "Easy watches and sharp laughs", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 35 } },
      { id: "disc-action-tv", title: "Action & Adventure", subtitle: "High-energy serialized adventures", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 10759 } },
      { id: "disc-animation-tv", title: "Animation", subtitle: "Animated series and adult favorites", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 16 } },
      { id: "disc-doc-tv", title: "Docuseries", subtitle: "Deep dives into true stories", query: { kind: "discover", mediaType: "tv", sortBy: "popularity.desc", genreId: 99 } },
    ];
  }

  return buildHomeRailBlueprints();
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

  // Hero state
  const [heroItems, setHeroItems] = useState([]);
  const [heroLoading, setHeroLoading] = useState(true);

  // Multi-rail shelf state (default browsing view matching Home — NO Editor's Choice)
  const blueprints = useMemo(() => buildDiscoverBlueprints(activeTab), [activeTab]);
  const [rails, setRails] = useState([]);
  const [visibleCount, setVisibleCount] = useState(INITIAL_RAILS);
  const [railsLoading, setRailsLoading] = useState(true);
  const loadedIdsRef = useRef(new Set());
  const sentinelRef = useRef(null);

  // Filtered grid state (when a genre or non-default sort is selected)
  const [filteredItems, setFilteredItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [filteredLoading, setFilteredLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const sortRef = useRef(null);

  const isFiltered = selectedGenre != null || sortBy !== "popularity.desc";

  useEffect(() => {
    setSelectedGenre(null);
    setSortBy("popularity.desc");
    setPage(1);
  }, [activeTab]);

  // Close sort dropdown on outside click / Escape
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

  // Reset rails when switching tabs (Discover / Movies / TV Shows)
  useEffect(() => {
    loadedIdsRef.current = new Set();
    setRails([]);
    setVisibleCount(INITIAL_RAILS);
    setRailsLoading(true);
  }, [activeTab]);

  // Load Hero showcase items for the active section
  useEffect(() => {
    let cancelled = false;
    setHeroLoading(true);
    const heroQuery = { kind: "trending", mediaType, timeWindow: "week" };
    fetchCatalogRailPage(heroQuery, 1)
      .then((res) => {
        if (!cancelled) {
          setHeroItems((res.items || []).filter((i) => i.backdropUrl || i.posterUrl).slice(0, 5));
        }
      })
      .catch((err) => {
        logWarn("discover-v3", "Failed to load hero showcase", { message: err?.message });
      })
      .finally(() => {
        if (!cancelled) setHeroLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mediaType]);

  // Load multi-rail shelves incrementally (mirrors HomeView)
  useEffect(() => {
    if (isFiltered) return undefined;
    const batch = blueprints
      .slice(0, visibleCount)
      .filter((bp) => !loadedIdsRef.current.has(bp.id));
    if (batch.length === 0) {
      setRailsLoading(false);
      return undefined;
    }

    batch.forEach((bp) => loadedIdsRef.current.add(bp.id));
    let cancelled = false;

    Promise.all(
      batch.map((bp) =>
        buildCatalogRail(bp.id, bp.title, bp.query, bp.subtitle, {
          ranked: bp.ranked,
          limit: bp.limit,
        }),
      ),
    )
      .then((built) => {
        if (cancelled) return;
        const valid = built.filter(Boolean);
        setRails((prev) => {
          const existing = new Set(prev.map((r) => r.id));
          const merged = [...prev];
          for (const rail of valid) {
            if (!existing.has(rail.id)) merged.push(rail);
          }
          const order = new Map(blueprints.map((bp, idx) => [bp.id, idx]));
          merged.sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
          return merged;
        });
      })
      .catch((err) => {
        logWarn("discover-v3", "Failed to load catalog rails", { message: err?.message });
      })
      .finally(() => {
        if (!cancelled) setRailsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [blueprints, visibleCount, isFiltered]);

  // Infinite rail reveal sentinel
  useEffect(() => {
    if (isFiltered) return undefined;
    const el = sentinelRef.current;
    if (!el || visibleCount >= blueprints.length || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(blueprints.length, prev + RAIL_STEP));
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [blueprints.length, visibleCount, isFiltered]);

  // Filtered query (only used when genre != null or sort != popularity.desc)
  const filterQuery = useMemo(() => {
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
    if (!isFiltered) return undefined;
    let cancelled = false;
    setFilteredLoading(true);
    setPage(1);

    fetchCatalogRailPage(filterQuery, 1)
      .then((res) => {
        if (cancelled) return;
        setFilteredItems(res.items || []);
        setHasMore(Boolean(res.hasMore));
      })
      .catch((err) => {
        logWarn("discover-v3", "Failed to load filtered catalog", { message: err?.message });
        if (!cancelled) {
          setFilteredItems([]);
          setHasMore(false);
        }
      })
      .finally(() => {
        if (!cancelled) setFilteredLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filterQuery, isFiltered]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetchCatalogRailPage(filterQuery, nextPage);
      setFilteredItems((prev) => {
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
      logWarn("discover-v3", "Failed to load more filtered items", { message: err?.message });
    } finally {
      setLoadingMore(false);
    }
  };

  const activeGenreObj = genres.find((g) => g.id === selectedGenre) || genres[0];
  const activeSortObj = SORT_OPTIONS.find((s) => s.id === sortBy) || SORT_OPTIONS[0];
  const ActiveSortIcon = activeSortObj.icon;

  const spotlightLabel =
    activeTab === "movies"
      ? "Movies Spotlight"
      : activeTab === "tv"
        ? "Series Spotlight"
        : "Discover Spotlight";

  const activeHeroItems =
    isFiltered && filteredItems.length > 0
      ? filteredItems.filter((i) => i.backdropUrl || i.posterUrl).slice(0, 5)
      : heroItems;

  return (
    <div style={{ paddingBottom: 24 }}>
      {/* Full-bleed Home-matched Hero Stage */}
      {heroLoading && activeHeroItems.length === 0 ? (
        <SkeletonHero />
      ) : (
        <HeroStage
          items={activeHeroItems}
          spotlightLabel={isFiltered ? `${activeGenreObj.label} · ${activeSortObj.label}` : spotlightLabel}
          onPlay={onPlayTitle}
          onDetails={onSelectTitle}
        />
      )}

      {/* Home-matched Ribbon: Mode Switcher + Genre Chips + Sort Pill */}
      <section className="st-shelf" style={{ paddingTop: 12, paddingBottom: 18 }} aria-label="Catalog filters">
        <div className="st-container st-home-filter-bar">
          <div className="st-home-mode-tabs" role="group" aria-label="Catalog section">
            {MODE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-selected={isActive ? "true" : undefined}
                  aria-pressed={isActive}
                  className={`st-provider-chip st-home-mode-chip${isActive ? " is-active" : ""}`}
                  onClick={() => onTabChange?.(tab.id)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="st-home-filter-divider" aria-hidden="true" />

          <div className="st-provider-ribbon st-no-scrollbar" role="group" aria-label="Filter by genre" style={{ flex: 1, minWidth: 0 }}>
            {genres.map((genre) => {
              const isActive = selectedGenre === genre.id;
              return (
                <motion.button
                  key={genre.id ?? "all"}
                  type="button"
                  whileTap={TAP_BUTTON}
                  aria-pressed={isActive}
                  className={`st-provider-chip st-home-genre-chip${isActive ? " is-active" : ""}`}
                  onClick={() => setSelectedGenre(genre.id)}
                >
                  <span>{genre.label}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="st-home-filter-actions">
            {isFiltered && (
              <button
                type="button"
                className="st-provider-chip st-home-reset-chip"
                onClick={() => {
                  setSelectedGenre(null);
                  setSortBy("popularity.desc");
                }}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}

            <div ref={sortRef} className="st-home-sort-dd">
              <button
                type="button"
                className={`st-provider-chip st-home-sort-chip${sortOpen ? " is-active" : ""}`}
                aria-haspopup="listbox"
                aria-expanded={sortOpen}
                onClick={() => setSortOpen((v) => !v)}
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <ActiveSortIcon size={13} aria-hidden="true" />
                <span>{activeSortObj.label}</span>
                <motion.span
                  style={{ display: "inline-flex" }}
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
                    className="st-home-sort-menu"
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
                          className={`st-home-sort-option${active ? " is-active" : ""}`}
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
      </section>

      {/* Main Content: Home-matched Shelves (default) OR Filtered MediaCard Grid */}
      {isFiltered ? (
        <section className="st-shelf" aria-label="Filtered results">
          <div className="st-container">
            <div className="st-shelf-header">
              <div>
                <h2 className="st-shelf-title">
                  {activeGenreObj.label === "All"
                    ? `${activeSortObj.label} ${activeTab === "tv" ? "Series" : "Movies"}`
                    : `${activeGenreObj.label} ${activeTab === "tv" ? "Series" : "Movies"}`}
                </h2>
                <p className="st-shelf-subtitle">
                  Sorted by {activeSortObj.label.toLowerCase()}
                </p>
              </div>
              {!filteredLoading && filteredItems.length > 0 && (
                <span className="st-mono" style={{ fontSize: 12, color: "var(--st-ink-muted)" }}>
                  {filteredItems.length} loaded
                </span>
              )}
            </div>

            {filteredLoading ? (
              <SkeletonGrid count={12} />
            ) : filteredItems.length > 0 ? (
              <>
                <div className="st-home-card-grid">
                  {filteredItems.map((item) => (
                    <MediaCard
                      key={itemKey(item)}
                      item={item}
                      variant="poster"
                      onSelect={onSelectTitle}
                      onPlay={onPlayTitle}
                    />
                  ))}
                </div>

                {hasMore && (
                  <div style={{ display: "flex", justifyContent: "center", paddingTop: 32 }}>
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
                <p>Try adjusting your filters or check your connection to reload the catalog.</p>
                <Button
                  variant="ghost"
                  size="md"
                  onClick={() => {
                    setSelectedGenre(null);
                    setSortBy("popularity.desc");
                  }}
                >
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        </section>
      ) : railsLoading && rails.length === 0 ? (
        <>
          <SkeletonShelf />
          <SkeletonShelf />
        </>
      ) : rails.length > 0 ? (
        <>
          {rails.map((rail) => (
            <Shelf key={rail.id} title={rail.title} subtitle={rail.subtitle}>
              {rail.ranked
                ? rail.items.map((item, idx) => (
                    <TopTenCard
                      key={`${rail.id}-${item.mediaType}-${item.id}`}
                      rank={idx + 1}
                      item={item}
                      onSelect={onSelectTitle}
                      onPlay={onPlayTitle}
                    />
                  ))
                : rail.items.map((item) => (
                    <MediaCard
                      key={`${rail.id}-${item.mediaType}-${item.id}`}
                      item={item}
                      variant="poster"
                      onSelect={onSelectTitle}
                      onPlay={onPlayTitle}
                    />
                  ))}
            </Shelf>
          ))}

          <div ref={sentinelRef} aria-hidden="true" style={{ height: 1 }} />
          {visibleCount < blueprints.length && <SkeletonShelf count={6} />}
        </>
      ) : (
        <section className="st-shelf">
          <div className="st-container">
            <div className="st-empty-state">
              <h2>No titles found</h2>
              <p>Try adjusting your filters or check your connection to reload the catalog.</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
