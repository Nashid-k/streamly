import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tmdbBackdropSrcSet, tmdbPosterSrcSet } from '../../utils/artwork';
import { logWarn } from '../../utils/debugLogger';
import { rankSearchResults } from '../../utils/searchRanking';
import { APPS } from '../data/apps';
import { useFocusable } from '../focus/FocusManager';
import { searchMusicTracks } from '../services/music';
import { searchTmdbMulti, searchTmdbPeople } from '../services/tmdb';
import type {
  AppDefinition,
  AppId,
  MediaPlaybackItem,
  MusicTrackItem,
  TmdbMediaItem,
  TmdbPersonSearchItem,
  TopShelfHeroItem,
} from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';
import { TvSkeletonPosterGrid } from './TvSkeleton';
import '../styles/search.css';

export type SearchCategory = 'all' | 'movie' | 'tv' | 'people' | 'music' | 'apps';
type SortMode = 'relevance' | 'rating' | 'newest';

interface SearchInterfaceProps {
  initialQuery?: string;
  initialCategory?: SearchCategory;
  onQueryStateChange?: (query: string, category: SearchCategory) => void;
  onOpenApp: (id: AppId) => void;
  onMoreInfo: (item: TopShelfHeroItem) => void;
  onPlayMedia?: (item: MediaPlaybackItem) => void;
  onOpenPerson?: (person: TmdbPersonSearchItem) => void;
  onBrowseGenre?: (genre: string) => void;
  searchHistory?: string[];
  onAddSearch?: (query: string) => void;
  onRemoveSearch?: (query: string) => void;
  onClearSearchHistory?: () => void;
  onClose: () => void;
}

const SEARCH_CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
  { id: 'people', label: 'People' },
  { id: 'music', label: 'Music' },
  { id: 'apps', label: 'Apps' },
];

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: 'relevance', label: 'Relevance' },
  { id: 'rating', label: 'Top Rated' },
  { id: 'newest', label: 'Newest' },
];

const QUICK_SEARCHES = [
  'Dune',
  'Severance',
  'Interstellar',
  'The Bear',
  'Inception',
  'Breaking Bad',
];

const BROWSE_GENRES: { label: string; slug: string; sub: string; bg: string }[] = [
  { label: 'Action', slug: 'action', sub: 'High-stakes thrills', bg: 'linear-gradient(135deg, #b8292f 0%, #58131d 100%)' },
  { label: 'Sci-Fi', slug: 'science-fiction', sub: 'Future worlds', bg: 'linear-gradient(135deg, #0d5fb8 0%, #0b2654 100%)' },
  { label: 'Thriller', slug: 'thriller', sub: 'Edge of your seat', bg: 'linear-gradient(135deg, #3c3a6e 0%, #191a36 100%)' },
  { label: 'Drama', slug: 'drama', sub: 'Acclaimed stories', bg: 'linear-gradient(135deg, #7a4c28 0%, #331e10 100%)' },
  { label: 'Comedy', slug: 'comedy', sub: 'Sharp laughs', bg: 'linear-gradient(135deg, #b87a12 0%, #523407 100%)' },
  { label: 'Horror', slug: 'horror', sub: 'Late-night chills', bg: 'linear-gradient(135deg, #4b1d3f 0%, #1b0a17 100%)' },
  { label: 'Animation', slug: 'animation', sub: 'For every age', bg: 'linear-gradient(135deg, #1b7f79 0%, #0b3a38 100%)' },
  { label: 'Crime', slug: 'crime', sub: 'Mysteries & noir', bg: 'linear-gradient(135deg, #364559 0%, #141a24 100%)' },
];

function toHeroItem(item: TmdbMediaItem): TopShelfHeroItem {
  return {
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
  };
}

function toVideoPlaybackItem(item: TmdbMediaItem): MediaPlaybackItem {
  return {
    id: `tmdb-${item.mediaType}-${item.id}`,
    tmdbId: item.id,
    mediaType: item.mediaType,
    title: item.title,
    subtitle: item.overview || '',
    kind: 'video',
    durationSec: 0,
    gradient: 'linear-gradient(125deg, #0b1924 0%, #16334a 100%)',
    backdropUrl: item.backdropUrl,
    artworkUrl: item.posterUrl,
  };
}

function getInitials(label: string): string {
  return label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';
}

function formatShortMusicBadge(format: MusicTrackItem['format']): string {
  if (format.includes('Dolby')) return 'Atmos';
  if (format.includes('Spatial')) return 'Spatial';
  return 'Lossless';
}

export const SearchInterface: React.FC<SearchInterfaceProps> = ({
  initialQuery = '',
  initialCategory = 'all',
  onQueryStateChange,
  onOpenApp,
  onMoreInfo,
  onPlayMedia,
  onOpenPerson,
  onBrowseGenre,
  searchHistory = [],
  onAddSearch,
  onRemoveSearch,
  onClearSearchHistory,
  onClose,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<SearchCategory>(initialCategory);
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [tmdbResults, setTmdbResults] = useState<TmdbMediaItem[]>([]);
  const [peopleResults, setPeopleResults] = useState<TmdbPersonSearchItem[]>([]);
  const [musicResults, setMusicResults] = useState<MusicTrackItem[]>([]);
  const [tmdbLoading, setTmdbLoading] = useState(true);
  const [musicLoading, setMusicLoading] = useState(false);
  const [tmdbError, setTmdbError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trimmed = query.trim();

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  // Press `/` anywhere inside Search to jump straight back to the search bar.
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  // Keep URL query/category synced cleanly without re-triggering TMDB search on tab switch.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onQueryStateChange?.(trimmed, category);
    }, trimmed ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [trimmed, category, onQueryStateChange]);

  // Fetch movies, TV, and people in one shared cached TMDB `/search/multi` call.
  useEffect(() => {
    let cancelled = false;
    setTmdbLoading(true);
    setTmdbError(false);

    const delay = trimmed ? 220 : 0;
    const timer = window.setTimeout(() => {
      const titlesPromise = searchTmdbMulti(trimmed);
      const peoplePromise = trimmed
        ? searchTmdbPeople(trimmed).catch((error) => {
            logWarn('search', 'People search failed; continuing with title results.', {
              query: trimmed,
              message: (error as { message?: string })?.message,
            });
            return [] as TmdbPersonSearchItem[];
          })
        : Promise.resolve([] as TmdbPersonSearchItem[]);

      Promise.all([titlesPromise, peoplePromise])
        .then(([tmdb, people]) => {
          if (cancelled) return;
          setTmdbResults(tmdb);
          setPeopleResults(people);
          setTmdbLoading(false);
        })
        .catch((error) => {
          if (cancelled) return;
          logWarn('search', 'TMDB search request failed.', {
            query: trimmed,
            message: (error as { message?: string })?.message,
          });
          setTmdbResults([]);
          setPeopleResults([]);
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
        .catch((error) => {
          if (cancelled) return;
          logWarn('search', 'Music search request failed.', {
            query: trimmed,
            message: (error as { message?: string })?.message,
          });
          setMusicResults([]);
          setMusicLoading(false);
        });
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, category, retryToken]);

  const movieCount = useMemo(
    () => tmdbResults.filter((i) => i.mediaType === 'movie').length,
    [tmdbResults],
  );
  const tvCount = useMemo(
    () => tmdbResults.filter((i) => i.mediaType === 'tv').length,
    [tmdbResults],
  );
  const matchingApps = useMemo(
    () =>
      APPS.filter(
        (a) => !trimmed || a.name.toLowerCase().includes(trimmed.toLowerCase()),
      ),
    [trimmed],
  );

  const quickSuggestions = useMemo(() => {
    const historySet = new Set(searchHistory.map((term) => term.toLowerCase()));
    return QUICK_SEARCHES.filter((term) => !historySet.has(term.toLowerCase()));
  }, [searchHistory]);

  const sortedFilteredTitles = useMemo(() => {
    const filtered = tmdbResults.filter((item) => {
      if (category === 'movie') return item.mediaType === 'movie';
      if (category === 'tv') return item.mediaType === 'tv';
      if (category === 'all') return true;
      return false;
    });

    if (!trimmed && sortMode === 'relevance') return filtered;

    const list =
      sortMode === 'relevance' && trimmed
        ? (rankSearchResults(filtered, trimmed) as TmdbMediaItem[])
        : [...filtered];

    if (sortMode === 'rating') {
      list.sort((a, b) => (b.voteAverage || 0) - (a.voteAverage || 0));
    } else if (sortMode === 'newest') {
      list.sort((a, b) => Number(b.releaseYear || 0) - Number(a.releaseYear || 0));
    }
    return list;
  }, [tmdbResults, category, trimmed, sortMode]);

  const showSpotlight = Boolean(
    trimmed &&
      sortedFilteredTitles.length > 0 &&
      (category === 'all' || category === 'movie' || category === 'tv'),
  );
  const topResult = showSpotlight ? sortedFilteredTitles[0] : undefined;
  const gridTitles = showSpotlight ? sortedFilteredTitles.slice(1) : sortedFilteredTitles;

  const ambientBackdropUrl = useMemo(() => {
    const lead = topResult || sortedFilteredTitles[0] || tmdbResults[0];
    return lead?.backdropUrl || lead?.posterUrl || null;
  }, [topResult, sortedFilteredTitles, tmdbResults]);

  const commitQuery = useCallback(
    (term: string) => {
      const clean = term.trim();
      if (clean) onAddSearch?.(clean);
    },
    [onAddSearch],
  );

  const applySuggestion = useCallback(
    (term: string) => {
      setQuery(term);
      setSortMode('relevance');
      commitQuery(term);
      scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      inputRef.current?.focus();
    },
    [commitQuery],
  );

  const openTmdbMoreInfo = useCallback(
    (item: TmdbMediaItem) => {
      if (trimmed) commitQuery(trimmed);
      onMoreInfo(toHeroItem(item));
    },
    [commitQuery, onMoreInfo, trimmed],
  );

  const playTmdbItem = useCallback(
    (item: TmdbMediaItem) => {
      if (trimmed) commitQuery(trimmed);
      if (onPlayMedia) onPlayMedia(toVideoPlaybackItem(item));
      else onMoreInfo(toHeroItem(item));
    },
    [commitQuery, onMoreInfo, onPlayMedia, trimmed],
  );

  const playMusicResult = useCallback(
    (track: MusicTrackItem) => {
      if (trimmed) commitQuery(trimmed);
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
    },
    [commitQuery, onPlayMedia, trimmed],
  );

  const handleOpenPerson = useCallback(
    (person: TmdbPersonSearchItem) => {
      if (trimmed) commitQuery(trimmed);
      onOpenPerson?.(person);
    },
    [commitQuery, onOpenPerson, trimmed],
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && query) {
      // First Escape clears text instead of closing Search abruptly.
      e.preventDefault();
      e.stopPropagation();
      setQuery('');
      return;
    }
    if (e.key === 'Enter' && trimmed) {
      commitQuery(trimmed);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const next = e.currentTarget.scrollTop > 18;
    setScrolled((prev) => (prev === next ? prev : next));
  };

  const getTabCount = (id: SearchCategory): number | undefined => {
    if (!trimmed && id !== 'apps') return undefined;
    if (id === 'all') {
      return tmdbResults.length + peopleResults.length + musicResults.length + matchingApps.length;
    }
    if (id === 'movie') return movieCount;
    if (id === 'tv') return tvCount;
    if (id === 'people') return peopleResults.length;
    if (id === 'music') return musicResults.length;
    if (id === 'apps') return matchingApps.length;
    return undefined;
  };

  const isBusy = tmdbLoading || musicLoading;
  const showSortControls =
    Boolean(trimmed) &&
    sortedFilteredTitles.length > 1 &&
    (category === 'all' || category === 'movie' || category === 'tv');
  const showTitlesSection = category === 'all' || category === 'movie' || category === 'tv';
  const showPeopleSection =
    Boolean(trimmed) &&
    (category === 'people' || (category === 'all' && peopleResults.length > 0));
  const showMusicSection =
    category === 'music' || (category === 'all' && Boolean(trimmed) && musicResults.length > 0);
  const showAppsSection =
    (category === 'all' || category === 'apps') && matchingApps.length > 0;
  const allEmptyWhenSearching =
    Boolean(trimmed) &&
    category === 'all' &&
    !isBusy &&
    !tmdbError &&
    tmdbResults.length === 0 &&
    peopleResults.length === 0 &&
    musicResults.length === 0 &&
    matchingApps.length === 0;

  return (
    <div
      role="dialog"
      aria-label="Search"
      className="tvos-search-interface sr-root"
    >
      {/* Dynamic Atmospheric Backdrop */}
      <div className="sr-ambient" aria-hidden="true">
        {ambientBackdropUrl && (
          <img
            key={ambientBackdropUrl}
            src={ambientBackdropUrl}
            alt=""
            className="sr-ambient__img"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        )}
        <div className="sr-ambient__scrim" />
      </div>

      <h1 className="sr-only-heading">Search</h1>

      {/* Unified Sticky Liquid Glass Command Header */}
      <header className="sr-header" data-scrolled={scrolled ? 'true' : 'false'}>
        <div className="sr-header__inner">
          <div className="sr-toolbar">
            <SearchCloseButton onActivate={onClose} />

            <div className="sr-input-shell">
              <span className="sr-input-icon" aria-hidden="true">
                <SystemSymbol name="search" size={19} />
              </span>
              <input
                ref={inputRef}
                type="search"
                aria-label="Search movies, shows, people, music and apps"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search movies, shows, people, music & apps…"
                autoFocus
                className="sr-input"
              />
              {isBusy && trimmed && (
                <span className="sr-input-spinner" aria-label="Searching" />
              )}
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search query"
                  className="sr-clear-btn"
                >
                  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M3 3l8 8M11 3L3 11" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  </svg>
                </button>
              ) : (
                <span className="sr-kbd-hint" aria-hidden="true">/</span>
              )}
            </div>
          </div>

          <div className="sr-controls">
            <div
              role="tablist"
              aria-label="Search Categories"
              className="sr-tabs"
            >
              {SEARCH_CATEGORIES.map((cat) => (
                <SearchCategoryTab
                  key={cat.id}
                  id={`search-cat-${cat.id}`}
                  label={cat.label}
                  count={getTabCount(cat.id)}
                  selected={category === cat.id}
                  onActivate={() => setCategory(cat.id)}
                />
              ))}
            </div>

            {showSortControls && (
              <div className="sr-sort" role="group" aria-label="Sort results">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="sr-sort__btn"
                    aria-pressed={sortMode === opt.id}
                    onClick={() => setSortMode(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Scrollable Results Stage */}
      <div
        ref={scrollRef}
        aria-busy={isBusy}
        onScroll={handleScroll}
        className="sr-scroll no-scrollbar"
      >
        <div className="sr-body">
          {/* Discovery Controls when Query is Empty */}
          {!trimmed && category === 'all' && (
            <>
              {searchHistory.length > 0 && (
                <section className="sr-section" aria-label="Recent searches">
                  <div className="sr-section__head">
                    <h2 className="sr-section__title">
                      <SystemSymbol name="history" size={18} color="rgba(255,255,255,0.68)" />
                      Recent Searches
                    </h2>
                    {onClearSearchHistory && (
                      <button
                        type="button"
                        className="sr-section__action"
                        onClick={onClearSearchHistory}
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                  <div className="sr-chips-wrap">
                    {searchHistory.slice(0, 8).map((term) => (
                      <div key={term} className="sr-chip">
                        <button
                          type="button"
                          className="sr-chip__btn"
                          onClick={() => applySuggestion(term)}
                        >
                          {term}
                        </button>
                        {onRemoveSearch && (
                          <button
                            type="button"
                            className="sr-chip__remove"
                            aria-label={`Remove ${term} from recent searches`}
                            onClick={() => onRemoveSearch(term)}
                          >
                            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                              <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                            </svg>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {quickSuggestions.length > 0 && (
                <section className="sr-section" aria-label="Quick searches">
                  <div className="sr-section__head">
                    <h2 className="sr-section__title">Try Searching</h2>
                  </div>
                  <div className="sr-chips-wrap">
                    {quickSuggestions.map((term) => (
                      <div key={term} className="sr-chip sr-chip--solo">
                        <button
                          type="button"
                          className="sr-chip__btn"
                          onClick={() => applySuggestion(term)}
                        >
                          <SystemSymbol name="search" size={13} color="rgba(255,255,255,0.55)" />
                          {term}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {onBrowseGenre && (
                <section className="sr-section" aria-label="Browse by genre">
                  <div className="sr-section__head">
                    <h2 className="sr-section__title">Browse by Genre</h2>
                  </div>
                  <div className="sr-genre-grid">
                    {BROWSE_GENRES.map((genre) => (
                      <button
                        key={genre.slug}
                        type="button"
                        className="sr-genre-card"
                        style={{ background: genre.bg }}
                        onClick={() => onBrowseGenre(genre.slug)}
                      >
                        <span className="sr-genre-card__label">{genre.label}</span>
                        <span className="sr-genre-card__sub">{genre.sub}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* Unified No Results Card (only on All tab when every source is empty) */}
          {allEmptyWhenSearching && (
            <div className="sr-state-card" role="status">
              <span className="sr-state-card__icon" aria-hidden="true">
                <SystemSymbol name="search" size={22} />
              </span>
              <h2 className="sr-state-card__title">No matches for “{trimmed}”</h2>
              <p className="sr-state-card__desc">
                Check your spelling, try a shorter keyword, or jump into a popular title below.
              </p>
              <div className="sr-state-card__chips">
                {QUICK_SEARCHES.slice(0, 4).map((term) => (
                  <div key={term} className="sr-chip sr-chip--solo">
                    <button
                      type="button"
                      className="sr-chip__btn"
                      onClick={() => applySuggestion(term)}
                    >
                      {term}
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="sr-btn-secondary"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                >
                  Clear Search
                </button>
              </div>
            </div>
          )}

          {/* Cinematic Top Result Hero */}
          {topResult && (
            <TopResultSpotlight
              item={topResult}
              onPlay={() => playTmdbItem(topResult)}
              onMoreInfo={() => openTmdbMoreInfo(topResult)}
            />
          )}

          {/* Movies & TV Shows Grid */}
          {showTitlesSection && !allEmptyWhenSearching && (
            <section className="sr-section">
              {(!showSpotlight || gridTitles.length > 0 || tmdbLoading || tmdbError) && (
                <div className="sr-section__head">
                  <h2 className="sr-section__title">
                    {trimmed
                      ? showSpotlight
                        ? 'More Results'
                        : category === 'movie'
                          ? 'Movies'
                          : category === 'tv'
                            ? 'TV Shows'
                            : 'Movies & TV Shows'
                      : 'Trending Now'}
                  </h2>
                  {!tmdbLoading && !tmdbError && gridTitles.length > 0 && (
                    <span className="sr-section__meta">
                      {gridTitles.length} {gridTitles.length === 1 ? 'title' : 'titles'}
                    </span>
                  )}
                </div>
              )}

              {tmdbLoading && sortedFilteredTitles.length === 0 ? (
                <TvSkeletonPosterGrid
                  count={12}
                  heading={false}
                  label="Searching movies and series"
                />
              ) : tmdbError && sortedFilteredTitles.length === 0 ? (
                <div className="sr-state-card" role="alert">
                  <span className="sr-state-card__icon" aria-hidden="true">
                    <SystemSymbol name="wifi" size={22} />
                  </span>
                  <h3 className="sr-state-card__title">Catalog unavailable</h3>
                  <p className="sr-state-card__desc">
                    We couldn’t reach TMDB right now. Check your connection and retry.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRetryToken((n) => n + 1)}
                    className="sr-btn-primary"
                  >
                    Try Again
                  </button>
                </div>
              ) : sortedFilteredTitles.length === 0 && !tmdbLoading ? (
                <div className="sr-state-card" role="status">
                  <span className="sr-state-card__icon" aria-hidden="true">
                    <SystemSymbol name="video" size={22} />
                  </span>
                  <h3 className="sr-state-card__title">
                    No matching {category === 'movie' ? 'movies' : category === 'tv' ? 'TV shows' : 'titles'}
                  </h3>
                  <p className="sr-state-card__desc">
                    Try switching to “All” or searching with fewer words.
                  </p>
                </div>
              ) : (
                gridTitles.length > 0 && (
                  <div className="sr-grid">
                    {gridTitles.slice(0, trimmed ? 18 : 15).map((item, idx) => (
                      <SearchResultCard
                        key={`${item.mediaType}-${item.id}`}
                        id={`search-tmdb-${item.mediaType}-${item.id}`}
                        item={item}
                        index={idx}
                        rank={!trimmed ? idx + 1 : undefined}
                        onActivate={() => openTmdbMoreInfo(item)}
                        onPlay={() => playTmdbItem(item)}
                      />
                    ))}
                  </div>
                )
              )}
            </section>
          )}

          {/* People (Actors & Directors) */}
          {showPeopleSection && (
            <section className="sr-section" aria-label="People">
              <div className="sr-section__head">
                <h2 className="sr-section__title">People</h2>
                {peopleResults.length > 0 && (
                  <span className="sr-section__meta">
                    {peopleResults.length} {peopleResults.length === 1 ? 'person' : 'people'}
                  </span>
                )}
              </div>
              {tmdbLoading && peopleResults.length === 0 ? (
                <div className="sr-rail" aria-hidden="true">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span
                      key={i}
                      className="tvos-skel"
                      style={{ width: 96, height: 96, borderRadius: '50%', flexShrink: 0 }}
                    />
                  ))}
                </div>
              ) : peopleResults.length === 0 ? (
                <div className="sr-state-card" role="status">
                  <span className="sr-state-card__icon" aria-hidden="true">
                    <SystemSymbol name="person" size={22} />
                  </span>
                  <h3 className="sr-state-card__title">No matching people</h3>
                  <p className="sr-state-card__desc">
                    Try searching an actor, director, or creator’s full name.
                  </p>
                </div>
              ) : (
                <div className={category === 'people' ? 'sr-people-grid' : 'sr-rail no-scrollbar'}>
                  {peopleResults.map((person) => (
                    <SearchPersonCard
                      key={person.id}
                      id={`search-person-${person.id}`}
                      person={person}
                      onActivate={() => handleOpenPerson(person)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Apple Music Section */}
          {showMusicSection && (
            <section className="sr-section" aria-label="Apple Music">
              <div className="sr-section__head">
                <h2 className="sr-section__title">Apple Music</h2>
                {!musicLoading && musicResults.length > 0 && (
                  <span className="sr-section__meta">
                    {musicResults.length} {musicResults.length === 1 ? 'track' : 'tracks'}
                  </span>
                )}
              </div>
              {musicLoading && musicResults.length === 0 ? (
                <TvSkeletonPosterGrid
                  count={category === 'music' ? 10 : 6}
                  cardAspect="square"
                  heading={false}
                  label="Searching Apple Music"
                />
              ) : musicResults.length === 0 ? (
                <div className="sr-state-card" role="status">
                  <span className="sr-state-card__icon" aria-hidden="true">
                    <SystemSymbol name="waveform" size={22} />
                  </span>
                  <h3 className="sr-state-card__title">No matching tracks found</h3>
                  <p className="sr-state-card__desc">
                    Search by song title, artist, or soundtrack name.
                  </p>
                </div>
              ) : (
                <div className={category === 'music' ? 'sr-grid' : 'sr-rail no-scrollbar'}>
                  {musicResults.slice(0, category === 'music' ? 16 : 10).map((track, idx) => (
                    <SearchMusicCard
                      key={track.id}
                      id={`search-music-${track.id}`}
                      track={track}
                      index={idx}
                      onActivate={() => playMusicResult(track)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Branded Streaming Apps Launcher */}
          {showAppsSection && (
            <section className="sr-section" aria-label="Streaming Apps">
              <div className="sr-section__head">
                <h2 className="sr-section__title">Apps & Channels</h2>
                <span className="sr-section__meta">{matchingApps.length}</span>
              </div>
              <div className="sr-apps-grid">
                {matchingApps.map((app) => (
                  <SearchAppCard
                    key={app.id}
                    id={`search-app-${app.id}`}
                    app={app}
                    onActivate={() => onOpenApp(app.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Empty Apps tab when query matches zero apps */}
          {category === 'apps' && matchingApps.length === 0 && (
            <div className="sr-state-card" role="status">
              <span className="sr-state-card__icon" aria-hidden="true">
                <SystemSymbol name="home" size={22} />
              </span>
              <h3 className="sr-state-card__title">No apps match “{trimmed}”</h3>
              <p className="sr-state-card__desc">
                Clear your query to browse all streaming channels and settings.
              </p>
            </div>
          )}
        </div>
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
      className="tv-focusable sr-back-btn"
      aria-label="Back"
    >
      <SystemSymbol name="chevronLeft" size={18} />
      <span>Back</span>
    </button>
  );
};

const SearchCategoryTab: React.FC<{
  id: string;
  label: string;
  count?: number;
  selected: boolean;
  onActivate: () => void;
}> = ({ id, label, count, selected, onActivate }) => {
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
      className="tv-focusable sr-tab"
    >
      {label}
      {typeof count === 'number' && count > 0 && (
        <span className="sr-tab__count">{count}</span>
      )}
    </button>
  );
};

const TopResultSpotlight = React.memo<{
  item: TmdbMediaItem;
  onPlay: () => void;
  onMoreInfo: () => void;
}>(({ item, onPlay, onMoreInfo }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `search-top-${item.mediaType}-${item.id}`,
    scope: 'search',
    onActivate: onPlay,
  });
  const [bgFailed, setBgFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const bgImg = item.backdropUrl || item.posterUrl;
  const posterImg = item.posterUrl || item.backdropUrl;

  return (
    <div className="sr-spotlight" role="region" aria-label="Top result">
      {bgImg && !bgFailed && (
        <img
          src={bgImg}
          srcSet={item.backdropUrl ? tmdbBackdropSrcSet(bgImg) : tmdbPosterSrcSet(bgImg)}
          sizes="(max-width: 700px) 96vw, 1280px"
          alt=""
          className="sr-spotlight__bg"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
        />
      )}
      <div className="sr-spotlight__scrim" aria-hidden="true" />

      <button
        type="button"
        className="sr-spotlight__poster"
        onClick={onMoreInfo}
        aria-label={`View details for ${item.title}`}
      >
        {posterImg && !posterFailed ? (
          <img
            src={posterImg}
            srcSet={item.posterUrl ? tmdbPosterSrcSet(posterImg) : tmdbBackdropSrcSet(posterImg)}
            sizes="160px"
            alt={item.title}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setPosterFailed(true)}
          />
        ) : (
          <div className="sr-card__fallback">
            <SystemSymbol name="video" size={24} />
          </div>
        )}
      </button>

      <div className="sr-spotlight__content">
        <div className="sr-spotlight__meta-row">
          <span className="sr-badge sr-badge--accent">
            Top Result · {item.mediaType === 'tv' ? 'Series' : 'Movie'}
          </span>
          {item.voteAverage > 0 && (
            <span className="sr-badge sr-badge--gold">★ {item.voteAverage.toFixed(1)}</span>
          )}
          {item.releaseYear && <span className="sr-badge">{item.releaseYear}</span>}
        </div>

        <h2 className="sr-spotlight__title">{item.title}</h2>

        {item.overview && <p className="sr-spotlight__overview">{item.overview}</p>}

        <div className="sr-spotlight__actions">
          <button
            {...focusProps}
            type="button"
            className="tv-focusable sr-btn-primary"
          >
            <SystemSymbol name="play" size={16} color="#0b0d13" />
            Play Now
          </button>
          <button
            type="button"
            className="sr-btn-secondary"
            onClick={onMoreInfo}
          >
            <SystemSymbol name="info" size={16} />
            More Info
          </button>
        </div>
      </div>
    </div>
  );
});

const SearchResultCard = React.memo<{
  id: string;
  item: TmdbMediaItem;
  index: number;
  rank?: number;
  onActivate: () => void;
  onPlay: () => void;
}>(({ id, item, index, rank, onActivate, onPlay }) => {
  const { focusProps } = useFocusable<HTMLDivElement>({
    id,
    scope: 'search',
    onActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);
  const bgImg = item.posterUrl || item.backdropUrl;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate();
    }
  };

  return (
    <div
      {...focusProps}
      role="button"
      onKeyDown={handleKeyDown}
      aria-label={`${item.title}, ${item.mediaType === 'tv' ? 'Series' : 'Movie'}${item.releaseYear ? `, ${item.releaseYear}` : ''}`}
      className="tv-focusable sr-card"
      style={{ '--sr-i': Math.min(index, 10) } as React.CSSProperties}
    >
      <div className="sr-card__media">
        {bgImg && !imgFailed ? (
          <img
            src={bgImg}
            srcSet={item.posterUrl ? tmdbPosterSrcSet(bgImg) : tmdbBackdropSrcSet(bgImg)}
            sizes="(max-width: 700px) 46vw, 220px"
            alt={item.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="sr-card__img"
          />
        ) : (
          <div className="sr-card__fallback">
            <SystemSymbol name="video" size={26} />
            <span>{item.title}</span>
          </div>
        )}

        {typeof rank === 'number' && (
          <span className="sr-card__rank" aria-label={`Rank ${rank}`}>
            #{rank}
          </span>
        )}
        {item.voteAverage > 0 && (
          <span className="sr-card__rating">★ {item.voteAverage.toFixed(1)}</span>
        )}

        <div className="sr-card__hover">
          <button
            type="button"
            className="sr-card__play-orb"
            aria-label={`Play ${item.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
          >
            <SystemSymbol name="play" size={20} color="#0b0d13" />
          </button>
        </div>
      </div>

      <div className="sr-card__info">
        <span className="sr-card__title">{item.title}</span>
        <span className="sr-card__sub">
          {item.mediaType === 'tv' ? 'Series' : 'Movie'}
          {item.releaseYear ? ` · ${item.releaseYear}` : ''}
        </span>
      </div>
    </div>
  );
});

const SearchPersonCard = React.memo<{
  id: string;
  person: TmdbPersonSearchItem;
  onActivate: () => void;
}>(({ id, person, onActivate }) => {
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
      className="tv-focusable sr-person-card"
      title={person.knownFor ? `${person.name} — ${person.knownFor}` : person.name}
    >
      <div className="sr-person-card__avatar">
        {person.profileUrl && !imgFailed ? (
          <img
            src={person.profileUrl}
            alt={person.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span aria-hidden="true">{getInitials(person.name)}</span>
        )}
      </div>
      <span className="sr-person-card__name">{person.name}</span>
      <span className="sr-person-card__role">{person.department}</span>
    </button>
  );
});

const SearchMusicCard = React.memo<{
  id: string;
  track: MusicTrackItem;
  index: number;
  onActivate: () => void;
}>(({ id, track, index, onActivate }) => {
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
      className="tv-focusable sr-card"
      style={{ '--sr-i': Math.min(index, 10) } as React.CSSProperties}
    >
      <div className="sr-card__media sr-card__media--square" style={{ background: track.gradient }}>
        {track.artworkUrl && !imgFailed ? (
          <img
            src={track.artworkUrl}
            alt={track.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="sr-card__img"
          />
        ) : (
          <div className="sr-card__fallback">
            <SystemSymbol name="waveform" size={28} />
          </div>
        )}
        <div className="sr-card__hover">
          <span className="sr-card__play-orb" aria-hidden="true">
            <SystemSymbol name="play" size={18} color="#0b0d13" />
          </span>
        </div>
      </div>

      <div className="sr-card__info">
        <span className="sr-card__format">{formatShortMusicBadge(track.format)}</span>
        <span className="sr-card__title">{track.title}</span>
        <span className="sr-card__sub">{track.artist}</span>
      </div>
    </button>
  );
});

const SearchAppCard: React.FC<{
  id: string;
  app: AppDefinition;
  onActivate: () => void;
}> = ({ id, app, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'search',
    onActivate,
  });
  const background =
    app.brandGradient ||
    (app.brandColor
      ? `linear-gradient(135deg, ${app.brandColor}44 0%, #10131d 85%)`
      : undefined);

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable sr-app-card"
      style={background ? { background } : undefined}
    >
      <span className="sr-app-card__badge" aria-hidden="true">
        {getInitials(app.name)}
      </span>
      <span className="sr-app-card__name">{app.name}</span>
      <span className="sr-app-card__action" aria-hidden="true">Open →</span>
    </button>
  );
};
