import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import { fetchCatalogRailPage } from "../../tvos/services/tmdb";
import { SPRING_SNAPPY } from "../../design-system/motion";
import { Button, MediaCard, PageBanner, SkeletonGrid } from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const MODE_TABS = [
  { id: "home", label: "Discover" },
  { id: "movies", label: "Movies" },
  { id: "tv", label: "TV Shows" },
];

const SORT_OPTIONS = [
  { id: "popularity.desc", label: "Most Popular" },
  { id: "vote_average.desc", label: "Top Rated" },
  { id: "newest", label: "Newest Releases" },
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
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Reset genre when switching between Movies / TV Shows / Discover
  useEffect(() => {
    setSelectedGenre(null);
    setPage(1);
  }, [activeTab]);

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

  // Load page 1 when query changes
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
        const seen = new Set(prev.map((i) => `${i.mediaType}-${i.tmdbId}`));
        const next = [...prev];
        for (const item of res.items || []) {
          const key = `${item.mediaType}-${item.tmdbId}`;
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
        : "Explore trending movies and series across the entire catalog.";

  const bannerBackdrop = useMemo(
    () => items.find((i) => i?.backdropUrl)?.backdropUrl || "",
    [items],
  );

  return (
    <div className="st-page-with-banner">
      <PageBanner
        eyebrow="Catalog Explorer"
        title={pageTitle}
        subtitle={pageSubtitle}
        backdropUrl={bannerBackdrop}
        meta={
          <div className="st-mode-tabs" role="group" aria-label="Catalog section">
            {MODE_TABS.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-selected={isActive ? "true" : undefined}
                  aria-pressed={isActive}
                  className={`st-mode-tab${isActive ? " is-active" : ""}`}
                  style={{ position: "relative" }}
                  onClick={() => onTabChange?.(tab.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="st-discover-tab-pill"
                      transition={SPRING_SNAPPY}
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: "var(--st-radius-sm)",
                        background: "var(--st-surface-3)",
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span style={{ position: "relative", zIndex: 1 }}>{tab.label}</span>
                </button>
              );
            })}
          </div>
        }
      />

      <div className="st-page-body">

      {/* Filter Toolbar */}
      <div className="st-filter-bar">
        <div className="st-chip-row" role="group" aria-label="Filter by genre">
          {genres.map((genre) => {
            const isActive = selectedGenre === genre.id;
            return (
              <button
                key={genre.id ?? "all"}
                type="button"
                className={`st-chip${isActive ? " is-active" : ""}`}
                aria-pressed={isActive}
                onClick={() => setSelectedGenre(genre.id)}
              >
                {genre.label}
              </button>
            );
          })}
        </div>

        <div className="st-sort-control">
          <SlidersHorizontal size={14} aria-hidden="true" />
          <label htmlFor="st-discover-sort" className="st-sr-only">
            Sort titles
          </label>
          <select
            id="st-discover-sort"
            className="st-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <SkeletonGrid count={12} />
      ) : items.length > 0 ? (
        <>
          <div className="st-media-grid">
            {items.map((item) => (
              <MediaCard
                key={`${item.mediaType}-${item.tmdbId}`}
                item={item}
                variant="poster"
                onSelect={onSelectTitle}
                onPlay={onPlayTitle}
              />
            ))}
          </div>

          {hasMore && (
            <div className="st-load-more">
              <Button variant="ghost" size="lg" onClick={handleLoadMore} disabled={loadingMore}>
                {loadingMore ? "Loading..." : "Load More Titles"}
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
      </div>
    </div>
  );
}
