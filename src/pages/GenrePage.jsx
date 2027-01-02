import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, Film, RotateCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { movieService } from "../api/movieService";
import ErrorBoundary from "../components/ErrorBoundary";
import SEO from "../components/SEO";
import { buildTitleHref } from "../constants/routes";
import { SPRING_SNAPPY, fadeUpItem, staggerFast } from "../design-system/motion";
import { Button, PageBanner, RatingBadge, SkeletonRankGrid } from "../ui";
import { selectGenreResults } from "../utils/genreResults";
import { logEmptyData, reportQueryError } from "../utils/debugLogger";

function toCardItem(movie) {
  const isTv = Boolean(movie?.isSeries || movie?.mediaType === "tv" || String(movie?.id || "").startsWith("tmdb-tv-"));
  const tmdbId =
    movie?.tmdbId || parseInt(String(movie?.id || "").replace(/^tmdb-(?:tv|movie)-/, ""), 10) || undefined;
  return {
    ...movie,
    id: movie?.id,
    tmdbId,
    mediaType: isTv ? "tv" : "movie",
    title: movie?.title || movie?.name || "Untitled",
    posterUrl: movie?.posterUrl || movie?.poster || null,
    backdropUrl: movie?.backdropUrl || movie?.backdrop || null,
    voteAverage: Number(movie?.imdbRating || movie?.voteAverage || 0),
    releaseYear: String(movie?.releaseYear || movie?.year || ""),
  };
}

export default function GenrePage() {
  const { genre } = useParams();
  const navigate = useNavigate();
  const pageRef = useRef(null);

  const [filterType, setFilterType] = useState("All");
  const [sortBy, setSortBy] = useState("Popularity");

  const {
    data: rawResults,
    isLoading: loading,
    isPlaceholderData,
    error: queryError,
    refetch: refetchGenreResults,
  } = useQuery({
    queryKey: ["genre-search", genre],
    queryFn: () => movieService.searchMovies(genre),
    enabled: !!genre,
    placeholderData: (previous) => previous,
  });

  useEffect(() => {
    if (queryError) {
      reportQueryError("GenrePage", ["genre-search", genre], queryError, { genre });
    }
  }, [queryError, genre]);

  const error = queryError ? "Failed to load genre results." : null;

  const results = useMemo(() => selectGenreResults(rawResults, genre), [rawResults, genre]);

  const filteredAndSortedList = useMemo(() => {
    let list = [...(results || [])];
    if (filterType === "Movies") list = list.filter((m) => !m.isSeries);
    else if (filterType === "TV Shows") list = list.filter((m) => m.isSeries);
    else if (filterType === "Anime") list = list.filter((m) => m.genres?.includes("Animation"));

    if (sortBy === "Rating") list.sort((a, b) => (b.imdbRating || 0) - (a.imdbRating || 0));
    else if (sortBy === "Year (Newest)") {
      list.sort((a, b) => (b.releaseYear || b.year || 0) - (a.releaseYear || a.year || 0));
    } else if (sortBy === "Year (Oldest)") {
      list.sort((a, b) => (a.releaseYear || a.year || 0) - (b.releaseYear || b.year || 0));
    } else if (sortBy === "Popularity") {
      list.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }
    return list;
  }, [results, filterType, sortBy]);

  useEffect(() => {
    if (!loading && !queryError && genre && filteredAndSortedList.length === 0) {
      logEmptyData(
        "GenrePage",
        `Genre "${genre}" produced 0 visible titles (filter=${filterType}, sort=${sortBy}).`,
        { genre, filterType, sortBy, rawCount: (results || []).length },
      );
    }
  }, [loading, queryError, genre, filteredAndSortedList.length, filterType, sortBy, results]);

  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    setVisibleCount(20);
    window.scrollTo({ top: 0, behavior: "instant" });
    if (pageRef.current) pageRef.current.scrollTop = 0;
  }, [genre, filterType, sortBy]);

  const genreEndRef = useRef(null);
  const growGenreResults = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + 20, filteredAndSortedList.length));
  }, [filteredAndSortedList.length]);
  useFeedSentinel({
    endRef: genreEndRef,
    hasMore: visibleCount < filteredAndSortedList.length,
    grow: growGenreResults,
  });

  const openTitle = useCallback(
    (movie) => {
      const card = toCardItem(movie);
      navigate(buildTitleHref(card), { state: { movie, item: card } });
    },
    [navigate],
  );

  const visibleResults = filteredAndSortedList.slice(0, visibleCount);
  const featuredGenreItem = useMemo(
    () => filteredAndSortedList.find((m) => m?.backdropUrl || m?.backdrop) || filteredAndSortedList[0] || null,
    [filteredAndSortedList],
  );
  const bannerBackdrop =
    featuredGenreItem?.backdropUrl || featuredGenreItem?.backdrop || "";

  return (
    <div ref={pageRef} className="st-page-with-banner">
      <SEO
        title={`${genre || "Genre"} Movies & TV Shows`}
        description={`Browse the best ${genre} movies and TV shows streaming now on Streamly.`}
      />

      <PageBanner
        eyebrow="Browse by genre"
        title={genre}
        subtitle={`A curated editorial view of the finest ${genre} films and series streaming right now.`}
        backdropUrl={bannerBackdrop}
        meta={
          filteredAndSortedList.length > 0 ? (
            <div className="st-wl-stats">
              <div className="st-wl-stat-card">
                <span className="st-wl-stat-num st-mono">{filteredAndSortedList.length}</span>
                <span className="st-wl-stat-lbl">Titles</span>
              </div>
              {featuredGenreItem && Number(featuredGenreItem.imdbRating || featuredGenreItem.voteAverage || 0) > 0 && (
                <div className="st-wl-stat-card">
                  <RatingBadge value={Number(featuredGenreItem.imdbRating || featuredGenreItem.voteAverage)} />
                  <span className="st-wl-stat-lbl">Top Pick</span>
                </div>
              )}
            </div>
          ) : null
        }
      />

      <div className="st-page-body">

      {results.length > 0 && (
        <div className="st-filter-bar">
          <div className="st-mode-tabs" role="tablist" aria-label="Filter genre results by type">
            {["All", "Movies", "TV Shows"].map((f) => {
              const active = filterType === f;
              return (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`st-mode-tab${active ? " is-active" : ""}`}
                  style={{ position: "relative" }}
                  onClick={() => setFilterType(f)}
                >
                  {active && (
                    <motion.span
                      layoutId="st-genre-type-pill"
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
                  <span style={{ position: "relative", zIndex: 1 }}>{f}</span>
                </button>
              );
            })}
          </div>

          <div className="st-chip-row" aria-label="Sort genre results">
            {[
              { label: "Popular", value: "Popularity" },
              { label: "Top Rated", value: "Rating" },
              { label: "Newest", value: "Year (Newest)" },
              { label: "Oldest", value: "Year (Oldest)" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`st-chip${sortBy === opt.value ? " is-active" : ""}`}
                onClick={() => setSortBy(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <ErrorBoundary>
        {loading ? (
          <SkeletonRankGrid count={12} />
        ) : error ? (
          <div className="st-empty-state">
            <AlertCircle size={28} color="var(--st-danger)" />
            <h2>{"Couldn't load this genre"}</h2>
            <p>{error}</p>
            <Button variant="primary" onClick={() => refetchGenreResults()}>
              <RotateCw size={14} />
              Try Again
            </Button>
          </div>
        ) : filteredAndSortedList.length === 0 && !isPlaceholderData ? (
          <div className="st-empty-state">
            <Film size={28} color="var(--st-ink-muted)" />
            <h2>No titles found</h2>
            <p>{"We couldn't find any titles in this genre."}</p>
          </div>
        ) : (
          <>
            <motion.div
              key={`${genre}-${filterType}-${sortBy}`}
              className="st-rank-grid"
              variants={staggerFast}
              initial="hidden"
              animate="show"
            >
              {visibleResults.map((movie, idx) => {
                const card = toCardItem(movie);
                return (
                  <motion.article
                    key={movie.id}
                    variants={fadeUpItem}
                    className="st-rank-card"
                    role="button"
                    tabIndex={0}
                    aria-label={card.title}
                    onClick={() => openTitle(movie)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openTitle(movie);
                      }
                    }}
                  >
                    <div className="st-rank-card-art">
                      {card.posterUrl && <img src={card.posterUrl} alt="" loading="lazy" />}
                      <span className="st-rank-card-num st-mono">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <div className="st-rank-card-body">
                      <h3 className="st-rank-card-title">{card.title}</h3>
                      <div className="st-rank-card-meta st-mono">
                        <span>{card.releaseYear || (card.mediaType === "tv" ? "Series" : "Film")}</span>
                        {card.voteAverage > 0 && (
                          <span className="st-rank-card-rating">★ {card.voteAverage.toFixed(1)}</span>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
            <div ref={genreEndRef} style={{ height: 1 }} aria-hidden="true" />
          </>
        )}
      </ErrorBoundary>
      </div>
    </div>
  );
}
