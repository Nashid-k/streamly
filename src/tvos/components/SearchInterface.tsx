import React, { useEffect, useMemo, useState } from 'react';
import { tmdbBackdropSrcSet, tmdbPosterSrcSet } from '../../utils/artwork';
import { APPS } from '../data/apps';
import { useFocusable } from '../focus/FocusManager';
import { searchMusicTracks } from '../services/music';
import { searchTmdbMulti } from '../services/tmdb';
import type {
  AppId,
  MediaPlaybackItem,
  MusicTrackItem,
  TmdbMediaItem,
  TopShelfHeroItem,
} from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';
import { TvSkeletonPosterGrid } from './TvSkeleton';

interface SearchInterfaceProps {
  initialQuery?: string;
  initialCategory?: SearchCategory;
  onQueryStateChange?: (query: string, category: SearchCategory) => void;
  onOpenApp: (id: AppId) => void;
  onMoreInfo: (item: TopShelfHeroItem) => void;
  onPlayMedia?: (item: MediaPlaybackItem) => void;
  onClose: () => void;
}

type SearchCategory = 'all' | 'movie' | 'tv' | 'music' | 'apps';

const SEARCH_CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
  { id: 'music', label: 'Music' },
  { id: 'apps', label: 'Apps' },
];

export const SearchInterface: React.FC<SearchInterfaceProps> = ({
  initialQuery = '',
  initialCategory = 'all',
  onQueryStateChange,
  onOpenApp,
  onMoreInfo,
  onPlayMedia,
  onClose,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<SearchCategory>(initialCategory);
  const [tmdbResults, setTmdbResults] = useState<TmdbMediaItem[]>([]);
  const [musicResults, setMusicResults] = useState<MusicTrackItem[]>([]);
  const [tmdbLoading, setTmdbLoading] = useState(true);
  const [musicLoading, setMusicLoading] = useState(false);
  const [tmdbError, setTmdbError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const trimmed = query.trim();

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  // Keep URL query/category synced cleanly without re-triggering TMDB search on tab switch.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onQueryStateChange?.(trimmed, category);
    }, trimmed ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [trimmed, category, onQueryStateChange]);

  // Fetch movies & TV once per query change — switching All/Movies/TV Shows/Apps
  // filters the already-fetched results immediately without network churn.
  useEffect(() => {
    let cancelled = false;
    setTmdbLoading(true);
    setTmdbError(false);

    const delay = trimmed ? 220 : 0;
    const timer = window.setTimeout(() => {
      searchTmdbMulti(trimmed)
        .then((tmdb) => {
          if (cancelled) return;
          setTmdbResults(tmdb);
          setTmdbLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setTmdbResults([]);
          setTmdbError(true);
          setTmdbLoading(false);
        });
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, retryToken]);

  // Fetch Apple Music results only when there is a search query or the Music tab is active.
  useEffect(() => {
    const shouldFetchMusic = Boolean(trimmed) || category === 'music';
    if (!shouldFetchMusic) {
      setMusicResults([]);
      setMusicLoading(false);
      return undefined;
    }

    let cancelled = false;
    setMusicLoading(true);
    const delay = trimmed ? 220 : 0;
    const timer = window.setTimeout(() => {
      searchMusicTracks(trimmed || 'top hits')
        .then((music) => {
          if (cancelled) return;
          setMusicResults(music);
          setMusicLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setMusicResults([]);
          setMusicLoading(false);
        });
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, category, retryToken]);

  const filteredTmdb = useMemo(
    () =>
      tmdbResults.filter((item) => {
        if (category === 'movie') return item.mediaType === 'movie';
        if (category === 'tv') return item.mediaType === 'tv';
        if (category === 'all') return true;
        return false;
      }),
    [tmdbResults, category],
  );

  const matchingApps = useMemo(
    () =>
      APPS.filter(
        (a) => !trimmed || a.name.toLowerCase().includes(trimmed.toLowerCase()),
      ),
    [trimmed],
  );

  const openTmdbMoreInfo = (item: TmdbMediaItem) => {
    onMoreInfo({
      id: `tmdb-${item.mediaType}-${item.id}`,
      tmdbId: item.id,
      mediaType: item.mediaType,
      title: item.title,
      subtitle: item.overview || 'Now streaming.',
      badge: 'TMDB',
      category: item.mediaType === 'tv' ? 'Series' : 'Movie',
      rating: `★ ${item.voteAverage.toFixed(1)}${item.releaseYear ? `  •  ${item.releaseYear}` : ''}  •  4K HDR`,
      gradient: 'linear-gradient(125deg, #0b1924 0%, #16334a 100%)',
      accentColor: '#0a84ff',
      backdropUrl: item.backdropUrl,
      posterUrl: item.posterUrl,
    });
  };

  const playMusicResult = (track: MusicTrackItem) => {
    onPlayMedia?.({
      id: track.id,
      title: track.title,
      subtitle: track.artist,
      kind: 'music',
      durationSec: track.durationSec,
      gradient: track.gradient,
      artworkUrl: track.artworkUrl,
      audioUrl: track.previewUrl,
      badge: track.previewUrl ? `${track.source} • Audio Preview` : track.source,
      audioFormat: track.format,
      musicDetails: {
        artist: track.artist,
        album: track.album,
        genre: track.genre,
        releaseDate: track.releaseDate || track.releaseYear,
        trackNumber: track.trackNumber,
        trackCount: track.trackCount,
        isExplicit: track.isExplicit,
        fullDurationSec: track.fullDurationSec,
        source: track.source,
      },
    });
  };

  const topResult =
    trimmed && (category === 'all' || category === 'movie' || category === 'tv')
      ? filteredTmdb[0]
      : undefined;

  const isBusy = tmdbLoading || musicLoading;

  return (
    <div
      role="dialog"
      aria-label="Search"
      className="tvos-search-interface"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 55,
        background: 'rgba(8, 10, 16, 0.96)',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
      }}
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
        Search
      </h1>
      {/* tvOS 27 Top Search Toolbar */}
      <div className="tvos-search-toolbar" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <SearchCloseButton onActivate={onClose} />

        <div
          className="liquid-glass-surface tvos-search-input-shell"
          style={{
            flex: 1,
            height: '62px',
            borderRadius: '999px',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <SystemSymbol name="search" size={22} color="rgba(255,255,255,0.78)" />
          <input
            type="search"
            aria-label="Search movies, shows, music and apps"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Movies, Shows, Music, and Apps"
            autoFocus
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#ffffff',
              fontSize: '22px',
              fontFamily: 'var(--tvos-font-text)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              style={{
                background: 'rgba(255,255,255,0.18)',
                border: 'none',
                borderRadius: '999px',
                color: '#fff',
                padding: '6px 14px',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Segmented Liquid Glass Category Filter Bar */}
      <div className="tvos-search-filter-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div
          role="tablist"
          aria-label="Search Categories"
          className="liquid-glass-surface tvos-search-category-list"
          style={{
            display: 'inline-flex',
            gap: '6px',
            padding: '5px',
            borderRadius: '999px',
          }}
        >
          {SEARCH_CATEGORIES.map((cat) => (
            <SearchCategoryTab
              key={cat.id}
              id={`search-cat-${cat.id}`}
              label={cat.label}
              selected={category === cat.id}
              onActivate={() => setCategory(cat.id)}
            />
          ))}
        </div>
      </div>

      {/* Scrollable Results Stage */}
      <div
        aria-busy={isBusy}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '28px', overflowY: 'auto', padding: '4px' }}
        className="no-scrollbar tvos-search-results"
      >
        {/* Top Result Spotlight when querying */}
        {topResult && (
          <TopResultSpotlight
            item={topResult}
            onActivate={() => openTmdbMoreInfo(topResult)}
          />
        )}

        {/* Movies & TV Shows Grid */}
        {(category === 'all' || category === 'movie' || category === 'tv') && (
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: 'var(--tvos-text-secondary)' }}>
              {trimmed
                ? `${category === 'movie' ? 'Movies' : category === 'tv' ? 'TV Shows' : 'Movies & TV Shows'}`
                : 'Trending Now'}
            </h2>
            {tmdbLoading && filteredTmdb.length === 0 ? (
              <TvSkeletonPosterGrid
                count={10}
                heading={false}
                label="Searching movies and series"
              />
            ) : tmdbError && filteredTmdb.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '14px' }}>
                <div style={{ fontSize: '17px', color: 'var(--tvos-text-secondary)' }}>
                  Could not reach the catalog right now.
                </div>
                <button
                  type="button"
                  onClick={() => setRetryToken((n) => n + 1)}
                  className="tv-focusable liquid-glass-pill"
                  style={{ height: '42px', padding: '0 18px', fontSize: '15px', fontWeight: 600 }}
                >
                  Try again
                </button>
              </div>
            ) : filteredTmdb.length === 0 && !tmdbLoading ? (
              <div style={{ fontSize: '17px', color: 'var(--tvos-text-secondary)' }}>
                No matching titles found.
              </div>
            ) : (
              <div className="tvos-search-result-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(var(--tvos-grid-poster-min), 1fr))', gap: 'var(--tvos-space-3)' }}>
                {filteredTmdb.slice(0, 15).map((item) => (
                  <SearchResultCard
                    key={`${item.mediaType}-${item.id}`}
                    id={`search-tmdb-${item.mediaType}-${item.id}`}
                    item={item}
                    onActivate={() => openTmdbMoreInfo(item)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Music Results */}
        {category === 'music' && musicLoading && musicResults.length === 0 && (
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: 'var(--tvos-text-secondary)' }}>
              Apple Music
            </h2>
            <TvSkeletonPosterGrid count={10} cardAspect="square" heading={false} label="Searching Apple Music" />
          </div>
        )}

        {(category === 'music' || (category === 'all' && trimmed && musicResults.length > 0)) && (
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: 'var(--tvos-text-secondary)' }}>
              Apple Music
            </h2>
            {musicResults.length === 0 && !musicLoading ? (
              <div style={{ fontSize: '17px', color: 'var(--tvos-text-secondary)' }}>
                No matching tracks found.
              </div>
            ) : (
              <div className="tvos-search-result-grid tvos-search-music-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(var(--tvos-grid-poster-min), 1fr))', gap: 'var(--tvos-space-3)' }}>
                {musicResults.slice(0, 10).map((track) => (
                  <SearchMusicCard
                    key={track.id}
                    id={`search-music-${track.id}`}
                    track={track}
                    onActivate={() => playMusicResult(track)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Search in Apps Launcher */}
        {(category === 'all' || category === 'apps') && matchingApps.length > 0 && (
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '14px', color: 'var(--tvos-text-secondary)' }}>
              Search in Apps
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              {matchingApps.map((app) => (
                <SearchAppPill
                  key={app.id}
                  id={`search-app-${app.id}`}
                  label={app.name}
                  onActivate={() => onOpenApp(app.id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const SearchCloseButton: React.FC<{ onActivate: () => void }> = ({ onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'search-close',
    scope: 'search',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '58px', padding: '0 22px', fontSize: '18px', fontWeight: 600 }}
    >
      <SystemSymbol name="chevronLeft" size={18} />
      <span>Back</span>
    </button>
  );
};

const SearchCategoryTab: React.FC<{
  id: string;
  label: string;
  selected: boolean;
  onActivate: () => void;
}> = ({ id, label, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'search',
    selected,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      role="tab"
      aria-selected={selected}
      className="tv-focusable liquid-glass-nav-tab"
      style={{ height: '40px', padding: '0 22px', fontSize: '16px', fontWeight: 600 }}
    >
      {label}
    </button>
  );
};

const TopResultSpotlight = React.memo<{
  item: TmdbMediaItem;
  onActivate: () => void;
}>(({ item, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `search-top-${item.mediaType}-${item.id}`,
    scope: 'search',
    onActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);
  const bgImg = item.backdropUrl || item.posterUrl;

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable tv-media-card tvos-search-spotlight"
      style={{
        height: '210px',
        borderRadius: '26px',
        background: '#141720',
        border: 'none',
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        color: '#ffffff',
        flexShrink: 0,
      }}
    >
      {bgImg && !imgFailed && (
        <img
          src={bgImg}
          srcSet={item.backdropUrl ? tmdbBackdropSrcSet(bgImg) : tmdbPosterSrcSet(bgImg)}
          sizes="(max-width: 700px) 94vw, 88vw"
          alt={item.title}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.72 }}
        />
      )}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          padding: '28px 34px',
          background: 'linear-gradient(90deg, rgba(6,8,12,0.94) 0%, rgba(6,8,12,0.58) 55%, rgba(6,8,12,0.18) 100%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0a84ff' }}>
          Top Result • {item.mediaType === 'tv' ? 'Series' : 'Movie'}
        </div>
        <div style={{ fontFamily: 'var(--tvos-font-display)', fontSize: '34px', fontWeight: 700, lineHeight: 1.1 }}>
          {item.title}
        </div>
        <div
          style={{
            fontSize: '15px',
            color: 'rgba(255,255,255,0.78)',
            maxWidth: '680px',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {item.overview}
        </div>
      </div>
    </button>
  );
});

const SearchResultCard = React.memo<{
  id: string;
  item: TmdbMediaItem;
  onActivate: () => void;
}>(({ id, item, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'search',
    onActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);

  const bgImg = item.posterUrl || item.backdropUrl;

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable tv-media-card tvos-search-result-card"
      style={{
        width: '100%',
        aspectRatio: '2 / 3',
        background: '#161820',
        border: 'none',
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        color: '#ffffff',
      }}
    >
      {bgImg && !imgFailed && (
        <img
          src={bgImg}
          srcSet={item.posterUrl ? tmdbPosterSrcSet(bgImg) : tmdbBackdropSrcSet(bgImg)}
          sizes="(max-width: 640px) 44vw, 200px"
          alt={item.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      )}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          padding: '16px',
          background: 'linear-gradient(180deg, transparent 48%, rgba(0,0,0,0.9) 100%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <div style={{ fontSize: '16px', fontWeight: 700, lineHeight: 1.2 }}>{item.title}</div>
        <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.78)', marginTop: '4px' }}>
          {item.mediaType === 'tv' ? 'Series' : 'Movie'} • ★ {item.voteAverage.toFixed(1)}
          {item.releaseYear ? ` • ${item.releaseYear}` : ''}
        </div>
      </div>
    </button>
  );
});

const SearchMusicCard = React.memo<{
  id: string;
  track: MusicTrackItem;
  onActivate: () => void;
}>(({ id, track, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'search',
    onActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable tv-media-card tvos-search-music-card"
      style={{
        width: '100%',
        aspectRatio: '1 / 1',
        background: track.gradient,
        border: 'none',
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        color: '#ffffff',
      }}
    >
      {track.artworkUrl && !imgFailed && (
        <img
          src={track.artworkUrl}
          alt={track.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      )}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          padding: '16px',
          background: 'linear-gradient(180deg, transparent 35%, rgba(0,0,0,0.9) 100%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#ff375f', marginBottom: '4px' }}>
          Music • {track.genre || track.format}
        </div>
        <div style={{ fontSize: '16px', fontWeight: 700, lineHeight: 1.2 }}>{track.title}</div>
        <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.78)', marginTop: '3px' }}>{track.artist}</div>
      </div>
    </button>
  );
});

const SearchAppPill: React.FC<{
  id: string;
  label: string;
  onActivate: () => void;
}> = ({ id, label, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'search',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '48px', padding: '0 22px', fontSize: '16px', fontWeight: 600 }}
    >
      {label}
    </button>
  );
};
