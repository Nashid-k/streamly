import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import SEO from "../components/SEO";
import "../tvos/styles/details.css";
import { useAppAuth } from "../context/auth";
import { MoreInfoPage } from "../tvos/components/MoreInfoPage";
import { buildPlaybackEpisodes } from "../tvos/details/detailModel";
import { fetchTvSeasonEpisodes } from "../tvos/services/tmdb";
import { FocusProvider, useFocusActions } from "../tvos/focus/FocusManager";
import { buildTitlePath, toStreamlyMovie } from "../tvos/streamlyBridge";
import { ROUTES, buildPersonHref, buildTitleHref, isWatchRoute } from "../constants/routes";
import { warmResolve } from "../api/warmResolve";
import { logError } from "../utils/debugLogger";
import useTitleLogo from "../hooks/useTitleLogo";

const NativePlayerView = React.lazy(() => import("../components/NativePlayerView"));

function toPlaybackItem(item) {
  return {
    id: item.id,
    tmdbId: item.tmdbId,
    mediaType: item.mediaType,
    title: item.title,
    subtitle: item.subtitle,
    category: item.category,
    gradient: item.gradient,
    backdropUrl: item.backdropUrl,
    posterUrl: item.posterUrl,
    season: item.seasonNumber || item.season || 1,
    episode: item.episodeNumber || item.episode || 1,
    runtimeMinutes: item.runtimeMinutes,
    // Capture the original language when playback starts. Resolving it from
    // `details` mid-play would change the resolver key and restart the stream.
    originalLanguage: item.originalLanguage,
    episodes: Array.isArray(item.episodes) ? item.episodes : undefined,
  };
}

function TitleDetailsShell() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { continueWatching, updateProgress } = useAppAuth();
  const { replaceScope, setSystemCallbacks } = useFocusActions();
  const [details, setDetails] = useState(null);

  const [animateEntrance] = useState(() => location.key !== "default");

  const item = useMemo(() => {
    if (location.state?.item) return location.state.item;
    const raw = String(id || "");
    const isTv = raw.startsWith("tmdb-tv-") || location.pathname.startsWith("/tv/");
    const numericId = parseInt(raw.replace(/^tmdb-(?:tv|movie)-/, ""), 10) || undefined;
    return {
      id: raw || "featured",
      tmdbId: numericId,
      mediaType: isTv ? "tv" : "movie",
      // Cold loads with only an id keep the title empty so MoreInfoPage shows
      // its skeleton instead of a placeholder name that later swaps.
      title:
        location.state?.movie?.title ||
        location.state?.title ||
        (numericId ? "" : "Featured Title"),
      subtitle: location.state?.movie?.description || "",
      badge: "Streamly",
      category: isTv ? "Series" : "Movie",
      rating: "4K HDR",
      gradient: "linear-gradient(120deg, #101826 0%, #1d2f45 50%, #111924 100%)",
      accentColor: "#0a84ff",
      backdropUrl: location.state?.movie?.backdropUrl,
      posterUrl: location.state?.movie?.posterUrl,
    };
  }, [id, location.pathname, location.state]);

  const streamlyId = item.tmdbId ? `tmdb-${item.mediaType}-${item.tmdbId}` : undefined;
  const { logoUrl } = useTitleLogo(
    { id: streamlyId, title: item.title, logoUrl: details?.logoUrl },
    "TitleDetailsPage",
    streamlyId,
  );

  useEffect(() => {
    setDetails(null);
  }, [item.id, item.mediaType, item.tmdbId]);

  const watchModeRoute = isWatchRoute(location.pathname);
  const initialPlaybackFromRoute = useMemo(() => {
    if (!watchModeRoute && !location.state?.autoPlay) return null;
    const params = new URLSearchParams(location.search);
    const s = Number(params.get("season") || params.get("s"));
    const e = Number(params.get("episode") || params.get("e"));
    return toPlaybackItem({
      ...item,
      ...(s > 0 ? { season: s } : {}),
      ...(e > 0 ? { episode: e } : {}),
    });
  }, [item, location.search, location.state?.autoPlay, watchModeRoute]);

  const [playingItem, setPlayingItem] = useState(() => initialPlaybackFromRoute);

  useEffect(() => {
    setPlayingItem(initialPlaybackFromRoute);
  }, [item.id, watchModeRoute, initialPlaybackFromRoute]);

  /* A series started straight from a watch link has no episode list: the only
     caller of `fetchTvSeasonEpisodes` was the in-player season switch, so the
     player's Episodes tab fell back to chapter cues (Cold Open / Credits). Load
     the open season's episodes as soon as playback starts. */
  useEffect(() => {
    if (!playingItem || playingItem.mediaType !== "tv" || !playingItem.tmdbId) return undefined;
    if (Array.isArray(playingItem.episodes) && playingItem.episodes.length > 0) return undefined;
    const seasonNumber = playingItem.season || 1;
    let cancelled = false;
    fetchTvSeasonEpisodes(playingItem.tmdbId, seasonNumber)
      .then((seasonEpisodes) => {
        if (cancelled) return;
        setPlayingItem((previous) => {
          if (!previous || previous.mediaType !== "tv") return previous;
          if ((previous.season || 1) !== seasonNumber) return previous;
          return { ...previous, episodes: buildPlaybackEpisodes(seasonEpisodes) };
        });
      })
      .catch((error) => {
        if (cancelled) return;
        logError("TitleDetailsPage", `Episode list for season ${seasonNumber} failed.`, error, {
          tmdbId: playingItem.tmdbId,
        });
      });
    return () => {
      cancelled = true;
    };
    // Episode identity only: `playingItem` is rebuilt on every progress tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingItem?.id, playingItem?.mediaType, playingItem?.tmdbId, playingItem?.season]);

  useEffect(() => {
    replaceScope(playingItem ? "media-player" : "more-info");
  }, [playingItem, replaceScope]);

  const goBack = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  }, [location.key, navigate]);

  const closePlayer = useCallback(() => {
    setPlayingItem(null);
    if (isWatchRoute(location.pathname)) {
      navigate(buildTitleHref(item), {
        replace: true,
        state: { ...(location.state || {}), autoPlay: false, item },
      });
    }
  }, [item, location.pathname, location.state, navigate]);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        if (playingItem) {
          closePlayer();
          return true;
        }
        goBack();
        return true;
      },
    });
  }, [closePlayer, goBack, playingItem, setSystemCallbacks]);

  const streamlyMovie = useMemo(() => toStreamlyMovie(item), [item]);

  // The details page's own resume state (Continue Watching entry for the title
  // being viewed, not for whichever episode the player has open).
  const detailsEntry = useMemo(
    () => (streamlyMovie
      ? continueWatching.find((entry) => entry.id === streamlyMovie.id) || null
      : null),
    [continueWatching, streamlyMovie],
  );

  const handlePlay = useCallback(
    (playItem) => {
      setPlayingItem(
        toPlaybackItem({
          ...playItem,
          originalLanguage: details?.originalLanguage,
        }),
      );
    },
    [details?.originalLanguage],
  );

  const handleSelectItem = useCallback(
    (nextItem) => {
      const { path, state } = buildTitlePath(nextItem);
      navigate(path, { state });
    },
    [navigate],
  );

  useEffect(() => {
    const tmdb = item.tmdbId || parseInt(String(item.id || "").replace(/^tmdb-(?:tv|movie)-/, ""), 10);
    if (!tmdb) return;
    if (details?.releaseDate && new Date(details.releaseDate).getTime() > Date.now()) return;
    warmResolve({
      type: item.mediaType === "tv" ? "tv" : "movie",
      id: String(tmdb),
      season: item.mediaType === "tv" ? Number(detailsEntry?.savedSeason) || 1 : undefined,
      episode: item.mediaType === "tv" ? Number(detailsEntry?.savedEpisode) || 1 : undefined,
      title: details?.title || item.title,
    });
  }, [
    details?.releaseDate,
    details?.title,
    detailsEntry?.savedEpisode,
    detailsEntry?.savedSeason,
    item.id,
    item.mediaType,
    item.title,
    item.tmdbId,
  ]);

  const handleSelectCast = useCallback(
    (member) => {
      if (member?.id) navigate(buildPersonHref(member));
    },
    [navigate],
  );

  const handleDetailsLoaded = useCallback((loaded) => {
    setDetails(loaded);
  }, []);

  /* The player must only receive a resume timestamp that belongs to the
     episode currently open. Handing it the previous episode's position makes
     the resume prompt seek to a time that does not exist in the new stream. */
  const playerWatchedEntry = useMemo(() => {
    if (!playingItem || !detailsEntry) return null;
    if (playingItem.mediaType !== "tv") return detailsEntry;
    const sameEpisode =
      Number(detailsEntry.savedSeason) === Number(playingItem.season) &&
      Number(detailsEntry.savedEpisode) === Number(playingItem.episode);
    return sameEpisode ? detailsEntry : null;
  }, [detailsEntry, playingItem]);

  const playerResumePoint = useMemo(() => {
    if (!playingItem || playingItem.mediaType !== "tv" || !playerWatchedEntry) return null;
    return {
      season: playingItem.season,
      episode: playingItem.episode,
      timestamp: Number(playerWatchedEntry.timestamp) || 0,
    };
  }, [playerWatchedEntry, playingItem]);

  const handleSelectEpisode = useCallback((episodeNumber) => {
    setPlayingItem((previous) =>
      previous ? { ...previous, episode: episodeNumber } : previous,
    );
  }, []);

  const handleSelectSeason = useCallback(
    async (seasonNumber) => {
      if (!playingItem?.tmdbId || playingItem.mediaType !== "tv") return;
      try {
        const seasonEpisodes = await fetchTvSeasonEpisodes(playingItem.tmdbId, seasonNumber);
        setPlayingItem((previous) =>
          previous
            ? {
                ...previous,
                season: seasonNumber,
                episode: 1,
                episodes: buildPlaybackEpisodes(seasonEpisodes),
              }
            : previous,
        );
      } catch (error) {
        logError(
          "TitleDetailsPage",
          `Player season ${seasonNumber} switch failed.`,
          error,
          { tmdbId: playingItem.tmdbId },
        );
      }
    },
    [playingItem],
  );

  /* The player reports a position, not title/episode context: the shell owns
     both, so the Continue Watching record always lands on the episode that is
     actually open (the old wiring never wrote progress at all). */
  const handleProgressChange = useCallback(
    (timestamp) => {
      if (!playingItem) return;
      const movie = toStreamlyMovie(playingItem);
      if (!movie) return;
      const isTv = playingItem.mediaType === "tv";
      updateProgress(
        {
          ...movie,
          durationMins:
            playingItem.runtimeMinutes ||
            (isTv ? details?.episodeRuntimeMinutes : details?.runtimeMinutes) ||
            undefined,
        },
        isTv ? playingItem.season : null,
        isTv ? playingItem.episode : null,
        timestamp,
      );
    },
    [details?.episodeRuntimeMinutes, details?.runtimeMinutes, playingItem, updateProgress],
  );

  const seoTitle = details?.title || item.title || "Details";
  const seoDescription = details?.overview || item.subtitle || undefined;
  const seoImage = details?.backdropUrl || item.backdropUrl || undefined;

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDescription}
        image={seoImage}
        type={item.mediaType === "tv" ? "video.tv_show" : "video.movie"}
      />
      <div className="tvos-stage">
        <div
          className="tvos-modal-transition"
          data-anim={animateEntrance ? "entering" : undefined}
          style={playingItem ? { opacity: 0.35, filter: "blur(12px)", pointerEvents: "none" } : undefined}
        >
          <MoreInfoPage
            item={item}
            watchedEntry={detailsEntry}
            paused={Boolean(playingItem)}
            onPlay={handlePlay}
            onSelectItem={handleSelectItem}
            onSelectCast={handleSelectCast}
            onDetailsLoaded={handleDetailsLoaded}
            onClose={goBack}
          />
        </div>

        {playingItem && (
          <div
            className="tvos-modal-transition"
            data-anim="entering"
            style={{ position: "fixed", inset: 0, zIndex: 60, background: "#000" }}
          >
            <React.Suspense fallback={null}>
              <NativePlayerView
                type={playingItem.mediaType === "tv" ? "tv" : "movie"}
                id={
                  playingItem.tmdbId
                    ? String(playingItem.tmdbId)
                    : String(parseInt(String(playingItem.id || "").replace(/^tmdb-(?:tv|movie)-/, ""), 10) || "")
                }
                season={playingItem.season || 1}
                episode={playingItem.episode || 1}
                episodes={playingItem.episodes}
                watchedEntry={playerWatchedEntry}
                resumePoint={playerResumePoint}
                watchedEpisodes={detailsEntry?.watchedEpisodes || null}
                seasonsAvailable={details?.seasons?.map((season) => season.seasonNumber) || []}
                onSelectSeason={handleSelectSeason}
                onSelectEpisode={handleSelectEpisode}
                onProgressChange={handleProgressChange}
                imdbId={details?.imdbId || ""}
                originalLanguage={playingItem.originalLanguage || ""}
                title={playingItem.title}
                subtitle={playingItem.subtitle}
                overview={playingItem.subtitle || details?.overview || ""}
                backdropUrl={playingItem.backdropUrl || ""}
                posterUrl={logoUrl || details?.logoUrl || playingItem.posterUrl || item.posterUrl || ""}
                onClose={closePlayer}
              />
            </React.Suspense>
          </div>
        )}
      </div>
    </>
  );
}

export default function TitleDetailsPage() {
  return (
    <FocusProvider initialScope="more-info">
      <TitleDetailsShell />
    </FocusProvider>
  );
}
