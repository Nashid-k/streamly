import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tmdbBackdropSrcSet, tmdbPosterSrcSet } from '../../utils/artwork';
import { logError } from '../../utils/debugLogger';
import { getProviderTheme } from '../data/providerThemes';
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
const HERO_ROTATE_MS = 9000;
const HERO_MAX_SLIDES = 5;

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
  const theme = useMemo(() => getProviderTheme(app.id, catalogMode), [app.id, catalogMode]);

  const [activeTab, setActiveTab] = useState<'home' | 'movies' | 'tv'>(initialTab);
  const [rails, setRails] = useState<CatalogRail[]>([]);
  const [blueprints, setBlueprints] = useState<ProviderRailBlueprint[]>([]);
  const [visibleCount, setVisibleCount] = useState(RAILS_INITIAL);
  const [loadingInitial, setLoadingInitial] = useState(true);
  // Bumped by the empty-state retry button so a failed catalogue can be refetched.
  const [reloadKey, setReloadKey] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [failedHeroIds, setFailedHeroIds] = useState<Record<string, boolean>>({});

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRailIds = useRef<Set<string>>(new Set());
  const railsRef = useRef<CatalogRail[]>(rails);
  railsRef.current = rails;

  useEffect(() => {
    setFailedHeroIds({});
    setHeroIndex(0);
  }, [app.id, activeTab, reloadKey]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Track vertical scroll for frosted Liquid Glass header compaction.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return undefined;
    const onScroll = () => setScrolled(el.scrollTop > 28);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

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
      const batchSize = 2;
      for (let i = 0; i < toLoad.length; i += batchSize) {
        if (i > 0 && !cancelled) {
          await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        }
        const batch = toLoad.slice(i, i + batchSize);
        const results = await Promise.all(
          batch.map((bp) =>
            buildCatalogRail(bp.id, bp.title, bp.query, bp.subtitle, { ranked: bp.ranked, limit: bp.limit }),
          ),
        );
        if (cancelled) return;
        const ready = results.filter((r): r is CatalogRail => r !== null);
        if (ready.length > 0) {
          setRails((prev) => {
            const byId = new Map(prev.map((r) => [r.id, r]));
            for (const r of ready) byId.set(r.id, r);
            const ordered: CatalogRail[] = [];
            for (const bp of blueprints) {
              const found = byId.get(bp.id);
              if (found) ordered.push(found);
            }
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

  // Collect up to 5 distinct featured backdrop items for the rotating Hero showcase.
  const heroSlides = useMemo(() => {
    const out: TmdbMediaItem[] = [];
    const seen = new Set<string>();
    for (const rail of rails) {
      for (const item of rail.items) {
        if (!item.backdropUrl) continue;
        const key = `${item.mediaType}:${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
        if (out.length >= HERO_MAX_SLIDES) return out;
      }
    }
    return out;
  }, [rails]);

  const activeHero = heroSlides.length > 0 ? heroSlides[heroIndex % heroSlides.length] : null;

  // Auto-rotate hero showcase (paused on hover or reduced motion).
  useEffect(() => {
    if (heroSlides.length <= 1 || heroPaused) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroSlides.length);
    }, HERO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroPaused]);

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
        accentColor: theme.accent,
        backdropUrl: item.backdropUrl,
        posterUrl: item.posterUrl,
      });
    },
    [app, onMoreInfo, theme.accent],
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
      logError('ProviderApp', `Could not load more items for rail ${rail.id}.`, error, {
        railId: rail.id,
        page: rail.page + 1,
      });
      return false;
    } finally {
      loadingMoreRailIds.current.delete(railId);
    }
  }, []);

  const pageTitle =
    catalogMode === 'provider'
      ? app.name
      : catalogMode === 'movies'
        ? 'Movies'
        : catalogMode === 'series'
          ? 'TV Shows'
          : 'Discover';

  const themeVars = useMemo(
    () =>
      ({
        '--pv-accent': theme.accent,
        '--pv-accent-secondary': theme.accentSecondary,
        '--pv-accent-ink': theme.accentInk,
        '--pv-canvas-bg': theme.canvasBg,
        '--pv-glow-1': theme.glow1,
        '--pv-glow-2': theme.glow2,
        '--pv-scrim-tint': theme.scrimTint,
        '--pv-cta-bg': theme.ctaBg,
        '--pv-cta-border': theme.ctaBorder,
        '--pv-cta-shadow': theme.ctaShadow,
        '--pv-active-tab-bg': theme.activeTabBg,
        '--pv-active-tab-ink': theme.activeTabInk,
        '--pv-rank-fill': theme.rankFill,
        '--pv-rank-stroke': theme.rankStroke,
        '--pv-rank-glow': theme.rankGlow,
        '--pv-header-accent-line': theme.headerAccentLine ?? 'transparent',
      }) as React.CSSProperties,
    [theme],
  );

  // Give the first non-ranked rail with backdrops a sleek Apple TV+ 16:9 spotlight treatment.
  const firstSpotlightRailId = useMemo(() => {
    const candidate = rails.find(
      (r) => !r.ranked && r.items.filter((i) => Boolean(i.backdropUrl)).length >= 3,
    );
    return candidate?.id ?? null;
  }, [rails]);

  const activeHeroKey = activeHero ? `${activeHero.mediaType}:${activeHero.id}` : '';
  const heroImgFailed = activeHeroKey ? Boolean(failedHeroIds[activeHeroKey]) : false;

  return (
    <div
      ref={scrollContainerRef}
      style={themeVars}
      data-provider={theme.id}
      data-rank-style={theme.rankStyle}
      data-card-style={theme.cardStyle}
      className="no-scrollbar tvos-provider-scroll pv-root"
    >
      {/* Floating Sticky Liquid Glass Command Header */}
      <header className="pv-header" data-scrolled={scrolled ? 'true' : 'false'}>
        <div className="pv-header__left">
          <ProviderTopPill id="prov-back-home" nextRight="prov-tab-home" onActivate={onClose}>
            <SystemSymbol name="chevronLeft" size={18} />
            <span>Back</span>
          </ProviderTopPill>

          {catalogMode === 'provider' && (
            <div
              className={`pv-brand-badge${theme.monogramStyle === 'glyph' ? ' pv-brand-badge--glyph' : ''}`}
              aria-hidden="true"
            >
              <span className={`pv-monogram pv-monogram--${theme.monogramStyle}`}>
                {theme.monogram}
              </span>
              {theme.monogramStyle !== 'glyph' && (
                <span className="pv-brand-name">{app.name}</span>
              )}
            </div>
          )}
        </div>

        <nav aria-label={`${pageTitle} Navigation`} className="pv-tabs tvos-provider-tabs">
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

        <div className="pv-header__right">
          <ProviderSearchCircle id="prov-search" nextLeft="prov-tab-tv" onActivate={onOpenSearch} />
        </div>
      </header>

      <div className="pv-content tvos-provider-content">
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

        {loadingInitial && !activeHero && (
          <TvSkeletonHero variant="provider" label={`Loading ${pageTitle} catalog`} />
        )}

        {activeHero && (
          <section
            role="region"
            aria-label={`Featured: ${activeHero.title}`}
            className="pv-hero"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
          >
            <div className="pv-hero__media">
              {activeHero.backdropUrl && !heroImgFailed && (
                <img
                  key={activeHeroKey}
                  src={activeHero.backdropUrl}
                  srcSet={tmdbBackdropSrcSet(activeHero.backdropUrl)}
                  sizes="100vw"
                  alt={activeHero.title}
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="pv-hero__img"
                  onError={() =>
                    setFailedHeroIds((prev) => ({ ...prev, [activeHeroKey]: true }))
                  }
                />
              )}
              <div className="pv-hero__scrim-x" aria-hidden="true" />
              <div className="pv-hero__scrim-y" aria-hidden="true" />
              <div className="pv-hero__glow" aria-hidden="true" />
            </div>

            <div key={`body-${activeHeroKey}`} className="pv-hero__body">
              <div className="pv-hero__eyebrow">
                <span className="pv-hero__kicker">
                  <span className="pv-hero__kicker-dot" aria-hidden="true" />
                  {catalogMode === 'provider' ? theme.kickerLabel : pageTitle}
                </span>
                {theme.perksPill && (
                  <span className="pv-hero__perk">{theme.perksPill}</span>
                )}
              </div>

              <h2
                className={`pv-hero__title${theme.heroTaglineFont === 'editorial' ? ' pv-hero__title--editorial' : ''}`}
              >
                {activeHero.title}
              </h2>

              <div className="pv-hero__meta">
                <span className="pv-hero__chip pv-hero__chip--rating">
                  ★ {activeHero.voteAverage.toFixed(1)}
                </span>
                <span className="pv-hero__chip">
                  {activeHero.mediaType === 'tv' ? 'Series' : 'Film'}
                </span>
                {activeHero.releaseYear && (
                  <span className="pv-hero__chip">{activeHero.releaseYear}</span>
                )}
                <span className="pv-hero__chip">4K HDR</span>
              </div>

              <p className="pv-hero__overview">
                {activeHero.overview || `Now streaming on ${app.name}.`}
              </p>

              <div className="pv-hero__actions">
                <ProviderHeroPill
                  id="prov-hero-play"
                  variant="primary"
                  nextUp="prov-tab-home"
                  nextRight="prov-hero-details"
                  onActivate={() => playTmdbItem(activeHero)}
                >
                  <SystemSymbol name="play" size={17} />
                  <span>Watch Now</span>
                </ProviderHeroPill>
                <ProviderHeroPill
                  id="prov-hero-details"
                  variant="secondary"
                  nextUp="prov-tab-home"
                  nextLeft="prov-hero-play"
                  onActivate={() => openMoreInfoForTmdb(activeHero)}
                >
                  <SystemSymbol name="info" size={17} />
                  <span>Details</span>
                </ProviderHeroPill>
              </div>
            </div>

            {heroSlides.length > 1 && (
              <div className="pv-hero__pager" role="tablist" aria-label="Featured slides">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={`${slide.mediaType}-${slide.id}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === heroIndex % heroSlides.length}
                    aria-label={`Show featured item ${idx + 1}: ${slide.title}`}
                    className={`pv-hero__dot${idx === heroIndex % heroSlides.length ? ' is-active' : ''}`}
                    onClick={() => setHeroIndex(idx)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {rails.map((rail) => (
          <RailSection
            key={rail.id}
            rail={rail}
            appId={app.id}
            wide={!rail.ranked && rail.id === firstSpotlightRailId}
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
          <section className="pv-empty tvos-provider-empty" aria-label="Catalogue unavailable">
            <div role="status">
              <h3>No titles found</h3>
              <p>There’s no catalogue to display right now. Please try again shortly.</p>
            </div>
            <ProviderHeroPill
              id="prov-empty-retry"
              variant="primary"
              nextUp="prov-tab-home"
              onActivate={() => setReloadKey((k) => k + 1)}
            >
              <SystemSymbol name="history" size={17} />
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
  wide?: boolean;
  onMoreInfo: (item: TmdbMediaItem) => void;
  onLoadMore: (railId: string) => Promise<boolean>;
}>(({ rail, appId, wide = false, onMoreInfo, onLoadMore }) => {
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

  return (
    <section
      className={`pv-rail tvos-provider-catalog${rail.ranked ? ' tvos-ranked-rail' : ''}`}
      aria-label={rail.title}
    >
      <div className="pv-rail__header">
        <div>
          <div className="pv-rail__title-row">
            <span className="pv-rail__accent-bar" aria-hidden="true" />
            <h3 className="pv-rail__title">{rail.title}</h3>
          </div>
          {rail.subtitle && <p className="pv-rail__subtitle">{rail.subtitle}</p>}
        </div>
      </div>

      <div className="pv-rail__shell tvos-provider-rail-shell">
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Scroll ${rail.title} left`}
          className="pv-rail__arrow pv-rail__arrow--prev"
          disabled={atStart}
          onClick={() => nudge(-1)}
        >
          <SystemSymbol name="chevronLeft" size={20} />
        </button>

        <div
          ref={scrollerRef}
          className={`no-scrollbar pv-rail__track tvos-provider-rail-track${rail.ranked ? ' pv-rail__track--ranked tvos-provider-ranked-track' : ''}`}
        >
          {rail.items.map((item, index) => {
            const card = (
              <RailPosterCard
                id={`prov-${appId}-${rail.id}-${item.mediaType}-${item.id}`}
                item={item}
                wide={wide}
                showMediaType={rail.mediaType === 'all'}
                onSelectItem={onMoreInfo}
              />
            );
            if (!rail.ranked) {
              return <React.Fragment key={`${rail.id}-${item.mediaType}-${item.id}`}>{card}</React.Fragment>;
            }
            return (
              <div key={`${rail.id}-${item.mediaType}-${item.id}`} className="pv-ranked-item tvos-ranked-item">
                <span className="pv-ranked-num tvos-ranked-num" aria-hidden="true">
                  {index + 1}
                </span>
                {card}
              </div>
            );
          })}
          {rail.hasMore && !rail.ranked && (
            <div
              className={`pv-rail__more tvos-provider-rail-more${loadingMore ? ' is-loading' : ''}`}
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
          className="pv-rail__arrow pv-rail__arrow--next"
          disabled={atEnd}
          onClick={() => nudge(1)}
        >
          <SystemSymbol name="chevronRight" size={20} />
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
      className="tv-focusable liquid-glass-pill pv-back-btn"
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
      className="tv-focusable pv-tab"
    >
      {label}
    </button>
  );
};

const ProviderHeroPill: React.FC<{
  id: string;
  variant?: 'primary' | 'secondary';
  nextUp?: string;
  nextLeft?: string;
  nextRight?: string;
  children: React.ReactNode;
  onActivate: () => void;
}> = ({ id, variant = 'secondary', nextUp, nextLeft, nextRight, children, onActivate }) => {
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
      className={`tv-focusable pv-cta pv-cta--${variant}`}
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
      className="tv-focusable liquid-glass-pill pv-search-btn"
    >
      <SystemSymbol name="search" size={18} />
    </button>
  );
};

const RailPosterCard = React.memo<{
  id: string;
  item: TmdbMediaItem;
  wide?: boolean;
  /** Show a Movie/Series tag — only needed on mixed rails like "Trending Now". */
  showMediaType?: boolean;
  onSelectItem: (item: TmdbMediaItem) => void;
}>(({ id, item, wide = false, showMediaType = false, onSelectItem }) => {
  const handleActivate = useCallback(() => {
    onSelectItem(item);
  }, [item, onSelectItem]);

  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-provider',
    onActivate: handleActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);

  const imageUrl = wide && item.backdropUrl ? item.backdropUrl : item.posterUrl;
  const srcSet = wide && item.backdropUrl
    ? tmdbBackdropSrcSet(item.backdropUrl)
    : imageUrl
      ? tmdbPosterSrcSet(imageUrl)
      : undefined;

  return (
    <button
      {...focusProps}
      type="button"
      className={`tv-focusable tv-media-card pv-card${wide ? ' pv-card--wide' : ''}`}
    >
      {imageUrl && !imgFailed && (
        <img
          src={imageUrl}
          srcSet={srcSet}
          sizes={wide ? '(max-width: 680px) 80vw, 390px' : '(max-width: 680px) 42vw, 212px'}
          alt={item.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="pv-card__img"
          onError={() => setImgFailed(true)}
        />
      )}
      <span className="pv-card__play-dot" aria-hidden="true">
        <SystemSymbol name="play" size={12} />
      </span>
      {showMediaType && (
        <span className="pv-card__tag">{item.mediaType === 'tv' ? 'Series' : 'Movie'}</span>
      )}
      <div className="pv-card__scrim">
        <div className="pv-card__title">{item.title}</div>
        <div className="pv-card__meta">
          <span className="pv-card__star">★ {item.voteAverage.toFixed(1)}</span>
          {item.releaseYear && <span>• {item.releaseYear}</span>}
        </div>
      </div>
    </button>
  );
});
