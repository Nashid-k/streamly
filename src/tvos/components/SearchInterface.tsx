import React, { useEffect, useState } from 'react';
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
  // The initial (empty-query) fetch is already in flight on first paint, so the
  // result stage starts busy instead of flashing an empty "Trending" grid.
  const [loading, setLoading] = useState(true);

  const trimmed = query.trim();

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      onQueryStateChange?.(trimmed, category);
      setLoading(true);
      Promise.all([
        searchTmdbMulti(trimmed).catch(() => [] as TmdbMediaItem[]),
        trimmed || category === 'music'
          ? searchMusicTracks(trimmed || 'top hits').catch(() => [] as MusicTrackItem[])
          : Promise.resolve([] as MusicTrackItem[]),
      ]).then(([tmdb, music]) => {
        if (!cancelled) {
          setTmdbResults(tmdb);
          setMusicResults(music);
          setLoading(false);
        }
      });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, category, onQueryStateChange]);

  const filteredTmdb = tmdbResults.filter((item) => {
    if (category === 'movie') return item.mediaType === 'movie';
    if (category === 'tv') return item.mediaType === 'tv';
    if (category === 'all') return true;
    return false;
  });

  const matchingApps = APPS.filter(
    (a) => !trimmed || a.name.toLowerCase().includes(trimmed.toLowerCase())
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

  const topResult = trimmed && (category === 'all' || category === 'movie' || category === 'tv')
    ? filteredTmdb[0]
    : undefined;

  return (
    <div
      role="dialog"
      aria-label="Search"
      className="tvos-search-interface"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 55,
        background: 'rgba(8, 10, 16, 0.72)',
        backdropFilter: 'blur(52px) saturate(1.4)',
        WebkitBackdropFilter: 'blur(52px) saturate(1.4)',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
      }}
    >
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
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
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
          ) : (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px',
                fontWeight: 600,
                color: 'rgba(255,255,255,0.58)',
              }}
            >
              <SystemSymbol name="mic" size={16} />
              <span>Dictation Ready</span>
            </div>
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
        key={category}
        aria-busy={loading}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '28px', overflowY: 'auto', padding: '4px' }}
        className="no-scrollbar tvos-pane-fade tvos-search-results"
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
            <h3 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: 'var(--tvos-text-secondary)' }}>
              {trimmed
                ? `${category === 'movie' ? 'Movies' : category === 'tv' ? 'TV Shows' : 'Movies & TV Shows'}`
                : 'Trending on Apple TV'}
            </h3>
            {loading && filteredTmdb.length === 0 ? (
              <TvSkeletonPosterGrid
                count={10}
                heading={false}
                label="Searching movies and series"
              />
            ) : filteredTmdb.length === 0 && !loading ? (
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
        {category === 'music' && loading && musicResults.length === 0 && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: 'var(--tvos-text-secondary)' }}>
              Apple Music
            </h3>
            <TvSkeletonPosterGrid count={10} heading={false} label="Searching Apple Music" />
          </div>
        )}

        {(category === 'music' || (category === 'all' && trimmed && musicResults.length > 0)) && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: 'var(--tvos-text-secondary)' }}>
              Apple Music
            </h3>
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
          </div>
        )}

        {/* Search in Apps Launcher */}
        {(category === 'all' || category === 'apps') && matchingApps.length > 0 && (
          <div>
            <h3 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '14px', color: 'var(--tvos-text-secondary)' }}>
              Search in Apps
            </h3>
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

const TopResultSpotlight: React.FC<{
  item: TmdbMediaItem;
  onActivate: () => void;
}> = ({ item, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `search-top-${item.mediaType}-${item.id}`,
    scope: 'search',
    onActivate,
  });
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
      {bgImg && (
        <img
          src={bgImg}
          alt={item.title}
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
};

const SearchResultCard: React.FC<{
  id: string;
  item: TmdbMediaItem;
  onActivate: () => void;
}> = ({ id, item, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'search',
    onActivate,
  });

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
      {bgImg && (
        <img
          src={bgImg}
          alt={item.title}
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
};

const SearchMusicCard: React.FC<{
  id: string;
  track: MusicTrackItem;
  onActivate: () => void;
}> = ({ id, track, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'search',
    onActivate,
  });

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
      {track.artworkUrl && (
        <img
          src={track.artworkUrl}
          alt={track.title}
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
};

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
