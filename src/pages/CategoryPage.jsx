import React, { useMemo, useState, useEffect, useRef, useCallback } from "react";
import useFeedSentinel from "../hooks/useFeedSentinel";
import { DURATION, EASE_OUT } from "../constants/motion";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { movieService } from "../api/movieService";
import { motion } from "framer-motion";
import HomeCard from "../components/home/HomeCard";
import MovieCardSkeleton from "../components/MovieCardSkeleton";
import AmbientBackground from "../components/AmbientBackground";
import ErrorBoundary from "../components/ErrorBoundary";
import ContentPageHeader from "../components/ContentPageHeader";
import EmptyState from "../components/EmptyState";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { logEmptyData, reportQueryError } from "../utils/debugLogger";

export default function CategoryPage() {
  // useParams already percent-decodes (so "Popular%20Now" arrives as
  // "Popular Now"); decoding AGAIN would turn a literal "%20" in a category
  // name into a space, and throw an URIError on a malformed escape like
  // "/category/%E0" — an uncaught crash, then a full ErrorBoundary fallback.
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

  // Scroll to top on mount / param change (covers both container and document scroll)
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
    // 1. Exact match
    let found = categoriesData.find(
      (c) => c.name.toLowerCase() === categoryName.toLowerCase(),
    );
    // 2. Partial / fuzzy match — handles slight naming differences between rails and categories
    if (!found) {
      found = categoriesData.find(
        (c) =>
          c.name.toLowerCase().includes(categoryName.toLowerCase()) ||
          categoryName.toLowerCase().includes(c.name.toLowerCase()),
      );
    }
    // 3. Token match — e.g. "Horror & Thrills" matches "Horror"
    if (!found) {
      const tokens = categoryName.toLowerCase().split(/[&\s]+/).filter(Boolean);
      found = categoriesData.find((c) => {
        const catLower = c.name.toLowerCase();
        return tokens.length > 0 && tokens.every((t) => catLower.includes(t));
      });
    }
    return found;
  }, [categoriesData, categoryName]);

  // NOTE: this effect lives below the `category` memo on purpose — referencing
  // `category` any earlier throws "Cannot access before initialization".
  useEffect(() => {
    if (!isLoading && !categoriesError && categoriesData && !category) {
      logEmptyData("CategoryPage", `No category matched "${categoryName}". Available: ${(categoriesData || []).map((c) => c.name).join(", ") || "none"}.`, { categoryName });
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

  // Infinite scroll logic
  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    setVisibleCount(20);
    window.scrollTo({ top: 0, behavior: 'instant' });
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

  // A failed request and an unknown category are different stories: the old
  // code told a viewer whose network dropped that the collection "wasn't
  // found" and offered no way back.
  const loadFailed =
    allMovies.length === 0 && Boolean(categoriesError || (fallbackError && !category));

  if (isLoading || isFallbackLoading)
    return (
      <div ref={pageRef} className="main-content content-page content-page--collection">
        <div className="content-page__inner">
        {seo}
        <ContentPageHeader
          eyebrow="Collection"
          title={categoryName}
          description="Getting your collection ready."
          backTo={ROUTES.HOME}
          backLabel="Browse"
        />
        <div className="home-rails-section content-grid-section">
          <div className="gr">
            {[...Array(12)].map((_, i) => (
              <MovieCardSkeleton key={i} lastLine="w40" />
            ))}
          </div>
        </div>
        </div>
      </div>
    );

  if (loadFailed) {
    return (
      <div className="main-content content-page content-page--collection">
        <div className="content-page__inner">
        {seo}
        <ContentPageHeader
          eyebrow="Collection"
          title={categoryName}
          description="We couldn't load this collection."
          backTo={ROUTES.HOME}
          backLabel="Browse"
        />
        <EmptyState
          icon="error"
          title="Something interrupted the request"
          description="Your connection or our catalogue service failed. Nothing is wrong with the link you followed."
          actions={
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                if (categoriesError) refetchCategories();
                refetchFallback();
              }}
            >
              Try Again
            </button>
          }
        />
        </div>
      </div>
    );
  }

  if (!category && allMovies.length === 0) {
    return (
      <div ref={pageRef} className="main-content content-page content-page--collection">
        <div className="content-page__inner">
        {seo}
        <ContentPageHeader
          eyebrow="Collection"
          title={categoryName}
          description="Collection not found."
          backTo={ROUTES.HOME}
          backLabel="Browse"
        />
        <EmptyState
          icon="search"
          title="No matching titles"
          description={`We couldn't find any titles for "${categoryName}".`}
          actions={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(ROUTES.HOME)}
            >
              Explore Trending Titles
            </button>
          }
        />
        </div>
      </div>
    );
  }

  const visibleMovies = allMovies.slice(0, visibleCount);

  return (
    <div ref={pageRef} className="main-content content-page content-page--collection">
      {seo}
      <AmbientBackground
        src={
          visibleMovies[0]?.backdropUrl ||
          visibleMovies[0]?.posterUrl ||
          visibleMovies[0]?.poster
        }
      />
      <div className="content-page__inner">
      <ContentPageHeader
        eyebrow="Collection"
        title={category?.name || categoryName}
        description="A curated selection, ready when you are."
        count={allMovies.length}
        backTo={ROUTES.HOME}
        backLabel="Browse"
      />

      {allMovies.length === 0 ? (
        <p className="content-page__notice">No titles are available in this collection yet.</p>
      ) : (
        <ErrorBoundary>
        <div className="home-rails-section content-grid-section">
          <div className="gr">
            {visibleMovies.map((movie, index) => (
              <div
                key={movie.id}



              >
                <HomeCard
                  movie={movie}
                  index={index % 20}
                  eager={index < 12}
                  detailToken={`category:${index}:${movie.id}`}
                />
              </div>
            ))}
          </div>
        </div>
        <div ref={categoryEndRef} className="h-px" aria-hidden="true" />
        </ErrorBoundary>
      )}
      </div>
    </div>
  );
}
