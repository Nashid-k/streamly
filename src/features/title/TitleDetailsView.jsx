import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Bookmark, Check, ExternalLink, Play, User } from "lucide-react";
import { fetchMediaDetails, fetchTvSeasonEpisodes } from "../../tvos/services/tmdb";
import { useAppAuth } from "../../context/auth";
import { toStreamlyMovie } from "../../tvos/streamlyBridge";
import { buildPersonHref } from "../../constants/routes";
import { Badge, Button, MediaCard, RatingBadge, Shelf, SkeletonHero } from "../../ui";
import { logWarn } from "../../utils/debugLogger";

function formatRuntime(mins) {
  if (!mins || mins <= 0) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function TitleDetailsView({
  item,
  watchedEntry,
  onPlay,
  onSelectItem,
  onSelectCast,
  onDetailsLoaded,
  onClose,
}) {
  const { watchlist = [], addToWatchlist, removeFromWatchlist } = useAppAuth();
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(Boolean(item?.tmdbId));
  const [selectedSeason, setSelectedSeason] = useState(watchedEntry?.savedSeason || 1);
  const [episodes, setEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  const isTv = item?.mediaType === "tv";
  const streamlyMovie = toStreamlyMovie(item);
  const inWatchlist = streamlyMovie
    ? watchlist.some((w) => w.id === streamlyMovie.id)
    : false;

  useEffect(() => {
    if (!item?.tmdbId) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    fetchMediaDetails(item.tmdbId, isTv ? "tv" : "movie")
      .then((loaded) => {
        if (cancelled) return;
        setDetails(loaded);
        onDetailsLoaded?.(loaded);
        if (isTv && loaded?.seasons?.length) {
          const validSeasons = loaded.seasons.map((s) => s.seasonNumber);
          if (!validSeasons.includes(selectedSeason)) {
            setSelectedSeason(validSeasons[0]);
          }
        }
      })
      .catch((err) => {
        logWarn("title-v3", "Failed to load media details", {
          id: item.tmdbId,
          message: err?.message,
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.tmdbId, isTv]);

  useEffect(() => {
    if (!isTv || !item?.tmdbId || !selectedSeason) return undefined;
    let cancelled = false;
    setEpisodesLoading(true);
    fetchTvSeasonEpisodes(item.tmdbId, selectedSeason)
      .then((list) => {
        if (!cancelled) setEpisodes(list || []);
      })
      .catch((err) => {
        logWarn("title-v3", "Failed to load TV episodes", {
          id: item.tmdbId,
          season: selectedSeason,
          message: err?.message,
        });
        if (!cancelled) setEpisodes([]);
      })
      .finally(() => {
        if (!cancelled) setEpisodesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isTv, item?.tmdbId, selectedSeason]);

  const title = details?.title || item?.title || "";
  const backdropUrl = details?.backdropUrl || item?.backdropUrl || "";
  const posterUrl = details?.posterUrl || item?.posterUrl || "";
  const overview = details?.overview || item?.subtitle || "";
  const year = details?.releaseYear || item?.year || "";
  const rating = details?.voteAverage || item?.voteAverage || 0;
  const runtimeLabel = isTv
    ? details?.numberOfSeasons
      ? `${details.numberOfSeasons} Season${details.numberOfSeasons > 1 ? "s" : ""}`
      : ""
    : formatRuntime(details?.runtimeMinutes);
  const genres = details?.genres || [];
  const cast = details?.cast || [];
  const similar = details?.similar || [];
  const trailerKey = details?.trailerKey || null;

  const toggleWatchlist = () => {
    if (!streamlyMovie) return;
    if (inWatchlist) removeFromWatchlist?.(streamlyMovie.id);
    else addToWatchlist?.({ ...streamlyMovie, posterUrl, backdropUrl, title });
  };

  if (loading && !title) {
    return <SkeletonHero />;
  }

  const playLabel = watchedEntry
    ? isTv
      ? `Resume S${watchedEntry.savedSeason || 1} E${watchedEntry.savedEpisode || 1}`
      : "Resume"
    : isTv
      ? "Play Episode 1"
      : "Play Movie";

  return (
    <div>
      {/* Full-bleed Detail Hero */}
      <section className="st-detail-hero">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt=""
            className="st-hero-img"
            style={{ zIndex: 0 }}
          />
        )}
        <div className="st-hero-scrim-left" />
        <div className="st-hero-scrim-bottom" />

        <div className="st-detail-hero-inner">
          <div className="st-detail-poster">
            {posterUrl && <img src={posterUrl} alt={title} />}
          </div>

          <div className="st-detail-copy">
            <button
              type="button"
              className="st-provider-back"
              onClick={onClose}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 0, marginBottom: 14 }}
            >
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>

            <div className="st-hero-meta" style={{ marginBottom: 4 }}>
              <Badge variant="accent">{isTv ? "Series" : "Film"}</Badge>
              {rating > 0 && <RatingBadge value={rating} />}
              {year && <Badge>{year}</Badge>}
              {runtimeLabel && <Badge>{runtimeLabel}</Badge>}
              {details?.certification && <Badge>{details.certification}</Badge>}
            </div>

            <h1 className="st-detail-title">{title}</h1>

            {details?.tagline && (
              <p style={{ margin: "0 0 8px", color: "var(--st-ink-muted)", fontStyle: "italic", fontSize: 15 }}>
                {details.tagline}
              </p>
            )}

            {overview && <p className="st-detail-overview">{overview}</p>}

            {genres.length > 0 && (
              <div className="st-chip-row" style={{ marginBottom: 24 }}>
                {genres.slice(0, 5).map((g) => (
                  <span key={g} className="st-badge">{g}</span>
                ))}
              </div>
            )}

            <div className="st-detail-actions">
              <Button
                variant="primary"
                size="lg"
                onClick={() =>
                  onPlay?.({
                    ...item,
                    title,
                    backdropUrl,
                    posterUrl,
                    season: watchedEntry?.savedSeason || selectedSeason || 1,
                    episode: watchedEntry?.savedEpisode || 1,
                    runtimeMinutes: isTv ? details?.episodeRuntimeMinutes : details?.runtimeMinutes,
                    episodes: isTv && episodes.length ? episodes : undefined,
                  })
                }
              >
                <Play size={16} fill="currentColor" />
                {playLabel}
              </Button>

              <Button variant="ghost" size="lg" onClick={toggleWatchlist}>
                {inWatchlist ? <Check size={16} /> : <Bookmark size={16} />}
                {inWatchlist ? "In Watchlist" : "Add to Watchlist"}
              </Button>

              {trailerKey && (
                <a
                  href={`https://www.youtube.com/watch?v=${trailerKey}`}
                  target="_blank"
                  rel="noreferrer"
                  className="st-btn st-btn-quiet st-btn-lg"
                >
                  <ExternalLink size={15} />
                  Trailer
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Body Sections */}
      <div className="st-detail-body">
        {/* Seasons & Episodes (TV only) */}
        {isTv && details?.seasons?.length > 0 && (
          <section aria-label="Episodes">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
              <h2 className="st-shelf-title">Episodes</h2>
              <div className="st-chip-row">
                {details.seasons.map((season) => (
                  <button
                    key={season.seasonNumber}
                    type="button"
                    className={`st-chip${selectedSeason === season.seasonNumber ? " is-active" : ""}`}
                    onClick={() => setSelectedSeason(season.seasonNumber)}
                  >
                    {season.name || `Season ${season.seasonNumber}`}
                  </button>
                ))}
              </div>
            </div>

            {episodesLoading ? (
              <p style={{ color: "var(--st-ink-muted)" }}>Loading episodes...</p>
            ) : (
              <div className="st-episode-list">
                {episodes.map((ep) => (
                  <button
                    key={ep.episodeNumber}
                    type="button"
                    className="st-episode-card"
                    style={{ textAlign: "left", cursor: "pointer", padding: 0 }}
                    onClick={() =>
                      onPlay?.({
                        ...item,
                        title,
                        backdropUrl,
                        posterUrl,
                        season: selectedSeason,
                        episode: ep.episodeNumber,
                        episodes,
                      })
                    }
                  >
                    <div className="st-episode-thumb">
                      {ep.stillUrl ? (
                        <img src={ep.stillUrl} alt="" loading="lazy" />
                      ) : backdropUrl ? (
                        <img src={backdropUrl} alt="" loading="lazy" />
                      ) : null}
                    </div>
                    <div className="st-episode-info">
                      <span className="st-episode-num">
                        Episode {ep.episodeNumber}
                        {ep.runtime ? ` · ${ep.runtime}m` : ""}
                      </span>
                      <h3 className="st-episode-name">{ep.name}</h3>
                      {ep.overview && <p className="st-episode-desc">{ep.overview}</p>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Cast */}
        {cast.length > 0 && (
          <section aria-label="Cast">
            <h2 className="st-shelf-title" style={{ marginBottom: 18 }}>Cast</h2>
            <div className="st-people-grid">
              {cast.slice(0, 12).map((member) => (
                <Link
                  key={`${member.id}-${member.character}`}
                  to={buildPersonHref(member)}
                  className="st-person-card"
                  onClick={(e) => {
                    if (onSelectCast) {
                      e.preventDefault();
                      onSelectCast(member);
                    }
                  }}
                >
                  <div className="st-person-avatar">
                    {member.profileUrl ? (
                      <img src={member.profileUrl} alt={member.name} loading="lazy" />
                    ) : (
                      <User size={24} />
                    )}
                  </div>
                  <span className="st-person-name">{member.name}</span>
                  {member.character && <span className="st-person-role">{member.character}</span>}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Similar Titles */}
        {similar.length > 0 && (
          <Shelf title="More Like This" subtitle="Recommended based on this title">
            {similar.map((sim) => (
              <MediaCard
                key={`${sim.mediaType}-${sim.tmdbId}`}
                item={sim}
                variant="poster"
                onSelect={onSelectItem}
                onPlay={onPlay}
              />
            ))}
          </Shelf>
        )}
      </div>
    </div>
  );
}
