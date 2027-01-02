import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tmdbBackdropSrcSet, tmdbPosterSrcSet } from '../../utils/artwork';
import { APPS } from '../data/apps';
import { useFocusable, useIsFocusPrefix } from '../focus/FocusManager';
import {
  buildCatalogRail,
  buildHomeRailBlueprints,
  fetchCatalogRailPage,
  fetchProviderCatalog,
  type CatalogRail,
  type ProviderRailBlueprint,
} from '../services/tmdb';
import type {
  AppDefinition,
  AppId,
  MediaPlaybackItem,
  TmdbMediaItem,
  TopShelfHeroItem,
  UserProfile,
} from '../types/tvos';
import { AppDock } from './AppDock';
import { AppGrid } from './AppGrid';
import { SystemSymbol } from './SystemSymbol';
import { TopShelf } from './TopShelf';
import { TvSkeletonHero, TvSkeletonPosterRail } from './TvSkeleton';

interface HomeScreenProps {
  activeProfile: UserProfile;
  continueWatchingItems?: (TopShelfHeroItem & { progressValue: number })[];
  onResumeContinueWatching?: (item: TopShelfHeroItem) => void;
  onOpenHistory?: () => void;
  nowPlayingMusic?: MediaPlaybackItem | null;
  musicPlaying?: boolean;
  onOpenNowPlaying?: () => void;
  onOpenApp: (id: AppId, focusId?: string) => void;
  onPlayTopShelf: (item: TopShelfHeroItem) => void;
  onMoreInfoTopShelf: (item: TopShelfHeroItem) => void;
  onOpenSearch: () => void;
  onOpenControlCenter: () => void;
}

type RailStatus = 'loading' | 'ready' | 'error';

const RAILS_INITIAL = 3;
const RAILS_STEP = 3;

function homeBlueprints(): ProviderRailBlueprint[] {
  // Mix: strong global rails first, then a "Popular on {Provider}" rail per service.
  const base = buildHomeRailBlueprints();
  const providerRails: ProviderRailBlueprint[] = APPS.filter((a) => a.tmdbProviderId != null).map((app) => ({
    id: `home-provider-${app.id}`,
    title: `Popular on ${app.name}`,
    subtitle: `Movies and series streaming on ${app.name}`,
    query: { kind: 'discover', mediaType: 'movie', providerId: app.tmdbProviderId!, providerName: app.name, sortBy: 'popularity.desc' },
  }));

  // Interleave: 3 global, 1 provider, 3 global, 1 provider...
  const out: ProviderRailBlueprint[] = [];
  let gi = 0;
  let pi = 0;
  while (gi < base.length || pi < providerRails.length) {
    for (let i = 0; i < 3 && gi < base.length; i++) out.push(base[gi++]);
    if (pi < providerRails.length) out.push(providerRails[pi++]);
  }
  return out;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  activeProfile,
  continueWatchingItems = [],
  onResumeContinueWatching,
  onOpenHistory,
  nowPlayingMusic,
  musicPlaying = false,
  onOpenNowPlaying,
  onOpenApp,
  onPlayTopShelf,
  onMoreInfoTopShelf,
  onOpenSearch,
  onOpenControlCenter,
}) => {
  const isTopShelfFocused = useIsFocusPrefix('home', 'topshelf-');
  const dockApps = useMemo(() => APPS.filter((a) => a.inDock), []);
  const gridApps = useMemo(() => APPS.filter((a) => !a.inDock), []);
  const railApps = useMemo(
    () => APPS.filter((a) => typeof a.tmdbProviderId === 'number').slice(0, 6),
    [],
  );

  const [activeDockApp, setActiveDockApp] = useState<AppDefinition>(dockApps[0]);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [providerCatalogs, setProviderCatalogs] = useState<Record<string, { featured: TmdbMediaItem[] }>>({});
  const [providerRailStatus, setProviderRailStatus] = useState<Record<string, RailStatus>>(
    () =>
      Object.fromEntries(
        railApps
          .filter((app) => typeof app.tmdbProviderId === 'number')
          .map((app) => [app.id, 'loading' as RailStatus]),
      ),
  );

  // Dynamic content rails
  const [blueprints] = useState<ProviderRailBlueprint[]>(() => homeBlueprints());
  const [rails, setRails] = useState<CatalogRail[]>([]);
  const [visibleRailCount, setVisibleRailCount] = useState(RAILS_INITIAL);
  const [railsLoading, setRailsLoading] = useState(true);

  const mainRef = useRef<HTMLElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRailIds = useRef<Set<string>>(new Set());

  const railsRef = useRef<CatalogRail[]>(rails);
  railsRef.current = rails;

  // Track scroll depth to transition the sticky header into frosted glass.
  const handleScroll = useCallback(() => {
    const top = mainRef.current?.scrollTop ?? 0;
    setIsScrolled(top > 36);
  }, []);

  // Fetch active dock app immediately so Top Shelf paints without contention,
  // then warm remaining provider catalogs shortly after so initial rails load fast.
  useEffect(() => {
    let cancelled = false;
    const loadProvider = (app: AppDefinition) => {
      if (!app.tmdbProviderId) return;
      fetchProviderCatalog(app.tmdbProviderId, app.name)
        .then(({ featured }) => {
          if (cancelled) return;
          if (featured.length > 0) {
            setProviderCatalogs((prev) => ({ ...prev, [app.id]: { featured } }));
          }
          setProviderRailStatus((prev) => ({ ...prev, [app.id]: 'ready' }));
        })
        .catch(() => {
          if (!cancelled) setProviderRailStatus((prev) => ({ ...prev, [app.id]: 'error' }));
        });
    };

    const primary = railApps[0];
    if (primary) loadProvider(primary);

    const staggerTimer = window.setTimeout(() => {
      if (cancelled) return;
      railApps.slice(1).forEach(loadProvider);
    }, 1200);

    return () => {
      cancelled = true;
      window.clearTimeout(staggerTimer);
    };
  }, [railApps]);

  // Load dynamic content rails progressively.
  useEffect(() => {
    let cancelled = false;
    const toLoad = blueprints.slice(0, visibleRailCount).filter((bp) => !rails.some((r) => r.id === bp.id));
    if (toLoad.length === 0) {
      if (blueprints.length > 0) setRailsLoading(false);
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

        // For provider mix rails, also fetch TV page 1 and merge for a richer row.
        const enriched = await Promise.all(
          ready.map(async (rail) => {
            const bp = batch.find((b) => b.id === rail.id);
            if (!bp || bp.ranked || bp.query.kind !== 'discover' || !bp.query.providerId) return rail;
            try {
              const tv = await fetchCatalogRailPage({ ...bp.query, mediaType: 'tv' }, 1);
              const seen = new Set(rail.items.map((it) => `${it.mediaType}:${it.id}`));
              const merged = rail.items.slice();
              for (const it of tv.items) {
                const k = `${it.mediaType}:${it.id}`;
                if (seen.has(k)) continue;
                seen.add(k);
                merged.push(it);
              }
              const movies = merged.filter((m) => m.mediaType === 'movie');
              const shows = merged.filter((m) => m.mediaType === 'tv');
              const mixed: TmdbMediaItem[] = [];
              const max = Math.max(movies.length, shows.length);
              for (let j = 0; j < max; j++) {
                if (movies[j]) mixed.push(movies[j]);
                if (shows[j]) mixed.push(shows[j]);
              }
              return { ...rail, items: mixed.length > 0 ? mixed : merged };
            } catch {
              return rail;
            }
          }),
        );
        if (cancelled) return;

        if (enriched.length > 0) {
          setRails((prev) => {
            const byId = new Map(prev.map((r) => [r.id, r]));
            for (const r of enriched) byId.set(r.id, r);
            const ordered: CatalogRail[] = [];
            for (const bp of blueprints) {
              const found = byId.get(bp.id);
              if (found) ordered.push(found);
            }
            for (const r of prev) if (!ordered.some((o) => o.id === r.id)) ordered.push(r);
            return ordered;
          });
        }
        if (i === 0) setRailsLoading(false);
      }
      if (!cancelled) setRailsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprints, visibleRailCount]);

  // Vertical infinite scroll: reveal more rail blueprints.
  useEffect(() => {
    if (railsLoading || rails.length === 0) return undefined;
    const root = mainRef.current;
    const target = loadMoreRef.current;
    if (!root || !target) return undefined;
    if (visibleRailCount >= blueprints.length) return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleRailCount((c) => Math.min(c + RAILS_STEP, blueprints.length));
        }
      },
      { root, rootMargin: '350px 0px' },
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, [blueprints.length, visibleRailCount, railsLoading, rails.length]);

  const loadMoreForRail = useCallback(async (railId: string) => {
    const rail = railsRef.current.find((r) => r.id === railId);
    if (!rail || !rail.hasMore) return;
    if (loadingMoreRailIds.current.has(railId)) return;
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
    } finally {
      loadingMoreRailIds.current.delete(railId);
    }
  }, []);

  const noopFocus = useCallback(() => {}, []);

  const activeProviderCatalog = providerCatalogs[activeDockApp.id];
  const shelfItems: TopShelfHeroItem[] = useMemo(() => {
    const activeProviderIndex = railApps.findIndex((app) => app.id === activeDockApp.id);
    const titlesClaimedByEarlierProviders = new Set(
      railApps.slice(0, Math.max(0, activeProviderIndex)).flatMap((app) =>
        (providerCatalogs[app.id]?.featured ?? []).map((item) => `${item.mediaType}:${item.id}`),
      ),
    );
    return (activeProviderCatalog?.featured ?? [])
      .filter((item) => Boolean(item.backdropUrl))
      .filter((item) => !titlesClaimedByEarlierProviders.has(`${item.mediaType}:${item.id}`))
      .slice(0, 8)
      .map((item) => ({
        id: `${activeDockApp.id}-${item.mediaType}-${item.id}`,
        tmdbId: item.id,
        mediaType: item.mediaType,
        title: item.title,
        subtitle: item.overview || `Now streaming on ${activeDockApp.name}.`,
        badge: activeDockApp.name,
        category: item.mediaType === 'tv' ? 'Series' : 'Movie',
        rating: `★ ${item.voteAverage.toFixed(1)}${item.releaseYear ? `  •  ${item.releaseYear}` : ''}`,
        gradient: activeDockApp.brandGradient ?? 'linear-gradient(120deg, #101826, #1f334d)',
        accentColor: activeDockApp.brandColor ?? '#0a84ff',
        backdropUrl: item.backdropUrl,
        posterUrl: item.posterUrl,
      }));
  }, [activeDockApp, activeProviderCatalog, providerCatalogs, railApps]);
  const heroLoading = providerRailStatus[activeDockApp.id] === 'loading';

  const handleFocusDockApp = (app: AppDefinition) => {
    if (activeDockApp.id !== app.id) {
      setActiveDockApp(app);
      setCarouselIndex(0);
    }
  };

  const openMoreInfoFromItem = useCallback(
    (app: AppDefinition | null, item: TmdbMediaItem) => {
      const badge = item.providerName || app?.name || (item.mediaType === 'tv' ? 'Series' : 'Movie');
      onMoreInfoTopShelf({
        id: `${app?.id || 'home'}-${item.mediaType}-${item.id}`,
        tmdbId: item.id,
        mediaType: item.mediaType,
        title: item.title,
        subtitle: item.overview || `Watch ${item.title}.`,
        badge,
        category: item.mediaType === 'tv' ? 'Series' : 'Movie',
        rating: `★ ${item.voteAverage.toFixed(1)}${item.releaseYear ? `  •  ${item.releaseYear}` : ''}  •  4K HDR`,
        gradient: app?.brandGradient ?? 'linear-gradient(120deg, #101826, #1f334d)',
        accentColor: app?.brandColor ?? '#0a84ff',
        backdropUrl: item.backdropUrl,
        posterUrl: item.posterUrl,
      });
    },
    [onMoreInfoTopShelf],
  );

  const handleMoreInfoRailItem = useCallback(
    (item: TmdbMediaItem) => openMoreInfoFromItem(null, item),
    [openMoreInfoFromItem],
  );

  const continueCards = useMemo(
    () =>
      continueWatchingItems.map((continueItem) => ({
        raw: continueItem,
        cardItem: {
          id: continueItem.tmdbId ?? 0,
          mediaType: continueItem.mediaType ?? 'movie',
          title: continueItem.title,
          overview: continueItem.subtitle,
          backdropUrl: continueItem.backdropUrl ?? null,
          posterUrl: continueItem.posterUrl ?? null,
          voteAverage: 0,
          releaseYear: '',
        } as TmdbMediaItem,
      })),
    [continueWatchingItems],
  );

  return (
    <main
      ref={mainRef}
      aria-label="Apple TV Home Screen"
      onScroll={handleScroll}
      className="no-scrollbar tvos-home-screen hm-root"
    >
      {/* Sticky Liquid Glass Command Header */}
      <header className="hm-header tvos-home-topbar" data-scrolled={isScrolled ? 'true' : 'false'}>
        <div className="hm-header__brand">
          <div className="hm-brand-mark" aria-hidden="true">
            <span className="hm-brand-mark__dot">
              <SystemSymbol name="play" size={11} color="#ffffff" />
            </span>
            <span>Streamly</span>
          </div>
          <span
            className="hm-header__provider-pill"
            style={{ ['--hm-provider-accent' as string]: activeDockApp.brandColor || '#0a84ff' }}
          >
            <span className="hm-header__provider-dot" aria-hidden="true" />
            <span>{activeDockApp.name}</span>
          </span>
        </div>

        <div className="hm-header__actions">
          {nowPlayingMusic && onOpenNowPlaying && (
            <button
              type="button"
              onClick={onOpenNowPlaying}
              title={`Now Playing: ${nowPlayingMusic.title}`}
              className="liquid-glass-pill hm-pill-btn hm-pill-btn--music"
            >
              <span className="hm-music-art" style={{ background: nowPlayingMusic.gradient }}>
                {nowPlayingMusic.artworkUrl ? (
                  <img src={nowPlayingMusic.artworkUrl} alt="" />
                ) : (
                  <SystemSymbol name="waveform" size={13} color="#ff375f" />
                )}
              </span>
              <span className={`hm-music-eq${musicPlaying ? '' : ' tvos-eq-paused'}`}>
                <span className="tvos-eq-bar" />
                <span className="tvos-eq-bar" />
                <span className="tvos-eq-bar" />
              </span>
              <span className="hm-music-title">{nowPlayingMusic.title}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            title="Search Movies & Shows"
            className="liquid-glass-pill hm-pill-btn"
          >
            <SystemSymbol name="search" size={15} />
            <span className="hm-pill-label">Search</span>
          </button>

          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              title="Open Watch History"
              aria-label="Open Watch History"
              className="liquid-glass-pill hm-pill-btn tvos-history-shortcut"
            >
              <SystemSymbol name="history" size={15} />
              <span className="hm-pill-label">History</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenControlCenter}
            title={`Control Center & Profiles (${activeProfile.name})`}
            className="liquid-glass-pill hm-pill-btn hm-pill-btn--profile"
          >
            <span className="hm-profile-avatar" style={{ background: activeProfile.accent }}>
              {activeProfile.initials}
            </span>
            <span className="hm-pill-label">Control Center</span>
          </button>
        </div>
      </header>

      {/* Full-bleed Cinematic Hero */}
      {heroLoading && shelfItems.length === 0 ? (
        <TvSkeletonHero variant="home" label="Loading featured titles" />
      ) : (
        <TopShelf
          activeApp={activeDockApp}
          items={shelfItems}
          carouselIndex={carouselIndex}
          isTopShelfFocused={isTopShelfFocused}
          isGridScrolledDown={isScrolled}
          dockReturnFocusId={`dock-${activeDockApp.id}`}
          onSelectCarouselIndex={setCarouselIndex}
          onPlayItem={onPlayTopShelf}
          onMoreInfo={onMoreInfoTopShelf}
        />
      )}

      <div className="hm-body">
        {/* Continue Watching Rail */}
        {continueCards.length > 0 && (
          <ContinueWatchingRail
            cards={continueCards}
            onOpenHistory={onOpenHistory}
            onResume={onResumeContinueWatching}
          />
        )}

        {/* Unified Streaming Channels Tray */}
        <section className="hm-channels" aria-label="Streaming Channels">
          <div className="hm-section-head">
            <div>
              <h2 className="hm-section-title">Streaming Channels</h2>
              <p className="hm-section-subtitle">
                Switch services to preview top picks or dive into a full catalog
              </p>
            </div>
          </div>
          <div className="hm-channels__tray">
            <AppDock
              apps={dockApps}
              receded={isTopShelfFocused}
              onFocusApp={handleFocusDockApp}
              onOpenApp={onOpenApp}
            />
            {gridApps.length > 0 && (
              <AppGrid
                apps={gridApps}
                onFocusGridApp={noopFocus}
                onOpenApp={onOpenApp}
              />
            )}
          </div>
        </section>

        {/* Dynamic Discovery Rails */}
        <div className="hm-rails tvos-home-rails">
          {railsLoading &&
            rails.length === 0 &&
            Array.from({ length: 3 }).map((_, i) => (
              <TvSkeletonPosterRail key={`home-rail-skel-${i}`} label="Loading titles" count={8} />
            ))}

          {rails.map((rail) => (
            <HomeRailSection
              key={rail.id}
              rail={rail}
              onFocusCard={noopFocus}
              onMoreInfo={handleMoreInfoRailItem}
              onLoadMore={loadMoreForRail}
            />
          ))}

          {visibleRailCount < blueprints.length && (
            <div ref={loadMoreRef} style={{ minHeight: '1px' }}>
              <TvSkeletonPosterRail label="Loading more collections" count={8} />
            </div>
          )}
        </div>
      </div>
    </main>
  );
};

const ContinueWatchingRail = React.memo<{
  cards: { raw: TopShelfHeroItem & { progressValue: number }; cardItem: TmdbMediaItem }[];
  onOpenHistory?: () => void;
  onResume?: (item: TopShelfHeroItem) => void;
}>(({ cards, onOpenHistory, onResume }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const { canPrev, canNext, scrollByDir } = useRailScroll(scrollerRef, cards.length);

  return (
    <section className="hm-rail tvos-home-rail-section tvos-home-continue-section" aria-label="Continue Watching">
      <div className="hm-rail__header hm-section-head">
        <div>
          <h2 className="hm-section-title">Continue Watching</h2>
          <p className="hm-section-subtitle">Pick up right where you left off</p>
        </div>
        {onOpenHistory && (
          <button
            type="button"
            className="hm-see-all tvos-home-see-all"
            onClick={onOpenHistory}
            aria-label="View all watch history"
          >
            View all <SystemSymbol name="chevronRight" size={14} />
          </button>
        )}
      </div>

      <div className="hm-rail__viewport">
        <button
          type="button"
          className="hm-rail__arrow hm-rail__arrow--prev"
          data-visible={canPrev ? 'true' : 'false'}
          aria-label="Scroll Continue Watching left"
          onClick={() => scrollByDir(-1)}
        >
          <SystemSymbol name="chevronLeft" size={20} />
        </button>

        <div
          ref={scrollerRef}
          className="no-scrollbar hm-rail__track tvos-home-rail-track tvos-home-continue-track"
          aria-label="Continue watching titles"
        >
          {cards.map(({ raw: continueItem, cardItem }) => (
            <HomeRailCard
              key={`continue-${continueItem.id}`}
              id={`home-continue-${continueItem.id}`}
              item={cardItem}
              progressValue={continueItem.progressValue}
              subtitleOverride={`${Math.round(continueItem.progressValue)}% watched • Resume`}
              wide
              onFocusCard={() => {}}
              onActivate={() => onResume?.(continueItem)}
            />
          ))}
        </div>

        <button
          type="button"
          className="hm-rail__arrow hm-rail__arrow--next"
          data-visible={canNext ? 'true' : 'false'}
          aria-label="Scroll Continue Watching right"
          onClick={() => scrollByDir(1)}
        >
          <SystemSymbol name="chevronRight" size={20} />
        </button>
      </div>
    </section>
  );
});

function useRailScroll(scrollerRef: React.RefObject<HTMLDivElement | null>, itemCount: number) {
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollWidth - el.scrollLeft - el.clientWidth > 8);
  }, [scrollerRef]);

  useEffect(() => {
    update();
    const el = scrollerRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [scrollerRef, itemCount, update]);

  const scrollByDir = useCallback(
    (dir: -1 | 1) => {
      const el = scrollerRef.current;
      if (!el) return;
      const amount = Math.max(320, Math.round(el.clientWidth * 0.8));
      el.scrollBy({ left: dir * amount, behavior: 'smooth' });
    },
    [scrollerRef],
  );

  return { canPrev, canNext, scrollByDir };
}

const HomeRailSection = React.memo<{
  rail: CatalogRail;
  onFocusCard: () => void;
  onMoreInfo: (item: TmdbMediaItem) => void;
  onLoadMore: (railId: string) => void;
}>(({ rail, onFocusCard, onMoreInfo, onLoadMore }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const { canPrev, canNext, scrollByDir } = useRailScroll(scrollerRef, rail.items.length);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !rail.hasMore) return undefined;
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const remaining = el.scrollWidth - el.scrollLeft - el.clientWidth;
        if (remaining < 700) onLoadMore(rail.id);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [rail.hasMore, rail.id, rail.page, onLoadMore]);

  return (
    <section
      className={`hm-rail tvos-home-rail-section${rail.ranked ? ' hm-rail--ranked tvos-ranked-rail' : ''}`}
      aria-label={rail.title}
    >
      <div className="hm-rail__header hm-section-head">
        <div>
          <h2 className="hm-section-title">{rail.title}</h2>
          {rail.subtitle && <p className="hm-section-subtitle">{rail.subtitle}</p>}
        </div>
      </div>

      <div className="hm-rail__viewport">
        <button
          type="button"
          className="hm-rail__arrow hm-rail__arrow--prev"
          data-visible={canPrev ? 'true' : 'false'}
          aria-label={`Scroll ${rail.title} left`}
          onClick={() => scrollByDir(-1)}
        >
          <SystemSymbol name="chevronLeft" size={20} />
        </button>

        <div
          ref={scrollerRef}
          className={`no-scrollbar hm-rail__track tvos-home-rail-track${rail.ranked ? ' tvos-provider-ranked-track' : ''}`}
        >
          {rail.items.map((item, index) =>
            rail.ranked ? (
              <div key={`${rail.id}-${item.mediaType}-${item.id}`} className="hm-ranked-item tvos-ranked-item">
                <span className="hm-ranked-num tvos-ranked-num" aria-hidden="true">
                  {index + 1}
                </span>
                <HomeRailCard
                  id={`home-rail-${rail.id}-${item.mediaType}-${item.id}`}
                  item={item}
                  onFocusCard={onFocusCard}
                  onSelectItem={onMoreInfo}
                />
              </div>
            ) : (
              <HomeRailCard
                key={`${rail.id}-${item.mediaType}-${item.id}`}
                id={`home-rail-${rail.id}-${item.mediaType}-${item.id}`}
                item={item}
                onFocusCard={onFocusCard}
                onSelectItem={onMoreInfo}
              />
            ),
          )}
          {rail.hasMore && !rail.ranked && (
            <div className="hm-rail__more">Loading more…</div>
          )}
        </div>

        <button
          type="button"
          className="hm-rail__arrow hm-rail__arrow--next"
          data-visible={canNext ? 'true' : 'false'}
          aria-label={`Scroll ${rail.title} right`}
          onClick={() => scrollByDir(1)}
        >
          <SystemSymbol name="chevronRight" size={20} />
        </button>
      </div>
    </section>
  );
});

const HomeRailCard = React.memo<{
  id: string;
  item: TmdbMediaItem;
  subtitleOverride?: string;
  wide?: boolean;
  progressValue?: number;
  onFocusCard: () => void;
  onActivate?: () => void;
  onSelectItem?: (item: TmdbMediaItem) => void;
}>(({ id, item, subtitleOverride, wide = false, progressValue = 0, onFocusCard, onActivate, onSelectItem }) => {
  const handleActivate = useCallback(() => {
    if (onSelectItem) onSelectItem(item);
    else onActivate?.();
  }, [item, onActivate, onSelectItem]);

  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'home',
    onFocus: onFocusCard,
    onActivate: handleActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);
  const imgSrc = wide ? item.backdropUrl || item.posterUrl : item.posterUrl || item.backdropUrl;
  const ratingText = !wide && item.voteAverage > 0 ? item.voteAverage.toFixed(1) : null;

  return (
    <button
      {...focusProps}
      type="button"
      className={`tv-focusable tv-media-card hm-card tvos-home-poster-card${wide ? ' hm-card--wide tvos-home-continue-card' : ''}`}
      aria-label={wide ? `${item.title}, ${Math.round(progressValue)} percent watched. Resume` : item.title}
    >
      {imgSrc && !imgFailed && (
        <img
          src={imgSrc}
          srcSet={wide ? tmdbBackdropSrcSet(imgSrc) : tmdbPosterSrcSet(imgSrc)}
          sizes={wide ? '(max-width: 640px) 78vw, 370px' : '(max-width: 640px) 44vw, 204px'}
          alt={wide ? '' : item.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="hm-card__img"
        />
      )}

      <div className="hm-card__scrim" aria-hidden="true" />

      {ratingText && (
        <span className="hm-card__rating" aria-hidden="true">
          ★ {ratingText}
        </span>
      )}

      {wide && (
        <span className="hm-card__play" aria-hidden="true">
          <SystemSymbol name="play" size={18} color="#ffffff" />
        </span>
      )}

      <div className="hm-card__body">
        <div className="hm-card__title">{item.title}</div>
        <div className="hm-card__meta">
          {subtitleOverride ??
            `${item.mediaType === 'tv' ? 'Series' : 'Movie'}${item.releaseYear ? ` • ${item.releaseYear}` : ''}`}
        </div>
      </div>

      {wide && progressValue > 0 && (
        <div
          className="hm-card__progress tvos-home-continue-progress"
          role="progressbar"
          aria-label={`${item.title} watched`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressValue)}
        >
          <span style={{ width: `${Math.min(100, Math.max(0, progressValue))}%` }} />
        </div>
      )}
    </button>
  );
});
