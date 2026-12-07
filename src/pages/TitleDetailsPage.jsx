import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import SEO from "../components/SEO";
import NativePlayerView from "../components/NativePlayerView";
import { useAppAuth } from "../context/auth";
import { MoreInfoPage } from "../tvos/components/MoreInfoPage";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, toStreamlyMovie } from "../tvos/streamlyBridge";
import { warmResolve } from "../api/warmResolve";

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
    episodes: Array.isArray(item.episodes) ? item.episodes : undefined,
  };
}

function TitleDetailsShell() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isInList, toggleMyList } = useAppAuth();
  const { replaceScope, setSystemCallbacks } = useFocusManager();

  const item = useMemo(() => {
    if (location.state?.item) return location.state.item;
    const raw = String(id || "");
    const isTv = raw.startsWith("tmdb-tv-") || location.pathname.startsWith("/tv/");
    const numericId = Number(raw.replace(/^tmdb-(?:tv|movie)-/, "")) || undefined;
    return {
      id: raw || "featured",
      tmdbId: numericId,
      mediaType: isTv ? "tv" : "movie",
      title: location.state?.movie?.title || location.state?.title || "Featured Title",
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

  const [playingItem, setPlayingItem] = useState(() =>
    location.state?.autoPlay ? toPlaybackItem(item) : null,
  );

  useEffect(() => {
    replaceScope(playingItem ? "media-player" : "more-info");
  }, [playingItem, replaceScope]);

  const goBack = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  }, [navigate]);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        if (playingItem) {
          setPlayingItem(null);
          return true;
        }
        goBack();
        return true;
      },
    });
  }, [goBack, playingItem, setSystemCallbacks]);

  const streamlyMovie = useMemo(() => toStreamlyMovie(item), [item]);
  const inUpNext = streamlyMovie ? isInList(streamlyMovie.id) : false;

  const handleToggleUpNext = useCallback(() => {
    if (streamlyMovie) toggleMyList(streamlyMovie);
  }, [streamlyMovie, toggleMyList]);

  const handlePlay = useCallback((playItem) => {
    setPlayingItem(toPlaybackItem(playItem));
  }, []);

  const handleSelectItem = useCallback(
    (nextItem) => {
      const { path, state } = buildTitlePath(nextItem);
      navigate(path, { state });
    },
    [navigate],
  );

  useEffect(() => {
    const tmdb = item.tmdbId || Number(String(item.id || "").replace(/^tmdb-(?:tv|movie)-/, ""));
    if (!tmdb) return;
    warmResolve({
      type: item.mediaType === "tv" ? "tv" : "movie",
      id: String(tmdb),
      season: item.mediaType === "tv" ? 1 : undefined,
      episode: item.mediaType === "tv" ? 1 : undefined,
      title: item.title,
    });
  }, [item.id, item.mediaType, item.title, item.tmdbId]);

  const handleSelectCast = useCallback(
    (member) => {
      if (member?.id) navigate(`/person/${member.id}`);
    },
    [navigate],
  );

  return (
    <>
      <SEO title={item.title || "Details"} />
      <div className="tvos-stage">
        <div
          className="tvos-modal-transition"
          data-anim="entering"
          style={playingItem ? { opacity: 0.35, filter: "blur(12px)", pointerEvents: "none" } : undefined}
        >
          <MoreInfoPage
            item={item}
            inUpNext={inUpNext}
            onToggleUpNext={handleToggleUpNext}
            onPlay={handlePlay}
            onSelectItem={handleSelectItem}
            onSelectCast={handleSelectCast}
            onClose={goBack}
          />
        </div>

        {playingItem && (
          <div
            className="tvos-modal-transition"
            data-anim="entering"
            style={{ position: "fixed", inset: 0, zIndex: 60, background: "#000" }}
          >
            <NativePlayerView
              type={playingItem.mediaType === "tv" ? "tv" : "movie"}
              id={
                playingItem.tmdbId
                  ? String(playingItem.tmdbId)
                  : String(playingItem.id || "").replace(/^tmdb-(?:tv|movie)-/, "")
              }
              season={playingItem.season || 1}
              episode={playingItem.episode || 1}
              episodes={playingItem.episodes}
              onChangeEpisode={(epNum) =>
                setPlayingItem((prev) => (prev ? { ...prev, episode: epNum } : prev))
              }
              title={playingItem.title}
              subtitle={playingItem.subtitle}
              backdropUrl={playingItem.backdropUrl || ""}
              posterUrl={playingItem.posterUrl || item.posterUrl || ""}
              onClose={() => setPlayingItem(null)}
            />
          </div>
        )}
      </div>
    </>
  );
}

export default function TitleDetailsPage() {
  useEffect(() => {
    const tmdb = item.tmdbId || Number(String(item.id || "").replace(/^tmdb-(?:tv|movie)-/, ""));
    if (!tmdb) return;
    warmResolve({
      type: item.mediaType === "tv" ? "tv" : "movie",
      id: String(tmdb),
      season: item.mediaType === "tv" ? 1 : undefined,
      episode: item.mediaType === "tv" ? 1 : undefined,
      title: item.title,
    });
  }, [item.id, item.mediaType, item.title, item.tmdbId]);

  const handleSelectCast = useCallback(
    (member) => {
      if (member?.id) navigate(`/person/${member.id}`);
    },
    [navigate],
  );

  return (
    <FocusProvider initialScope="more-info">
      <TitleDetailsShell />
    </FocusProvider>
  );
}
