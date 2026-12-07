import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APPS } from '../data/apps';
import { useFocusable, useFocusManager } from '../focus/FocusManager';
import { fetchProviderCatalog, fetchTrendingAll } from '../services/tmdb';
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
  upNextItems?: TopShelfHeroItem[];
  nowPlayingMusic?: MediaPlaybackItem | null;
  musicPlaying?: boolean;
  onOpenNowPlaying?: () => void;
  onOpenApp: (id: AppId, focusId?: string) => void;
  onPlayTopShelf: (item: TopShelfHeroItem) => void;
  onMoreInfoTopShelf: (item: TopShelfHeroItem) => void;
  onOpenSearch: () => void;
  onOpenControlCenter: () => void;
}

interface ProviderRailData {
  app: AppDefinition;
  items: TmdbMediaItem[];
}

type ProviderRailStatus = 'loading' | 'ready' | 'error';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  activeProfile,
  upNextItems = [],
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
  const [providerItemsMap, setProviderItemsMap] = useState<Record<string, TopShelfHeroItem[]>>({});
  const [providerRails, setProviderRails] = useState<Record<string, ProviderRailData>>({});
  const [providerRailStatus, setProviderRailStatus] = useState<Record<string, ProviderRailStatus>>(
    () =>
      Object.fromEntries(
        railApps
          .filter((app) => typeof app.tmdbProviderId === 'number')
          .map((app) => [app.id, 'loading' as ProviderRailStatus]),
      ),
  );
  /* The hero starts as a shimmering shape rather than a branded placeholder:
     the provider/trending fetch almost always answers first, so the card that
     finally paints is the real one. */
  const [heroLoading, setHeroLoading] = useState(true);
  /* A provider catalog can legitimately be empty (region, rights, rate limit).
     The banner then falls back to LIVE trending titles instead of a fixed
     branded card, so it is never the same static hero on every visit. */
  const [trendingHero, setTrendingHero] = useState<TopShelfHeroItem[]>([]);
  const wheelLockUntilRef = useRef<number>(0);
  const mainRef = useRef<HTMLElement | null>(null);

  // Fetch live TMDB featured items whenever a Dock provider is focused
  useEffect(() => {
    const pid = activeDockApp.tmdbProviderId;
    if (!pid || providerItemsMap[activeDockApp.id]) return;

    let cancelled = false;
    fetchProviderCatalog(pid, activeDockApp.name)
      .then(({ featured }) => {
        if (cancelled) return;
        const heroItems: TopShelfHeroItem[] = featured.map((item) => ({
          id: `${activeDockApp.id}-${item.mediaType}-${item.id}`,
          tmdbId: item.id,
          mediaType: item.mediaType,
          title: item.title,
          subtitle: item.overview || `Now streaming on ${activeDockApp.name}.`,
          badge: activeDockApp.name,
          category: item.mediaType === 'tv' ? 'Series' : 'Movie',
          rating: `★ ${item.voteAverage.toFixed(1)}${item.releaseYear ? `  •  ${item.releaseYear}` : ''}  •  4K HDR`,
          gradient: activeDockApp.brandGradient ?? 'linear-gradient(120deg, #101826, #1f334d)',
          accentColor: activeDockApp.brandColor ?? '#0a84ff',
          backdropUrl: item.backdropUrl,
          posterUrl: item.posterUrl,
        }));
        setProviderItemsMap((prev) => ({ ...prev, [activeDockApp.id]: heroItems }));
      })
      .catch(() => {
        // Silent fallback to branded gradient card
      });

    return () => {
      cancelled = true;
    };
  }, [activeDockApp, providerItemsMap]);

  useEffect(() => {
    let cancelled = false;
    fetchTrendingAll()
      .then((items) => {
        if (cancelled) return;
        const heroItems: TopShelfHeroItem[] = items
          .filter((item) => item.backdropUrl)
          .slice(0, 8)
          .map((item) => ({
            id: `trending-${item.mediaType}-${item.id}`,
            tmdbId: item.id,
            mediaType: item.mediaType,
            title: item.title,
            subtitle: item.overview || 'Trending on Streamly this week.',
            badge: 'Streamly • Trending',
            category: item.mediaType === 'tv' ? 'Series' : 'Movie',
            rating: `★ ${item.voteAverage.toFixed(1)}${item.releaseYear ? `  •  ${item.releaseYear}` : ''}  •  4K HDR`,
            gradient: 'linear-gradient(120deg, #101826, #1f334d)',
            accentColor: '#0a84ff',
            backdropUrl: item.backdropUrl,
            posterUrl: item.posterUrl,
          }));
        setTrendingHero(heroItems);
      })
      .catch(() => {
        // Offline / blocked: the dock's own provider fallback still renders.
      })
      .finally(() => {
        if (!cancelled) setHeroLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch multi-provider content rails for the Home Screen
  useEffect(() => {
    let cancelled = false;
    railApps.forEach((app) => {
      if (!app.tmdbProviderId) return;
      fetchProviderCatalog(app.tmdbProviderId, app.name)
        .then(({ tv, movies }) => {
          if (cancelled) return;
          const combined = [...tv.slice(0, 6), ...movies.slice(0, 6)];
          if (combined.length > 0) {
            setProviderRails((prev) => ({
              ...prev,
              [app.id]: { app, items: combined },
            }));
          }
          setProviderRailStatus((prev) => ({ ...prev, [app.id]: 'ready' }));
        })
        .catch(() => {
          // An empty or failed provider rail collapses silently; the skeleton
          // must stop rather than shimmering forever.
          if (!cancelled) {
            setProviderRailStatus((prev) => ({ ...prev, [app.id]: 'error' }));
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, [railApps]);

  const isTopShelfFocused =
    activeScope === 'home' &&
    Boolean(focusedId && focusedId.startsWith('topshelf-'));

  const shelfItems = providerItemsMap[activeDockApp.id]?.length
    ? providerItemsMap[activeDockApp.id]
    : trendingHero;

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

  const openMoreInfoFromRail = (app: AppDefinition, item: TmdbMediaItem) => {
    onMoreInfoTopShelf({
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
  };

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

        {/* Up Next & Multi-Provider Content Rails */}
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

          {railApps.map((app) => {
            const rail = providerRails[app.id];
            if (!rail || rail.items.length === 0) {
              if (providerRailStatus[app.id] === 'ready' || providerRailStatus[app.id] === 'error') {
                return null;
              }
              return (
                <TvSkeletonPosterRail
                  key={`rail-skeleton-${app.id}`}
                  label={`Loading ${app.name} highlights`}
                  count={6}
                />
              );
            }
            return (
              <section key={app.id} className="tvos-home-rail-section" aria-label={`${app.name} Highlights`}>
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
                    Featured on {app.name}
                  </h3>
                </div>
                <div
                  className="no-scrollbar tvos-home-rail-track"
                  style={{
                    display: 'flex',
                    gap: '22px',
                    overflowX: 'auto',
                    padding: '10px var(--tvos-safe-horizontal) 18px',
                  }}
                >
                  {rail.items.map((item) => (
                    <HomeRailCard
                      key={`${app.id}-${item.mediaType}-${item.id}`}
                      id={`home-rail-${app.id}-${item.mediaType}-${item.id}`}
                      item={item}
                      onFocusCard={() => setIsGridScrolledDown(true)}
                      onActivate={() => openMoreInfoFromRail(app, item)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
};

const HomeRailCard: React.FC<{
  id: string;
  item: TmdbMediaItem;
  subtitleOverride?: string;
  onFocusCard: () => void;
  onActivate: () => void;
}> = ({ id, item, subtitleOverride, onFocusCard, onActivate }) => {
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
      className="tv-focusable tv-media-card tvos-home-poster-card"
      style={{
        flex: '0 0 clamp(170px, 13.5vw, 220px)',
        aspectRatio: '2 / 3',
        border: 'none',
        background: '#161820',
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        color: '#ffffff',
      }}
    >
      {item.posterUrl && (
        <img
          src={item.posterUrl}
          alt={item.title}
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
    </button>
  );
};
