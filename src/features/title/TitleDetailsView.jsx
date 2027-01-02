import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  Building2,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Film,
  Globe,
  Layers,
  Play,
  Star,
  User,
  X,
} from "lucide-react";
import {
  fetchCollectionParts,
  fetchMediaDetails,
  fetchTvSeasonEpisodes,
} from "../../tvos/services/tmdb";
import { useAppAuth } from "../../context/auth";
import { toStreamlyMovie } from "../../tvos/streamlyBridge";
import { buildPersonHref } from "../../constants/routes";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  TAP_BUTTON,
  VIEWPORT_ONCE,
  fadeUpItem,
  modalBackdropVariants,
  modalPanelVariants,
  staggerFast,
} from "../../design-system/motion";
import { Badge, Button, MediaCard, RatingBadge, Shelf, SkeletonHero } from "../../ui";
import { logWarn } from "../../utils/debugLogger";

function formatRuntime(mins) {
  if (!mins || mins <= 0) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatCount(n) {
  if (!n || n <= 0) return "";
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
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
  const isTv =
    item?.mediaType === "tv" ||
    item?.type === "tv" ||
    Boolean(item?.isSeries) ||
    String(item?.id || "").startsWith("tmdb-tv-");
  const resolvedTmdbId =
    Number(item?.tmdbId) ||
    parseInt(String(item?.id || "").replace(/^tmdb-(?:tv|movie)-/, ""), 10) ||
    0;

  const { watchlist = [], addToWatchlist, removeFromWatchlist } = useAppAuth();
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(Boolean(resolvedTmdbId));
  const [selectedSeason, setSelectedSeason] = useState(watchedEntry?.savedSeason || 1);
  const [episodes, setEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [collectionParts, setCollectionParts] = useState([]);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const streamlyMovie = toStreamlyMovie(item);
  const inWatchlist = streamlyMovie
    ? watchlist.some((w) => w.id === streamlyMovie.id)
    : false;

  useEffect(() => {
    if (!resolvedTmdbId) {
      setDetails(null);
      setEpisodes([]);
      setCollectionParts([]);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setDetails(null);
    setEpisodes([]);
    setCollectionParts([]);
    setSelectedSeason(watchedEntry?.savedSeason || 1);
    fetchMediaDetails(resolvedTmdbId, isTv ? "tv" : "movie")
      .then((loaded) => {
        if (cancelled) return;
        setDetails(loaded);
        onDetailsLoaded?.(loaded);
        if (isTv && loaded?.seasons?.length) {
          const validSeasons = loaded.seasons.map((s) => s.seasonNumber);
          setSelectedSeason((prev) => (validSeasons.includes(prev) ? prev : validSeasons[0]));
        }
        if (loaded?.collection?.id) {
          fetchCollectionParts(loaded.collection.id)
            .then((parts) => {
              if (!cancelled && Array.isArray(parts)) setCollectionParts(parts);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        logWarn("title-v3", "Failed to load media details", {
          id: resolvedTmdbId,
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
  }, [resolvedTmdbId, isTv]);

  useEffect(() => {
    if (!isTv || !resolvedTmdbId || !selectedSeason) return undefined;
    let cancelled = false;
    setEpisodesLoading(true);
    fetchTvSeasonEpisodes(resolvedTmdbId, selectedSeason)
      .then((list) => {
        if (!cancelled) setEpisodes(list || []);
      })
      .catch((err) => {
        logWarn("title-v3", "Failed to load TV episodes", {
          id: resolvedTmdbId,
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
  }, [isTv, resolvedTmdbId, selectedSeason]);

  useEffect(() => {
    if (!trailerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setTrailerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trailerOpen]);

  const title = details?.title || item?.title || "";
  const backdropUrl = details?.backdropUrl || item?.backdropUrl || "";
  const posterUrl = details?.posterUrl || item?.posterUrl || "";
  const logoUrl = details?.logoUrl || "";
  const overview = details?.overview || item?.subtitle || "";
  const year = details?.releaseYear || item?.year || "";
  const rating = details?.voteAverage || item?.voteAverage || 0;
  const voteCount = details?.voteCount || 0;
  const runtimeLabel = isTv
    ? details?.numberOfSeasons
      ? `${details.numberOfSeasons} Season${details.numberOfSeasons > 1 ? "s" : ""}${
          details.episodesCount ? ` · ${details.episodesCount} Ep` : ""
        }`
      : ""
    : formatRuntime(details?.runtimeMinutes);
  const genres = details?.genres || [];
  const cast = details?.cast || [];
  const keyPeople = details?.keyPeople || [];
  const similar = details?.similar || [];
  const companies = details?.productionCompanies || [];
  const languages = details?.spokenLanguages || [];
  const countries = details?.productionCountries || [];
  const trailerKey = details?.trailerKey || null;
  const imdbId = details?.imdbId || null;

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

  const facts = [
    details?.status && { icon: Film, label: "Status", value: details.status },
    details?.releaseDate && {
      icon: Calendar,
      label: isTv ? "First Aired" : "Release Date",
      value: formatDate(details.releaseDate),
    },
    isTv &&
      details?.lastAirDate && {
        icon: Calendar,
        label: "Last Aired",
        value: formatDate(details.lastAirDate),
      },
    (isTv ? details?.episodeRuntimeMinutes : details?.runtimeMinutes) && {
      icon: Clock,
      label: isTv ? "Episode Length" : "Runtime",
      value: formatRuntime(isTv ? details.episodeRuntimeMinutes : details.runtimeMinutes),
    },
    isTv &&
      details?.numberOfSeasons && {
        icon: Layers,
        label: "Seasons / Episodes",
        value: `${details.numberOfSeasons} season${details.numberOfSeasons > 1 ? "s" : ""}${
          details.episodesCount ? ` · ${details.episodesCount} episodes` : ""
        }`,
      },
    languages.length > 0 && {
      icon: Globe,
      label: "Languages",
      value: languages.slice(0, 3).join(", "),
    },
    countries.length > 0 && {
      icon: Globe,
      label: "Country",
      value: countries.slice(0, 3).join(", "),
    },
    voteCount > 0 && {
      icon: Star,
      label: "TMDB Votes",
      value: `${rating.toFixed(1)} / 10 (${formatCount(voteCount)})`,
    },
  ].filter(Boolean);

  return (
    <div>
      {/* Full-bleed Detail Hero */}
      <section className="st-detail-hero">
        {backdropUrl && (
          <motion.img
            src={backdropUrl}
            alt=""
            className="st-hero-img"
            style={{ zIndex: 0 }}
            initial={{ scale: 1.06, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.72, ease: EASE_EDITORIAL }}
          />
        )}
        <div className="st-hero-scrim-left" />
        <div className="st-hero-scrim-bottom" />

        <div className="st-detail-hero-inner">
          <motion.div
            className="st-detail-poster"
            initial={{ opacity: 0, y: 22, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.52, ease: EASE_EDITORIAL }}
          >
            {posterUrl && <img src={posterUrl} alt={title} />}
          </motion.div>

          <motion.div
            className="st-detail-copy"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: EASE_EDITORIAL }}
          >
            <button
              type="button"
              className="st-provider-back"
              onClick={onClose}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 0,
                marginBottom: 14,
              }}
            >
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>

            <div className="st-hero-meta" style={{ marginBottom: 8 }}>
              <Badge variant="accent">{isTv ? "Series" : "Film"}</Badge>
              {rating > 0 && <RatingBadge value={rating} />}
              {year && <Badge>{year}</Badge>}
              {runtimeLabel && <Badge>{runtimeLabel}</Badge>}
              {details?.certification && <Badge>{details.certification}</Badge>}
              {details?.status && <Badge>{details.status}</Badge>}
            </div>

            {logoUrl ? (
              <div style={{ margin: "10px 0 14px" }}>
                <img
                  src={logoUrl}
                  alt={title}
                  style={{
                    maxHeight: 92,
                    maxWidth: "min(440px, 85%)",
                    objectFit: "contain",
                    display: "block",
                    filter: "drop-shadow(0 6px 24px rgba(0,0,0,0.65))",
                  }}
                />
                <h1 className="st-sr-only">{title}</h1>
              </div>
            ) : (
              <h1 className="st-detail-title">{title}</h1>
            )}

            {details?.tagline && (
              <p
                style={{
                  margin: "0 0 8px",
                  color: "var(--st-ink-muted)",
                  fontStyle: "italic",
                  fontSize: 15,
                }}
              >
                {details.tagline}
              </p>
            )}

            {overview && <p className="st-detail-overview">{overview}</p>}

            {genres.length > 0 && (
              <div className="st-chip-row" style={{ marginBottom: 18 }}>
                {genres.slice(0, 6).map((g) => (
                  <span key={g} className="st-badge">
                    {g}
                  </span>
                ))}
              </div>
            )}

            {keyPeople.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "6px 20px",
                  marginBottom: 22,
                  fontSize: 13.5,
                  color: "var(--st-ink-secondary)",
                }}
              >
                {keyPeople.map((person) => (
                  <span key={`${person.id}-${person.role}`}>
                    <span style={{ color: "var(--st-ink-muted)", marginRight: 6 }}>
                      {person.role}:
                    </span>
                    <Link
                      to={buildPersonHref(person)}
                      onClick={(e) => {
                        if (onSelectCast) {
                          e.preventDefault();
                          onSelectCast(person);
                        }
                      }}
                      style={{
                        color: "var(--st-ink)",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      {person.name}
                    </Link>
                  </span>
                ))}
              </div>
            )}

            <div className="st-detail-actions">
              <motion.div whileTap={TAP_BUTTON}>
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
              </motion.div>

              <motion.div whileTap={TAP_BUTTON}>
                <Button variant="ghost" size="lg" onClick={toggleWatchlist}>
                  {inWatchlist ? <Check size={16} /> : <Bookmark size={16} />}
                  {inWatchlist ? "In Watchlist" : "Add to Watchlist"}
                </Button>
              </motion.div>

              {trailerKey && (
                <motion.div whileTap={TAP_BUTTON}>
                  <Button variant="quiet" size="lg" onClick={() => setTrailerOpen(true)}>
                    <Play size={15} />
                    Watch Trailer
                  </Button>
                </motion.div>
              )}

              {imdbId && (
                <a
                  href={`https://www.imdb.com/title/${imdbId}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="st-btn st-btn-quiet st-btn-lg"
                >
                  <ExternalLink size={14} />
                  IMDb
                </a>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Body Sections */}
      <div className="st-detail-body">
        {/* Facts & Metadata Strip */}
        {(facts.length > 0 || companies.length > 0) && (
          <motion.section
            aria-label="Title information"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          >
            <h2 className="st-shelf-title" style={{ marginBottom: 16 }}>
              Details
            </h2>
            <div className="st-facts-grid">
              {facts.map((fact) => {
                const Icon = fact.icon;
                return (
                  <div key={fact.label} className="st-fact-card">
                    <span className="st-fact-label">
                      <Icon size={12} aria-hidden="true" />
                      {fact.label}
                    </span>
                    <span className="st-fact-value">{fact.value}</span>
                  </div>
                );
              })}
              {companies.length > 0 && (
                <div className="st-fact-card st-fact-card--wide">
                  <span className="st-fact-label">
                    <Building2 size={12} aria-hidden="true" />
                    Production
                  </span>
                  <div className="st-company-row">
                    {companies.slice(0, 6).map((c) => (
                      <span key={c.id} className="st-company-chip">
                        {c.logoUrl ? (
                          <img src={c.logoUrl} alt={c.name} loading="lazy" />
                        ) : null}
                        <span>{c.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        )}

        {/* Seasons & Episodes (TV only) */}
        {isTv && details?.seasons?.length > 0 && (
          <motion.section
            aria-label="Episodes"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 16,
                marginBottom: 20,
              }}
            >
              <h2 className="st-shelf-title">Episodes</h2>
              <div className="st-chip-row">
                {details.seasons.map((season) => {
                  const active = selectedSeason === season.seasonNumber;
                  return (
                    <button
                      key={season.seasonNumber}
                      type="button"
                      className={`st-chip${active ? " is-active" : ""}`}
                      style={{ position: "relative" }}
                      onClick={() => setSelectedSeason(season.seasonNumber)}
                    >
                      {active && (
                        <motion.span
                          layoutId="st-detail-season-pill"
                          transition={SPRING_SNAPPY}
                          style={{
                            position: "absolute",
                            inset: 0,
                            borderRadius: 999,
                            background: "var(--st-accent)",
                            zIndex: 0,
                          }}
                        />
                      )}
                      <span style={{ position: "relative", zIndex: 1 }}>
                        {season.name || `Season ${season.seasonNumber}`}
                        {season.episodeCount ? ` (${season.episodeCount})` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {episodesLoading ? (
              <div className="st-episode-list">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="st-skel" style={{ aspectRatio: "16 / 12" }} />
                ))}
              </div>
            ) : (
              <motion.div
                key={selectedSeason}
                className="st-episode-list"
                variants={staggerFast}
                initial="hidden"
                animate="show"
              >
                {episodes.map((ep) => {
                  const epRuntime = ep.runtimeMinutes || ep.runtime;
                  return (
                    <motion.button
                      key={ep.episodeNumber}
                      type="button"
                      variants={fadeUpItem}
                      whileHover={{ y: -3 }}
                      whileTap={TAP_BUTTON}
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
                      <div className="st-episode-thumb" style={{ position: "relative" }}>
                        {ep.stillUrl ? (
                          <img src={ep.stillUrl} alt="" loading="lazy" />
                        ) : backdropUrl ? (
                          <img src={backdropUrl} alt="" loading="lazy" />
                        ) : null}
                        <span className="st-episode-play-badge" aria-hidden="true">
                          <Play size={14} fill="currentColor" />
                        </span>
                      </div>
                      <div className="st-episode-info">
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                          }}
                        >
                          <span className="st-episode-num">
                            Episode {ep.episodeNumber}
                            {epRuntime ? ` · ${epRuntime}m` : ""}
                            {ep.airDate ? ` · ${formatDate(ep.airDate)}` : ""}
                          </span>
                          {ep.voteAverage > 0 && (
                            <span
                              className="st-mono"
                              style={{ fontSize: 11, color: "#fbbf24" }}
                            >
                              ★ {ep.voteAverage.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <h3 className="st-episode-name">{ep.name}</h3>
                        {ep.overview && <p className="st-episode-desc">{ep.overview}</p>}
                      </div>
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </motion.section>
        )}

        {/* Cast */}
        {cast.length > 0 && (
          <motion.section
            aria-label="Cast"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          >
            <h2 className="st-shelf-title" style={{ marginBottom: 18 }}>
              Cast
            </h2>
            <motion.div
              className="st-people-grid"
              variants={staggerFast}
              initial="hidden"
              whileInView="show"
              viewport={VIEWPORT_ONCE}
            >
              {cast.slice(0, 14).map((member) => (
                <motion.div
                  key={`${member.id}-${member.character}`}
                  variants={fadeUpItem}
                  whileHover={{ y: -3 }}
                  whileTap={TAP_BUTTON}
                >
                  <Link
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
                    {member.character && (
                      <span className="st-person-role">{member.character}</span>
                    )}
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          </motion.section>
        )}

        {/* Collection / Franchise */}
        {details?.collection && collectionParts.length > 1 && (
          <Shelf
            title={details.collection.name}
            subtitle={`${collectionParts.length} titles in this collection`}
          >
            {collectionParts.map((part) => (
              <MediaCard
                key={`${part.mediaType}-${part.id}`}
                item={part}
                variant="poster"
                onSelect={onSelectItem}
                onPlay={onPlay}
              />
            ))}
          </Shelf>
        )}

        {/* Similar Titles */}
        {similar.length > 0 && (
          <Shelf title="More Like This" subtitle="Recommended based on this title">
            {similar.map((sim) => (
              <MediaCard
                key={`${sim.mediaType}-${sim.id || sim.tmdbId}`}
                item={sim}
                variant="poster"
                onSelect={onSelectItem}
                onPlay={onPlay}
              />
            ))}
          </Shelf>
        )}
      </div>

      {/* Inline Trailer Modal */}
      <AnimatePresence>
        {trailerOpen && trailerKey && (
          <motion.div
            className="st-modal-backdrop"
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => setTrailerOpen(false)}
          >
            <motion.div
              className="st-trailer-modal"
              variants={modalPanelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`${title} trailer`}
            >
              <div className="st-trailer-head">
                <span className="st-display" style={{ fontWeight: 600 }}>
                  {title} — Official Trailer
                </span>
                <button
                  type="button"
                  className="st-icon-btn"
                  aria-label="Close trailer"
                  onClick={() => setTrailerOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="st-trailer-frame">
                <iframe
                  src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&rel=0`}
                  title={`${title} trailer`}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
