import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import SEO from "../components/SEO";
import NativePlayerView from "../components/NativePlayerView";
import { useAppAuth } from "../context/auth";
import { MoreInfoPage } from "../tvos/components/MoreInfoPage";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, toStreamlyMovie } from "../tvos/streamlyBridge";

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
              season={1}
              episode={1}
              title={playingItem.title}
              subtitle={playingItem.subtitle}
              backdropUrl={playingItem.backdropUrl || ""}
              posterUrl={item.posterUrl || ""}
              onClose={() => setPlayingItem(null)}
            />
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
