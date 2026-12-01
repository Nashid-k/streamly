import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { Dices, RotateCw, X } from "lucide-react";
import { PRESS_SCALE } from "../constants/motion";
import { movieService } from "../api/movieService";
import HomeCard from "../components/home/HomeCard";
import HomeRail from "../components/home/HomeRail";
import HomeSkeletonRail from "../components/home/HomeSkeletonRail";
import MovieCardSkeleton from "../components/MovieCardSkeleton";
import AmbientBackground from "../components/AmbientBackground";
import ErrorBoundary from "../components/ErrorBoundary";
import EmptyState from "../components/EmptyState";
import Button from "../components/Button";
import SEO from "../components/SEO";
import FilterPill from "../components/browse/FilterPill";
import MenuItem from "../components/browse/MenuItem";
import BrowseBanner from "../components/browse/BrowseBanner";
import useDetailView from "../hooks/useDetailView";
import { buildUpcoming, buildAiringRail } from "../utils/releaseCalendar";
import { logEmptyData, reportQueryError } from "../utils/debugLogger";
import { StreamlyLoader } from "../components/StreamlyLoader";

/* Back-navigation memory for the grid. Filters already live in the URL; the
   scroll offset lives here, keyed by `mode + query`, so returning to a filtered
   Browse lands where the viewer left it. A module map avoids storage APIs (no
   quota/privacy exceptions) and resets with the tab. */
const browseScrollMemory = new Map();

/* ── Streamly 2.0 Movies / Series discovery pages ─────────────────────────
   One parameterized layout drives /movies and /series: rotating 2.0 hero,
   frosted glass filter pills (Random, Genre, Year, Sort, Provider, Country),
   a wide .sh/.rail/.cw shelf for upcoming or airing titles, and a .gr HomeCard
   poster grid. Every pill talks to the frozen TMDB /discover query keys. */

const MODE_CONFIG = {
  movies: {
    title: "Movies",
    subtitle: "Discover new movies to watch",
    railLabel: "Upcoming",
    railBadge: () => "Coming Soon",
    railBadgeTone: "accent",
    randomAria: "Play Random Movie",
    mediaType: "movie",
  },
  series: {
    title: "TV Series",
    subtitle: "Discover new TV series to watch",
    railLabel: "New Seasons Airing",
    railBadge: (item) =>
      item?.airingSeasonNumber ? `Season ${item.airingSeasonNumber}` : "Airing",
    railBadgeTone: "live",
    randomAria: "Play Random Show",
    mediaType: "tv",
  },
};

const SORT_OPTIONS = [
  { value: "popular", label: "Popular" },
  { value: "top_rated", label: "Top Rated" },
  { value: "newest", label: "Newest" },
];

const YEAR_START = 1975;

// TMDB /discover returns 20 titles per page; the grid appends the next one when
// the sentinel scrolls into view, and a short page proves nothing is left.
const DISCOVER_PAGE_SIZE = 20;

// ── Random pill — 2.0 glass capsule with dice spin on roll ───────────────
function RandomPill({ ariaLabel, onClick, busy, disabled }) {
  const reduceMotion = useReducedMotion();
  const handlePointerMove = useCallback((e) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }, []);

  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      aria-busy={busy || undefined}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      whileTap={disabled || reduceMotion ? undefined : { scale: PRESS_SCALE.CONTROL }}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      className={`random-btn glass${busy ? " is-rolling cursor-wait" : ""}`}
    >
      {busy ? (
        <StreamlyLoader size={16} label="" />
      ) : (
        <Dices size={16} className="icon" aria-hidden="true" />
      )}
      <span className="label">Random</span>
    </motion.button>
  );
}

// ── Filter bar — header copy + docked copy ───────────────────────────────
function DiscoveryFilters({
  inert,
  random,
  setParam,
  hasSortParam,
  genreParam,
  yearParam,
  sortParam,
  providerParam,
  countryParam,
  genreLabel,
  yearLabel,
  sortLabel,
  providerLabel,
  countryLabel,
  genreOptions,
  providerOptions,
  countryOptions,
  yearOptions,
}) {
  return (
    <div
      className="discover-filters filter-bar"
      inert={inert}
    >
      <RandomPill
        ariaLabel={random.ariaLabel}
        onClick={random.onClick}
        busy={random.busy}
        disabled={random.disabled}
      />
      <FilterPill label={genreLabel} active={Boolean(genreParam)}>
        {({ close }) => (
          <>
            <MenuItem
              key="__all"
              index={0}
              label="All Genres"
              selected={!genreParam}
              onSelect={() => {
                setParam("genre", "");
                close();
              }}
            />
            {genreOptions.map((g, i) => (
              <MenuItem
                key={g.id}
                index={i + 1}
                label={g.name}
                selected={String(g.id) === genreParam}
                onSelect={() => {
                  setParam("genre", String(g.id));
                  close();
                }}
              />
            ))}
          </>
        )}
      </FilterPill>
      <FilterPill label={yearLabel} active={Boolean(yearParam)}>
        {({ close }) => (
          <>
            <MenuItem
              key="__all"
              index={0}
              label="Any Year"
              selected={!yearParam}
              onSelect={() => {
                setParam("year", "");
                close();
              }}
            />
            {yearOptions.map((y, i) => (
              <MenuItem
                key={y}
                index={i + 1}
                label={y}
                selected={y === yearParam}
                onSelect={() => {
                  setParam("year", y);
                  close();
                }}
              />
            ))}
          </>
        )}
      </FilterPill>
      <FilterPill label={sortLabel} active={hasSortParam}>
        {({ close }) => (
          <>
            <MenuItem
              key="__default"
              index={0}
              label="Default"
              selected={!hasSortParam}
              onSelect={() => {
                setParam("sort", "");
                close();
              }}
            />
            {SORT_OPTIONS.map((o, i) => (
              <MenuItem
                key={o.value}
                index={i + 1}
                label={o.label}
                selected={o.value === sortParam}
                onSelect={() => {
                  setParam("sort", o.value);
                  close();
                }}
              />
            ))}
          </>
        )}
      </FilterPill>
      <FilterPill label={providerLabel} active={Boolean(providerParam)}>
        {({ close }) => (
          <>
            <MenuItem
              key="__any"
              index={0}
              label="Any Provider"
              selected={!providerParam}
              onSelect={() => {
                setParam("provider", "");
                close();
              }}
            />
            {providerOptions.map((p, i) => (
              <MenuItem
                key={p.id}
                index={i + 1}
                label={p.name}
                selected={String(p.id) === providerParam}
                icon={
                  p.logoUrl ? (
                    <img
                      src={p.logoUrl}
                      alt=""
                      className="w-4 h-4 rounded object-contain bg-white/10"
                      loading="lazy"
                    />
                  ) : null
                }
                onSelect={() => {
                  setParam("provider", String(p.id));
                  close();
                }}
              />
            ))}
          </>
        )}
      </FilterPill>
      <FilterPill label={countryLabel} active={Boolean(countryParam)}>
        {({ close }) => (
          <>
            <MenuItem
              key="__any"
              index={0}
              label="Any Country"
              selected={!countryParam}
              onSelect={() => {
                setParam("country", "");
                close();
              }}
            />
            {countryOptions.map((r, i) => (
              <MenuItem
                key={r.code}
                index={i + 1}
                label={r.name}
                selected={String(r.code) === countryParam}
                onSelect={() => {
                  setParam("country", String(r.code));
                  close();
                }}
              />
            ))}
          </>
        )}
      </FilterPill>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────
export default function DiscoveryPage({ mode = "movies" }) {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.movies;
  const isSeries = cfg.mediaType === "tv";
  const [searchParams, setSearchParams] = useSearchParams();
  const { openDetails, modalHost } = useDetailView();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [mode]);

  /* ── Pinned filters (.pinned-filters) ──────────────────────────────────
     Once the header's filter row scrolls above the viewport, a docked glass
     capsule appears cleanly above the bottom nav pill (`#tb`), while the
     header copy turns `inert` so keyboard order stays single-track. */
  const filterSlotRef = useRef(null);
  const [filtersDock, setFiltersDock] = useState(false);

  useEffect(() => {
    const slot = filterSlotRef.current;
    if (!slot || typeof IntersectionObserver === "undefined") return undefined;
    const desktop =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(min-width: 1024px)")
        : null;
    let scrolledPast = false;
    const apply = () => {
      const stuck = scrolledPast && (!desktop || desktop.matches);
      setFiltersDock((prev) => (prev === stuck ? prev : stuck));
    };
    const observer = new IntersectionObserver(([entry]) => {
      scrolledPast =
        !entry.isIntersecting && entry.boundingClientRect.bottom < 0;
      apply();
    });
    observer.observe(slot);
    desktop?.addEventListener?.("change", apply);
    return () => {
      observer.disconnect();
      desktop?.removeEventListener?.("change", apply);
    };
  }, []);

  const genreParam = searchParams.get("genre") || null;
  const yearParam = searchParams.get("year") || null;
  const sortParam = searchParams.get("sort") || "popular";
  const providerParam = searchParams.get("provider") || null;
  const countryParam = searchParams.get("country") || null;
  const languageParam = searchParams.get("language") || null;

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value == null || value === "") next.delete(key);
    else next.set(key, String(value));
    setSearchParams(next);
  };

  // ── Pull-down option lists (genres / providers / countries) ─────────────
  const genresQuery = useQuery({
    queryKey: ["discover-genres", cfg.mediaType],
    queryFn: () => movieService.getGenres(cfg.mediaType),
    staleTime: 1000 * 60 * 60,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const providersQuery = useQuery({
    queryKey: ["discover-providers", cfg.mediaType],
    queryFn: () => movieService.getWatchProviders(cfg.mediaType),
    staleTime: 1000 * 60 * 60,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const regionsQuery = useQuery({
    queryKey: ["discover-regions"],
    queryFn: () => movieService.getRegions(),
    staleTime: 1000 * 60 * 60 * 24,
    retry: false,
    refetchOnWindowFocus: false,
  });

  // ── The browse grid — refetches whenever any pill changes ──────────────
  const gridQuery = useInfiniteQuery({
    queryKey: [
      "discover",
      cfg.mediaType,
      genreParam,
      yearParam,
      sortParam,
      providerParam,
      languageParam,
      countryParam,
    ],
    queryFn: ({ pageParam = 1 }) =>
      movieService.getDiscover({
        mediaType: cfg.mediaType,
        genreId: genreParam,
        year: yearParam,
        sortBy: sortParam,
        providerId: providerParam,
        languageParam,
        languageId: languageParam,
        country: countryParam,
        page: pageParam,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) =>
      (lastPage?.length || 0) >= DISCOVER_PAGE_SIZE ? allPages.length + 1 : undefined,
    staleTime: 1000 * 60 * 5,
    retry: false,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });

  // ── Top editorial rail — movies: upcoming; series: new seasons airing ───
  const loadUpcomingFilmSlate = async () => {
    const settled = await Promise.allSettled([
      movieService.getUpcomingMovies(),
      movieService.getFutureMovies(),
      movieService.getRegionalUpcoming(365),
    ]);
    if (settled.every((r) => r.status === "rejected")) throw settled[0].reason;
    return settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  };

  const railQuery = useQuery({
    queryKey: ["discover-rail", cfg.mediaType],
    queryFn: () =>
      isSeries
        ? Promise.allSettled([
            movieService.getAiringRail(30),
            movieService.getRegionalAiring(20),
          ]).then((settled) => {
            if (settled.every((r) => r.status === "rejected")) throw settled[0].reason;
            return settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
          })
        : loadUpcomingFilmSlate(),
    staleTime: 1000 * 60 * 10,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const railItems = useMemo(() => {
    const data = railQuery.data || [];
    return isSeries ? buildAiringRail(data, 120) : buildUpcoming(data, 365);
  }, [railQuery.data, isSeries]);

  const gridItems = useMemo(() => {
    const flat = (gridQuery.data?.pages || []).flat();
    const seen = new Set();
    return flat.filter((item) => {
      if (!item || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [gridQuery.data]);

  // ── Banner pool — keeps initial hero mounted so empty filters don't collapse scroll ──
  const lastHeroPoolRef = useRef({ mode, items: [] });
  if (lastHeroPoolRef.current.mode !== mode) {
    lastHeroPoolRef.current = { mode, items: [] };
  }
  const freshBannerPool = useMemo(
    () => gridItems.filter((m) => m && m.backdropUrl).slice(0, 6),
    [gridItems],
  );
  if (freshBannerPool.length > 0 && lastHeroPoolRef.current.items.length === 0) {
    lastHeroPoolRef.current = { mode, items: freshBannerPool };
  }
  const bannerPool =
    freshBannerPool.length > 0 ? freshBannerPool : lastHeroPoolRef.current.items;

  // ── Random draws only from the CURRENT filter's settled results ───────
  const randomPool = gridQuery.isPlaceholderData ? [] : gridItems;

  // ── Scroll-triggered pagination ───────────────────────────────────────
  const loadMoreRef = useRef(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = gridQuery;

  const mountScrollKeyRef = useRef(`${mode}:${searchParams.toString()}`);
  const restoredScrollRef = useRef(false);

  useEffect(() => {
    if (restoredScrollRef.current || gridItems.length === 0) return;
    restoredScrollRef.current = true;
    const y = browseScrollMemory.get(mountScrollKeyRef.current) || 0;
    if (y > 40) requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "auto" }));
  }, [gridItems.length]);

  useEffect(() => {
    const key = mountScrollKeyRef.current;
    let ticking = false;
    const save = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          browseScrollMemory.set(key, window.scrollY);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      browseScrollMemory.set(key, window.scrollY);
      window.removeEventListener("scroll", save);
    };
  }, []);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "900px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, gridItems.length]);

  // ── Diagnostics — no silent failures (debugLogger protocol) ─────────────
  const gridKey = [
    "discover",
    cfg.mediaType,
    genreParam,
    yearParam,
    sortParam,
    providerParam,
    languageParam,
    countryParam,
  ];
  useEffect(() => {
    if (gridQuery.error) reportQueryError("DiscoveryPage", gridKey, gridQuery.error, { mode });
    if (railQuery.error) reportQueryError("DiscoveryPage", ["discover-rail", cfg.mediaType], railQuery.error, { mode });
    if (genresQuery.error) reportQueryError("DiscoveryPage", ["discover-genres", cfg.mediaType], genresQuery.error, { mode });
    if (providersQuery.error) reportQueryError("DiscoveryPage", ["discover-providers", cfg.mediaType], providersQuery.error, { mode });
    if (regionsQuery.error) reportQueryError("DiscoveryPage", ["discover-regions"], regionsQuery.error, { mode });
  }, [gridQuery.error, railQuery.error, genresQuery.error, providersQuery.error, regionsQuery.error, mode, cfg.mediaType]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (gridQuery.isLoading || gridQuery.error) return;
    if (gridItems.length === 0) {
      logEmptyData("DiscoveryPage", `Discovery grid returned 0 titles: mode=${mode}, genre=${genreParam}, year=${yearParam}, sort=${sortParam}, provider=${providerParam}, country=${countryParam}, language=${languageParam}.`, {
        mode,
        genreParam,
        yearParam,
        sortParam,
        providerParam,
        languageParam,
        countryParam,
      });
    }
  }, [
    gridQuery.isLoading,
    gridQuery.error,
    gridItems.length,
    mode,
    genreParam,
    yearParam,
    sortParam,
    providerParam,
    languageParam,
    countryParam,
  ]);

  // ── Option lookups for pill labels & menu rendering ─────────────────────
  const LANGUAGE_OPTIONS = useMemo(
    () => [
      { id: "en", name: "English" },
      { id: "hi", name: "Hindi" },
      { id: "ta", name: "Tamil" },
      { id: "ml", name: "Malayalam" },
      { id: "te", name: "Telugu" },
      { id: "kn", name: "Kannada" },
      { id: "ko", name: "Korean" },
      { id: "ja", name: "Japanese" },
    ],
    [],
  );

  const yearOptions = useMemo(() => {
    const thisYear = new Date().getFullYear();
    const list = [];
    for (let y = thisYear; y >= YEAR_START; y--) list.push(String(y));
    return list;
  }, []);

  const genreById = useMemo(
    () => new Map((genresQuery.data || []).map((g) => [String(g.id), g.name])),
    [genresQuery.data],
  );
  const providerById = useMemo(
    () => new Map((providersQuery.data || []).map((p) => [String(p.id), p.name])),
    [providersQuery.data],
  );
  const countryByCode = useMemo(
    () => new Map((regionsQuery.data || []).map((r) => [String(r.code), r.name])),
    [regionsQuery.data],
  );

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sortParam)?.label || "Popular";
  const genreLabel = genreParam && genreById.get(genreParam) ? genreById.get(genreParam) : "Genre";
  const yearLabel = yearParam || "Year";
  const providerLabel =
    providerParam && providerById.get(providerParam) ? providerById.get(providerParam) : "Provider";
  const countryLabel =
    countryParam && countryByCode.get(countryParam) ? countryByCode.get(countryParam) : "Country";
  const languageLabel = languageParam
    ? LANGUAGE_OPTIONS.find((l) => l.id === languageParam)?.name || "Language"
    : "Language";

  const activeChips = useMemo(() => {
    const chips = [];
    if (genreParam) chips.push({ key: "genre", label: genreLabel });
    if (yearParam) chips.push({ key: "year", label: yearLabel });
    if (providerParam) chips.push({ key: "provider", label: providerLabel });
    if (countryParam) chips.push({ key: "country", label: countryLabel });
    if (languageParam) chips.push({ key: "language", label: languageLabel });
    if (sortParam && sortParam !== "popular") {
      chips.push({ key: "sort", label: sortLabel });
    }
    return chips;
  }, [
    genreParam,
    yearParam,
    providerParam,
    countryParam,
    languageParam,
    sortParam,
    genreLabel,
    yearLabel,
    providerLabel,
    countryLabel,
    languageLabel,
    sortLabel,
  ]);

  const clearAllFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  // ── Random: open a random title from the current grid ──────────────────
  const [randomPicking, setRandomPicking] = useState(false);
  const randomTimerRef = useRef(null);
  useEffect(() => () => clearTimeout(randomTimerRef.current), []);

  const handleRandom = () => {
    if (randomPicking || randomPool.length === 0) return;
    setRandomPicking(true);
    randomTimerRef.current = setTimeout(() => {
      const pick = randomPool[Math.floor(Math.random() * randomPool.length)];
      setRandomPicking(false);
      openDetails(pick, { forceModal: true });
    }, 620);
  };

  const gridLoading = gridQuery.isLoading;
  const gridSettled = !gridQuery.isFetching && !gridQuery.isPlaceholderData;
  const gridError = gridQuery.error
    ? "Streamly couldn't reach the catalog right now. Try again, or come back in a moment."
    : null;
  const railEmpty = !railQuery.isLoading && !railQuery.error && railItems.length === 0;

  const ambientSrc =
    bannerPool[0]?.backdropUrl ||
    gridItems[0]?.backdropUrl ||
    gridItems[0]?.posterUrl ||
    railItems[0]?.backdropUrl ||
    null;

  const filterBarProps = {
    setParam,
    hasSortParam: Boolean(searchParams.get("sort")),
    genreParam,
    yearParam,
    sortParam,
    providerParam,
    countryParam,
    genreLabel,
    yearLabel,
    sortLabel,
    providerLabel,
    countryLabel,
    genreOptions: genresQuery.data || [],
    providerOptions: providersQuery.data || [],
    countryOptions: regionsQuery.data || [],
    yearOptions,
    random: {
      ariaLabel: cfg.randomAria,
      onClick: handleRandom,
      busy: randomPicking,
      disabled: randomPool.length === 0,
    },
  };

  const gridHeading =
    sortParam === "top_rated" ? "Top Rated" : sortParam === "newest" ? "Newest" : "Popular";
  const showHero = gridLoading || bannerPool.length > 0;

  return (
    <div style={{ position: "relative" }}>
      <SEO
        title={cfg.title}
        description={`Browse and filter ${cfg.title.toLowerCase()} by genre, year, provider and country on Streamly.`}
      />
      <AmbientBackground src={ambientSrc} fallback />

      <div className={`discovery-page${showHero ? " main-content--has-hero" : ""} relative z-10`}>
        {/* ── Rotating 2.0 Hero Banner — identical shell to Home ────────── */}
        <ErrorBoundary>
          <BrowseBanner
            pool={bannerPool}
            loading={gridLoading}
            mediaType={cfg.mediaType}
            scene={mode}
          />
        </ErrorBoundary>

        {/* ── 2.0 Discover Header + Glass Filter Bar ───────────────────── */}
        <section className={`discover${showHero ? "" : " discover--standalone"}`} data-discover>
          <div className="discover-head">
            <div className="discover-heading">
              <h1 className="discover-title ph">{cfg.title}</h1>
              <p className="discover-subtitle pp">{cfg.subtitle}</p>
            </div>
            <div ref={filterSlotRef} className="discover-filter-slot">
              <DiscoveryFilters {...filterBarProps} inert={filtersDock || undefined} />
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="dp-active-chips" role="group" aria-label="Active filters">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="dp-chip glass"
                  onClick={() => setParam(chip.key, "")}
                  aria-label={`Remove ${chip.label} filter`}
                >
                  <span>{chip.label}</span>
                  <X size={12} className="dp-chip__x" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                className="dp-chip dp-chip--clear"
                onClick={clearAllFilters}
              >
                Clear all
              </button>
            </div>
          )}
        </section>

        {/* ── Canonical 2.0 Rails & Poster Grid ────────────────────────── */}
        <section className="home-rails-section discovery-rails-section" aria-label={`${cfg.title} catalog`}>
          {(railQuery.isLoading || railItems.length > 0) && (
            railQuery.isLoading ? (
              <HomeSkeletonRail
                cards={6}
                label={cfg.railLabel}
                scene={mode}
                rowIndex={0}
                wide
              />
            ) : (
              <HomeRail
                rowIndex={0}
                title={cfg.railLabel}
                movies={railItems.slice(0, 20)}
                className="home-rails-lead"
                renderItem={(item, index, detailToken) => (
                  <HomeCard
                    key={item.id}
                    movie={item}
                    index={index}
                    eager={index < 6}
                    detailToken={detailToken}
                    wide
                    wideTag={cfg.railBadge(item)}
                    progressLabel={
                      item.relLabel ||
                      item.formattedRelease ||
                      item.releaseDay ||
                      item.releaseDate ||
                      undefined
                    }
                  />
                )}
              />
            )
          )}

          {/* ── Poster Grid (.gr with HomeCard 3D tilt + A->B->C morph) ── */}
          <div className="sh in discovery-grid-section" data-sk-scene={mode}>
            <div className="sh-head">
              <h2>{gridHeading}</h2>
            </div>
            <ErrorBoundary>
              {gridLoading ? (
                <div className="gr discovery-gr" data-sk-scene={mode} aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => (
                    <MovieCardSkeleton key={i} showInfo index={i} />
                  ))}
                </div>
              ) : gridError ? (
                <EmptyState
                  icon="error"
                  title="Couldn't load titles"
                  description={gridError}
                  actions={
                    <Button
                      variant="secondary"
                      pill
                      icon={RotateCw}
                      onClick={() => gridQuery.refetch()}
                    >
                      Try Again
                    </Button>
                  }
                />
              ) : gridItems.length === 0 ? (
                <EmptyState
                  icon="film"
                  title="No titles found"
                  description={
                    activeChips.length > 0
                      ? "No title matches every filter at once. Remove one to widen the search."
                      : "Nothing in this corner of the catalog yet — try a genre below."
                  }
                  actions={
                    <div className="browse-empty-actions">
                      {activeChips.length > 0 && (
                        <Button
                          variant="secondary"
                          pill
                          icon={RotateCw}
                          onClick={clearAllFilters}
                        >
                          Clear all filters
                        </Button>
                      )}
                      {(genresQuery.data || []).slice(0, 6).length > 0 && (
                        <div className="browse-suggestions">
                          <span className="browse-suggestions__label">Try a genre</span>
                          {(genresQuery.data || []).slice(0, 6).map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              className="browse-chip glass"
                              onClick={() => setParam("genre", g.id)}
                            >
                              {g.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  }
                />
              ) : (
                <>
                  <div className="gr discovery-gr">
                    {gridItems.map((movie, index) => (
                      <HomeCard
                        key={movie.id}
                        movie={movie}
                        index={index % 20}
                        eager={index < 12}
                        detailToken={`discover:${cfg.mediaType}:${index}:${movie.id}`}
                      />
                    ))}
                  </div>
                  <div ref={loadMoreRef} className="discover-loadmore" aria-live="polite">
                    {isFetchingNextPage ? (
                      <span className="loading-dots" role="status" aria-label="Loading more titles">
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : hasNextPage || !gridSettled ? null : (
                      <span className="discover-loadmore__end">You have reached the end</span>
                    )}
                  </div>
                </>
              )}
            </ErrorBoundary>
            {railEmpty && !gridLoading && !gridError && gridItems.length > 0 && (
              <EmptyState
                icon={isSeries ? "tv" : "film"}
                title={isSeries ? "No new seasons airing right now." : "No upcoming releases right now."}
                compact
              />
            )}
          </div>
        </section>

        {/* Docked filter bar portaled to <body> above #tb */}
        {filtersDock &&
          createPortal(
            <div className="pinned-filters discover-filters-dock is-stuck" role="group" aria-label="Filters">
              <DiscoveryFilters {...filterBarProps} />
            </div>,
            document.body,
          )}

        {modalHost}
      </div>
    </div>
  );
}
