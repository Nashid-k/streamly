import { useMemo, useEffect, memo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { movieService } from "../api/movieService";
import ErrorBoundary from "./ErrorBoundary";
import HomeCard from "./home/HomeCard";
import HomeRail from "./home/HomeRail";
import HomeSkeletonRail from "./home/HomeSkeletonRail";
import { asArray, EMPTY_ARRAY } from "../utils";
import { logEmptyData, logError, reportQueryError } from "../utils/debugLogger";

const hasArt = (m) => Boolean(m && (m.posterUrl || m.poster || m.backdropUrl));

export const DiscoveryRail = ({ section, rowIndex = 0 }) => (
  <HomeRail
    rowIndex={rowIndex}
    title={section.title}
    movies={section.movies}
    headerAction={
      section.href ? (
        <Link
          to={section.href}
          state={section.linkState}
          className="discovery-rail__all"
        >
          <span>Show all</span>
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      ) : undefined
    }
    renderItem={(movie, index, detailToken) => (
      <HomeCard
        key={`${section.id}-${movie.id}`}
        movie={movie}
        index={index}
        eager={index < 6}
        detailToken={detailToken}
      />
    )}
  />
);

// Compact banner-style discovery rails for listing pages. Mirrors the
// authentic streaming pattern: Trend / Airing / Latest / Popular rows on
// top of genre + search results so fresh OTT releases are always visible.
const DiscoveryRails = memo(function DiscoveryRails({ limit = 20 } = {}) {
  const trendingQuery = useQuery({
    queryKey: ["trending-this-week"],
    queryFn: () => movieService.getTrendingThisWeek("all"),
    staleTime: 1000 * 60 * 5,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const airingQuery = useQuery({
    queryKey: ["airing-this-week"],
    queryFn: () => movieService.getAiringThisWeek("all"),
    staleTime: 1000 * 60 * 5,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const top10Query = useQuery({
    queryKey: ["top10"],
    queryFn: () => movieService.getTop10("all"),
    staleTime: 1000 * 60 * 5,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => movieService.getCategories("all"),
    staleTime: 1000 * 60 * 5,
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (trendingQuery.error) reportQueryError("DiscoveryRails", ["trending-this-week"], trendingQuery.error, {});
    if (airingQuery.error) reportQueryError("DiscoveryRails", ["airing-this-week"], airingQuery.error, {});
    if (top10Query.error) reportQueryError("DiscoveryRails", ["top10"], top10Query.error, {});
    if (categoriesQuery.error) reportQueryError("DiscoveryRails", ["categories"], categoriesQuery.error, {});
  }, [trendingQuery.error, airingQuery.error, top10Query.error, categoriesQuery.error]);

  const latestReleases = useMemo(() => {
    try {
      // Collect every catalog movie, keeping the first occurrence per id.
      const allMovies = new Map();
      for (const cat of asArray(categoriesQuery.data)) {
        for (const m of asArray(cat?.movies)) {
          if (m && m.id && !allMovies.has(m.id)) allMovies.set(m.id, m);
        }
      }
      const pool = Array.from(allMovies.values());

      // Prefer editorial "new/recently added" rails, else infer freshness
      // from releaseDate within the last 90 days.
      const freshRails = asArray(categoriesQuery.data)
        .filter(
          (c) =>
            c &&
            /new|recently|fresh|latest|release/i.test(c.name || "") &&
            !/upcoming/i.test(c.name || ""),
        )
        .flatMap((c) => asArray(c.movies));

      // "Latest Releases" means ALREADY RELEASED — a future premiere is
      // "upcoming", not "latest". Keep titles from the last 90 days only (date-
      // string compare, so today counts and tomorrow does not; the old numeric
      // check let future dates in because the age went negative) and sort
      // newest-first before slicing.
      const pad = (n) => String(n).padStart(2, "0");
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const cutoff = new Date(now);
      cutoff.setDate(now.getDate() - 90);
      const cutoffStr = `${cutoff.getFullYear()}-${pad(cutoff.getMonth() + 1)}-${pad(cutoff.getDate())}`;
      const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
      const inferred = pool
        .filter(
          (m) =>
            isYmd(m.releaseDate) &&
            m.releaseDate <= todayStr &&
            m.releaseDate >= cutoffStr,
        )
        .sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)));

      const merged = new Map();
      const source = freshRails.length >= 8 ? freshRails : inferred;
      for (const m of source) {
        if (m && m.id && !merged.has(m.id)) merged.set(m.id, m);
      }
      return Array.from(merged.values())
        .sort((a, b) =>
          String(b.releaseDate || "").localeCompare(String(a.releaseDate || "")),
        )
        .slice(0, limit);
    } catch (e) {
      logError("DiscoveryRails", "latestReleases memo failed — Latest Releases rail skipped.", e, {});
      return EMPTY_ARRAY;
    }
  }, [categoriesQuery.data, limit]);

  // Deduplicate across sections so one title never appears twice on a page.
  const { sections, loading } = useMemo(() => {
    const seen = new Set();
    const take = (list) => {
      const out = [];
      for (const raw of asArray(list)) {
        const m = hasArt(raw) ? raw : null;
        if (!m) continue;
        const key = m.tmdbId || m.id;
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        out.push(m);
        if (out.length >= limit) break;
      }
      return out;
    };

    const loaded =
      !trendingQuery.isLoading &&
      !airingQuery.isLoading &&
      !top10Query.isLoading &&
      !categoriesQuery.isLoading;

    const sections = [
      { id: "trending", title: "Trending Now", movies: take(trendingQuery.data) },
      { id: "airing", title: "Airing This Week", movies: take(airingQuery.data) },
      { id: "latest", title: "Latest Releases", movies: take(latestReleases) },
      { id: "popular", title: "Popular Right Now", movies: take(top10Query.data) },
    ].filter((s) => s.movies.length > 0);

    return { sections, loading: !loaded };
  }, [
    trendingQuery.data,
    trendingQuery.isLoading,
    airingQuery.data,
    airingQuery.isLoading,
    top10Query.data,
    top10Query.isLoading,
    categoriesQuery.isLoading,
    latestReleases,
    limit,
  ]);

  if (!loading && sections.length === 0) {
    logEmptyData("DiscoveryRails", "All discovery sections are empty (trending/airing/latest/popular all had no art-backed titles). Check TMDB trending + categories responses.", {
      trending: asArray(trendingQuery.data).length,
      airing: asArray(airingQuery.data).length,
      top10: asArray(top10Query.data).length,
    });
    return null;
  }

  return (
    <div className="home-rails-section discovery-rails-inline">
      {loading
        ? [0, 1, 2].map((rail) => (
            <HomeSkeletonRail
              key={rail}
              cards={8}
              label={["Trending Now", "Airing This Week", "Latest Releases"][rail]}
              rowIndex={rail}
            />
          ))
        : sections.map((section, idx) => (
            <ErrorBoundary key={section.id}>
              <DiscoveryRail section={section} rowIndex={idx} />
            </ErrorBoundary>
          ))}
    </div>
  );
});

export default DiscoveryRails;
