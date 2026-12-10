import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { useAppAuth } from "../context/auth";
import { APPS } from "../tvos/data/apps";
import { ControlCenter } from "../tvos/components/ControlCenter";
import { HomeScreen } from "../tvos/components/HomeScreen";
import { MediaPlayer } from "../tvos/components/MediaPlayer";
import { MusicApp } from "../tvos/components/MusicApp";
import { ProviderApp } from "../tvos/components/ProviderApp";
import { SettingsApp } from "../tvos/components/SettingsApp";
import { ScreenSaver } from "../tvos/components/ScreenSaver";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath, toTopShelfItem } from "../tvos/streamlyBridge";
import { ROUTES } from "../constants/routes";
import { progressPct } from "../utils/resumeProgress";

// tvOS 27 spring timings: entering 640ms, exiting 480ms (see animations.css).
const APP_ENTER_MS = 640;
const APP_EXIT_MS = 460;
const OVERLAY_EXIT_MS = 380;

function HomeShell() {
  const navigate = useNavigate();
  const { user, myList, continueWatching } = useAppAuth();
  const { replaceScope, setSystemCallbacks } = useFocusManager();
  const [showControlCenter, setShowControlCenter] = useState(false);
  const [ccAnim, setCcAnim] = useState("entering");
  const [activeApp, setActiveApp] = useState(null);
  const [appAnim, setAppAnim] = useState("entering");
  const [appOrigin, setAppOrigin] = useState({ x: "50%", y: "75%" });
  const [musicTrack, setMusicTrack] = useState(null);
  const [hiResLossless, setHiResLossless] = useState(true);
  const [autoMix, setAutoMix] = useState(false);
  const [showScreenSaver, setShowScreenSaver] = useState(false);
  const [screenSaverCategory, setScreenSaverCategory] = useState("aerials");
  const [audioOutput, setAudioOutput] = useState("HomePod Stereo Pair");
  const [doNotDisturb, setDoNotDisturb] = useState(false);
  const [largerText, setLargerText] = useState(false);
  const appTimerRef = useRef(null);
  const ccTimerRef = useRef(null);

  const activeAppDef = useMemo(
    () => (activeApp ? APPS.find((a) => a.id === activeApp) : undefined),
    [activeApp],
  );

  useEffect(() => {
    if (showScreenSaver) replaceScope("screensaver");
    else if (musicTrack) replaceScope("media-player");
    else if (showControlCenter) replaceScope("control-center");
    else if (activeApp === "apple-music") replaceScope("app-apple-music");
    else if (activeApp === "settings") replaceScope("app-settings");
    else if (activeApp) replaceScope("app-provider");
    else replaceScope("home");
  }, [activeApp, musicTrack, replaceScope, showControlCenter, showScreenSaver]);

  const closeApp = useCallback(() => {
    if (!activeApp || appAnim === "exiting") return;
    setAppAnim("exiting");
    clearTimeout(appTimerRef.current);
    appTimerRef.current = setTimeout(() => {
      setActiveApp(null);
      setAppAnim("entering");
    }, APP_EXIT_MS);
  }, [activeApp, appAnim]);

  const closeControlCenter = useCallback(() => {
    if (!showControlCenter || ccAnim === "exiting") return;
    setCcAnim("exiting");
    clearTimeout(ccTimerRef.current);
    ccTimerRef.current = setTimeout(() => {
      setShowControlCenter(false);
      setCcAnim("entering");
    }, OVERLAY_EXIT_MS);
  }, [showControlCenter, ccAnim]);

  const openControlCenter = useCallback(() => {
    clearTimeout(ccTimerRef.current);
    setCcAnim("entering");
    setShowControlCenter(true);
  }, []);

  useEffect(() => () => {
    clearTimeout(appTimerRef.current);
    clearTimeout(ccTimerRef.current);
  }, []);

  const openApp = useCallback((appId, focusId) => {
    // Spring out of (and back into) the icon that was actually activated, like
    // tvOS — each provider/app grows from its own tile, not from the screen's
    // centre. `data-focus-id` is set by useFocusable for every focusable node.
    let origin = { x: "50%", y: "86%" };
    if (focusId) {
      const icon = document.querySelector(`[data-focus-id="${CSS.escape(focusId)}"]`);
      const rect = icon?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        origin = {
          x: `${(((rect.left + rect.width / 2) / window.innerWidth) * 100).toFixed(1)}%`,
          y: `${(((rect.top + rect.height / 2) / window.innerHeight) * 100).toFixed(1)}%`,
        };
      }
    }
    setAppOrigin(origin);
    clearTimeout(appTimerRef.current);
    setAppAnim("entering");
    setActiveApp(appId);
  }, []);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        if (showScreenSaver) { setShowScreenSaver(false); return true; }
        if (musicTrack) { setMusicTrack(null); return true; }
        if (showControlCenter) { closeControlCenter(); return true; }
        if (activeApp) { closeApp(); return true; }
        return false;
      },
      // Apple TV remote mapping: the TV button opens Control Center, Siri opens
      // search. These were wired in the FocusManager but had no consumer here.
      onTVButton: () => (showControlCenter ? closeControlCenter() : openControlCenter()),
      onSiri: () => navigate(ROUTES.SEARCH),
      onPlayPause: () => {
        if (musicTrack) setMusicTrack(null);
      },
    });
  }, [
    activeApp,
    closeApp,
    closeControlCenter,
    musicTrack,
    navigate,
    openControlCenter,
    setSystemCallbacks,
    showControlCenter,
    showScreenSaver,
  ]);

  // `f` fullscreen matches the AppleTV-27 shell (the TVOS remote has no F key).
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const activeProfile = useMemo(() => {
    const name = user?.name || user?.email?.split("@")[0] || "Guest";
    return {
      id: user?.id || "guest",
      name,
      initials: name.slice(0, 2).toUpperCase(),
      avatarGradient: "linear-gradient(135deg, #0a84ff, #5e5ce6)",
      accent: "linear-gradient(135deg, #0a84ff, #5e5ce6)",
      isKids: false,
    };
  }, [user]);

  const continueWatchingItems = useMemo(() => {
    if (!Array.isArray(continueWatching)) return [];

    // History cards read the stored rows directly. Keep the Home rail on the
    // same source and normalize legacy rows only after filtering, so one
    // incomplete/older row cannot consume the 12-item window or make the
    // entire rail disappear during conversion.
    return continueWatching
      .filter((entry) => entry && entry.deletedAt == null)
      .map((entry) => {
        const rawId = entry.id ?? entry.tmdbId ?? entry._id;
        const title = entry.title || entry.name || entry.originalTitle;
        if (rawId == null || !title) return null;

        const normalized = {
          ...entry,
          id: String(rawId),
          title,
          type: entry.type || entry.mediaType || (entry.isSeries ? "tv" : "movie"),
          mediaType: entry.mediaType || entry.type || (entry.isSeries ? "tv" : "movie"),
          tmdbId: entry.tmdbId || Number(String(rawId).replace(/^tmdb-(?:tv|movie)-/, "")) || undefined,
        };
        const item = toTopShelfItem(normalized);
        return item ? { ...item, progressValue: progressPct(entry) } : null;
      })
      .filter(Boolean)
      .slice(0, 12);
  }, [continueWatching]);

  const upNextItems = useMemo(() => {
    if (!Array.isArray(myList)) return [];
    return myList
      .filter((m) => m && m.id && m.title)
      .slice(0, 12)
      .map(toTopShelfItem)
      .filter(Boolean);
  }, [myList]);

  const handleOpenApp = useCallback(
    (appId, focusId) => {
      if (appId === "settings") return openApp("settings", focusId);
      if (appId === "apple-music") return openApp("apple-music", focusId);
      const app = APPS.find((a) => a.id === appId);
      if (app?.tmdbProviderId) return openApp(app.id, focusId);
      navigate(ROUTES.DISCOVER);
    },
    [navigate, openApp],
  );

  const handlePlayTopShelf = useCallback(
    (item) => {
      const { path, state } = buildWatchPath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const handleMoreInfoTopShelf = useCallback(
    (item) => {
      const { path, state } = buildTitlePath(item);
      navigate(path, { state });
    },
    [navigate],
  );

  const homeReceded =
    (showControlCenter && ccAnim === "entering") ||
    (activeApp && appAnim === "entering") ||
    showScreenSaver ||
    Boolean(musicTrack);

  return (
    <div className="tvos-stage" data-larger-text={largerText ? "true" : "false"}>
      <div className="tvos-home-backdrop" />
      <div className="tvos-home-layer" data-receded={homeReceded ? "true" : "false"}>
        <HomeScreen
          activeProfile={activeProfile}
          continueWatchingItems={continueWatchingItems}
          upNextItems={upNextItems}
          onResumeContinueWatching={handlePlayTopShelf}
          onOpenHistory={() => navigate(ROUTES.HISTORY)}
          onOpenApp={handleOpenApp}
          onPlayTopShelf={handlePlayTopShelf}
          onMoreInfoTopShelf={handleMoreInfoTopShelf}
          onOpenSearch={() => navigate(ROUTES.SEARCH)}
          onOpenControlCenter={openControlCenter}
        />
      </div>

      {showControlCenter && (
        <div className="tvos-overlay-backdrop" data-anim={ccAnim}>
          <ControlCenter
            activeProfile={activeProfile}
            onSelectProfile={closeControlCenter}
            audioOutput={audioOutput}
            onSelectAudioOutput={setAudioOutput}
            doNotDisturb={doNotDisturb}
            onToggleDnd={() => setDoNotDisturb((v) => !v)}
            largerText={largerText}
            onToggleLargerText={() => setLargerText((v) => !v)}
            nowPlaying={musicTrack}
            onOpenSearch={() => {
              closeControlCenter();
              navigate(ROUTES.SEARCH);
            }}
            onOpenScreenSaver={() => {
              closeControlCenter();
              setShowScreenSaver(true);
            }}
            onClose={closeControlCenter}
          />
        </div>
      )}

      {activeApp && (
        <div
          className="tvos-app-transition"
          data-anim={appAnim}
          style={{
            "--app-origin-x": appOrigin.x,
            "--app-origin-y": appOrigin.y,
          }}
        >
          {activeApp === "apple-music" && (
            <MusicApp
              hiResLossless={hiResLossless}
              onToggleHiRes={() => setHiResLossless((v) => !v)}
              autoMix={autoMix}
              onToggleAutoMix={() => setAutoMix((v) => !v)}
              onPlayMedia={(item) => setMusicTrack(item)}
              nowPlayingMusic={musicTrack}
              musicPlaying={Boolean(musicTrack)}
              onOpenNowPlaying={() => musicTrack && setMusicTrack(musicTrack)}
              onOpenSearch={() => {
                closeApp();
                navigate(ROUTES.SEARCH);
              }}
              onClose={closeApp}
            />
          )}

          {activeApp === "settings" && (
            <SettingsApp
              screenSaverCategory={screenSaverCategory}
              onChangeScreenSaverCategory={setScreenSaverCategory}
              largerText={largerText}
              onToggleLargerText={() => setLargerText((v) => !v)}
              onLaunchScreenSaver={() => {
                closeApp();
                setShowScreenSaver(true);
              }}
              onClose={closeApp}
            />
          )}

          {activeAppDef?.tmdbProviderId && (
            <ProviderApp
              app={activeAppDef}
              onPlayMedia={handlePlayTopShelf}
              onMoreInfo={handleMoreInfoTopShelf}
              onOpenSearch={() => {
                closeApp();
                navigate(ROUTES.SEARCH);
              }}
              onClose={closeApp}
            />
          )}
        </div>
      )}

      {musicTrack && (
        <div className="tvos-modal-transition" data-anim="entering">
          <MediaPlayer item={musicTrack} onClose={() => setMusicTrack(null)} />
        </div>
      )}

      {showScreenSaver && (
        <div className="tvos-modal-transition" data-anim="entering">
          <ScreenSaver
            category={screenSaverCategory}
            onChangeCategory={setScreenSaverCategory}
            onDismiss={() => setShowScreenSaver(false)}
          />
        </div>
      )}
    </div>
  );
}

export default function HomePage({ title }) {
  return (
    <FocusProvider initialScope="home">
      <SEO title={title || "Discover Movies & TV Shows"} />
      <HomeShell />
    </FocusProvider>
  );
}
