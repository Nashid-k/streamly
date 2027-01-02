import React, { useMemo, useState, useEffect, useRef, useCallback } from "react";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { Link, useParams, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, AlertCircle, Search } from "lucide-react";
import { movieService } from "../api/movieService";
import ErrorBoundary from "../components/ErrorBoundary";
import SEO from "../components/SEO";
import { ROUTES, buildTitleHref } from "../constants/routes";
import { fadeUpItem, staggerFast } from "../design-system/motion";
import { Button, PageBanner, SkeletonRankGrid } from "../ui";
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

export default function CategoryPage() {
  const { name } = useParams();
  const navigate = useNavigate();
  const pageRef = useRef(null);
  const categoryName = name;

  const seo = (
    <SEO
      title={categoryName}
      description={`Handpicked ${categoryName} movies and shows to stream on Streamly.`}
    />
  );

  useEffect(() => {
    window.scrollTo(0, 0);
    if (pageRef.current) pageRef.current.scrollTop = 0;
  }, [categoryName]);

  const {
    data: categoriesData,
    isLoading,
    error: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ["categories"],
    queryFn: () => movieService.getCategories("all"),
  });

  useEffect(() => {
    if (categoriesError) {
      reportQueryError("CategoryPage", ["categories"], categoriesError, { categoryName });
    }
  }, [categoriesError, categoryName]);

  const category = useMemo(() => {
    if (!categoriesData) return null;
    let found = categoriesData.find(
      (c) => c.name.toLowerCase() === categoryName.toLowerCase(),
    );
    if (!found) {
      found = categoriesData.find(
        (c) =>
          c.name.toLowerCase().includes(categoryName.toLowerCase()) ||
          categoryName.toLowerCase().includes(c.name.toLowerCase()),
      );
    }
    if (!found) {
      const tokens = categoryName.toLowerCase().split(/[&\s]+/).filter(Boolean);
      found = categoriesData.find((c) => {
        const catLower = c.name.toLowerCase();
        return tokens.length > 0 && tokens.every((t) => catLower.includes(t));
      });
    }
    return found;
  }, [categoriesData, categoryName]);

  useEffect(() => {
    if (!isLoading && !categoriesError && categoriesData && !category) {
      logEmptyData(
        "CategoryPage",
        `No category matched "${categoryName}". Available: ${(categoriesData || []).map((c) => c.name).join(", ") || "none"}.`,
        { categoryName },
      );
    }
  }, [isLoading, categoriesError, categoriesData, category, categoryName]);

  const { state } = useLocation();

  const {
    data: fallbackSearch,
    isLoading: isFallbackLoading,
    error: fallbackError,
    refetch: refetchFallback,
  } = useQuery({
    queryKey: ["category-fallback", categoryName],
    queryFn: () => movieService.searchMovies(categoryName),
    enabled: !isLoading && !category && (!state?.movies || state.movies.length === 0),
  });

  const allMovies = useMemo(() => {
    if (state?.movies && state.movies.length > 0) return state.movies;
    if (category?.movies && category.movies.length > 0) return category.movies;
    if (fallbackSearch) {
      const list = Array.isArray(fallbackSearch) ? fallbackSearch : fallbackSearch.movies;
      if (list && list.length > 0) return list;
    }
    return [];
  }, [state?.movies, category?.movies, fallbackSearch]);

  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    setVisibleCount(20);
    window.scrollTo({ top: 0, behavior: "instant" });
    if (pageRef.current) pageRef.current.scrollTop = 0;
  }, [categoryName]);

  const categoryEndRef = useRef(null);
  const growCategory = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + 20, allMovies.length));
  }, [allMovies.length]);
  useFeedSentinel({
    endRef: categoryEndRef,
    hasMore: visibleCount < allMovies.length,
    grow: growCategory,
  });

  const loadFailed =
    allMovies.length === 0 && Boolean(categoriesError || (fallbackError && !category));

  const openTitle = useCallback(
    (movie) => {
      const card = toCardItem(movie);
      navigate(buildTitleHref(card), { state: { movie, item: card } });
    },
    [navigate],
  );

  const bannerBackdrop =
    allMovies.find((m) => m?.backdropUrl || m?.backdrop)?.backdropUrl ||
    allMovies.find((m) => m?.backdrop)?.backdrop ||
    "";

  const header = (
    <PageBanner
      eyebrow="Collection"
      title={category?.name || categoryName}
      subtitle="A curated editorial selection, ready when you are."
      backdropUrl={bannerBackdrop}
      backLink={
        <Link to={ROUTES.HOME} className="st-provider-back">
          <ArrowLeft size={14} />
          <span>Browse</span>
        </Link>
      }
      meta={
        allMovies.length > 0 ? (
          <div className="st-wl-stats">
            <div className="st-wl-stat-card">
              <span className="st-wl-stat-num st-mono">{allMovies.length}</span>
              <span className="st-wl-stat-lbl">Titles</span>
            </div>
          </div>
        ) : null
      }
    />
  );

  if (isLoading || isFallbackLoading) {
    return (
      <div ref={pageRef} className="st-page-with-banner">
        {seo}
        {header}
        <div className="st-page-body">
          <SkeletonRankGrid count={12} />
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div ref={pageRef} className="st-page-with-banner">
        {seo}
        {header}
        <div className="st-page-body">
          <div className="st-empty-state">
            <AlertCircle size={28} color="var(--st-danger)" />
            <h2>Something interrupted the request</h2>
            <p>Your connection or our catalogue service failed. Nothing is wrong with the link you followed.</p>
            <Button
              variant="primary"
              onClick={() => {
                if (categoriesError) refetchCategories();
                refetchFallback();
              }}
            >
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!category && allMovies.length === 0) {
    return (
      <div ref={pageRef} className="st-page-with-banner">
        {seo}
        {header}
        <div className="st-page-body">
          <div className="st-empty-state">
            <Search size={28} color="var(--st-ink-muted)" />
            <h2>No matching titles</h2>
            <p>{`We couldn't find any titles for "${categoryName}".`}</p>
            <Button variant="primary" onClick={() => navigate(ROUTES.HOME)}>
              Explore Trending Titles
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const visibleMovies = allMovies.slice(0, visibleCount);

  return (
    <div ref={pageRef} className="st-page-with-banner">
      {seo}
      {header}
      <div className="st-page-body">
        {allMovies.length === 0 ? (
          <div className="st-empty-state">
            <h2>No titles yet</h2>
            <p>No titles are available in this collection yet.</p>
          </div>
        ) : (
          <ErrorBoundary>
            <motion.div
              className="st-rank-grid"
              variants={staggerFast}
              initial="hidden"
              animate="show"
            >
              {visibleMovies.map((movie, idx) => {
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
            <div ref={categoryEndRef} style={{ height: 1 }} aria-hidden="true" />
          </ErrorBoundary>
        )}
      </div>
    </div>
  );
}
