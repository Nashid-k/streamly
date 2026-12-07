import React, { useEffect, useState } from 'react';
import { useFocusable } from '../focus/FocusManager';
import { fetchMediaDetails, fetchTvSeasonEpisodes } from '../services/tmdb';
import type {
  TmdbEpisode,
  TmdbMediaDetails,
  TmdbMediaItem,
  TopShelfHeroItem,
} from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';

interface MoreInfoPageProps {
  item: TopShelfHeroItem;
  inUpNext?: boolean;
  playLabel?: string;
  onToggleUpNext?: (item: TopShelfHeroItem) => void;
  onPlay: (item: TopShelfHeroItem & { seasonNumber?: number; episodeNumber?: number; episodes?: { number: number; name: string; still?: string; overview?: string }[] }) => void;
  onSelectItem: (item: TopShelfHeroItem) => void;
  onSelectCast?: (member: { id: number; name: string }) => void;
  onClose: () => void;
}

function formatRuntime(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export const MoreInfoPage: React.FC<MoreInfoPageProps> = ({
  item,
  inUpNext = false,
  playLabel = 'Play',
  onToggleUpNext,
  onPlay,
  onSelectItem,
  onSelectCast,
  onClose,
}) => {
  const [details, setDetails] = useState<TmdbMediaDetails | null>(null);
  const [loading, setLoading] = useState(Boolean(item.tmdbId && item.mediaType));
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [episodes, setEpisodes] = useState<TmdbEpisode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  useEffect(() => {
    if (!item.tmdbId || !item.mediaType) {
      return;
    }

    let cancelled = false;
    fetchMediaDetails(item.tmdbId, item.mediaType)
      .then((res) => {
        if (!cancelled) {
          setDetails(res);
          setLoading(false);
          if (res.seasons && res.seasons.length > 0) {
            setSelectedSeason(res.seasons[0].seasonNumber);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [item.tmdbId, item.mediaType]);

  useEffect(() => {
    if (item.mediaType !== 'tv' || !item.tmdbId || !details?.seasons?.length) return;
    let cancelled = false;
    setEpisodesLoading(true);
    fetchTvSeasonEpisodes(item.tmdbId, selectedSeason)
      .then((eps) => {
        if (!cancelled) {
          setEpisodes(eps);
          setEpisodesLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEpisodes([]);
          setEpisodesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [item.mediaType, item.tmdbId, details?.seasons?.length, selectedSeason]);

  const displayTitle = details?.title || item.title;
  const displayBackdrop = details?.backdropUrl || item.backdropUrl;
  const displayPoster = details?.posterUrl || item.posterUrl;
  const overview = details?.overview || item.subtitle;
  const metaParts: string[] = [];
  if (item.badge) metaParts.push(item.badge);
  metaParts.push(item.category);
  if (details?.releaseYear) metaParts.push(details.releaseYear);
  if (details?.runtimeMinutes) metaParts.push(formatRuntime(details.runtimeMinutes));
  if (details?.numberOfSeasons) {
    metaParts.push(
      `${details.numberOfSeasons} Season${details.numberOfSeasons === 1 ? '' : 's'}`
    );
  }
  if (details && details.voteAverage > 0) {
    metaParts.push(`★ ${details.voteAverage.toFixed(1)}`);
  } else if (item.rating) {
    metaParts.push(item.rating);
  }

  const handleOpenSimilar = (sim: TmdbMediaItem) => {
    onSelectItem({
      id: `similar-${sim.mediaType}-${sim.id}`,
      tmdbId: sim.id,
      mediaType: sim.mediaType,
      title: sim.title,
      subtitle: sim.overview || `Now streaming.`,
      badge: item.badge ?? sim.providerName ?? 'Apple TV',
      category: sim.mediaType === 'tv' ? 'Series' : 'Movie',
      rating: sim.voteAverage > 0 ? `★ ${sim.voteAverage.toFixed(1)}` : undefined,
      gradient: item.gradient,
      accentColor: item.accentColor,
      backdropUrl: sim.backdropUrl,
      posterUrl: sim.posterUrl,
    });
  };

  return (
    <div
      role="dialog"
      aria-label={`${displayTitle} More Info`}
      className="no-scrollbar"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 58,
        background: '#05070c',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {/* Full-bleed Hero Backdrop */}
      <div
        style={{
          position: 'relative',
          minHeight: 'clamp(420px, 68dvh, 680px)',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal) clamp(24px, 4dvh, 44px)',
          background: item.gradient,
        }}
      >
        {displayBackdrop && (
          <img
            src={displayBackdrop}
            alt=""
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.72,
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Cinematic Gradient Scrims */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(90deg, rgba(5, 7, 12, 0.94) 0%, rgba(5, 7, 12, 0.72) 52%, rgba(5, 7, 12, 0.25) 100%)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(5, 7, 12, 0.55) 0%, rgba(5, 7, 12, 0) 28%, rgba(5, 7, 12, 0.98) 98%)',
            pointerEvents: 'none',
          }}
        />

        {/* Top Navigation Row */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '36px',
          }}
        >
          <MoreInfoPill
            id="more-info-back"
            nextDown="more-info-play"
            onActivate={onClose}
          >
            <SystemSymbol name="chevronLeft" size={18} />
            <span>Back</span>
          </MoreInfoPill>

          {item.badge && (
            <div
              className="liquid-glass-surface"
              style={{
                padding: '8px 18px',
                borderRadius: '999px',
                fontSize: '15px',
                fontWeight: 600,
                letterSpacing: '0.02em',
              }}
            >
              {item.badge}
            </div>
          )}
        </div>

        {/* Hero Main Content */}
        <div
          className={`tvos-details-hero${displayPoster ? '' : ' no-poster'}`}
          style={{
            position: 'relative',
            zIndex: 2,
          }}
        >
          {displayPoster && (
            <div
              style={{
                width: 'clamp(120px, 14vw, 230px)',
                aspectRatio: '2 / 3',
                borderRadius: '20px',
                overflow: 'hidden',
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
              }}
            >
              <img
                src={displayPoster}
                alt={displayTitle}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          )}

          <div style={{ maxWidth: '860px' }}>
            <div
              style={{
                fontSize: '16px',
                fontWeight: 600,
                color: 'rgba(255, 255, 255, 0.78)',
                marginBottom: '10px',
                letterSpacing: '0.01em',
              }}
            >
              {metaParts.join('  •  ')}
            </div>

            <h1
              style={{
                fontFamily: 'var(--tvos-font-display)',
                fontSize: 'var(--tvos-text-title)',
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: '-0.025em',
                marginBottom: details?.tagline ? '10px' : '16px',
                textShadow: '0 8px 32px rgba(0, 0, 0, 0.55)',
              }}
            >
              {displayTitle}
            </h1>

            {details?.tagline && (
              <div
                style={{
                  fontSize: '20px',
                  fontStyle: 'italic',
                  color: 'rgba(255, 255, 255, 0.76)',
                  marginBottom: '16px',
                }}
              >
                “{details.tagline}”
              </div>
            )}

            {details && details.genres.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '18px' }}>
                {details.genres.map((genre) => (
                  <span
                    key={genre}
                    style={{
                      padding: '5px 14px',
                      borderRadius: '999px',
                      background: 'rgba(255, 255, 255, 0.12)',
                      border: '1px solid rgba(255, 255, 255, 0.16)',
                      fontSize: '14px',
                      fontWeight: 600,
                      color: 'rgba(255, 255, 255, 0.9)',
                    }}
                  >
                    {genre}
                  </span>
                ))}
              </div>
            )}

            <p
              style={{
                fontSize: '20px',
                lineHeight: 1.5,
                color: 'rgba(255, 255, 255, 0.88)',
                marginBottom: details?.directorOrCreator ? '14px' : '28px',
              }}
            >
              {overview}
            </p>

            {details?.directorOrCreator && (
              <div
                style={{
                  fontSize: '16px',
                  color: 'rgba(255, 255, 255, 0.7)',
                  marginBottom: '28px',
                }}
              >
                <span style={{ fontWeight: 600, color: 'rgba(255, 255, 255, 0.9)' }}>
                  {item.mediaType === 'tv' ? 'Created by ' : 'Directed by '}
                </span>
                {details.directorOrCreator}
              </div>
            )}

            {/* Primary Action Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <MoreInfoPill
                id="more-info-play"
                nextUp="more-info-back"
                nextRight="more-info-upnext"
                onActivate={() =>
                  onPlay({
                    ...item,
                    title: displayTitle,
                    subtitle: overview,
                    backdropUrl: displayBackdrop,
                    posterUrl: displayPoster,
                    seasonNumber: item.mediaType === 'tv' ? selectedSeason : undefined,
                    episodeNumber: item.mediaType === 'tv' ? (episodes[0]?.episodeNumber || 1) : undefined,
                    episodes: item.mediaType === 'tv' && episodes.length > 0
                      ? episodes.map((e) => ({
                          number: e.episodeNumber,
                          name: e.name,
                          still: e.stillUrl,
                          overview: e.overview,
                        }))
                      : undefined,
                  })
                }
                primary
              >
                <SystemSymbol name="play" size={18} />
                <span>{playLabel}</span>
              </MoreInfoPill>

              <MoreInfoPill
                id="more-info-upnext"
                nextUp="more-info-back"
                nextLeft="more-info-play"
                nextRight="more-info-close"
                onActivate={() =>
                  onToggleUpNext?.({
                    ...item,
                    title: displayTitle,
                    subtitle: overview,
                    backdropUrl: displayBackdrop,
                    posterUrl: displayPoster,
                  })
                }
              >
                <SystemSymbol name={inUpNext ? 'checkmark' : 'home'} size={18} />
                <span>{inUpNext ? 'In Up Next' : 'Add to Up Next'}</span>
              </MoreInfoPill>

              <MoreInfoPill
                id="more-info-close"
                nextUp="more-info-back"
                nextLeft="more-info-upnext"
                onActivate={onClose}
              >
                <span>Close</span>
              </MoreInfoPill>
            </div>
          </div>
        </div>
      </div>

      {/* Lower Details Section: Cast & Crew + More Like This */}
      <div
        style={{
          padding: '12px var(--tvos-safe-horizontal) 72px',
          display: 'flex',
          flexDirection: 'column',
          gap: '44px',
        }}
      >
        {loading && (
          <div style={{ fontSize: '18px', color: 'var(--tvos-text-secondary)' }}>
            Loading cast & recommendations...
          </div>
        )}

        {/* TV Series Seasons & Episodes Picker */}
        {item.mediaType === 'tv' && details?.seasons && details.seasons.length > 0 && (
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
              <h2
                style={{
                  fontFamily: 'var(--tvos-font-display)',
                  fontSize: '26px',
                  fontWeight: 700,
                }}
              >
                Episodes
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', maxWidth: '100%' }}>
                {details.seasons.length > 5 && (
                  <SeasonStepButton
                    id="more-info-season-prev"
                    icon="chevronLeft"
                    label="Previous Season"
                    onActivate={() => {
                      const idx = details.seasons!.findIndex((s) => s.seasonNumber === selectedSeason);
                      const prevIdx = idx > 0 ? idx - 1 : 0;
                      setSelectedSeason(details.seasons![prevIdx].seasonNumber);
                    }}
                  />
                )}
                <div
                  className="liquid-glass-surface no-scrollbar"
                  style={{
                    display: 'inline-flex',
                    gap: '6px',
                    padding: '5px',
                    borderRadius: '999px',
                    maxWidth: details.seasons.length > 5 ? '520px' : '100%',
                    overflowX: 'auto',
                  }}
                >
                  {details.seasons.map((s) => (
                    <SeasonTabPill
                      key={s.seasonNumber}
                      id={`more-info-season-${s.seasonNumber}`}
                      label={details.seasons!.length > 5 ? `S${s.seasonNumber}` : s.name}
                      selected={selectedSeason === s.seasonNumber}
                      onActivate={() => setSelectedSeason(s.seasonNumber)}
                    />
                  ))}
                </div>
                {details.seasons.length > 5 && (
                  <SeasonStepButton
                    id="more-info-season-next"
                    icon="chevronRight"
                    label="Next Season"
                    onActivate={() => {
                      const idx = details.seasons!.findIndex((s) => s.seasonNumber === selectedSeason);
                      const nextIdx =
                        idx < details.seasons!.length - 1 ? idx + 1 : details.seasons!.length - 1;
                      setSelectedSeason(details.seasons![nextIdx].seasonNumber);
                    }}
                  />
                )}
              </div>
            </div>

            {episodesLoading ? (
              <div style={{ fontSize: '17px', color: 'var(--tvos-text-secondary)' }}>
                Loading Season {selectedSeason} episodes...
              </div>
            ) : (
              <div
                className="no-scrollbar"
                style={{
                  display: 'flex',
                  gap: '20px',
                  overflowX: 'auto',
                  padding: '6px 4px 12px',
                }}
              >
                {episodes.map((ep) => (
                  <EpisodeCard
                    key={ep.id}
                    id={`more-info-ep-${ep.id}`}
                    episode={ep}
                    onActivate={() =>
                      onPlay({
                        ...item,
                        title: `${displayTitle} — S${ep.seasonNumber} E${ep.episodeNumber}: ${ep.name}`,
                        subtitle: ep.overview || overview,
                        backdropUrl: ep.stillUrl || displayBackdrop,
                        posterUrl: displayPoster,
                        seasonNumber: ep.seasonNumber,
                        episodeNumber: ep.episodeNumber,
                        episodes: episodes.map((e) => ({
                          number: e.episodeNumber,
                          name: e.name,
                          still: e.stillUrl,
                          overview: e.overview,
                        })),
                      })
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {details && details.cast.length > 0 && (
          <section>
            <h2
              style={{
                fontFamily: 'var(--tvos-font-display)',
                fontSize: '26px',
                fontWeight: 700,
                marginBottom: '20px',
              }}
            >
              Cast & Crew
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(clamp(112px, 28vw, 156px), 1fr))',
                gap: 'var(--tvos-space-3)',
              }}
            >
              {details.cast.map((member) => (
                <div
                  key={member.id}
                  className="system-material-tile"
                  role={onSelectCast ? 'button' : undefined}
                  tabIndex={onSelectCast ? 0 : undefined}
                  onClick={onSelectCast ? () => onSelectCast(member) : undefined}
                  onKeyDown={onSelectCast ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCast(member);
                    }
                  } : undefined}
                  style={{
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: '12px',
                    cursor: onSelectCast ? 'pointer' : undefined,
                  }}
                >
                  <div
                    style={{
                      width: '86px',
                      height: '86px',
                      borderRadius: '50%',
                      overflow: 'hidden',
                      background: 'rgba(255, 255, 255, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '24px',
                      fontWeight: 700,
                      color: 'rgba(255, 255, 255, 0.85)',
                    }}
                  >
                    {member.profileUrl ? (
                      <img
                        src={member.profileUrl}
                        alt={member.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      member.name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: '16px', fontWeight: 600, marginBottom: '4px' }}>
                      {member.name}
                    </div>
                    {member.character && (
                      <div
                        style={{
                          fontSize: '13px',
                          color: 'var(--tvos-text-secondary)',
                          lineHeight: 1.3,
                        }}
                      >
                        {member.character}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {details && details.similar.length > 0 && (
          <section>
            <h2
              style={{
                fontFamily: 'var(--tvos-font-display)',
                fontSize: '26px',
                fontWeight: 700,
                marginBottom: '20px',
              }}
            >
              More Like This
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(var(--tvos-grid-poster-min), 1fr))',
                gap: '20px',
              }}
            >
              {details.similar.map((sim) => (
                <SimilarTitleCard
                  key={`${sim.mediaType}-${sim.id}`}
                  id={`more-info-sim-${sim.id}`}
                  item={sim}
                  onActivate={() => handleOpenSimilar(sim)}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

const MoreInfoPill: React.FC<{
  id: string;
  children: React.ReactNode;
  primary?: boolean;
  nextUp?: string;
  nextDown?: string;
  nextLeft?: string;
  nextRight?: string;
  onActivate: () => void;
}> = ({ id, children, primary, nextUp, nextDown, nextLeft, nextRight, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'more-info',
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
      className="tv-focusable liquid-glass-pill"
      style={{
        height: primary ? '56px' : '50px',
        padding: primary ? '0 30px' : '0 24px',
        fontSize: '18px',
        fontWeight: 600,
      }}
    >
      {children}
    </button>
  );
};

const SeasonStepButton: React.FC<{
  id: string;
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  onActivate: () => void;
}> = ({ id, icon, label, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'more-info',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      aria-label={label}
      className="tv-focusable liquid-glass-pill"
      style={{ width: '40px', height: '40px', padding: 0, flexShrink: 0 }}
    >
      <SystemSymbol name={icon} size={16} />
    </button>
  );
};

const SeasonTabPill: React.FC<{
  id: string;
  label: string;
  selected: boolean;
  onActivate: () => void;
}> = ({ id, label, selected, onActivate }) => {
  const { ref, focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'more-info',
    selected,
    onActivate,
  });

  useEffect(() => {
    if (selected && ref.current) {
      ref.current.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    }
  }, [selected, ref]);

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        height: '38px',
        padding: '0 16px',
        fontSize: '15px',
        fontWeight: 600,
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      {label}
    </button>
  );
};

const EpisodeCard: React.FC<{
  id: string;
  episode: TmdbEpisode;
  onActivate: () => void;
}> = ({ id, episode, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'more-info',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable"
      style={{
        flex: '0 0 clamp(220px, 70vw, 320px)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        background: 'transparent',
        border: 'none',
        padding: 0,
        textAlign: 'left',
        color: 'inherit',
      }}
    >
      <div
        className="tv-card-art"
        style={{
          width: '100%',
          aspectRatio: '16 / 9',
          borderRadius: '16px',
          overflow: 'hidden',
          background: 'rgba(255, 255, 255, 0.08)',
        }}
      >
        {episode.stillUrl ? (
          <img
            src={episode.stillUrl}
            alt={episode.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '15px',
              fontWeight: 600,
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            S{episode.seasonNumber} E{episode.episodeNumber}
          </div>
        )}
      </div>
      <div>
        <div style={{ fontSize: '12px', fontWeight: 700, opacity: 0.65, letterSpacing: '0.04em' }}>
          EPISODE {episode.episodeNumber}
          {episode.runtimeMinutes ? ` • ${episode.runtimeMinutes}m` : ''}
        </div>
        <div
          style={{
            fontSize: '16px',
            fontWeight: 600,
            marginTop: '2px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {episode.name}
        </div>
        {episode.overview && (
          <div
            style={{
              fontSize: '13px',
              color: 'var(--tvos-text-secondary)',
              marginTop: '4px',
              lineHeight: 1.35,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {episode.overview}
          </div>
        )}
      </div>
    </button>
  );
};

const SimilarTitleCard: React.FC<{
  id: string;
  item: TmdbMediaItem;
  onActivate: () => void;
}> = ({ id, item, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'more-info',
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable"
      style={{
        width: '100%',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        textAlign: 'left',
        gap: '10px',
        background: 'transparent',
        border: 'none',
        padding: 0,
        color: 'inherit',
      }}
    >
      <div
        className="tv-card-art"
        style={{
          width: '100%',
          aspectRatio: '2 / 3',
          borderRadius: '18px',
          overflow: 'hidden',
          background: 'rgba(255, 255, 255, 0.08)',
        }}
      >
        {item.posterUrl ? (
          <img
            src={item.posterUrl}
            alt={item.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '14px',
              textAlign: 'center',
              fontSize: '16px',
              fontWeight: 600,
            }}
          >
            {item.title}
          </div>
        )}
      </div>
      <div
        style={{
          width: '100%',
          fontSize: '15px',
          fontWeight: 600,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {item.title}
      </div>
    </button>
  );
};
