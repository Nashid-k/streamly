import React, { useEffect, useRef, useState } from 'react';
import { useFocusable } from '../focus/FocusManager';
import { fetchProviderCatalog } from '../services/tmdb';
import type {
  AppDefinition,
  MediaPlaybackItem,
  TmdbMediaItem,
  TopShelfHeroItem,
} from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';
import { TvSkeletonHero, TvSkeletonPosterGrid } from './TvSkeleton';

interface ProviderAppProps {
  app: AppDefinition;
  initialTab?: 'home' | 'movies' | 'tv';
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

export const ProviderApp: React.FC<ProviderAppProps> = ({
  app,
  initialTab = 'home',
  onTabChange,
  onPlayMedia,
  onMoreInfo,
  onOpenSearch,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'home' | 'movies' | 'tv'>(initialTab);
  const [movies, setMovies] = useState<TmdbMediaItem[]>([]);
  const [tv, setTv] = useState<TmdbMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!app.tmdbProviderId) return;
    let cancelled = false;
    setLoading(true);
    fetchProviderCatalog(app.tmdbProviderId, app.name)
      .then((res) => {
        if (cancelled) return;
        setMovies(res.movies);
        setTv(res.tv);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [app.tmdbProviderId, app.name]);

  const hero = activeTab === 'movies' ? movies[0] : activeTab === 'tv' ? tv[0] : tv[0] || movies[0];

  const playTmdbItem = (item: TmdbMediaItem) => {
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
  };

  const openMoreInfoForTmdb = (item: TmdbMediaItem) => {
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
  };

  const handleSelectTab = (nextTab: 'home' | 'movies' | 'tv') => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    onTabChange?.(nextTab);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      {/* Floating Top Bar: Left Back Button | Center Liquid Glass Nav Pill | Right Circular Search */}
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
        {/* Left: Back Button */}
        <div style={{ justifySelf: 'start', pointerEvents: 'auto' }}>
          <ProviderTopPill id="prov-back-home" nextRight="prov-tab-home" onActivate={onClose}>
            <SystemSymbol name="chevronLeft" size={20} />
            <span>Back</span>
          </ProviderTopPill>
        </div>

        {/* Center: Liquid Glass Nav Pill (Home | Movies | TV Shows) */}
        <nav
          aria-label={`${app.name} Navigation`}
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

        {/* Right: Single Circular Search Icon */}
        <div style={{ justifySelf: 'end', pointerEvents: 'auto' }}>
          <ProviderSearchCircle id="prov-search" nextLeft="prov-tab-tv" onActivate={onOpenSearch} />
        </div>
      </header>

      {/* Main Content */}
      <div
        style={{
          padding: '8px var(--tvos-safe-horizontal) max(32px, env(safe-area-inset-bottom))',
          display: 'flex',
          flexDirection: 'column',
          gap: 'clamp(24px, 4vw, 42px)',
        }}
        className="tvos-provider-content"
      >
        {loading && !hero && (
          <TvSkeletonHero variant="provider" label={`Loading ${app.name} catalog`} />
        )}

        {hero && (
          <div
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
            {hero.backdropUrl && (
              <img
                src={hero.backdropUrl}
                alt={hero.title}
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
                {app.name} • Featured {hero.mediaType === 'tv' ? 'Series' : 'Film'} • ★{' '}
                {hero.voteAverage.toFixed(1)}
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
                {hero.overview}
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

        {loading && !hero && (
          <>
            {(activeTab === 'home' || activeTab === 'tv') && (
              <div>
                <h3 style={{ fontSize: '26px', fontWeight: 700, marginBottom: '20px' }}>
                  Popular Series on {app.name}
                </h3>
                <TvSkeletonPosterGrid
                  count={12}
                  heading={false}
                  label={`Loading series on ${app.name}`}
                />
              </div>
            )}

            {(activeTab === 'home' || activeTab === 'movies') && (
              <div>
                <h3 style={{ fontSize: '26px', fontWeight: 700, marginBottom: '20px' }}>
                  Popular Movies on {app.name}
                </h3>
                <TvSkeletonPosterGrid
                  count={12}
                  heading={false}
                  label={`Loading movies on ${app.name}`}
                />
              </div>
            )}
          </>
        )}

        {(activeTab === 'home' || activeTab === 'tv') && tv.length > 0 && (
          <section className="tvos-provider-catalog tvos-provider-catalog--tv">
            <h3 style={{ fontSize: '26px', fontWeight: 700, marginBottom: '20px' }}>
              Popular Series on {app.name}
            </h3>
            <div className="tvos-provider-poster-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(var(--tvos-grid-card-min), 1fr))', gap: 'var(--tvos-space-3)' }}>
              {tv.slice(0, 12).map((item) => (
                <TmdbPosterCard
                  key={`tv-${item.id}`}
                  id={`prov-tv-${item.id}`}
                  item={item}
                  onActivate={() => openMoreInfoForTmdb(item)}
                />
              ))}
            </div>
          </section>
        )}

        {activeTab === 'home' && !loading && tv.length === 0 && (
          <section className="tvos-provider-empty" role="status">
            <h3>TV shows aren’t available right now</h3>
            <p>{app.name} returned no series for this catalogue. Try again later or browse Movies.</p>
          </section>
        )}

        {(activeTab === 'home' || activeTab === 'movies') && movies.length > 0 && (
          <section className="tvos-provider-catalog tvos-provider-catalog--movies">
            <h3 style={{ fontSize: '26px', fontWeight: 700, marginBottom: '20px' }}>
              Popular Movies on {app.name}
            </h3>
            <div className="tvos-provider-poster-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(var(--tvos-grid-card-min), 1fr))', gap: 'var(--tvos-space-3)' }}>
              {movies.slice(0, 12).map((item) => (
                <TmdbPosterCard
                  key={`mov-${item.id}`}
                  id={`prov-mov-${item.id}`}
                  item={item}
                  onActivate={() => openMoreInfoForTmdb(item)}
                />
              ))}
            </div>
          </section>
        )}

        {(activeTab === 'movies' || activeTab === 'tv') && !loading && (activeTab === 'movies' ? movies.length === 0 : tv.length === 0) && (
          <section className="tvos-provider-empty" role="status">
            <h3>{activeTab === 'tv' ? 'No TV shows found' : 'No movies found'}</h3>
            <p>There’s no catalogue to display for this category right now. Please try again shortly.</p>
          </section>
        )}
      </div>
    </div>
  );
};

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
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        height: '44px',
        padding: '0 26px',
        fontSize: '18px',
        fontWeight: 600,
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

const TmdbPosterCard: React.FC<{
  id: string;
  item: TmdbMediaItem;
  onActivate: () => void;
}> = ({ id, item, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-provider',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable tv-media-card"
      style={{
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
          background: 'linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.88) 100%)',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <div style={{ fontSize: '16px', fontWeight: 700, lineHeight: 1.2 }}>{item.title}</div>
        <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)', marginTop: '4px' }}>
          ★ {item.voteAverage.toFixed(1)} {item.releaseYear ? `• ${item.releaseYear}` : ''}
        </div>
      </div>
    </button>
  );
};
