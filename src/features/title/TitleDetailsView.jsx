import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useMotionValue, useTransform } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Building2,
  Calendar,
  Check,
  Clapperboard,
  Clock,
  DollarSign,
  ExternalLink,
  Film,
  Globe,
  Images,
  Layers,
  Link2,
  Play,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
  TrendingUp,
  Tv,
  User,
} from "lucide-react";
import {
  fetchCollectionParts,
  fetchMediaDetails,
  fetchTvSeasonEpisodes,
} from "../../tvos/services/tmdb";
import { buildPlaybackEpisodes, describeResume, formatClock } from "../../tvos/details/detailModel";
import { useAppAuth } from "../../context/auth";
import { toStreamlyMovie } from "../../tvos/streamlyBridge";
import { buildPersonHref } from "../../constants/routes";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  TAP_BUTTON,
  VIEWPORT_ONCE,
  fadeUpItem,
  staggerFast,
} from "../../design-system/motion";
import { MediaCard, Shelf } from "../../ui";
import { logWarn } from "../../utils/debugLogger";
import { DetailEpisodesSection } from "./DetailEpisodesSection";
import { GalleryLightbox, TrailerModal } from "./DetailModals";
import { DetailSkeleton } from "./DetailSkeleton";
import { fetchTitleExtras, formatCurrency } from "./titleExtras";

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
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

function isLiveStatus(status = "") {
  const s = status.toLowerCase();
  return s.includes("returning") || s.includes("airing") || s.includes("production");
}

function castInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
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
  const [extras, setExtras] = useState(null);
  const [loading, setLoading] = useState(Boolean(resolvedTmdbId));
  const [loadError, setLoadError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const [selectedSeason, setSelectedSeason] = useState(watchedEntry?.savedSeason || 1);
  const [episodes, setEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [collectionParts, setCollectionParts] = useState([]);

  const [trailerOpen, setTrailerOpen] = useState(false);
  const [activeVideoKey, setActiveVideoKey] = useState(null);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [showAllCast, setShowAllCast] = useState(false);
  const [showAllStills, setShowAllStills] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [hoveredCollectionIdx, setHoveredCollectionIdx] = useState(null);

  const heroRef = useRef(null);
  const copyTimerRef = useRef(null);

  const scrollProgress = useMotionValue(0);
  const backdropY = useTransform(scrollProgress, [0, 1], ["0%", "14%"]);
  const backdropScale = useTransform(scrollProgress, [0, 1], [1.02, 1.1]);

  const streamlyMovie = useMemo(() => toStreamlyMovie(item), [item]);
  const inWatchlist = streamlyMovie
    ? watchlist.some((w) => w.id === streamlyMovie.id)
    : false;

  const getScrollHost = useCallback(() => {
    const heroEl = heroRef.current;
    return heroEl?.closest?.(".st-shell") || document.querySelector(".st-shell") || window;
  }, []);

  useEffect(() => {
    const scroller = getScrollHost();
    const readScrollTop = () =>
      scroller === window ? window.scrollY : scroller.scrollTop;

    const onScroll = () => {
      const top = readScrollTop();
      const heroH = heroRef.current ? heroRef.current.offsetHeight : 640;
      const threshold = Math.max(300, heroH - 120);
      setScrolledPastHero(top > threshold);
      scrollProgress.set(Math.max(0, Math.min(1, top / Math.max(1, heroH))));
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [getScrollHost, scrollProgress]);

  useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);

  useEffect(() => {
    if (!resolvedTmdbId) {
      setDetails(null);
      setExtras(null);
      setEpisodes([]);
      setCollectionParts([]);
      setLoadError(false);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    setDetails(null);
    setExtras(null);
    setEpisodes([]);
    setCollectionParts([]);
    setShowAllCast(false);
    setShowAllStills(false);
    setActiveTab("overview");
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
            .catch((err) => {
              logWarn("title-v3", "Failed to load collection parts", {
                id: loaded.collection.id,
                message: err?.message,
              });
            });
        }
      })
      .catch((err) => {
        logWarn("title-v3", "Failed to load media details", {
          id: resolvedTmdbId,
          message: err?.message,
        });
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    fetchTitleExtras(resolvedTmdbId, isTv ? "tv" : "movie")
      .then((data) => {
        if (!cancelled && data) setExtras(data);
      })
      .catch((err) => {
        logWarn("title-v3", "Failed to load title extras", {
          id: resolvedTmdbId,
          message: err?.message,
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedTmdbId, isTv, retryToken]);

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

  const title = details?.title || item?.title || "";
  const backdropUrl = details?.backdropUrl || item?.backdropUrl || "";
  const posterUrl = details?.posterUrl || item?.posterUrl || "";
  const logoUrl = details?.logoUrl || "";
  const overview = details?.overview || item?.subtitle || "";
  const year = details?.releaseYear || item?.year || "";
  const rating = details?.voteAverage || item?.voteAverage || 0;
  const voteCount = details?.voteCount || 0;
  const runtimeMinutes = isTv ? details?.episodeRuntimeMinutes : details?.runtimeMinutes;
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
  const networks = extras?.networks || [];
  const languages = details?.spokenLanguages || [];
  const countries = details?.productionCountries || [];
  const imdbId = details?.imdbId || null;

  const videos = useMemo(() => {
    if (extras?.videos?.length) return extras.videos;
    if (details?.trailerKey) {
      return [
        {
          id: details.trailerKey,
          key: details.trailerKey,
          name: "Official Trailer",
          type: "Trailer",
          official: true,
          thumbUrl: `https://img.youtube.com/vi/${details.trailerKey}/hqdefault.jpg`,
        },
      ];
    }
    return [];
  }, [extras?.videos, details?.trailerKey]);

  const primaryTrailerKey = videos[0]?.key || details?.trailerKey || null;
  const backdrops = useMemo(() => extras?.backdrops || [], [extras?.backdrops]);

  const resumeTarget = useMemo(
    () =>
      describeResume(
        watchedEntry,
        isTv ? "tv" : "movie",
        selectedSeason,
        runtimeMinutes,
      ),
    [watchedEntry, isTv, selectedSeason, runtimeMinutes],
  );

  const toggleWatchlist = useCallback(() => {
    if (!streamlyMovie) return;
    if (inWatchlist) removeFromWatchlist?.(streamlyMovie.id);
    else addToWatchlist?.({ ...streamlyMovie, posterUrl, backdropUrl, title });
  }, [streamlyMovie, inWatchlist, removeFromWatchlist, addToWatchlist, posterUrl, backdropUrl, title]);

  const handleShare = useCallback(async () => {
    try {
      const url = window.location.href;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      logWarn("title-v3", "Clipboard share failed", { message: err?.message });
    }
  }, []);

  const openTrailer = useCallback(
    (key) => {
      const target = key || primaryTrailerKey;
      if (!target) return;
      setActiveVideoKey(target);
      setTrailerOpen(true);
    },
    [primaryTrailerKey],
  );

  const triggerPlay = useCallback(
    (episodeOverride) => {
      const targetSeason = episodeOverride
        ? selectedSeason
        : resumeTarget?.season || selectedSeason || 1;
      const targetEpisode = episodeOverride
        ? episodeOverride.episodeNumber
        : resumeTarget?.episode || 1;
      const playbackEpisodes =
        isTv && episodes.length ? buildPlaybackEpisodes(episodes) : undefined;
      onPlay?.({
        ...item,
        title,
        backdropUrl,
        posterUrl,
        season: targetSeason,
        episode: targetEpisode,
        seasonNumber: targetSeason,
        episodeNumber: targetEpisode,
        runtimeMinutes:
          episodeOverride?.runtimeMinutes ||
          (isTv ? details?.episodeRuntimeMinutes : details?.runtimeMinutes),
        episodes: playbackEpisodes,
      });
    },
    [
      selectedSeason,
      resumeTarget?.season,
      resumeTarget?.episode,
      isTv,
      episodes,
      onPlay,
      item,
      title,
      backdropUrl,
      posterUrl,
      details?.episodeRuntimeMinutes,
      details?.runtimeMinutes,
    ],
  );

  const navSections = useMemo(
    () =>
      [
        { id: "overview", label: "Overview", anchor: "td-overview" },
        isTv && details?.seasons?.length > 0 && {
          id: "episodes",
          label: "Episodes",
          anchor: "td-episodes",
          count: details.episodesCount || details.seasons.length,
        },
        cast.length > 0 && {
          id: "cast",
          label: "Cast & Crew",
          anchor: "td-cast",
          count: cast.length,
        },
        (videos.length > 0 || backdrops.length > 0) && {
          id: "media",
          label: "Media",
          anchor: "td-media",
          count: videos.length + backdrops.length,
        },
        details?.collection &&
          collectionParts.length > 1 && {
            id: "collection",
            label: "Collection",
            anchor: "td-collection",
            count: collectionParts.length,
          },
        similar.length > 0 && {
          id: "similar",
          label: "More Like This",
          anchor: "td-similar",
        },
      ].filter(Boolean),
    [
      isTv,
      details?.seasons?.length,
      details?.episodesCount,
      details?.collection,
      cast.length,
      videos.length,
      backdrops.length,
      collectionParts.length,
      similar.length,
    ],
  );

  const scrollToSection = useCallback(
    (section) => {
      setActiveTab(section.id);
      const el = document.getElementById(section.anchor);
      if (!el) return;
      const scroller = getScrollHost();
      const offset = 132;
      if (scroller === window) {
        const y = el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      } else {
        const hostRect = scroller.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const targetTop = scroller.scrollTop + (elRect.top - hostRect.top) - offset;
        scroller.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
      }
    },
    [getScrollHost],
  );

  // Scroll spy: keep active subnav tab synced while scrolling inside .st-shell
  useEffect(() => {
    if (navSections.length < 2) return undefined;
    const scroller = getScrollHost();
    const root = scroller === window ? null : scroller;

    const onSpy = () => {
      const hostTop = root ? root.getBoundingClientRect().top : 0;
      const spyLine = hostTop + 190;
      let currentId = navSections[0].id;
      for (const sec of navSections) {
        const el = document.getElementById(sec.anchor);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= spyLine) {
          currentId = sec.id;
        }
      }
      setActiveTab((prev) => (prev === currentId ? prev : currentId));
    };

    scroller.addEventListener("scroll", onSpy, { passive: true });
    onSpy();
    return () => scroller.removeEventListener("scroll", onSpy);
  }, [getScrollHost, navSections]);

  if (loading && !title) {
    return <DetailSkeleton />;
  }

  if (loadError && !title) {
    return (
      <div className="st-td-error-wrap">
        <div className="st-td-error-card">
          <span className="st-td-error-icon">
            <AlertCircle size={26} />
          </span>
          <h1>Couldn&apos;t load this title</h1>
          <p>
            The catalog service didn&apos;t respond in time. Check your connection and try again.
          </p>
          <div className="st-td-error-actions">
            <button
              type="button"
              className="st-btn st-btn-primary st-btn-md"
              onClick={() => setRetryToken((t) => t + 1)}
            >
              <RefreshCw size={15} />
              Try Again
            </button>
            <button
              type="button"
              className="st-btn st-btn-ghost st-btn-md"
              onClick={onClose}
            >
              <ArrowLeft size={15} />
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  const playLabel = resumeTarget
    ? isTv
      ? `Resume S${resumeTarget.season} E${resumeTarget.episode}`
      : "Resume"
    : isTv
      ? "Play Episode 1"
      : "Play Movie";

  const remainingLabel =
    resumeTarget?.remainingSeconds > 0
      ? `${formatClock(resumeTarget.remainingSeconds)} left`
      : null;

  const isFutureRelease =
    !isTv &&
    details?.releaseDate &&
    new Date(`${details.releaseDate}T00:00:00`).getTime() > Date.now();

  const facts = [
    details?.status && { icon: isTv ? Tv : Film, label: "Status", value: details.status },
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
        value: `${details.numberOfSeasons} Season${details.numberOfSeasons > 1 ? "s" : ""}${
          details.episodesCount ? ` · ${details.episodesCount} Ep` : ""
        }`,
      },
    !isTv &&
      extras?.budget > 0 && {
        icon: DollarSign,
        label: "Budget",
        value: formatCurrency(extras.budget),
      },
    !isTv &&
      extras?.revenue > 0 && {
        icon: TrendingUp,
        label: "Box Office",
        value: formatCurrency(extras.revenue),
      },
    extras?.originalTitle &&
      extras.originalTitle !== title && {
        icon: Clapperboard,
        label: "Original Title",
        value: extras.originalTitle,
      },
    languages.length > 0 && {
      icon: Globe,
      label: languages.length > 1 ? "Languages" : "Language",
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
    extras?.popularity > 0 && {
      icon: Sparkles,
      label: "Heat Index",
      value: String(extras.popularity),
    },
  ].filter(Boolean);

  const visibleCast = showAllCast ? cast : cast.slice(0, 14);
  const visibleStills = showAllStills ? backdrops : backdrops.slice(0, 6);
  const collectionBackdrop = details?.collection?.backdropUrl || backdropUrl;

  return (
    <div className="st-td-page">
      {/* ── Editorial Cinema Hero ────────────────────────────────────────── */}
      <section ref={heroRef} className="st-td-hero">
        {backdropUrl ? (
          <motion.div
            className="st-td-hero-media"
            style={{ y: backdropY, scale: backdropScale }}
          >
            <img src={backdropUrl} alt="" />
          </motion.div>
        ) : (
          <div className="st-td-hero-fallback-bg" aria-hidden="true" />
        )}

        <div className="st-td-hero-scrim-top" aria-hidden="true" />
        <div className="st-td-hero-scrim-left" aria-hidden="true" />
        <div className="st-td-hero-scrim-bottom" aria-hidden="true" />
        <div className="st-td-hero-grain" aria-hidden="true" />

        {/* Top-left anchored Back button */}
        <div className="st-td-hero-top">
          <div className="st-td-hero-top-inner">
            <motion.button
              type="button"
              whileHover={{ x: -2 }}
              whileTap={TAP_BUTTON}
              className="st-td-back-btn"
              onClick={onClose}
              aria-label="Go back"
            >
              <span className="st-td-back-arrow" aria-hidden="true">
                <ArrowLeft size={14} />
              </span>
              <span>Back</span>
            </motion.button>
          </div>
        </div>

        <div className="st-td-hero-inner">
          {/* Framed Poster Column */}
          <motion.div
            className="st-td-poster-col"
            initial={{ opacity: 0, y: 26, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.56, ease: EASE_EDITORIAL }}
          >
            <div className="st-td-poster-frame">
              {posterUrl ? (
                <img src={posterUrl} alt={title} />
              ) : (
                <div className="st-td-poster-fallback">
                  {isTv ? <Tv size={36} /> : <Film size={36} />}
                </div>
              )}
              {resumeTarget?.progress > 0 && (
                <div className="st-td-poster-progress">
                  <span style={{ width: `${Math.min(100, resumeTarget.progress)}%` }} />
                </div>
              )}
            </div>
          </motion.div>

          {/* Copy & Actions Column */}
          <motion.div
            className="st-td-hero-copy"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.06, ease: EASE_EDITORIAL }}
          >
            <div className="st-td-topbar">
              <span className="st-td-kind-pill st-mono">
                <span className="st-td-kind-dot" />
                {isTv ? "SERIES" : "FILM"}
              </span>
              {details?.status && (
                <span
                  className={`st-td-status-pill st-mono${
                    isLiveStatus(details.status) ? " is-live" : ""
                  }`}
                >
                  {isLiveStatus(details.status) && <span className="st-td-live-dot" />}
                  {details.status}
                </span>
              )}
            </div>

            {/* Title Logo or Display Heading */}
            {logoUrl ? (
              <div className="st-td-logo-wrap">
                <img src={logoUrl} alt={title} className="st-td-logo" />
                <h1 className="st-sr-only">{title}</h1>
              </div>
            ) : (
              <h1 className="st-td-title">{title}</h1>
            )}

            {/* Telemetry Strip */}
            <div className="st-td-telemetry-row">
              {rating > 0 && (
                <span className="st-td-metric st-td-metric--rating st-mono">
                  <Star size={12} fill="currentColor" aria-hidden="true" />
                  {rating.toFixed(1)}
                  {voteCount > 0 && (
                    <span className="st-td-metric-muted">({formatCount(voteCount)})</span>
                  )}
                </span>
              )}
              {year && <span className="st-td-metric st-mono">{year}</span>}
              {runtimeLabel && <span className="st-td-metric st-mono">{runtimeLabel}</span>}
              {details?.certification && (
                <span className="st-td-cert st-mono">{details.certification}</span>
              )}
              <span className="st-td-tech-pill st-mono">4K</span>
              <span className="st-td-tech-pill st-mono">HDR</span>
            </div>

            {details?.tagline && <p className="st-td-tagline">&ldquo;{details.tagline}&rdquo;</p>}

            {overview && <p className="st-td-overview">{overview}</p>}

            {/* Genres */}
            {genres.length > 0 && (
              <div className="st-td-genres">
                {genres.slice(0, 6).map((g) => (
                  <span key={g} className="st-td-genre-chip">
                    {g}
                  </span>
                ))}
              </div>
            )}

            {/* Key Crew Credits */}
            {keyPeople.length > 0 && (
              <div className="st-td-credits-line">
                {keyPeople.map((person) => (
                  <span key={`${person.id}-${person.role}`} className="st-td-credit-item">
                    <span className="st-td-credit-role">{person.role}</span>
                    <Link
                      to={buildPersonHref(person)}
                      className="st-td-credit-name"
                      onClick={(e) => {
                        if (onSelectCast) {
                          e.preventDefault();
                          onSelectCast(person);
                        }
                      }}
                    >
                      {person.name}
                    </Link>
                  </span>
                ))}
              </div>
            )}

            {/* Action Bar */}
            <div className="st-td-actions">
              <motion.button
                type="button"
                whileTap={TAP_BUTTON}
                className="st-td-play-btn"
                onClick={() => triggerPlay()}
              >
                <span className="st-td-play-btn-inner">
                  <span className="st-td-play-glyph" aria-hidden="true">
                    <Play size={14} fill="currentColor" />
                  </span>
                  <span className="st-td-play-label">
                    {isFutureRelease ? "Watch Preview" : playLabel}
                  </span>
                  {remainingLabel && (
                    <span className="st-td-play-remaining st-mono">{remainingLabel}</span>
                  )}
                </span>
                {resumeTarget?.progress > 0 && (
                  <span className="st-td-play-progress">
                    <span style={{ width: `${Math.min(100, resumeTarget.progress)}%` }} />
                  </span>
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={TAP_BUTTON}
                className={`st-td-action-btn${inWatchlist ? " is-active" : ""}`}
                onClick={toggleWatchlist}
              >
                <span className="st-td-action-glyph" aria-hidden="true">
                  {inWatchlist ? <Check size={16} /> : <Bookmark size={16} />}
                </span>
                <span>{inWatchlist ? "Saved" : "Watchlist"}</span>
              </motion.button>

              {primaryTrailerKey && (
                <motion.button
                  type="button"
                  whileTap={TAP_BUTTON}
                  className="st-td-action-btn st-td-action-btn--trailer"
                  onClick={() => openTrailer(primaryTrailerKey)}
                >
                  <span className="st-td-action-glyph" aria-hidden="true">
                    <Film size={15} />
                  </span>
                  <span>Trailer</span>
                </motion.button>
              )}

              <motion.button
                type="button"
                whileTap={TAP_BUTTON}
                className={`st-td-icon-action${copied ? " is-copied" : ""}`}
                aria-label={copied ? "Link copied" : "Copy link"}
                title={copied ? "Link copied" : "Share link"}
                onClick={handleShare}
              >
                {copied ? <Check size={15} /> : <Share2 size={15} />}
              </motion.button>

              {imdbId && (
                <a
                  href={`https://www.imdb.com/title/${imdbId}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="st-td-imdb-pill st-mono"
                  title="Open on IMDb"
                >
                  IMDb
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Sticky Section Navigation ────────────────────────────────────── */}
      {navSections.length > 1 && (
        <div className="st-td-subnav-wrap">
          <div className="st-td-subnav st-no-scrollbar">
            <nav className="st-td-subnav-tabs" aria-label="Title sections">
              {navSections.map((sec) => {
                const active = activeTab === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    className={`st-td-subnav-tab${active ? " is-active" : ""}`}
                    onClick={() => scrollToSection(sec)}
                  >
                    <span>{sec.label}</span>
                    {sec.count > 0 && (
                      <span className="st-td-subnav-count st-mono">{sec.count}</span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="st-td-subnav-indicator"
                        transition={SPRING_SNAPPY}
                        className="st-td-subnav-indicator"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {scrolledPastHero && (
              <motion.button
                type="button"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className="st-td-subnav-play"
                onClick={() => triggerPlay()}
              >
                <Play size={12} fill="currentColor" />
                <span>{resumeTarget ? "Resume" : "Play"}</span>
              </motion.button>
            )}
          </div>
        </div>
      )}

      {/* ── Body Sections ────────────────────────────────────────────────── */}
      <div className="st-td-body">
        {/* Editorial Dossier / Specs */}
        {(facts.length > 0 || companies.length > 0 || networks.length > 0) && (
          <motion.section
            id="td-overview"
            className="st-td-section"
            aria-label="Title dossier"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          >
            <div className="st-td-section-head">
              <div>
                <span className="st-td-eyebrow">Dossier</span>
                <h2 className="st-td-section-title">Production &amp; Specs</h2>
              </div>
              <div className="st-td-ext-links">
                {resolvedTmdbId > 0 && (
                  <a
                    href={`https://www.themoviedb.org/${isTv ? "tv" : "movie"}/${resolvedTmdbId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="st-td-ext-link st-mono"
                  >
                    TMDB <ArrowUpRight size={12} />
                  </a>
                )}
                {extras?.homepage && (
                  <a
                    href={extras.homepage}
                    target="_blank"
                    rel="noreferrer"
                    className="st-td-ext-link st-mono"
                  >
                    <Link2 size={12} /> Official Site
                  </a>
                )}
              </div>
            </div>

            {facts.length > 0 && (
              <div className="st-td-dossier-grid">
                {facts.map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div key={fact.label} className="st-td-fact-card">
                      <span className="st-td-fact-label st-mono">
                        <Icon size={12} aria-hidden="true" />
                        {fact.label}
                      </span>
                      <span className="st-td-fact-value">{fact.value}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {(companies.length > 0 || networks.length > 0) && (
              <div className="st-td-studios-bar">
                {networks.length > 0 && (
                  <div className="st-td-studio-group">
                    <span className="st-td-fact-label st-mono">
                      <Tv size={12} aria-hidden="true" />
                      Network
                    </span>
                    <div className="st-td-studio-chips">
                      {networks.slice(0, 4).map((n) => (
                        <span key={n.id} className="st-td-studio-chip">
                          {n.logoUrl ? <img src={n.logoUrl} alt={n.name} loading="lazy" /> : null}
                          <span>{n.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {companies.length > 0 && (
                  <div className="st-td-studio-group">
                    <span className="st-td-fact-label st-mono">
                      <Building2 size={12} aria-hidden="true" />
                      Production
                    </span>
                    <div className="st-td-studio-chips">
                      {companies.slice(0, 6).map((c) => (
                        <span key={c.id} className="st-td-studio-chip">
                          {c.logoUrl ? <img src={c.logoUrl} alt={c.name} loading="lazy" /> : null}
                          <span>{c.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.section>
        )}

        {/* TV Episodes */}
        {isTv && details?.seasons?.length > 0 && (
          <DetailEpisodesSection
            seasons={details.seasons}
            selectedSeason={selectedSeason}
            onSelectSeason={setSelectedSeason}
            episodes={episodes}
            episodesLoading={episodesLoading}
            backdropUrl={backdropUrl}
            watchedEntry={watchedEntry}
            onPlayEpisode={(ep) => triggerPlay(ep)}
          />
        )}

        {/* Cast & Crew */}
        {cast.length > 0 && (
          <motion.section
            id="td-cast"
            className="st-td-section"
            aria-label="Cast and crew"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          >
            <div className="st-td-section-head">
              <div>
                <span className="st-td-eyebrow">Ensemble</span>
                <h2 className="st-td-section-title">Cast &amp; Crew</h2>
              </div>
              {cast.length > 14 && (
                <button
                  type="button"
                  className="st-td-text-btn st-mono"
                  onClick={() => setShowAllCast((v) => !v)}
                >
                  {showAllCast ? "Show less" : `View all ${cast.length}`}
                </button>
              )}
            </div>

            <motion.div
              className="st-td-cast-grid"
              variants={staggerFast}
              initial="hidden"
              whileInView="show"
              viewport={VIEWPORT_ONCE}
            >
              {visibleCast.map((member) => (
                <motion.div
                  key={`${member.id}-${member.character}`}
                  variants={fadeUpItem}
                  whileHover={{ y: -3 }}
                  whileTap={TAP_BUTTON}
                >
                  <Link
                    to={buildPersonHref(member)}
                    className="st-td-cast-card"
                    onClick={(e) => {
                      if (onSelectCast) {
                        e.preventDefault();
                        onSelectCast(member);
                      }
                    }}
                  >
                    <div className="st-td-cast-photo">
                      {member.profileUrl ? (
                        <img src={member.profileUrl} alt={member.name} loading="lazy" />
                      ) : (
                        <div className="st-td-cast-fallback">
                          <span className="st-mono">{castInitials(member.name)}</span>
                          <User size={16} aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="st-td-cast-info">
                      <span className="st-td-cast-name">{member.name}</span>
                      {member.character && (
                        <span className="st-td-cast-role">{member.character}</span>
                      )}
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          </motion.section>
        )}

        {/* Videos & Backdrops Gallery */}
        {(videos.length > 0 || backdrops.length > 0) && (
          <motion.section
            id="td-media"
            className="st-td-section"
            aria-label="Videos and stills"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          >
            <div className="st-td-section-head">
              <div>
                <span className="st-td-eyebrow">Archive</span>
                <h2 className="st-td-section-title">Videos &amp; Stills</h2>
              </div>
              {backdrops.length > 6 && (
                <button
                  type="button"
                  className="st-td-text-btn st-mono"
                  onClick={() => setShowAllStills((v) => !v)}
                >
                  {showAllStills ? "Fewer stills" : `All ${backdrops.length} stills`}
                </button>
              )}
            </div>

            {videos.length > 0 && (
              <div className="st-td-video-grid">
                {videos.slice(0, 4).map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    className="st-td-media-card"
                    onClick={() => openTrailer(v.key)}
                  >
                    <div className="st-td-media-thumb">
                      <img src={v.thumbUrl} alt={v.name} loading="lazy" />
                      <span className="st-td-media-type st-mono">{v.type}</span>
                      <span className="st-td-media-play" aria-hidden="true">
                        <Play size={16} fill="currentColor" />
                      </span>
                    </div>
                    <div className="st-td-media-caption">
                      <span className="st-td-media-title">{v.name}</span>
                      {v.official && <span className="st-td-official-badge st-mono">Official</span>}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {visibleStills.length > 0 && (
              <div className="st-td-stills-grid">
                {visibleStills.map((img, idx) => (
                  <button
                    key={img.path || img.url}
                    type="button"
                    className="st-td-still-card"
                    aria-label={`Open still ${idx + 1}`}
                    onClick={() => setLightboxIndex(idx)}
                  >
                    <img src={img.url} alt={`${title} still ${idx + 1}`} loading="lazy" />
                    <span className="st-td-still-overlay" aria-hidden="true">
                      <Images size={15} />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </motion.section>
        )}

        {/* Collection / Franchise Banner + Interactive Focus Shelf */}
        {details?.collection && collectionParts.length > 1 && (() => {
          const years = collectionParts
            .map((p) => Number(p.year || p.releaseYear) || 0)
            .filter(Boolean)
            .sort((a, b) => a - b);
          const spanLabel =
            years.length >= 2 && years[0] !== years[years.length - 1]
              ? `${years[0]} — ${years[years.length - 1]}`
              : years[0]
                ? String(years[0])
                : "";
          const isExpandShelf = collectionParts.length <= 8;

          return (
            <motion.section
              id="td-collection"
              className="st-td-section st-td-collection-section"
              aria-label={details.collection.name}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
            >
              <div className="st-td-collection-banner">
                {collectionBackdrop && (
                  <img
                    src={collectionBackdrop}
                    alt=""
                    className="st-td-collection-bg"
                    loading="lazy"
                  />
                )}
                <div className="st-td-collection-scrim" aria-hidden="true" />
                <div className="st-td-collection-glow" aria-hidden="true" />
                <div className="st-td-collection-content">
                  <div className="st-td-collection-eyebrow-row">
                    <span className="st-td-collection-bar" aria-hidden="true" />
                    <span className="st-td-eyebrow">Franchise Collection</span>
                    {spanLabel && (
                      <span className="st-td-collection-span st-mono">{spanLabel}</span>
                    )}
                  </div>
                  <h2 className="st-td-collection-title">{details.collection.name}</h2>
                  <p className="st-td-collection-sub st-mono">
                    {collectionParts.length} titles · hover any chapter to focus
                  </p>
                </div>
                <div className="st-td-collection-counter st-mono" aria-hidden="true">
                  <span className="st-td-collection-counter-big">
                    {String(collectionParts.length).padStart(2, "0")}
                  </span>
                  <span className="st-td-collection-counter-lbl">Chapters</span>
                </div>
              </div>

              <div
                className={`st-td-collection-shelf${
                  isExpandShelf ? " is-expand-shelf" : " is-scroll-shelf st-no-scrollbar"
                }${hoveredCollectionIdx !== null ? " has-focus" : ""}`}
                onMouseLeave={() => setHoveredCollectionIdx(null)}
              >
                {collectionParts.map((part, idx) => {
                  const isCurrent =
                    Number(part.id) === resolvedTmdbId &&
                    part.mediaType === (isTv ? "tv" : "movie");
                  const isHovered = hoveredCollectionIdx === idx;
                  const isDimmed = hoveredCollectionIdx !== null && !isHovered;
                  const partYear = part.year || part.releaseYear || "";
                  const partRating = Number(part.voteAverage || part.rating || 0);
                  const partImg = part.posterUrl || part.backdropUrl || "";
                  const chapterNum = String(idx + 1).padStart(2, "0");

                  return (
                    <motion.article
                      key={`${part.mediaType}-${part.id}`}
                      layout={isExpandShelf}
                      className={`st-td-col-card${isCurrent ? " is-current" : ""}${
                        isHovered ? " is-focused" : ""
                      }${isDimmed ? " is-dimmed" : ""}`}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={VIEWPORT_ONCE}
                      animate={{
                        flexGrow: isExpandShelf
                          ? isHovered
                            ? 2.35
                            : isDimmed
                              ? 0.78
                              : 1
                          : undefined,
                        scale: isHovered ? 1.04 : isDimmed ? 0.92 : 1,
                        y: isHovered ? -8 : 0,
                        opacity: isDimmed ? 0.44 : 1,
                      }}
                      transition={{
                        duration: 0.42,
                        ease: EASE_EDITORIAL,
                        delay: hoveredCollectionIdx === null ? idx * 0.035 : 0,
                      }}
                      onMouseEnter={() => setHoveredCollectionIdx(idx)}
                      onFocus={() => setHoveredCollectionIdx(idx)}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget)) {
                          setHoveredCollectionIdx(null);
                        }
                      }}
                      onClick={() => onSelectItem?.(part)}
                      role="button"
                      tabIndex={0}
                      aria-label={`${part.title}${partYear ? ` (${partYear})` : ""}${
                        isCurrent ? ", currently viewing" : ""
                      }`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectItem?.(part);
                        }
                      }}
                    >
                      <div className="st-td-col-media">
                        {partImg ? (
                          <img src={partImg} alt={part.title} loading="lazy" />
                        ) : (
                          <div className="st-td-col-fallback">
                            <Film size={28} />
                          </div>
                        )}
                        <div className="st-td-col-scrim" aria-hidden="true" />

                        <div className="st-td-col-top">
                          <span className="st-td-col-index st-mono">{chapterNum}</span>
                          {isCurrent && (
                            <span className="st-td-col-current-pill st-mono">
                              <span className="st-td-col-current-dot" />
                              Viewing
                            </span>
                          )}
                        </div>

                        <div className="st-td-col-bottom">
                          <div className="st-td-col-meta st-mono">
                            {partYear && <span>{partYear}</span>}
                            {partRating > 0 && (
                              <span className="st-td-col-rating">
                                <Star size={10} fill="currentColor" aria-hidden="true" />
                                {partRating.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <h3 className="st-td-col-title">{part.title}</h3>
                          <div className="st-td-col-cta-row">
                            <span className="st-td-col-view-link st-mono">
                              {isCurrent ? "Current Title" : "Open Details"}
                              <ArrowUpRight size={12} />
                            </span>
                            {onPlay && (
                              <button
                                type="button"
                                className="st-td-col-play-mini"
                                aria-label={`Play ${part.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPlay(part);
                                }}
                              >
                                <Play size={12} fill="currentColor" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </motion.section>
          );
        })()}

        {/* More Like This */}
        {similar.length > 0 && (
          <section id="td-similar" className="st-td-section st-td-similar-wrap">
            <Shelf title="More Like This" subtitle="Selected titles sharing this tone and craft">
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
          </section>
        )}
      </div>

      {/* Upgraded Trailer / Video Modal */}
      <TrailerModal
        open={trailerOpen}
        title={title}
        videos={videos}
        activeVideoKey={activeVideoKey}
        onSelectVideo={setActiveVideoKey}
        onClose={() => setTrailerOpen(false)}
      />

      {/* Cinema Backdrop Lightbox */}
      <GalleryLightbox
        images={backdrops}
        activeIndex={lightboxIndex}
        title={title}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
