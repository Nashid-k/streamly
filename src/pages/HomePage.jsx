import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import SEO from "../components/SEO";
import { useAppAuth } from "../context/auth";
import { APPS } from "../tvos/data/apps";
import { ControlCenter } from "../tvos/components/ControlCenter";
import { HomeScreen } from "../tvos/components/HomeScreen";
import { ScreenSaver } from "../tvos/components/ScreenSaver";
import { FocusProvider, useFocusManager } from "../tvos/focus/FocusManager";
import { buildTitlePath, buildWatchPath, toTopShelfItem } from "../tvos/streamlyBridge";
import { ROUTES, buildProviderHref } from "../constants/routes";
import { progressPct } from "../utils/resumeProgress";

// tvOS 27 spring timing for the Control Center overlay (see animations.css).
const OVERLAY_EXIT_MS = 380;

function HomeShell() {
  const navigate = useNavigate();
  const { user, myList, continueWatching } = useAppAuth();
  const { replaceScope, setSystemCallbacks } = useFocusManager();
  const [showControlCenter, setShowControlCenter] = useState(false);
  const [ccAnim, setCcAnim] = useState("entering");
  const [showScreenSaver, setShowScreenSaver] = useState(false);
  const [screenSaverCategory, setScreenSaverCategory] = useState("aerials");
  const [audioOutput, setAudioOutput] = useState("HomePod Stereo Pair");
  const [doNotDisturb, setDoNotDisturb] = useState(false);
  const [largerText, setLargerText] = useState(false);
  const ccTimerRef = useRef(null);

  useEffect(() => {
    if (showScreenSaver) replaceScope("screensaver");
    else if (showControlCenter) replaceScope("control-center");
    else replaceScope("home");
  }, [replaceScope, showControlCenter, showScreenSaver]);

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
    clearTimeout(ccTimerRef.current);
  }, []);

  useEffect(() => {
    setSystemCallbacks({
      onBack: () => {
        if (showScreenSaver) { setShowScreenSaver(false); return true; }
        if (showControlCenter) { closeControlCenter(); return true; }
        return false;
      },
      // Apple TV remote mapping: the TV button opens Control Center, Siri opens
      // search. These were wired in the FocusManager but had no consumer here.
      onTVButton: () => (showControlCenter ? closeControlCenter() : openControlCenter()),
      onSiri: () => navigate(ROUTES.SEARCH),
    });
  }, [
    closeControlCenter,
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

  /* Every dock/grid tile is a real route, never in-page state: the address bar
     must show /providers/netflix, /music or /settings so a refresh (and every
     back/forward, share, or cold tab) restores the same screen. `focusId` is
     unused now that the destination page owns the transition. */
  const handleOpenApp = useCallback(
    (appId) => {
      const app = APPS.find((a) => a.id === appId);
      if (!app) return navigate(ROUTES.DISCOVER);
      if (app.id === "apple-music") return navigate(ROUTES.MUSIC);
      if (app.id === "settings") return navigate(ROUTES.SETTINGS);
      if (app.tmdbProviderId != null) return navigate(buildProviderHref(app));
      navigate(ROUTES.DISCOVER);
    },
    [navigate],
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

  const homeReceded = (showControlCenter && ccAnim === "entering") || showScreenSaver;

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
