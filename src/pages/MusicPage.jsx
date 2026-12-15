import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { ROUTES } from "../constants/routes";
import { MediaPlayer } from "../tvos/components/MediaPlayer";
import { MusicApp } from "../tvos/components/MusicApp";
import { FocusProvider, useFocusActions } from "../tvos/focus/FocusManager";

function MusicShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [animateEntrance] = useState(() => location.key !== "default");
  const { replaceScope, setSystemCallbacks } = useFocusActions();
  const [hiResLossless, setHiResLossless] = useState(true);
  const [autoMix, setAutoMix] = useState(false);
  const [musicTrack, setMusicTrack] = useState(null);

  const goBack = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate(ROUTES.HOME);
  }, [location.key, navigate]);

  useEffect(() => {
    replaceScope(musicTrack ? "media-player" : "app-apple-music");
  }, [musicTrack, replaceScope]);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        if (musicTrack) {
          setMusicTrack(null);
          return true;
        }
        goBack();
        return true;
      },
      onPlayPause: () => {
        if (musicTrack) setMusicTrack(null);
      },
    });
  }, [goBack, musicTrack, setSystemCallbacks]);

  return (
    <div className="tvos-stage">
      <div className="tvos-app-transition" data-anim={animateEntrance ? "entering" : undefined}>
        <MusicApp
          hiResLossless={hiResLossless}
          onToggleHiRes={() => setHiResLossless((v) => !v)}
          autoMix={autoMix}
          onToggleAutoMix={() => setAutoMix((v) => !v)}
          onPlayMedia={(track) => setMusicTrack(track)}
          nowPlayingMusic={musicTrack}
          musicPlaying={Boolean(musicTrack)}
          onOpenNowPlaying={() => musicTrack && setMusicTrack(musicTrack)}
          onOpenSearch={() => navigate(ROUTES.SEARCH)}
          onClose={goBack}
        />
      </div>

      {musicTrack && (
        <div className="tvos-modal-transition" data-anim="entering">
          <MediaPlayer item={musicTrack} onClose={() => setMusicTrack(null)} />
        </div>
      )}
    </div>
  );
}

export default function MusicPage() {
  return (
    <FocusProvider initialScope="app-apple-music">
      <SEO title="Music" description="Browse Spatial Audio, charts, and radio on Streamly Music." />
      <MusicShell />
    </FocusProvider>
  );
}
