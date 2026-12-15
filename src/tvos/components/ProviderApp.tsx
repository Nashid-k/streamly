import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tmdbBackdropSrcSet, tmdbPosterSrcSet } from '../../utils/artwork';
import { logError } from '../../utils/debugLogger';
import { useFocusable } from '../focus/FocusManager';
import {
  buildCatalogRail,
  buildProviderRailBlueprints,
  fetchCatalogRailPage,
  type CatalogRail,
  type ProviderRailBlueprint,
} from '../services/tmdb';
import type {
  AppDefinition,
  MediaPlaybackItem,
  TmdbMediaItem,
  TopShelfHeroItem,
} from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';
import { TvSkeletonHero, TvSkeletonPosterRail } from './TvSkeleton';

interface ProviderAppProps {
  app: AppDefinition;
  initialTab?: 'home' | 'movies' | 'tv';
  /** When set, the page shows general discovery rails (not provider-specific). */
  catalogMode?: 'provider' | 'discover' | 'movies' | 'series';
  onTabChange?: (tab: 'home' | 'movies' | 'tv') => void;
  onPlayMedia: (item: MediaPlaybackItem) => void;
  onMoreInfo: (item: TopShelfHeroItem) => void;
  onOpenSearch: () => void;
  onClose: () => void;
}

const PROVIDER_TABS = [
  { id: 'home', label: 'Home' },
  { id: 'movies', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
] as const;

const RAILS_INITIAL = 3;
const RAILS_STEP = 3;

function blueprintForMode(
  mode: 'provider' | 'discover' | 'movies' | 'series',
  app: AppDefinition,
  tab: 'home' | 'movies' | 'tv',
): ProviderRailBlueprint[] {
  if (mode === 'provider' && app.tmdbProviderId) {
    const all = buildProviderRailBlueprints(app.tmdbProviderId, app.name);
    if (tab === 'movies') return all.filter((b) => b.query.kind === 'discover' && b.query.mediaType === 'movie');
    if (tab === 'tv') return all.filter((b) => b.query.kind === 'discover' && b.query.mediaType === 'tv');
    return all;
  }

  // General discovery (no provider filter) — authentic TMDB rails.
  const year = new Date().getFullYear();
  const general: ProviderRailBlueprint[] = [
    { id: 'd-top10-movies', title: 'Top 10 Movies Today', subtitle: 'The most-watched movies right now', query: { kind: 'trending', mediaType: 'movie', timeWindow: 'day' }, ranked: true, limit: 10 },
    { id: 'd-top10-tv', title: 'Top 10 Series Today', subtitle: 'Series everyone is watching right now', query: { kind: 'trending', mediaType: 'tv', timeWindow: 'day' }, ranked: true, limit: 10 },
    { id: 'd-trending-all', title: 'Trending Now', subtitle: 'What everyone is watching this week', query: { kind: 'trending', mediaType: 'all', timeWindow: 'week' } },
    { id: 'd-trending-movies', title: 'Trending Movies', subtitle: 'Popular movies right now', query: { kind: 'trending', mediaType: 'movie', timeWindow: 'week' } },
    { id: 'd-trending-tv', title: 'Trending Series', subtitle: 'Series people are talking about', query: { kind: 'trending', mediaType: 'tv', timeWindow: 'week' } },
    { id: 'd-top-movies', title: 'Top Rated Movies', subtitle: 'All-time audience favorites', query: { kind: 'top_rated', mediaType: 'movie' } },
    { id: 'd-top-tv', title: 'Top Rated Series', subtitle: 'Critically acclaimed series', query: { kind: 'top_rated', mediaType: 'tv' } },
    { id: 'd-new-movies', title: 'New Movies', subtitle: `Fresh releases from ${year - 1}–${year}`, query: { kind: 'discover', mediaType: 'movie', sortBy: 'primary_release_date.desc', fromYear: year - 1, voteCountGte: 20 } },
    { id: 'd-new-tv', title: 'New Series', subtitle: 'Recently released series', query: { kind: 'discover', mediaType: 'tv', sortBy: 'first_air_date.desc', fromYear: year - 1, voteCountGte: 20 } },
    { id: 'd-action', title: 'Action & Adventure Movies', subtitle: 'Big thrills and high stakes', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 28 } },
    { id: 'd-comedy', title: 'Comedy Movies', subtitle: 'Laugh-out-loud picks', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 35 } },
    { id: 'd-horror', title: 'Horror Movies', subtitle: 'For when you want a scare', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 27 } },
    { id: 'd-scifi', title: 'Sci-Fi Movies', subtitle: 'Futures, frontiers, and big ideas', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 878 } },
    { id: 'd-romance', title: 'Romance Movies', subtitle: 'Love stories worth watching', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 10749 } },
    { id: 'd-animation', title: 'Animation Movies', subtitle: 'Animated favorites for every age', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 16 } },
    { id: 'd-drama-tv', title: 'Drama Series', subtitle: 'Stories that stay with you', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 18 } },
    { id: 'd-crime-tv', title: 'Crime Series', subtitle: 'Mysteries, investigations, and twists', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 80 } },
    { id: 'd-scifi-tv', title: 'Sci-Fi & Fantasy Series', subtitle: 'Other worlds and epic sagas', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 10765 } },
    { id: 'd-comedy-tv', title: 'Comedy Series', subtitle: 'Easy watches and sharp laughs', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 35 } },
    { id: 'd-doc', title: 'Documentaries', subtitle: 'Real stories, real impact', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 99 } },
    { id: 'd-family', title: 'Family Movies', subtitle: 'Something for everyone', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 10751 } },
    { id: 'd-thriller', title: 'Thriller Movies', subtitle: 'Edge-of-your-seat suspense', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 53 } },
  ];

  // Movies / series modes keep only rails for that media type. The mixed
  // "Trending Now" rail belongs in both views, so it is not filtered out.
  const isMovies = mode === 'movies' || tab === 'movies';
  const isSeries = mode === 'series' || tab === 'tv';
  if (isMovies || isSeries) {
    const wanted = isMovies ? 'movie' : 'tv';
    return general.filter(
      (b) => b.query.mediaType === wanted || (b.query.kind === 'trending' && b.query.mediaType === 'all'),
    );
  }
  return general;
}

export const ProviderApp: React.FC<ProviderAppProps> = ({
  app,
  initialTab = 'home',
  catalogMode = 'provider',
  onTabChange,
  onPlayMedia,
  onMoreInfo,
  onOpenSearch,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'home' | 'movies' | 'tv'>(initialTab);
  const [rails, setRails] = useState<CatalogRail[]>([]);
  const [blueprints, setBlueprints] = useState<ProviderRailBlueprint[]>([]);
  const [visibleCount, setVisibleCount] = useState(RAILS_INITIAL);
  const [loadingInitial, setLoadingInitial] = useState(true);
  // Bumped by the empty-state retry button so a failed catalogue can be refetched.
  const [reloadKey, setReloadKey] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRailIds = useRef<Set<string>>(new Set());
  const railsRef = useRef<CatalogRail[]>(rails);
  railsRef.current = rails;
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [app.id, activeTab, reloadKey]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Rebuild blueprints when app/tab/mode changes.
  useEffect(() => {
    const bp = blueprintForMode(catalogMode, app, activeTab);
    setBlueprints(bp);
    setRails([]);
    setVisibleCount(RAILS_INITIAL);
    setLoadingInitial(true);
  }, [app.id, app.tmdbProviderId, app.name, activeTab, catalogMode, reloadKey]);

  // Load visible blueprints progressively.
  useEffect(() => {
    let cancelled = false;
    const toLoad = blueprints.slice(0, visibleCount).filter((bp) => !rails.some((r) => r.id === bp.id));
    if (toLoad.length === 0) {
      if (blueprints.length > 0 || !loadingInitial) setLoadingInitial(false);
      return undefined;
    }

    (async () => {
      // Load in small batches to feel responsive without flooding network/DOM.
      const batchSize = 2;
      for (let i = 0; i < toLoad.length; i += batchSize) {
        if (i > 0 && !cancelled) {
          await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        }
        const batch = toLoad.slice(i, i + batchSize);
        const results = await Promise.all(batch.map((bp) => buildCatalogRail(bp.id, bp.title, bp.query, bp.subtitle, { ranked: bp.ranked, limit: bp.limit })));
        if (cancelled) return;
        const ready = results.filter((r): r is CatalogRail => r !== null);
        if (ready.length > 0) {
          setRails((prev) => {
            const byId = new Map(prev.map((r) => [r.id, r]));
            for (const r of ready) byId.set(r.id, r);
            // Preserve blueprint order.
            const ordered: CatalogRail[] = [];
            for (const bp of blueprints) {
              const found = byId.get(bp.id);
              if (found) ordered.push(found);
            }
            // also keep any already-loaded rails not in blueprints (shouldn't happen)
            for (const r of prev) if (!ordered.some((o) => o.id === r.id)) ordered.push(r);
            return ordered;
          });
        }
        if (i === 0) setLoadingInitial(false);
      }
      if (!cancelled) setLoadingInitial(false);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprints, visibleCount]);

  // Vertical infinite scroll: reveal more rail blueprints when near bottom.
  useEffect(() => {
    if (loadingInitial || rails.length === 0) return undefined;
    const root = scrollContainerRef.current;
    const target = loadMoreRef.current;
    if (!root || !target) return undefined;
    if (visibleCount >= blueprints.length) return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((c) => Math.min(c + RAILS_STEP, blueprints.length));
        }
      },
      { root, rootMargin: '300px 0px' },
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, [blueprints.length, visibleCount, loadingInitial, rails.length]);

  const hero = useMemo(() => {
    for (const rail of rails) {
      const candidate = rail.items.find((i) => i.backdropUrl);
      if (candidate) return candidate;
    }
    return null;
  }, [rails]);

  const playTmdbItem = useCallback(
    (item: TmdbMediaItem) => {
      onPlayMedia({
        id: `${app.id}-${item.mediaType}-${item.id}`,
        tmdbId: item.id,
        mediaType: item.mediaType,
        title: item.title,
        subtitle: `${app.name} • ${item.releaseYear || '4K HDR'} • ★ ${item.voteAverage.toFixed(1)}`,
        kind: 'video',
        durationSec: 3240,
        gradient: app.brandGradient ?? 'linear-gradient(125deg, #091720, #143747)',
        backdropUrl: item.backdropUrl,
        badge: `${app.name} • 4K Dolby Vision`,
        audioFormat: 'Dolby Atmos',
        hasCaptions: true,
      });
    },
    [app, onPlayMedia],
  );

  const openMoreInfoForTmdb = useCallback(
    (item: TmdbMediaItem) => {
      onMoreInfo({
        id: `${app.id}-${item.mediaType}-${item.id}`,
        tmdbId: item.id,
        mediaType: item.mediaType,
        title: item.title,
        subtitle: item.overview || `Now streaming on ${app.name}.`,
        badge: app.name,
        category: item.mediaType === 'tv' ? 'Series' : 'Movie',
        rating: `★ ${item.voteAverage.toFixed(1)}${item.releaseYear ? `  •  ${item.releaseYear}` : ''}  •  4K HDR`,
        gradient: app.brandGradient ?? 'linear-gradient(120deg, #101826, #1f334d)',
        accentColor: app.brandColor ?? '#0a84ff',
        backdropUrl: item.backdropUrl,
        posterUrl: item.posterUrl,
      });
    },
    [app, onMoreInfo],
  );

  const handleSelectTab = (nextTab: 'home' | 'movies' | 'tv') => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    onTabChange?.(nextTab);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadMoreForRail = useCallback(async (railId: string): Promise<boolean> => {
    const rail = railsRef.current.find((r) => r.id === railId);
    if (!rail || !rail.hasMore) return false;
    if (loadingMoreRailIds.current.has(railId)) return false;
    loadingMoreRailIds.current.add(railId);
    try {
      const next = await fetchCatalogRailPage(rail.query, rail.page + 1);
      setRails((prev) =>
        prev.map((r) => {
          if (r.id !== railId) return r;
          const seen = new Set(r.items.map((i) => `${i.mediaType}:${i.id}`));
          const merged = r.items.slice();
          for (const it of next.items) {
            const k = `${it.mediaType}:${it.id}`;
            if (seen.has(k)) continue;
            seen.add(k);
            merged.push(it);
          }
          return { ...r, items: merged, page: next.page, hasMore: next.hasMore };
        }),
      );
      return true;
    } catch (error) {
      // Keep the rail playable with what it already has; just stop the
      // pagination spinner from lying about progress.
      logError('ProviderApp', `Could not load more items for rail ${rail.id}.`, error, {
        railId: rail.id,
        page: rail.page + 1,
      });
      return false;
    } finally {
      loadingMoreRailIds.current.delete(railId);
    }
  }, []);

  const pageTitle = catalogMode === 'provider' ? app.name : (catalogMode === 'movies' ? 'Movies' : catalogMode === 'series' ? 'TV Shows' : 'Discover');

  return (
    <div
      ref={scrollContainerRef}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 40,
        background: app.brandGradient ?? 'linear-gradient(160deg, #0b141c 0%, #060709 100%)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}
      className="no-scrollbar tvos-provider-scroll"
    >
      {/* Floating Top Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal) 22px',
          background:
            'linear-gradient(180deg, rgba(6, 8, 12, 0.72) 0%, rgba(6, 8, 12, 0.28) 68%, transparent 100%)',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
          alignItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <div style={{ justifySelf: 'start', pointerEvents: 'auto' }}>
          <ProviderTopPill id="prov-back-home" nextRight="prov-tab-home" onActivate={onClose}>
            <SystemSymbol name="chevronLeft" size={20} />
            <span>Back</span>
          </ProviderTopPill>
        </div>

        <nav
          aria-label={`${pageTitle} Navigation`}
          className="liquid-glass-surface tvos-provider-tabs"
          style={{
            justifySelf: 'center',
            pointerEvents: 'auto',
            borderRadius: '999px',
            padding: '6px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          {PROVIDER_TABS.map((t, idx) => (
            <ProviderCenterTab
              key={t.id}
              id={`prov-tab-${t.id}`}
              label={t.label}
              selected={activeTab === t.id}
              nextLeft={idx === 0 ? 'prov-back-home' : `prov-tab-${PROVIDER_TABS[idx - 1].id}`}
              nextRight={
                idx === PROVIDER_TABS.length - 1
                  ? 'prov-search'
                  : `prov-tab-${PROVIDER_TABS[idx + 1].id}`
              }
              onActivate={() => handleSelectTab(t.id)}
            />
          ))}
        </nav>

        <div style={{ justifySelf: 'end', pointerEvents: 'auto' }}>
          <ProviderSearchCircle id="prov-search" nextLeft="prov-tab-tv" onActivate={onOpenSearch} />
        </div>
      </header>

      <div
        style={{
          padding: '8px var(--tvos-safe-horizontal) max(32px, env(safe-area-inset-bottom))',
          display: 'flex',
          flexDirection: 'column',
          gap: 'clamp(24px, 4vw, 42px)',
        }}
        className="tvos-provider-content"
      >
        <h1
          style={{
            position: 'absolute',
            width: '1px',
            height: '1px',
            overflow: 'hidden',
            clip: 'rect(0 0 0 0)',
            whiteSpace: 'nowrap',
          }}
        >
          {pageTitle}
        </h1>
        {loadingInitial && !hero && (
          <TvSkeletonHero variant="provider" label={`Loading ${pageTitle} catalog`} />
        )}

        {hero && (
          <div
            role="region"
            aria-label={`Featured: ${hero.title}`}
            style={{
              position: 'relative',
              minHeight: '460px',
              borderRadius: '30px',
              background: '#0d1117',
              padding: '48px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              overflow: 'hidden',
              boxShadow: '0 28px 70px rgba(0,0,0,0.52)',
            }}
          >
            {hero.backdropUrl && !heroImgFailed && (
              <img
                src={hero.backdropUrl}
                srcSet={tmdbBackdropSrcSet(hero.backdropUrl)}
                sizes="100vw"
                alt={hero.title}
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'center 22%',
                  opacity: 0.86,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(90deg, rgba(8,10,14,0.92) 0%, rgba(8,10,14,0.52) 52%, rgba(8,10,14,0.14) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, transparent 58%, rgba(6,8,12,0.72) 100%)',
              }}
            />
            <div style={{ position: 'relative', zIndex: 2 }}>
              <div
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  opacity: 0.88,
                  marginBottom: '8px',
                }}
              >
                {pageTitle} • Featured {hero.mediaType === 'tv' ? 'Series' : 'Film'}
                {hero.releaseYear ? ` • ${hero.releaseYear}` : ''} • ★ {hero.voteAverage.toFixed(1)}
              </div>
              <h2
                style={{
                  fontFamily: 'var(--tvos-font-display)',
                  fontSize: 'var(--tvos-text-title)',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  marginBottom: '12px',
                }}
              >
                {hero.title}
              </h2>
              <p
                style={{
                  fontSize: '19px',
                  color: 'rgba(255,255,255,0.86)',
                  maxWidth: '720px',
                  marginBottom: '26px',
                  lineHeight: 1.45,
                }}
              >
                {hero.overview || `Now streaming on ${app.name}.`}
              </p>
              <div style={{ display: 'flex', gap: '14px' }}>
                <ProviderHeroPill
                  id="prov-hero-play"
                  nextUp="prov-tab-home"
                  nextRight="prov-hero-details"
                  onActivate={() => playTmdbItem(hero)}
                >
                  <SystemSymbol name="play" size={18} />
                  <span>Watch / Trailer</span>
                </ProviderHeroPill>
                <ProviderHeroPill
                  id="prov-hero-details"
                  nextUp="prov-tab-home"
                  nextLeft="prov-hero-play"
                  onActivate={() => openMoreInfoForTmdb(hero)}
                >
                  <SystemSymbol name="info" size={18} />
                  <span>Details</span>
                </ProviderHeroPill>
              </div>
            </div>
          </div>
        )}

        {rails.map((rail) => (
          <RailSection
            key={rail.id}
            rail={rail}
            appId={app.id}
            onMoreInfo={openMoreInfoForTmdb}
            onLoadMore={loadMoreForRail}
          />
        ))}

        {loadingInitial && rails.length === 0 && (
          <>
            <TvSkeletonPosterRail label={`Loading ${pageTitle} titles`} count={8} />
            <TvSkeletonPosterRail label={`Loading more ${pageTitle} titles`} count={8} />
          </>
        )}

        {!loadingInitial && rails.length === 0 && (
          <section className="tvos-provider-empty" aria-label="Catalogue unavailable">
            <div role="status">
              <h3>No titles found</h3>
              <p>There’s no catalogue to display right now. Please try again shortly.</p>
            </div>
            <ProviderHeroPill
              id="prov-empty-retry"
              nextUp="prov-tab-home"
              onActivate={() => setReloadKey((k) => k + 1)}
            >
              <SystemSymbol name="history" size={18} />
              <span>Try again</span>
            </ProviderHeroPill>
          </section>
        )}

        {/* Vertical scroll sentinel for loading more rail sections */}
        {visibleCount < blueprints.length && (
          <div ref={loadMoreRef} style={{ minHeight: '1px' }}>
            <TvSkeletonPosterRail label="Loading more collections" count={8} />
          </div>
        )}
      </div>
    </div>
  );
};

const RailSection = React.memo<{
  rail: CatalogRail;
  appId: string;
  onMoreInfo: (item: TmdbMediaItem) => void;
  onLoadMore: (railId: string) => Promise<boolean>;
}>(({ rail, appId, onMoreInfo, onLoadMore }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const requestMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      await onLoadMore(rail.id);
    } finally {
      setLoadingMore(false);
    }
  }, [onLoadMore, rail.id]);

  // Horizontal "load more" when scrolled near end; also tracks the edges so the
  // pointer arrows can disable themselves instead of scrolling into nothing.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const remaining = el.scrollWidth - el.scrollLeft - el.clientWidth;
      const start = el.scrollLeft <= 8;
      const end = remaining <= 8;
      setAtStart((prev) => (prev === start ? prev : start));
      setAtEnd((prev) => (prev === end ? prev : end));
      if (rail.hasMore && remaining < 600) requestMore();
    };

    const scheduleMeasure = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(measure);
    };

    measure();
    el.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure);
    return () => {
      el.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [rail.hasMore, rail.id, rail.page, requestMore]);

  const nudge = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.82, behavior: 'smooth' });
  };

  const trackClass = `no-scrollbar tvos-provider-rail-track${rail.ranked ? ' tvos-provider-ranked-track' : ''}`;
  const trackStyle: React.CSSProperties = {
    display: 'flex',
    gap: rail.ranked ? '6px' : '18px',
    overflowX: 'auto',
    padding: rail.ranked ? '14px 2px 20px' : '8px 2px 14px',
    alignItems: 'flex-end',
  };

  return (
    <section className={`tvos-provider-catalog${rail.ranked ? ' tvos-ranked-rail' : ''}`} aria-label={rail.title}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '16px', marginBottom: '16px' }}>
        <div>
          <h3 style={{ fontSize: '26px', fontWeight: 700, marginBottom: rail.subtitle ? '4px' : 0 }}>{rail.title}</h3>
          {rail.subtitle && <p style={{ fontSize: '14px', opacity: 0.72 }}>{rail.subtitle}</p>}
        </div>
      </div>

      <div className="tvos-provider-rail-shell">
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Scroll ${rail.title} left`}
          className="tvos-rail-arrow tvos-rail-arrow--prev"
          disabled={atStart}
          onClick={() => nudge(-1)}
        >
          <SystemSymbol name="chevronLeft" size={22} />
        </button>

        <div ref={scrollerRef} className={trackClass} style={trackStyle}>
          {rail.items.map((item, index) => {
            const card = (
              <RailPosterCard
                id={`prov-${appId}-${rail.id}-${item.mediaType}-${item.id}`}
                item={item}
                showMediaType={rail.mediaType === 'all'}
                onSelectItem={onMoreInfo}
              />
            );
            if (!rail.ranked) return <React.Fragment key={`${rail.id}-${item.mediaType}-${item.id}`}>{card}</React.Fragment>;
            return (
              <div key={`${rail.id}-${item.mediaType}-${item.id}`} className="tvos-ranked-item">
                <span className="tvos-ranked-num" aria-hidden="true">{index + 1}</span>
                {card}
              </div>
            );
          })}
          {rail.hasMore && !rail.ranked && (
            <div
              className={`tvos-provider-rail-more${loadingMore ? ' is-loading' : ''}`}
              aria-hidden={!loadingMore}
            >
              {loadingMore ? 'Loading more…' : ''}
            </div>
          )}
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label={`Scroll ${rail.title} right`}
          className="tvos-rail-arrow tvos-rail-arrow--next"
          disabled={atEnd}
          onClick={() => nudge(1)}
        >
          <SystemSymbol name="chevronRight" size={22} />
        </button>
      </div>
    </section>
  );
});

const ProviderTopPill: React.FC<{
  id: string;
  nextRight?: string;
  children: React.ReactNode;
  onActivate: () => void;
}> = ({ id, nextRight, children, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-provider',
    nextRight,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '52px', padding: '0 22px', fontSize: '18px', fontWeight: 600 }}
    >
      {children}
    </button>
  );
};

const ProviderCenterTab: React.FC<{
  id: string;
  label: string;
  selected: boolean;
  nextLeft?: string;
  nextRight?: string;
  onActivate: () => void;
}> = ({ id, label, selected, nextLeft, nextRight, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-provider',
    selected,
    nextLeft,
    nextRight,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      aria-current={selected ? 'page' : undefined}
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        height: '44px',
        padding: '0 26px',
        fontSize: '18px',
        fontWeight: 600,
        opacity: selected ? 1 : 0.78,
      }}
    >
      {label}
    </button>
  );
};

const ProviderHeroPill: React.FC<{
  id: string;
  nextUp?: string;
  nextLeft?: string;
  nextRight?: string;
  children: React.ReactNode;
  onActivate: () => void;
}> = ({ id, nextUp, nextLeft, nextRight, children, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-provider',
    nextUp,
    nextLeft,
    nextRight,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '54px', padding: '0 28px', fontSize: '19px', fontWeight: 600 }}
    >
      {children}
    </button>
  );
};

const ProviderSearchCircle: React.FC<{
  id: string;
  nextLeft?: string;
  onActivate: () => void;
}> = ({ id, nextLeft, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-provider',
    nextLeft,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      aria-label="Search"
      className="tv-focusable liquid-glass-pill"
      style={{ width: '52px', height: '52px', padding: 0, borderRadius: '50%' }}
    >
      <SystemSymbol name="search" size={20} />
    </button>
  );
};

const RailPosterCard = React.memo<{
  id: string;
  item: TmdbMediaItem;
  /** Show a Movie/Series tag — only needed on mixed rails like "Trending Now". */
  showMediaType?: boolean;
  onSelectItem: (item: TmdbMediaItem) => void;
}>(({ id, item, showMediaType = false, onSelectItem }) => {
  const handleActivate = useCallback(() => {
    onSelectItem(item);
  }, [item, onSelectItem]);

  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-provider',
    onActivate: handleActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable tv-media-card"
      style={{
        flex: '0 0 clamp(150px, 12vw, 210px)',
        aspectRatio: '2 / 3',
        border: 'none',
        background: '#161820',
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        color: '#ffffff',
        borderRadius: '16px',
      }}
    >
      {item.posterUrl && !imgFailed && (
        <img
          src={item.posterUrl}
          srcSet={tmdbPosterSrcSet(item.posterUrl)}
          sizes="(max-width: 640px) 42vw, 210px"
          alt={item.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      )}
      {showMediaType && (
        <span className="tvos-media-tag">{item.mediaType === 'tv' ? 'Series' : 'Movie'}</span>
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.88) 100%)',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <div style={{ fontSize: '15px', fontWeight: 700, lineHeight: 1.2 }}>{item.title}</div>
        <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.75)', marginTop: '4px' }}>
          ★ {item.voteAverage.toFixed(1)}{item.releaseYear ? ` • ${item.releaseYear}` : ''}
        </div>
      </div>
    </button>
  );
});
