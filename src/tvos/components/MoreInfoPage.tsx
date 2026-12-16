import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import RatingsCluster from '../../components/RatingsCluster';
import useTitleLogo from '../../hooks/useTitleLogo';
import { tmdbBackdropSrcSet, tmdbPosterSrcSet } from '../../utils/artwork';
import { logDebug, logError } from '../../utils/debugLogger';
import {
  formatAirsDate,
  isEpAired,
  isEpisodeWatchedEntry,
  isUnreleased,
} from '../../utils/titleDetails';
import {
  buildFactRows,
  buildPlaybackEpisodes,
  castMonogram,
  describeResume,
  formatClock,
  formatDate,
  formatRuntime,
  pickPlaybackEpisode,
  withoutCurrentTitle,
  type PlaybackEpisode,
  type WatchedEntry,
} from '../details/detailModel';
import { useFocusable } from '../focus/FocusManager';
import {
  fetchCollectionParts,
  fetchCompanyTitles,
  fetchMediaDetails,
  fetchPersonTitles,
  fetchTvSeasonEpisodes,
} from '../services/tmdb';
import type {
  TmdbEpisode,
  TmdbMediaDetails,
  TmdbMediaItem,
  TmdbPersonLink,
  TopShelfHeroItem,
} from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';

interface PlaybackPayload extends TopShelfHeroItem {
  seasonNumber?: number;
  episodeNumber?: number;
  runtimeMinutes?: number;
  episodes?: PlaybackEpisode[];
}

interface MoreInfoPageProps {
  item: TopShelfHeroItem;
  playLabel?: string;
  watchedEntry?: WatchedEntry | null;
  paused?: boolean;
  onPlay: (item: PlaybackPayload) => void;
  onSelectItem: (item: TopShelfHeroItem) => void;
  onSelectCast?: (member: { id: number; name: string }) => void;
  onDetailsLoaded?: (details: TmdbMediaDetails) => void;
  onClose: () => void;
}

const HERO_RISE_MS = 55;
const INITIAL_CAST_LIMIT = 18;
export const BANNER_TRAILER_DELAY_MS = 3500;

function riseDelay(index: number): React.CSSProperties {
  return { animationDelay: `${Math.min(index, 8) * HERO_RISE_MS}ms` };
}

function cardDelay(index: number): React.CSSProperties {
  return { animationDelay: `${Math.min(index, 10) * 40}ms` };
}

export const MoreInfoPage: React.FC<MoreInfoPageProps> = ({
  item,
  playLabel = 'Play',
  watchedEntry = null,
  paused = false,
  onPlay,
  onSelectItem,
  onSelectCast,
  onDetailsLoaded,
  onClose,
}) => {
  const isTv = item.mediaType === 'tv';
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [details, setDetails] = useState<TmdbMediaDetails | null>(null);
  const [loading, setLoading] = useState(Boolean(item.tmdbId && item.mediaType));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [episodes, setEpisodes] = useState<TmdbEpisode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [episodesError, setEpisodesError] = useState(false);
  const [episodesToken, setEpisodesToken] = useState(0);
  const [collectionTitles, setCollectionTitles] = useState<TmdbMediaItem[]>([]);
  const [studioTitles, setStudioTitles] = useState<TmdbMediaItem[]>([]);
  const [personTitles, setPersonTitles] = useState<TmdbMediaItem[]>([]);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [showAllCast, setShowAllCast] = useState(false);
  const [bannerTrailerActive, setBannerTrailerActive] = useState(false);
  const [bannerTrailerReady, setBannerTrailerReady] = useState(false);
  const [bannerTrailerMuted, setBannerTrailerMuted] = useState(true);
  const prefetchedEpisodesRef = useRef<{ key: string; promise: Promise<TmdbEpisode[]> } | null>(null);
  const bannerIframeRef = useRef<HTMLIFrameElement | null>(null);
  const bannerReadyTimerRef = useRef<number | null>(null);

  const streamlyId = item.tmdbId ? `tmdb-${item.mediaType}-${item.tmdbId}` : undefined;
  const displayTitle = details?.title || item.title || '';
  const displayBackdrop = details?.backdropUrl || item.backdropUrl;
  const displayPoster = details?.posterUrl || item.posterUrl;
  const overview = details?.overview || item.subtitle;
  const { logoUrl, onLogoError } = useTitleLogo(
    { id: streamlyId, title: displayTitle, logoUrl: details?.logoUrl },
    'MoreInfoPage',
    streamlyId,
  );

  useEffect(() => {
    rootRef.current?.scrollTo?.({ top: 0, behavior: 'auto' });
  }, [item.tmdbId, item.mediaType]);

  useEffect(() => {
    if (!item.tmdbId || !item.mediaType) {
      setLoading(false);
      prefetchedEpisodesRef.current = null;
      return undefined;
    }

    let cancelled = false;
    setDetails(null);
    setLoadError(null);
    setLoading(true);
    setEpisodes([]);
    setEpisodesError(false);
    setCollectionTitles([]);
    setStudioTitles([]);
    setPersonTitles([]);
    setTrailerOpen(false);
    setShowAllCast(false);
    setBannerTrailerActive(false);
    setBannerTrailerReady(false);
    setBannerTrailerMuted(true);

    const savedSeasonNum = Number(watchedEntry?.savedSeason);
    const initialSeason = item.mediaType === 'tv' && savedSeasonNum > 0 ? savedSeasonNum : 1;
    if (item.mediaType === 'tv') {
      const promise = fetchTvSeasonEpisodes(item.tmdbId, initialSeason);
      promise.catch(() => {});
      prefetchedEpisodesRef.current = {
        key: `${item.tmdbId}:${initialSeason}`,
        promise,
      };
    } else {
      prefetchedEpisodesRef.current = null;
    }

    fetchMediaDetails(item.tmdbId, item.mediaType)
      .then((result) => {
        if (cancelled) return;
        setDetails(result);
        setLoading(false);
        onDetailsLoaded?.(result);
        const resumeSeason = result.seasons?.find((season) => season.seasonNumber === savedSeasonNum);
        setSelectedSeason(resumeSeason?.seasonNumber ?? result.seasons?.[0]?.seasonNumber ?? 1);
      })
      .catch((error: Error) => {
        if (cancelled) return;
        logError(
          'MoreInfoPage',
          `Details request failed for ${item.mediaType}/${item.tmdbId}.`,
          error,
          { mediaType: item.mediaType, tmdbId: item.tmdbId },
        );
        setLoadError(error?.message || 'The title details could not be loaded.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // watchedEntry is read once per request to pick the resume season; later
    // progress ticks must not refetch the whole detail payload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.tmdbId, item.mediaType, reloadToken, onDetailsLoaded]);

  useEffect(() => {
    if (item.mediaType !== 'tv' || !item.tmdbId || !details?.seasons?.length) return undefined;
    let cancelled = false;
    setEpisodesLoading(true);
    setEpisodesError(false);
    const cacheKey = `${item.tmdbId}:${selectedSeason}`;
    const prefetched =
      episodesToken === 0 && prefetchedEpisodesRef.current?.key === cacheKey
        ? prefetchedEpisodesRef.current.promise
        : null;
    if (prefetched) {
      prefetchedEpisodesRef.current = null;
    }
    (prefetched || fetchTvSeasonEpisodes(item.tmdbId, selectedSeason))
      .then((result) => {
        if (cancelled) return;
        setEpisodes(result);
        setEpisodesLoading(false);
        logDebug('MoreInfoPage', `Season ${selectedSeason} episodes loaded.`, {
          count: result.length,
          tmdbId: item.tmdbId,
        });
      })
      .catch((error: Error) => {
        if (cancelled) return;
        logError(
          'MoreInfoPage',
          `Season ${selectedSeason} episode request failed.`,
          error,
          { mediaType: item.mediaType, tmdbId: item.tmdbId, season: selectedSeason },
        );
        setEpisodes([]);
        setEpisodesError(true);
        setEpisodesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item.mediaType, item.tmdbId, details?.seasons?.length, selectedSeason, episodesToken]);

  useEffect(() => {
    if (!details) return undefined;
    let cancelled = false;
    const mediaType = item.mediaType;
    if (!mediaType) return undefined;

    const collectionId = details.collection?.id;
    const company =
      details.productionCompanies.find((entry) => entry.logoUrl) ||
      details.productionCompanies[0] ||
      null;
    const person = details.keyPeople[0] || null;

    Promise.all([
      collectionId ? fetchCollectionParts(collectionId) : Promise.resolve([]),
      company ? fetchCompanyTitles(company.id, mediaType) : Promise.resolve([]),
      person ? fetchPersonTitles(person.id, mediaType) : Promise.resolve([]),
    ])
      .then(([collection, studio, filmography]) => {
        if (cancelled) return;
        setCollectionTitles(collection);
        setStudioTitles(studio);
        setPersonTitles(filmography);
      })
      .catch((error: Error) => {
        if (cancelled) return;
        logError(
          'MoreInfoPage',
          'Related-title rails failed; the core details still render.',
          error,
          { mediaType, tmdbId: item.tmdbId, collectionId },
        );
      });

    return () => {
      cancelled = true;
    };
  }, [details, item.mediaType, item.tmdbId]);

  const resumeSeason = Number(watchedEntry?.savedSeason) || null;
  useEffect(() => {
    if (!details?.seasons?.length || !resumeSeason) return;
    if (!details.seasons.some((season) => season.seasonNumber === resumeSeason)) return;
    setSelectedSeason((current) => (current === resumeSeason ? current : resumeSeason));
  }, [details, resumeSeason]);

  useEffect(() => {
    setBannerTrailerActive(false);
    setBannerTrailerReady(false);
    setBannerTrailerMuted(true);
    if (bannerReadyTimerRef.current !== null) {
      window.clearTimeout(bannerReadyTimerRef.current);
      bannerReadyTimerRef.current = null;
    }

    if (!details?.trailerKey || trailerOpen || paused) return undefined;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setBannerTrailerActive(true);
    }, BANNER_TRAILER_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      if (bannerReadyTimerRef.current !== null) {
        window.clearTimeout(bannerReadyTimerRef.current);
        bannerReadyTimerRef.current = null;
      }
    };
  }, [details?.trailerKey, trailerOpen, paused, item.tmdbId, item.mediaType, reloadToken]);

  const handleToggleBannerMute = useCallback(() => {
    setBannerTrailerMuted((prev) => {
      const nextMuted = !prev;
      try {
        bannerIframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({
            event: 'command',
            func: nextMuted ? 'mute' : 'unMute',
            args: [],
          }),
          '*',
        );
      } catch {
        // Cross-origin frame communication unavailable
      }
      return nextMuted;
    });
  }, []);

  const resume = describeResume(
    watchedEntry,
    item.mediaType,
    selectedSeason,
    details?.runtimeMinutes,
  );
  const resumeForSeason = resume && (!isTv || resume.sameSeason) ? resume : null;
  const playEpisode = isTv ? pickPlaybackEpisode(episodes, resumeForSeason) : null;
  const playEpisodeNumber = isTv
    ? playEpisode?.episodeNumber || resumeForSeason?.episode || 1
    : undefined;
  const playRuntimeMinutes = isTv ? playEpisode?.runtimeMinutes : details?.runtimeMinutes;
  const unreleased = details ? isUnreleased(details.releaseDate) : false;
  const facts = useMemo(() => buildFactRows(details, item.mediaType), [details, item.mediaType]);
  const playbackEpisodes = useMemo(() => buildPlaybackEpisodes(episodes), [episodes]);
  const collectionParts = useMemo(
    () => withoutCurrentTitle(collectionTitles, item.tmdbId, item.mediaType),
    [collectionTitles, item.tmdbId, item.mediaType],
  );
  const studioCatalogue = useMemo(
    () => withoutCurrentTitle(studioTitles, item.tmdbId, item.mediaType),
    [studioTitles, item.tmdbId, item.mediaType],
  );
  const filmography = useMemo(
    () => withoutCurrentTitle(personTitles, item.tmdbId, item.mediaType),
    [personTitles, item.tmdbId, item.mediaType],
  );
  const company =
    details?.productionCompanies.find((entry) => entry.logoUrl) ||
    details?.productionCompanies[0] ||
    null;
  const keyPerson = details?.keyPeople[0] || null;
  const releasedEpisodes = episodes.filter((episode) => isEpAired(episode));
  const ratingMovie = details
    ? {
        id: streamlyId || `${item.mediaType}-${item.tmdbId}`,
        title: displayTitle,
        imdbRating: details.voteAverage,
        imdbId: details.imdbId,
        year: details.releaseYear,
      }
    : null;

  const seasonCount = details?.seasons?.length || details?.numberOfSeasons || 0;
  const heroMeta = [
    details?.releaseYear ? { label: details.releaseYear, kind: 'year' } : null,
    details?.certification ? { label: details.certification, kind: 'certification' } : null,
    details?.status ? { label: details.status, kind: 'status' } : null,
    isTv && seasonCount
      ? { label: `${seasonCount} Season${seasonCount === 1 ? '' : 's'}`, kind: 'seasons' }
      : null,
    isTv && details?.episodesCount
      ? { label: `${details.episodesCount} Episodes`, kind: 'episodes' }
      : null,
    isTv && details?.lastAirDate
      ? { label: `Last aired ${formatDate(details.lastAirDate)}`, kind: 'airdate' }
      : !isTv && details?.runtimeMinutes
        ? { label: formatRuntime(details.runtimeMinutes), kind: 'runtime' }
        : null,
  ].filter((entry): entry is { label: string; kind: string } => Boolean(entry));

  const headline = resumeForSeason ? 'Resume' : playLabel;
  const resumeNote = resumeForSeason
    ? `${isTv ? `S${resumeForSeason.season} E${resumeForSeason.episode} · ` : ''}${formatClock(
        resumeForSeason.timestamp,
      )} watched${
        resumeForSeason.remainingSeconds != null
          ? ` · ${Math.max(1, Math.ceil(resumeForSeason.remainingSeconds / 60))}m left`
          : ''
      }`
    : isTv && episodes.length > 0
      ? `${selectedSeason} Season · ${episodes.length} episodes`
      : null;

  const handleOpenTitle = useCallback(
    (title: TmdbMediaItem) => {
      onSelectItem({
        id: `rail-${title.mediaType}-${title.id}`,
        tmdbId: title.id,
        mediaType: title.mediaType,
        title: title.title,
        subtitle: title.overview || 'Now streaming.',
        badge: item.badge ?? title.providerName ?? 'Streamly',
        category: title.mediaType === 'tv' ? 'Series' : 'Movie',
        rating: title.voteAverage > 0 ? `★ ${title.voteAverage.toFixed(1)}` : undefined,
        gradient: item.gradient,
        accentColor: item.accentColor,
        backdropUrl: title.backdropUrl,
        posterUrl: title.posterUrl,
      });
    },
    [item.accentColor, item.badge, item.gradient, onSelectItem],
  );

  const handlePlay = useCallback(() => {
    onPlay({
      ...item,
      title: displayTitle,
      subtitle: overview,
      backdropUrl: displayBackdrop,
      posterUrl: logoUrl || displayPoster,
      seasonNumber: isTv ? selectedSeason : undefined,
      episodeNumber: playEpisodeNumber,
      runtimeMinutes: playRuntimeMinutes,
      episodes: isTv ? playbackEpisodes : undefined,
    });
  }, [
    displayBackdrop,
    displayPoster,
    displayTitle,
    isTv,
    logoUrl,
    item,
    onPlay,
    overview,
    playEpisodeNumber,
    playRuntimeMinutes,
    playbackEpisodes,
    selectedSeason,
  ]);

  const handlePlayEpisode = useCallback(
    (episode: TmdbEpisode) => {
      onPlay({
        ...item,
        title: displayTitle,
        subtitle: episode.overview || overview,
        backdropUrl: episode.stillUrl || displayBackdrop,
        posterUrl: logoUrl || displayPoster,
        seasonNumber: episode.seasonNumber,
        episodeNumber: episode.episodeNumber,
        runtimeMinutes: episode.runtimeMinutes,
        episodes: playbackEpisodes,
      });
    },
    [displayBackdrop, displayPoster, displayTitle, item, logoUrl, onPlay, overview, playbackEpisodes],
  );

  const handlePickSeason = useCallback((seasonNumber: number) => {
    setSelectedSeason(seasonNumber);
  }, []);

  if (loading && !details && !item.title) {
    return <DetailsSkeleton onClose={onClose} />;
  }

  if (loadError) {
    return (
      <DetailsError
        message={loadError}
        onRetry={() => setReloadToken((token) => token + 1)}
        onClose={onClose}
      />
    );
  }

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label={`${displayTitle || 'Title'} More Info`}
      className="mi-root no-scrollbar"
    >
      <header className="mi-hero" style={{ background: item.gradient }}>
        {displayBackdrop && (
          <img
            className={`mi-hero-backdrop${bannerTrailerActive && bannerTrailerReady ? ' is-faded' : ''}`}
            src={displayBackdrop}
            alt=""
          />
        )}
        {bannerTrailerActive && details?.trailerKey && (
          <div
            className={`mi-hero-trailer-wrap${bannerTrailerReady ? ' is-ready' : ''}`}
            aria-hidden="true"
          >
            <iframe
              ref={bannerIframeRef}
              className="mi-hero-trailer-frame"
              src={`https://www.youtube-nocookie.com/embed/${details.trailerKey}?autoplay=1&mute=1&controls=0&showinfo=0&rel=0&iv_load_policy=3&modestbranding=1&playsinline=1&loop=1&playlist=${details.trailerKey}&disablekb=1&fs=0&enablejsapi=1`}
              title={`${displayTitle} preview`}
              tabIndex={-1}
              allow="autoplay; encrypted-media"
              onLoad={() => {
                if (bannerReadyTimerRef.current !== null) {
                  window.clearTimeout(bannerReadyTimerRef.current);
                }
                bannerReadyTimerRef.current = window.setTimeout(() => {
                  setBannerTrailerReady(true);
                  bannerReadyTimerRef.current = null;
                }, 650);
              }}
            />
          </div>
        )}
        <div className="mi-scrim mi-scrim--x" aria-hidden="true" />
        <div className="mi-scrim mi-scrim--y" aria-hidden="true" />

        <div className="mi-topbar">
          <MoreInfoPill id="more-info-back" nextDown="more-info-play" onActivate={onClose}>
            <SystemSymbol name="chevronLeft" size={18} />
            <span>Back</span>
          </MoreInfoPill>

          <div className="mi-topbar-right">
            {bannerTrailerActive && details?.trailerKey && (
              <BannerMuteButton muted={bannerTrailerMuted} onToggle={handleToggleBannerMute} />
            )}
            {details?.certification && (
              <span className="mi-chip mi-chip--status">{details.certification}</span>
            )}
            {item.badge && <span className="mi-chip liquid-glass-surface">{item.badge}</span>}
          </div>
        </div>

        <div className={`tvos-details-hero mi-hero-grid${displayPoster ? '' : ' no-poster'}`}>
          {displayPoster && (
            <div className="mi-poster mi-rise" style={riseDelay(0)}>
              <img src={displayPoster} alt="" />
            </div>
          )}

          <div className="mi-hero-copy">
            <div className="mi-meta-row mi-rise" style={riseDelay(1)} aria-label="Title information">
              {heroMeta.map((entry) => (
                <span
                  key={entry.kind}
                  className={`mi-meta-chip mi-meta-chip--${entry.kind}`}
                  data-kind={entry.kind}
                >
                  {entry.label}
                </span>
              ))}
            </div>

            {logoUrl ? (
              <img
                className="mi-title-logo mi-rise"
                style={riseDelay(2)}
                src={logoUrl}
                alt={displayTitle}
                onError={onLogoError}
              />
            ) : (
              <h1 className="mi-title mi-rise" style={riseDelay(2)}>
                {displayTitle}
              </h1>
            )}

            {details?.tagline && (
              <div className="mi-tagline mi-rise" style={riseDelay(3)}>
                “{details.tagline}”
              </div>
            )}

            {details && details.genres.length > 0 && (
              <div className="mi-genres mi-rise" style={riseDelay(4)}>
                {details.genres.map((genre) => (
                  <span key={genre} className="mi-chip">
                    {genre}
                  </span>
                ))}
              </div>
            )}

            <p className="mi-overview mi-rise" style={riseDelay(5)}>
              {overview}
            </p>

            {details && details.keyPeople.length > 0 && (
              <div className="mi-credits mi-rise" style={riseDelay(6)}>
                <span className="mi-credits-label">
                  {details.keyPeople[0].role === 'Director'
                    ? 'Directed by'
                    : details.keyPeople[0].role === 'Creator'
                      ? 'Created by'
                      : 'Executive Producers'}
                </span>
                {details.keyPeople.map((person) => (
                  <PersonLink
                    key={person.id}
                    person={person}
                    onSelect={onSelectCast}
                  />
                ))}
              </div>
            )}

            <div className="mi-actions mi-rise" style={riseDelay(7)}>
              <MoreInfoPill
                id="more-info-play"
                primary
                progress={resumeForSeason?.progress || 0}
                disabled={unreleased}
                nextUp="more-info-back"
                nextRight={details?.trailerKey ? 'more-info-trailer' : 'more-info-close'}
                onActivate={handlePlay}
              >
                <SystemSymbol name="play" size={18} />
                <span>{unreleased ? 'Not yet released' : headline}</span>
              </MoreInfoPill>

              {details?.trailerKey && (
                <MoreInfoPill
                  id="more-info-trailer"
                  nextUp="more-info-back"
                  nextLeft="more-info-play"
                  nextRight="more-info-close"
                  onActivate={() => setTrailerOpen(true)}
                >
                  <SystemSymbol name="video" size={18} />
                  <span>Trailer</span>
                </MoreInfoPill>
              )}

              <MoreInfoPill
                id="more-info-close"
                nextUp="more-info-back"
                nextLeft={details?.trailerKey ? 'more-info-trailer' : 'more-info-play'}
                onActivate={onClose}
              >
                <span>Close</span>
              </MoreInfoPill>
            </div>

            {unreleased && details && (
              <div className="mi-unreleased mi-rise" style={riseDelay(8)}>
                <SystemSymbol name="info" size={16} />
                <span>Not released yet</span>
                <span className="mi-unreleased-date">Available {formatDate(details.releaseDate)}</span>
              </div>
            )}

            {resumeNote && !unreleased && (
              <div className="mi-resume-note mi-rise" style={riseDelay(8)}>
                <span className="mi-resume-dot" aria-hidden="true" />
                <span>{resumeNote}</span>
              </div>
            )}

            {ratingMovie && (
              <div className="mi-ratings mi-rise" style={riseDelay(8)}>
                <RatingsCluster
                  movie={ratingMovie}
                  size="md"
                  itemClassName="mi-rating-badge"
                />
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mi-lower">
        {facts.length > 0 && (
          <section className="mi-section mi-section--facts" aria-label="Details">
            <div className="mi-section-head">
              <h2>Details</h2>
            </div>
            <dl className="mi-facts">
              {facts.map((fact) => (
                <div
                  className={`mi-fact mi-fact--${fact.label.toLowerCase().replace(/\s+/g, '-')}`}
                  key={fact.label}
                >
                  <dt>{fact.label}</dt>
                  <dd className={fact.uppercase ? 'is-uppercase' : undefined}>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {isTv && details?.seasons && details.seasons.length > 0 && (
          <section className="mi-section" aria-label="Episodes">
            <div className="mi-section-head">
              <div>
                <h2>Episodes</h2>
                <span className="mi-count">
                  {releasedEpisodes.length} of {episodes.length || 0} released
                  {episodes.length > 0 ? ` · Season ${selectedSeason}` : ''}
                </span>
              </div>

              <SeasonDropdown
                seasons={details.seasons}
                selectedSeason={selectedSeason}
                onSelectSeason={handlePickSeason}
              />
            </div>

            {episodesLoading ? (
              <div className="mi-rail mi-rail--loading" aria-label="Loading episodes">
                {Array.from({ length: 4 }, (_, index) => (
                  <div className="mi-ep mi-ep--skeleton" key={index}>
                    <div className="mi-skel mi-skel-still" />
                    <div className="mi-skel mi-skel-line" style={{ width: '68%' }} />
                    <div className="mi-skel mi-skel-line" style={{ width: '46%' }} />
                  </div>
                ))}
              </div>
            ) : episodesError ? (
              <div className="mi-inline-error liquid-glass-surface">
                <span>Episodes for Season {selectedSeason} didn’t load.</span>
                <MoreInfoPill
                  id="more-info-episodes-retry"
                  onActivate={() => setEpisodesToken((token) => token + 1)}
                >
                  <span>Try Again</span>
                </MoreInfoPill>
              </div>
            ) : episodes.length === 0 ? (
              <div className="mi-inline-empty">No episodes are listed for this season yet.</div>
            ) : (
              <div className="mi-rail no-scrollbar" aria-label={`Season ${selectedSeason} episodes`}>
                {episodes.map((episode, index) => {
                  const aired = isEpAired(episode);
                  const resumeEpisode =
                    resumeForSeason?.season === selectedSeason &&
                    resumeForSeason.episode === episode.episodeNumber
                      ? resumeForSeason
                      : null;
                  const watched =
                    !resumeEpisode &&
                    isEpisodeWatchedEntry(watchedEntry, selectedSeason, episode.episodeNumber);
                  const progress = resumeEpisode
                    ? episode.runtimeMinutes
                      ? Math.min(
                          100,
                          Math.max(1, (resumeEpisode.timestamp / (episode.runtimeMinutes * 60)) * 100),
                        )
                      : resumeEpisode.progress
                    : 0;
                  return (
                    <EpisodeCard
                      key={episode.id}
                      episode={episode}
                      index={index}
                      watched={watched}
                      resume={Boolean(resumeEpisode)}
                      progress={progress}
                      disabled={unreleased || !aired}
                      onActivate={() => handlePlayEpisode(episode)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        {details && details.cast.length > 0 && (
          <section className="mi-section" aria-label="Cast">
            <div className="mi-section-head">
              <h2>Cast</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className="mi-count">{details.cast.length} cast members</span>
                {details.cast.length > INITIAL_CAST_LIMIT && (
                  <button
                    type="button"
                    className="tv-focusable liquid-glass-pill"
                    style={{ height: '32px', padding: '0 14px', fontSize: '13px', fontWeight: 600 }}
                    onClick={() => setShowAllCast((v) => !v)}
                  >
                    {showAllCast ? 'Show less' : `Show all (${details.cast.length})`}
                  </button>
                )}
              </div>
            </div>
            <div className="mi-cast-rail no-scrollbar" aria-label="Cast rail">
              {(showAllCast ? details.cast : details.cast.slice(0, INITIAL_CAST_LIMIT)).map(
                (member, index) => (
                  <CastCard
                    key={member.id}
                    member={member}
                    index={index}
                    onSelect={onSelectCast}
                  />
                ),
              )}
            </div>
          </section>
        )}

        {collectionParts.length > 0 && details?.collection && (
          <section className="mi-section" aria-label={`Part of ${details.collection.name}`}>
            <div className="mi-section-head">
              <h2>Part of {details.collection.name}</h2>
              <span className="mi-count">{collectionParts.length} titles · release order</span>
            </div>
            <TitleRail
              idPrefix="collection"
              titles={collectionParts}
              currentTmdbId={item.tmdbId}
              currentMediaType={item.mediaType}
              ariaLabel={`Titles in ${details.collection.name}`}
              onSelect={handleOpenTitle}
            />
          </section>
        )}

        {studioCatalogue.length > 0 && company && (
          <section className="mi-section" aria-label={`More from ${company.name}`}>
            <div className="mi-section-head">
              <div className="mi-section-brand">
                {company.logoUrl && (
                  <img
                    className="mi-studio-logo"
                    src={company.logoUrl}
                    alt=""
                    aria-hidden="true"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                    }}
                  />
                )}
                <h2>More from {company.name}</h2>
              </div>
              <span className="mi-count">Studio catalogue</span>
            </div>
            <TitleRail
              idPrefix="studio"
              titles={studioCatalogue}
              currentTmdbId={item.tmdbId}
              currentMediaType={item.mediaType}
              ariaLabel={`More from ${company.name}`}
              onSelect={handleOpenTitle}
            />
          </section>
        )}

        {details && details.similar.length > 0 && (
          <section className="mi-section" aria-label="More Like This">
            <div className="mi-section-head">
              <h2>More Like This</h2>
              <span className="mi-count">{details.similar.length} titles</span>
            </div>
            <TitleRail
              idPrefix="similar"
              titles={details.similar}
              currentTmdbId={item.tmdbId}
              currentMediaType={item.mediaType}
              ariaLabel="More Like This"
              onSelect={handleOpenTitle}
            />
          </section>
        )}

        {filmography.length > 0 && keyPerson && (
          <section className="mi-section" aria-label={`More from ${keyPerson.name}`}>
            <div className="mi-section-head">
              <h2>More from {keyPerson.name}</h2>
              <span className="mi-count">
                {keyPerson.role === 'Director' ? 'Directed titles' : 'Produced titles'}
              </span>
            </div>
            <TitleRail
              idPrefix="filmography"
              titles={filmography}
              currentTmdbId={item.tmdbId}
              currentMediaType={item.mediaType}
              ariaLabel={`More from ${keyPerson.name}`}
              onSelect={handleOpenTitle}
            />
          </section>
        )}
      </div>

      {trailerOpen && details?.trailerKey && (
        <TrailerOverlay
          trailerKey={details.trailerKey}
          title={displayTitle}
          onClose={() => setTrailerOpen(false)}
        />
      )}
    </div>
  );
};

const MoreInfoPill: React.FC<{
  id: string;
  children: React.ReactNode;
  primary?: boolean;
  disabled?: boolean;
  progress?: number;
  nextUp?: string;
  nextDown?: string;
  nextLeft?: string;
  nextRight?: string;
  onActivate: () => void;
}> = ({ id, children, primary, disabled = false, progress = 0, nextUp, nextDown, nextLeft, nextRight, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'more-info',
    disabled,
    nextUp,
    nextDown,
    nextLeft,
    nextRight,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className={`tv-focusable liquid-glass-pill mi-pill${primary ? ' mi-pill--primary' : ''}`}
      style={{
        height: primary ? '56px' : '50px',
        padding: primary ? '0 30px' : '0 24px',
        fontSize: '18px',
        fontWeight: 600,
      }}
    >
      {children}
      {primary && progress > 0 && (
        <span
          className="mi-play-fill"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          aria-hidden="true"
        />
      )}
    </button>
  );
};

const BannerMuteButton: React.FC<{
  muted: boolean;
  onToggle: () => void;
}> = ({ muted, onToggle }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'more-info-banner-mute',
    scope: 'more-info',
    onActivate: onToggle,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill mi-banner-mute"
      aria-label={muted ? 'Unmute preview' : 'Mute preview'}
      aria-pressed={!muted}
      title={muted ? 'Unmute preview' : 'Mute preview'}
    >
      <SystemSymbol name={muted ? 'speakerMuted' : 'speaker'} size={16} />
    </button>
  );
};

const SeasonDropdown: React.FC<{
  seasons: NonNullable<TmdbMediaDetails['seasons']>;
  selectedSeason: number;
  onSelectSeason: (seasonNumber: number) => void;
}> = ({ seasons, selectedSeason, onSelectSeason }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const currentSeason =
    seasons.find((season) => season.seasonNumber === selectedSeason) || seasons[0];
  const currentLabel = currentSeason?.name || `Season ${selectedSeason}`;

  const toggleOpen = useCallback(() => {
    setOpen((prev) => !prev);
  }, []);

  const { ref: triggerRef, focusProps } = useFocusable<HTMLButtonElement>({
    id: 'more-info-season-select',
    scope: 'more-info',
    onActivate: toggleOpen,
  });

  useEffect(() => {
    setOpen(false);
  }, [seasons]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setOpen(false);
        triggerRef.current?.focus?.();
        return;
      }

      if (!menuRef.current) return;
      const options = Array.from(
        menuRef.current.querySelectorAll<HTMLButtonElement>('[role="option"]'),
      );
      if (!options.length) return;

      const activeIndex = options.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        event.stopImmediatePropagation();
        const nextIndex = activeIndex >= 0 ? (activeIndex + 1) % options.length : 0;
        options[nextIndex]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopImmediatePropagation();
        const prevIndex =
          activeIndex >= 0 ? (activeIndex - 1 + options.length) % options.length : options.length - 1;
        options[prevIndex]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        options[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        options[options.length - 1]?.focus();
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);

    const selectedEl = menuRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    selectedEl?.scrollIntoView?.({ block: 'nearest' });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, triggerRef]);

  return (
    <div className="mi-season-dropdown" ref={containerRef}>
      <button
        {...focusProps}
        type="button"
        className="tv-focusable liquid-glass-pill mi-season-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? 'more-info-season-listbox' : undefined}
        aria-label={`Season selector, ${currentLabel}`}
      >
        <span className="mi-season-trigger-label">{currentLabel}</span>
        {currentSeason?.episodeCount ? (
          <span className="mi-season-trigger-count">{currentSeason.episodeCount} ep</span>
        ) : null}
        <SystemSymbol
          name="chevronDown"
          size={15}
          className={`mi-season-chevron${open ? ' is-open' : ''}`}
        />
      </button>

      {open && (
        <div
          id="more-info-season-listbox"
          ref={menuRef}
          role="listbox"
          aria-label="Seasons"
          className="liquid-glass-surface mi-season-menu no-scrollbar"
        >
          {seasons.map((season) => {
            const selected = season.seasonNumber === selectedSeason;
            return (
              <button
                key={season.seasonNumber}
                type="button"
                role="option"
                aria-selected={selected}
                className={`mi-season-option${selected ? ' is-selected' : ''}`}
                onClick={() => {
                  onSelectSeason(season.seasonNumber);
                  setOpen(false);
                  triggerRef.current?.focus?.();
                }}
              >
                <span className="mi-season-option-main">
                  <span className="mi-season-option-name">
                    {season.name || `Season ${season.seasonNumber}`}
                  </span>
                  {season.episodeCount > 0 && (
                    <span className="mi-season-option-count">
                      {season.episodeCount} {season.episodeCount === 1 ? 'episode' : 'episodes'}
                    </span>
                  )}
                </span>
                {selected && (
                  <SystemSymbol name="checkmark" size={15} className="mi-season-option-check" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const PersonLink: React.FC<{
  person: TmdbPersonLink;
  onSelect?: (member: { id: number; name: string }) => void;
}> = ({ person, onSelect }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `more-info-person-${person.id}`,
    scope: 'more-info',
    disabled: !onSelect,
    onActivate: () => onSelect?.({ id: person.id, name: person.name }),
  });

  if (!onSelect) {
    return <span className="mi-person-link">{person.name}</span>;
  }

  return (
    <button {...focusProps} type="button" className="tv-focusable mi-person-link">
      {person.name}
    </button>
  );
};

const CastCard = React.memo<{
  member: TmdbMediaDetails['cast'][number];
  index: number;
  onSelect?: (member: { id: number; name: string }) => void;
}>(({ member, index, onSelect }) => {
  const { ref, focusProps } = useFocusable<HTMLButtonElement>({
    id: `more-info-cast-${member.id}`,
    scope: 'more-info',
    disabled: !onSelect,
    onActivate: () => onSelect?.({ id: member.id, name: member.name }),
    onFocus: () => ref.current?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }),
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable mi-cast-card"
      style={cardDelay(index)}
    >
      <span className="mi-cast-face">
        {member.profileUrl ? (
          <>
            <img
              src={member.profileUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(event) => {
                event.currentTarget.style.display = 'none';
                const fallback = event.currentTarget.nextElementSibling as HTMLElement | null;
                if (fallback) fallback.style.display = 'grid';
              }}
            />
            <span className="mi-cast-mono">{castMonogram(member.name)}</span>
          </>
        ) : (
          <span className="mi-cast-mono">{castMonogram(member.name)}</span>
        )}
      </span>
      <span className="mi-cast-name">{member.name}</span>
      {member.character && <span className="mi-cast-role">{member.character}</span>}
    </button>
  );
});

const EpisodeCard = React.memo<{
  episode: TmdbEpisode;
  index: number;
  watched: boolean;
  resume: boolean;
  progress: number;
  disabled: boolean;
  onActivate: () => void;
}>(({ episode, index, watched, resume, progress, disabled, onActivate }) => {
  const { ref, focusProps } = useFocusable<HTMLButtonElement>({
    id: `more-info-ep-${episode.id}`,
    scope: 'more-info',
    disabled,
    onActivate,
    onFocus: () => ref.current?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }),
  });
  const [stillFailed, setStillFailed] = useState(false);

  const aired = isEpAired(episode);
  const meta = [
    `Episode ${episode.episodeNumber}`,
    episode.runtimeMinutes ? `${episode.runtimeMinutes}m` : null,
    !aired && episode.airDate
      ? `Airs ${formatAirsDate(episode.airDate)}`
      : episode.airDate
        ? formatDate(episode.airDate)
        : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <button
      {...focusProps}
      type="button"
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className="tv-focusable mi-ep"
      style={cardDelay(index)}
    >
      <span className="mi-ep-still tv-card-art">
        {episode.stillUrl && !stillFailed ? (
          <img
            src={episode.stillUrl}
            srcSet={tmdbBackdropSrcSet(episode.stillUrl)}
            sizes="(max-width: 640px) 72vw, 320px"
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setStillFailed(true)}
          />
        ) : (
          <span className="mi-ep-still-fallback">
            S{episode.seasonNumber} E{episode.episodeNumber}
          </span>
        )}
        {episode.voteAverage != null && episode.voteAverage > 0 && (
          <span className="mi-ep-score">★ {episode.voteAverage.toFixed(1)}</span>
        )}
        {(watched || resume) && (
          <span className="mi-ep-watched">
            <SystemSymbol name="checkmark" size={12} />
            <span>{resume ? 'Resume' : 'Watched'}</span>
          </span>
        )}
        {progress > 0 && (
          <span className="mi-ep-progress" aria-hidden="true">
            <span style={{ width: `${progress}%` }} />
          </span>
        )}
        <span className={`mi-ep-air-state mi-ep-air-state--${aired ? 'aired' : 'upcoming'}`}>
          <span className="mi-ep-air-dot" aria-hidden="true" />
          {aired ? 'Aired' : 'Upcoming'}
        </span>
      </span>
      <span className="mi-ep-meta">{meta}</span>
      <span className="mi-ep-title">{episode.name}</span>
      {episode.overview && <span className="mi-ep-overview">{episode.overview}</span>}
    </button>
  );
});

const TitleRail: React.FC<{
  idPrefix: string;
  titles: TmdbMediaItem[];
  currentTmdbId?: number;
  currentMediaType?: 'movie' | 'tv';
  ariaLabel: string;
  onSelect: (item: TmdbMediaItem) => void;
}> = ({ idPrefix, titles, currentTmdbId, currentMediaType, ariaLabel, onSelect }) => {
  return (
    <div className="mi-rail no-scrollbar" aria-label={ariaLabel}>
      {titles.map((title, index) => {
        const current = title.id === currentTmdbId && title.mediaType === currentMediaType;
        return (
          <TitleRailCard
            key={`${idPrefix}-${title.mediaType}-${title.id}`}
            id={`${idPrefix}-${title.mediaType}-${title.id}`}
            title={title}
            current={current}
            index={index}
            onActivate={() => onSelect(title)}
          />
        );
      })}
    </div>
  );
};

const TitleRailCard = React.memo<{
  id: string;
  title: TmdbMediaItem;
  current: boolean;
  index: number;
  onActivate: () => void;
}>(({ id, title, current, index, onActivate }) => {
  const { ref, focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'more-info',
    onActivate,
    onFocus: () => ref.current?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }),
  });
  const [posterFailed, setPosterFailed] = useState(false);

  const meta = [title.releaseYear, title.voteAverage > 0 ? `★ ${title.voteAverage.toFixed(1)}` : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable mi-rail-card"
      style={cardDelay(index)}
    >
      <span className="mi-rail-art tv-card-art">
        {title.posterUrl && !posterFailed ? (
          <img
            src={title.posterUrl}
            srcSet={tmdbPosterSrcSet(title.posterUrl)}
            sizes="(max-width: 640px) 38vw, 190px"
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setPosterFailed(true)}
          />
        ) : (
          <span className="mi-rail-fallback">{title.title}</span>
        )}
        {current && <span className="mi-here">You’re here</span>}
      </span>
      <span className="mi-rail-title">{title.title}</span>
      {meta && <span className="mi-rail-meta">{meta}</span>}
    </button>
  );
});

const TrailerOverlay: React.FC<{
  trailerKey: string;
  title: string;
  onClose: () => void;
}> = ({ trailerKey, title, onClose }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'more-info-trailer-close',
    scope: 'more-info',
    onActivate: onClose,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div className="mi-trailer" role="dialog" aria-modal="true" aria-label={`${title} Trailer`}>
      <div className="mi-trailer-frame">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
          title={`${title} trailer`}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      </div>
      <button {...focusProps} type="button" className="tv-focusable liquid-glass-pill mi-trailer-close">
        <span>Close Trailer</span>
      </button>
    </div>
  );
};

const SkeletonRail: React.FC<{ cards: number; wide?: boolean }> = ({ cards, wide = false }) => (
  <div className={`mi-rail mi-rail--loading${wide ? ' mi-rail--wide' : ''}`} aria-hidden="true">
    {Array.from({ length: cards }, (_, index) => (
      <div className={wide ? 'mi-ep mi-ep--skeleton' : 'mi-rail-card mi-rail-card--skeleton'} key={index}>
        <div className={`mi-skel ${wide ? 'mi-skel-still' : 'mi-skel-poster'}`} />
        <div className="mi-skel mi-skel-line" style={{ width: '72%' }} />
        <div className="mi-skel mi-skel-line" style={{ width: '44%' }} />
      </div>
    ))}
  </div>
);

const DetailsSkeleton: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="mi-root no-scrollbar" aria-busy="true" aria-label="Loading title details">
    <header className="mi-hero mi-hero--skeleton">
      <div className="mi-topbar">
        <MoreInfoPill id="more-info-back" nextDown="more-info-play" onActivate={onClose}>
          <SystemSymbol name="chevronLeft" size={18} />
          <span>Back</span>
        </MoreInfoPill>
      </div>
      <div className="tvos-details-hero mi-hero-grid">
        <div className="mi-skel mi-skel-poster" />
        <div className="mi-hero-copy">
          <div className="mi-skel mi-skel-line" style={{ width: '32%', height: '14px' }} />
          <div className="mi-skel mi-skel-line" style={{ width: '64%', height: 'clamp(34px, 5vw, 70px)' }} />
          <div className="mi-skel mi-skel-line" style={{ width: '84%' }} />
          <div className="mi-skel mi-skel-line" style={{ width: '74%' }} />
          <div className="mi-skel mi-skel-line" style={{ width: '56%' }} />
          <div className="mi-skeleton-actions">
            <div className="mi-skel mi-skel-pill" style={{ width: '148px' }} />
            <div className="mi-skel mi-skel-pill" style={{ width: '120px' }} />
            <div className="mi-skel mi-skel-pill" style={{ width: '168px' }} />
          </div>
        </div>
      </div>
    </header>
    <div className="mi-lower">
      <section className="mi-section mi-section--facts">
        <div className="mi-skel mi-skel-line" style={{ width: '96px', height: '20px', marginBottom: '12px' }} />
        <div className="mi-facts">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="mi-fact" key={index}>
              <div className="mi-skel mi-skel-line" style={{ width: '44%', height: '10px' }} />
              <div className="mi-skel mi-skel-line" style={{ width: '70%', height: '13px' }} />
            </div>
          ))}
        </div>
      </section>
      <section className="mi-section">
        <div className="mi-skel mi-skel-line" style={{ width: '180px', height: '26px' }} />
        <SkeletonRail cards={5} />
      </section>
    </div>
  </div>
);

const DetailsError: React.FC<{
  message: string;
  onRetry: () => void;
  onClose: () => void;
}> = ({ message, onRetry, onClose }) => (
  <div className="mi-root no-scrollbar" role="dialog" aria-label="Title details unavailable">
    <div className="mi-topbar mi-topbar--standalone">
      <MoreInfoPill id="more-info-back" nextDown="more-info-retry" onActivate={onClose}>
        <SystemSymbol name="chevronLeft" size={18} />
        <span>Back</span>
      </MoreInfoPill>
    </div>
    <div className="mi-error-wrap">
      <div className="mi-error liquid-glass-surface">
        <span className="mi-error-icon">
          <SystemSymbol name="info" size={30} />
        </span>
        <h1>Couldn’t load this title</h1>
        <p>{message || 'The details request failed. Check your connection and try again.'}</p>
        <div className="mi-actions">
          <MoreInfoPill
            id="more-info-retry"
            primary
            nextUp="more-info-back"
            onActivate={onRetry}
          >
            <span>Try Again</span>
          </MoreInfoPill>
          <MoreInfoPill id="more-info-error-close" nextLeft="more-info-retry" onActivate={onClose}>
            <span>Back to Browse</span>
          </MoreInfoPill>
        </div>
      </div>
    </div>
  </div>
);
