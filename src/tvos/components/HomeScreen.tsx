import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APPS } from '../data/apps';
import { useFocusable, useFocusManager } from '../focus/FocusManager';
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
  upNextItems?: TopShelfHeroItem[];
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

const RAILS_INITIAL = 5;
const RAILS_STEP = 3;

function homeBlueprints(): ProviderRailBlueprint[] {
  // Mix: strong global rails first, then a "Popular on {Provider}" rail per service.
  const base = buildHomeRailBlueprints();
  const providerRails: ProviderRailBlueprint[] = APPS.filter((a) => a.tmdbProviderId != null).map((app) => ({
    id: `home-provider-${app.id}`,
    title: `Popular on ${app.name}`,
    subtitle: `Movies and series streaming on ${app.name}`,
    // Movie+TV mix: use movie discover as primary; we'll fetch both in a custom way below.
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
  upNextItems = [],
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
  const { activeScope, focusedId, setFocus } = useFocusManager();
  const dockApps = useMemo(() => APPS.filter((a) => a.inDock), []);
  const gridApps = useMemo(() => APPS.filter((a) => !a.inDock), []);
  const railApps = useMemo(
    () => APPS.filter((a) => typeof a.tmdbProviderId === 'number').slice(0, 6),
    []
  );

  const [activeDockApp, setActiveDockApp] = useState<AppDefinition>(dockApps[0]);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [isGridScrolledDown, setIsGridScrolledDown] = useState(false);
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

  const wheelLockUntilRef = useRef<number>(0);
  const mainRef = useRef<HTMLElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRailIds = useRef<Set<string>>(new Set());

  // Fetch provider hero catalogs for Top Shelf (kept, but authentic TMDB provider discover)
  useEffect(() => {
    let cancelled = false;
    railApps.forEach((app) => {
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
    });
    return () => {
      cancelled = true;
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
      const batchSize = 3;
      for (let i = 0; i < toLoad.length; i += batchSize) {
        const batch = toLoad.slice(i, i + batchSize);
        const results = await Promise.all(batch.map((bp) => buildCatalogRail(bp.id, bp.title, bp.query, bp.subtitle, { ranked: bp.ranked, limit: bp.limit })));
        if (cancelled) return;
        const ready = results.filter((r): r is CatalogRail => r !== null);

        // For provider mix rails, also fetch TV page 1 and merge for a richer row.
        const enriched = await Promise.all(ready.map(async (rail) => {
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
            // Interleave movie/tv for variety.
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
        }));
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
      { root, rootMargin: '700px 0px' },
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, [blueprints.length, visibleRailCount, railsLoading]);

  const loadMoreForRail = useCallback(async (railId: string) => {
    const rail = rails.find((r) => r.id === railId);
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
  }, [rails]);

  const isTopShelfFocused =
    activeScope === 'home' &&
    Boolean(focusedId && focusedId.startsWith('topshelf-'));

  const activeProviderCatalog = providerCatalogs[activeDockApp.id];
  const activeProviderIndex = railApps.findIndex((app) => app.id === activeDockApp.id);
  const titlesClaimedByEarlierProviders = new Set(
    railApps.slice(0, Math.max(0, activeProviderIndex)).flatMap((app) =>
      (providerCatalogs[app.id]?.featured ?? []).map((item) => `${item.mediaType}:${item.id}`),
    ),
  );
  const shelfItems: TopShelfHeroItem[] = (activeProviderCatalog?.featured ?? [])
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
  const heroLoading = providerRailStatus[activeDockApp.id] === 'loading';

  const handleFocusDockApp = (app: AppDefinition) => {
    const isRemoteInput = document.body.getAttribute('data-input-mode') === 'remote';
    if (isRemoteInput && Date.now() >= wheelLockUntilRef.current) {
      setIsGridScrolledDown(false);
    }
    if (activeDockApp.id !== app.id) {
      setActiveDockApp(app);
      setCarouselIndex(0);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    const scrollTop = mainRef.current?.scrollTop ?? 0;
    if (e.deltaY > 18 && !isGridScrolledDown) {
      wheelLockUntilRef.current = now + 650;
      setIsGridScrolledDown(true);
    } else if (
      e.deltaY < -18 &&
      isGridScrolledDown &&
      scrollTop <= 4 &&
      now >= wheelLockUntilRef.current - 250
    ) {
      setIsGridScrolledDown(false);
      setFocus(`dock-${activeDockApp.id}`);
    }
  };

  const openMoreInfoFromItem = useCallback((app: AppDefinition | null, item: TmdbMediaItem) => {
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
  }, [onMoreInfoTopShelf]);

  return (
    <main
      ref={mainRef}
      aria-label="Apple TV Home Screen"
      onWheel={handleWheel}
      className="no-scrollbar tvos-home-screen"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-start',
        overflowX: 'hidden',
        overflowY: 'auto',
      }}
    >
      {/* Top-right Mouse-friendly Webapp Quick Controls */}
      <div
        className="tvos-home-topbar"
        style={{
          position: 'absolute',
          top: 'var(--tvos-safe-vertical)',
          right: 'var(--tvos-safe-horizontal)',
          zIndex: 25,
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        {nowPlayingMusic && onOpenNowPlaying && (
          <button
            type="button"
            onClick={onOpenNowPlaying}
            title={`Now Playing: ${nowPlayingMusic.title}`}
            className="liquid-glass-pill"
            style={{
              height: '44px',
              padding: '0 16px 0 8px',
              fontSize: '14px',
              fontWeight: 600,
              maxWidth: '240px',
            }}
          >
            <span
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                overflow: 'hidden',
                background: nowPlayingMusic.gradient,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {nowPlayingMusic.artworkUrl ? (
                <img
                  src={nowPlayingMusic.artworkUrl}
                  alt=""
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <SystemSymbol name="waveform" size={14} color="#ff375f" />
              )}
            </span>
            <span
              className={musicPlaying ? undefined : 'tvos-eq-paused'}
              style={{ display: 'inline-flex', alignItems: 'flex-end', gap: '2px', height: '12px', color: '#ff375f', flexShrink: 0 }}
            >
              <span className="tvos-eq-bar" />
              <span className="tvos-eq-bar" />
              <span className="tvos-eq-bar" />
            </span>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {nowPlayingMusic.title}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSearch}
          title="Search Movies & Shows"
          className="liquid-glass-pill"
          style={{ height: '44px', padding: '0 18px', fontSize: '15px', fontWeight: 600 }}
        >
          <SystemSymbol name="search" size={16} />
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          title="Open Watch History"
          aria-label="Open Watch History"
          className="liquid-glass-pill tvos-history-shortcut"
          style={{ height: '44px', padding: '0 16px', fontSize: '15px', fontWeight: 600 }}
        >
          <SystemSymbol name="history" size={17} />
          <span>History</span>
        </button>

        <button
          type="button"
          onClick={onOpenControlCenter}
          title={`Control Center & Profiles (${activeProfile.name})`}
          className="liquid-glass-pill"
          style={{ height: '44px', padding: '0 16px 0 8px', fontSize: '15px', fontWeight: 600 }}
        >
          <span
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              background: activeProfile.accent,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 700,
              border: '1.5px solid rgba(255,255,255,0.45)',
            }}
          >
            {activeProfile.initials}
          </span>
          <span>Control Center</span>
        </button>
      </div>

      {heroLoading && shelfItems.length === 0 ? (
        <TvSkeletonHero variant="home" label="Loading featured titles" />
      ) : (
        <TopShelf
          activeApp={activeDockApp}
          items={shelfItems}
          carouselIndex={carouselIndex}
          isTopShelfFocused={isTopShelfFocused}
          isGridScrolledDown={isGridScrolledDown}
          dockReturnFocusId={`dock-${activeDockApp.id}`}
          onSelectCarouselIndex={setCarouselIndex}
          onPlayItem={onPlayTopShelf}
          onMoreInfo={onMoreInfoTopShelf}
        />
      )}

      <div className="tvos-home-personal-rails">
          {continueWatchingItems.length > 0 && (
            <section className="tvos-home-rail-section tvos-home-continue-section" aria-label="Continue Watching">
              <div className="tvos-home-rail-heading">
                <div>
                  <h3>Continue Watching</h3>
                  <p>Pick up exactly where you left off</p>
                </div>
                <button type="button" className="tvos-home-see-all" onClick={onOpenHistory} aria-label="View all watch history">
                  View all <SystemSymbol name="chevronRight" size={16} />
                </button>
              </div>
              <div className="no-scrollbar tvos-home-rail-track tvos-home-continue-track" aria-label="Continue watching titles">
                {continueWatchingItems.map((continueItem) => (
                  <HomeRailCard
                    key={`continue-${continueItem.id}`}
                    id={`home-continue-${continueItem.id}`}
                    item={{
                      id: continueItem.tmdbId ?? 0,
                      mediaType: continueItem.mediaType ?? 'movie',
                      title: continueItem.title,
                      overview: continueItem.subtitle,
                      backdropUrl: continueItem.backdropUrl ?? null,
                      posterUrl: continueItem.posterUrl ?? null,
                      voteAverage: 0,
                      releaseYear: '',
                    }}
                    progressValue={continueItem.progressValue}
                    subtitleOverride={`${Math.round(continueItem.progressValue)}% watched • Resume`}
                    wide
                    onFocusCard={() => setIsGridScrolledDown(true)}
                    onActivate={() => onResumeContinueWatching?.(continueItem)}
                  />
                ))}
              </div>
            </section>
          )}
      </div>

      <div
        style={{
          paddingTop: isGridScrolledDown ? 'clamp(64px, 9vh, 96px)' : '0px',
          transition: 'padding-top 560ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <AppDock
          apps={dockApps}
          receded={isTopShelfFocused}
          onFocusApp={handleFocusDockApp}
          onOpenApp={onOpenApp}
        />

        <AppGrid
          apps={gridApps}
          onFocusGridApp={() => setIsGridScrolledDown(true)}
          onOpenApp={onOpenApp}
        />

        <div
          className="tvos-home-rails"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '38px',
            paddingBottom: 'var(--tvos-safe-vertical)',
          }}
        >
          {upNextItems.length > 0 && (
            <section className="tvos-home-rail-section" aria-label="Up Next Watchlist">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 var(--tvos-safe-horizontal)',
                  marginBottom: '16px',
                }}
              >
                <h3
                  style={{
                    fontFamily: 'var(--tvos-font-display)',
                    fontSize: '26px',
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                  }}
                >
                  Up Next • {activeProfile.name}
                </h3>
              </div>
              <div
                className="no-scrollbar"
                style={{
                  display: 'flex',
                  gap: '22px',
                  overflowX: 'auto',
                  padding: '10px var(--tvos-safe-horizontal) 18px',
                }}
              >
                {upNextItems.map((upItem) => (
                  <HomeRailCard
                    key={`upnext-${upItem.id}`}
                    id={`home-upnext-${upItem.id}`}
                    item={{
                      id: upItem.tmdbId ?? 0,
                      mediaType: upItem.mediaType ?? 'movie',
                      title: upItem.title,
                      overview: upItem.subtitle,
                      backdropUrl: upItem.backdropUrl ?? null,
                      posterUrl: upItem.posterUrl ?? null,
                      voteAverage: 0,
                      releaseYear: '',
                    }}
                    subtitleOverride={upItem.badge ? `${upItem.badge} • ${upItem.category}` : upItem.category}
                    onFocusCard={() => setIsGridScrolledDown(true)}
                    onActivate={() => onMoreInfoTopShelf(upItem)}
                  />
                ))}
              </div>
            </section>
          )}

          {railsLoading && rails.length === 0 &&
            Array.from({ length: 4 }).map((_, i) => (
              <TvSkeletonPosterRail key={`home-rail-skel-${i}`} label="Loading titles" count={8} />
            ))}

          {rails.map((rail) => (
            <HomeRailSection
              key={rail.id}
              rail={rail}
              onFocusCard={() => setIsGridScrolledDown(true)}
              onMoreInfo={(item) => openMoreInfoFromItem(null, item)}
              onLoadMore={() => loadMoreForRail(rail.id)}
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

const HomeRailSection: React.FC<{
  rail: CatalogRail;
  onFocusCard: () => void;
  onMoreInfo: (item: TmdbMediaItem) => void;
  onLoadMore: () => void;
}> = ({ rail, onFocusCard, onMoreInfo, onLoadMore }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !rail.hasMore) return undefined;
    const onScroll = () => {
      const remaining = el.scrollWidth - el.scrollLeft - el.clientWidth;
      if (remaining < 700) onLoadMore();
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [rail.hasMore, rail.id, rail.page, onLoadMore]);

  return (
    <section className={`tvos-home-rail-section${rail.ranked ? ' tvos-ranked-rail' : ''}`} aria-label={rail.title}>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          padding: '0 var(--tvos-safe-horizontal)',
          marginBottom: '16px',
          gap: '16px',
        }}
      >
        <div>
          <h3
            style={{
              fontFamily: 'var(--tvos-font-display)',
              fontSize: '26px',
              fontWeight: 700,
              letterSpacing: '-0.01em',
              marginBottom: rail.subtitle ? '4px' : 0,
            }}
          >
            {rail.title}
          </h3>
          {rail.subtitle && <p style={{ fontSize: '14px', opacity: 0.72 }}>{rail.subtitle}</p>}
        </div>
      </div>
      <div
        ref={scrollerRef}
        className={`no-scrollbar tvos-home-rail-track${rail.ranked ? ' tvos-provider-ranked-track' : ''}`}
        style={{
          display: 'flex',
          gap: rail.ranked ? '10px' : '22px',
          overflowX: 'auto',
          padding: rail.ranked ? '10px max(var(--tvos-safe-horizontal), 4vw) 18px' : '10px var(--tvos-safe-horizontal) 18px',
          alignItems: rail.ranked ? 'flex-end' : undefined,
        }}
      >
        {rail.items.map((item, index) => (
          rail.ranked ? (
            <div key={`${rail.id}-${item.mediaType}-${item.id}`} className="tvos-ranked-item">
              <span className="tvos-ranked-num" aria-hidden="true">{index + 1}</span>
              <HomeRailCard
                id={`home-rail-${rail.id}-${item.mediaType}-${item.id}`}
                item={item}
                onFocusCard={onFocusCard}
                onActivate={() => onMoreInfo(item)}
              />
            </div>
          ) : (
            <HomeRailCard
              key={`${rail.id}-${item.mediaType}-${item.id}`}
              id={`home-rail-${rail.id}-${item.mediaType}-${item.id}`}
              item={item}
              onFocusCard={onFocusCard}
              onActivate={() => onMoreInfo(item)}
            />
          )
        ))}
        {rail.hasMore && !rail.ranked && (
          <div style={{ flex: '0 0 120px', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.6, fontSize: '14px' }}>
            Loading more…
          </div>
        )}
      </div>
    </section>
  );
};

const HomeRailCard: React.FC<{
  id: string;
  item: TmdbMediaItem;
  subtitleOverride?: string;
  wide?: boolean;
  progressValue?: number;
  onFocusCard: () => void;
  onActivate: () => void;
}> = ({ id, item, subtitleOverride, wide = false, progressValue = 0, onFocusCard, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'home',
    onFocus: onFocusCard,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className={`tv-focusable tv-media-card tvos-home-poster-card${wide ? ' tvos-home-continue-card' : ''}`}
      aria-label={wide ? `${item.title}, ${Math.round(progressValue)} percent watched. Resume` : item.title}
      style={{
        flex: wide ? '0 0 clamp(250px, 28vw, 390px)' : '0 0 clamp(170px, 13.5vw, 220px)',
        aspectRatio: wide ? '16 / 9' : '2 / 3',
        border: 'none',
        background: '#161820',
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        color: '#ffffff',
      }}
    >
      {(wide ? item.backdropUrl || item.posterUrl : item.posterUrl || item.backdropUrl) && (
        <img
          src={wide ? item.backdropUrl || item.posterUrl : item.posterUrl || item.backdropUrl}
          alt={wide ? "" : item.title}
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, transparent 52%, rgba(0, 0, 0, 0.9) 100%)',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <div
          style={{
            fontSize: '15px',
            fontWeight: 700,
            lineHeight: 1.2,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {item.title}
        </div>
        <div style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.74)', marginTop: '4px' }}>
          {subtitleOverride ??
            `★ ${item.voteAverage.toFixed(1)}${item.releaseYear ? ` • ${item.releaseYear}` : ''}`}
        </div>
      </div>
      {wide && progressValue > 0 && (
        <div className="tvos-home-continue-progress" role="progressbar" aria-label={`${item.title} watched`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressValue)}>
          <span style={{ width: `${Math.min(100, Math.max(0, progressValue))}%` }} />
        </div>
      )}
    </button>
  );
};
