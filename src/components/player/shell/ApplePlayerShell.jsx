// Apple-TV player surface — the view layer ported from `new-player-ui-ux/`.
//
// Presentation only. The engine (source resolve, HLS, scrubber, subtitles,
// audio/quality switching, keyboard map, still-watching) is unchanged and
// arrives through the same props contract PlayerShell had. The redesign swaps
// the chrome: liquid-glass top bar, centre HUD, tvOS transport, Info/Chapters
// drawer, episode library, pause preview and the settings / audio / subtitles
// popups. `onSeekTo` is the one added prop (an absolute seek for chapter and
// episode jumps), threaded from NativePlayerView.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  CenterActionOverlay,
  ContentDrawer,
  EpisodeLibraryOverlay,
  PausePreviewOverlay,
  SubtitleBanner,
  TopBar,
  TransportBar,
  UpNextCard,
} from "../apple";
import { AudioPopup, SettingsPopup, SubtitlesPopup } from "../apple/PlayerPopups";
import { FLUID_MORPH_SPRING, LIQUID_EASE, LIQUID_SPRING } from "../apple/motion";
import {
  FatalBanner,
  ResumeCard,
} from "../chrome";
import PlayerSvgSprite from "../chrome/PlayerSvgSprite";
import StillWatching from "../../../components/StillWatching";
import { aspectVideoStyle } from "../../../constants/playerUi";
import { fmtTime } from "../nativePlayerHelpers";

const SIZE_OPTIONS = [
  { value: 0, label: "S" },
  { value: 1, label: "M" },
  { value: 2, label: "L" },
  { value: 3, label: "XL" },
];

const BG_OPTIONS = [
  { value: 0, label: "None" },
  { value: 1, label: "Glass" },
  { value: 2, label: "Box" },
  { value: 3, label: "Line" },
];

const POPUP_ORDER = { subtitles: 0, audio: 1, settings: 2 };
const SIZE_TO_NAME = ["sm", "md", "lg", "lg"];
const BG_TO_NAME = ["none", "glass", "solid", "outline"];

function chaptersFromCues(cueBoundaries) {
  if (!Array.isArray(cueBoundaries)) return [];
  const out = [];
  for (const cue of cueBoundaries) {
    const start = Number(cue?.start) || 0;
    const end = Number(cue?.end) || 0;
    if (end <= start) continue;
    const type = String(cue?.type || "").toLowerCase();
    const title = cue?.title || cue?.label || "";
    if (type === "chapter" || (type === "" && title)) {
      out.push({ start, end, title: title || `Chapter ${out.length + 1}` });
    }
  }
  return out;
}

function subtitleColorName(color) {
  const value = String(color || "").toLowerCase();
  if (value.includes("ffff00") || value.includes("ffd60a") || value === "yellow") return "yellow";
  if (value.includes("00ffff") || value.includes("68d3ff") || value === "cyan") return "cyan";
  if (value.includes("95ff50") || value.includes("30d158") || value === "green") return "green";
  return "white";
}

export default function ApplePlayerShell(props) {
  const {
    activeSubtitle,
    activeSourceKey,
    ambientCanvasRef,
    ambientEnabled,
    ambientOuterCanvasRef,
    ambientSamplingBlocked,
    aspectRatioIndex,
    audioIndex,
    audioTrackList = [],
    audioTracks = [],
    autoLevel,
    autoplayEnabled,
    autoMuted,
    availability = null,
    backdropUrl,
    bufferedRanges,
    buffering,
    chooseEpisode,
    controlsVisible,
    cueBoundaries,
    currentAudioLabel,
    currentHeight,
    currentSubtitle,
    currentTime,
    daobanServer = "",
    daobanServers = [],
    deadDubs,
    displayTitle,
    doSkipIntro,
    doSkipOutro,
    dubTracks = [],
    embedRef,
    embedUrl,
    episode,
    episodes = [],
    everPlayed,
    fatal,
    goFullscreen,
    handleGestureMove,
    handleHoldEnd,
    handleVideoTouchEnd,
    hoverRatio,
    hud,
    isFetchingSubtitles,
    isFullscreen,
    manualHeight,
    muted,
    onBack10,
    onExitPlayer,
    onForward10,
    onPickDaobanServer,
    onPickPlaybackRate,
    onPickRivoServer,
    onPickZxcServer,
    onRequestAvailability,
    onResumeOffer,
    onRewindSkip,
    onForwardSkip,
    onScrubCancel,
    onScrubDown,
    onScrubKeyDown,
    onScrubLeave,
    onScrubMove,
    onScrubUp,
    onSeekTo,
    onSelectSeason,
    onStillWatchingContinue,
    onStillWatchingExit,
    onToggleAmbient,
    onToggleMode,
    onTogglePanel,
    onToggleSettings,
    onVideoClick,
    onVideoTouchStart,
    onVolumeChange,
    orderedSources = [],
    panel,
    pickAudio,
    pickAuto,
    pickDub,
    pickQuality,
    pickServer,
    playbackRate,
    playerMode,
    playing,
    poke,
    posterUrl,
    prefs,
    previewBox,
    previewUrl,
    probingSubServer = null,
    qualities = [],
    resumeOffer,
    restartFromStart,
    retryLoad,
    rivoServer = "",
    rivoServers = [],
    safeDuration,
    screenRef,
    scrubDragging,
    scrubRef,
    season,
    seasonsAvailable = [],
    selectSubtitle,
    setAspectRatioIndex,
    setPanel,
    setSubtitleBg,
    setSubtitleSize,
    setUpNext,
    showSkipIntro,
    showSkipOutro,
    showStage,
    stageNote,
    stillWatching,
    subtitleBg,
    subtitleError,
    subtitleLanguages = [],
    subtitleSize,
    switchFrame,
    toggleAutoplay,
    toggleMute,
    togglePlay,
    upNext,
    upNextMs,
    videoRef,
    volume,
    watchedEpisodes,
    zxcServer = "",
    zxcServers = [],
    activeDub,
  } = props;

  const [activeTab, setActiveTab] = useState(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState("root");
  const [pausePreview, setPausePreview] = useState(false);
  const [pausePreviewDelay, setPausePreviewDelay] = useState(5);
  const [pauseTick, setPauseTick] = useState(0);
  const [iconSize, setIconSize] = useState("md");
  const [subtitleColorOverride, setSubtitleColorOverride] = useState(null);
  const [popupDirection, setPopupDirection] = useState(0);
  const [centerAction, setCenterAction] = useState(null);
  const [rewindAction, setRewindAction] = useState(null);
  const [forwardAction, setForwardAction] = useState(null);
  const [nextDismissed, setNextDismissed] = useState(false);
  const actionSeq = useRef(0);
  const prevPopupRef = useRef("none");
  const timers = useRef({ center: null, rewind: null, forward: null });

  const clearTimers = useCallback(() => {
    for (const key of Object.keys(timers.current)) {
      if (timers.current[key]) window.clearTimeout(timers.current[key]);
      timers.current[key] = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  /* ── Data derived from the real player state ───────────────────────────── */

  /* `episodes` arrives as buildPlaybackEpisodes output
     ({ number, title, name, still, overview, runtimeMinutes }), so every read
     goes through one adapter rather than assuming TMDB's raw shape. */
  const normalizedEpisodes = useMemo(
    () =>
      (Array.isArray(episodes) ? episodes : []).map((e) => ({
        ...e,
        number: e.number ?? e.episodeNumber,
        title: e.title || e.name || "",
        thumbnailUrl: e.still || e.thumbnailUrl || null,
        description: e.overview || e.description || "",
        duration: e.duration || (e.runtimeMinutes ? `${e.runtimeMinutes}m` : ""),
      })),
    [episodes]
  );

  const currentEpisode = useMemo(
    () => normalizedEpisodes.find((e) => e.number === episode) || null,
    [normalizedEpisodes, episode]
  );

  const chapters = useMemo(() => {
    const parsed = chaptersFromCues(cueBoundaries);
    const still = currentEpisode?.thumbnailUrl || backdropUrl || "";
    return parsed.map((c) => ({ ...c, thumbnailUrl: still }));
  }, [cueBoundaries, currentEpisode, backdropUrl]);

  const currentChapter = useMemo(() => {
    if (!chapters.length) return null;
    for (let i = chapters.length - 1; i >= 0; i -= 1) {
      if (currentTime >= chapters[i].start) return chapters[i];
    }
    return chapters[0];
  }, [chapters, currentTime]);

  const nextEpisode = useMemo(() => {
    if (!upNext || nextDismissed) return null;
    const number = upNext.number ?? upNext.episodeNumber;
    return {
      id: number,
      label: `Up Next · E${number}`,
      title: upNext.title || upNext.name || `Episode ${number}`,
      thumbnailUrl: upNext.still || upNext.thumbnailUrl || backdropUrl,
    };
  }, [upNext, nextDismissed, backdropUrl]);

  const remainingSeconds = Math.max(0, Math.round((Number(safeDuration) || 0) - (Number(currentTime) || 0)));
  const upNextWindow = Math.max(1, Math.round((Number(upNextMs) || 0) / 1000));

  const isMuted = muted || autoMuted || volume === 0;
  const qualityLabel = currentHeight
    ? currentHeight >= 2160
      ? "4K"
      : `${currentHeight}p`
    : manualHeight
      ? `${manualHeight}p`
      : "";

  /* `displaySubtitle` is the title's synopsis in this app, not an episode
     label, so the series label is derived from the season/episode pair. */
  const isSeries =
    normalizedEpisodes.length > 0 || Number(season) > 1 || Number(episode) > 1;
  const metaLabel = isSeries ? `Season ${season} · Episode ${episode}` : "";

  const synopsis = currentEpisode?.description || "";
  const currentSeasonEpisodes = useMemo(() => {
    if (!normalizedEpisodes.length) return [];
    const same = normalizedEpisodes.filter(
      (e) => !e.seasonNumber || e.seasonNumber === season
    );
    return same.length ? same : normalizedEpisodes;
  }, [normalizedEpisodes, season]);

  /* The Info drawer can name the next episode during normal playback; the
     engine's `upNext` only exists once the episode has ended. */
  const nextInSeries = useMemo(() => {
    const idx = currentSeasonEpisodes.findIndex((e) => e.number === episode);
    const next = idx >= 0 ? currentSeasonEpisodes[idx + 1] : null;
    if (!next) return null;
    return {
      id: next.number,
      label: `Next · E${next.number}`,
      title: next.title || `Episode ${next.number}`,
      thumbnailUrl: next.thumbnailUrl || backdropUrl,
    };
  }, [currentSeasonEpisodes, episode, backdropUrl]);

  /* ── Subserver list for the Cloud menu ─────────────────────────────────── */

  const { subserverHeading, subservers, onPickSubserver } = useMemo(() => {
    const activeName =
      orderedSources.find((s) => s.key === activeSourceKey)?.label || "Server";

    if (activeSourceKey === "daoban-1" && daobanServers.length > 0) {
      const mirrors = Array.isArray(availability?.mirrors) ? availability.mirrors : [];
      const rows = [
        {
          key: "",
          label: "Auto",
          tag: "provider pick",
          available: null,
          probing: false,
          selected: daobanServer === "",
        },
        ...daobanServers.map((m) => {
          const found = mirrors.find((x) => x.id === m.id);
          return {
            key: m.id,
            label: m.name,
            tag: m.language ? m.language.toUpperCase() : "",
            available: found ? found.available : null,
            probing: probingSubServer === `daoban:${m.id}`,
            selected: daobanServer === m.id,
          };
        }),
      ];
      return {
        subserverHeading: `${activeName} · Mirrors`,
        subservers: rows,
        onPickSubserver: async (id) => {
          await onPickDaobanServer?.(id);
          setCloudOpen(false);
          poke?.();
        },
      };
    }

    if (activeSourceKey === "zxc-andromeda" && zxcServers.length > 0) {
      const rows = zxcServers.map((b) => ({
        key: b.server,
        label: b.name,
        tag: b.tag || "",
        available: availability?.zxc?.[b.server] ?? null,
        probing: probingSubServer === `zxc:${b.server}`,
        selected: zxcServer === b.server,
      }));
      return {
        subserverHeading: `${activeName} · Backends`,
        subservers: rows,
        onPickSubserver: async (srv) => {
          await onPickZxcServer?.(srv);
          setCloudOpen(false);
          poke?.();
        },
      };
    }

    if ((activeSourceKey === "rivo-1" || !activeSourceKey) && rivoServers.length > 0) {
      const rows = rivoServers.map((b) => ({
        key: b.server,
        label: b.name,
        tag: b.tag || "",
        available: availability?.rivoServers?.[b.server] ?? null,
        probing: probingSubServer === `rivo:${b.server}`,
        selected: rivoServer === b.server,
      }));
      return {
        subserverHeading: `${activeName} · Backends`,
        subservers: rows,
        onPickSubserver: async (srv) => {
          await onPickRivoServer?.(srv);
          setCloudOpen(false);
          poke?.();
        },
      };
    }

    return { subserverHeading: "", subservers: [], onPickSubserver: null };
  }, [
    orderedSources,
    activeSourceKey,
    daobanServers,
    daobanServer,
    zxcServers,
    zxcServer,
    rivoServers,
    rivoServer,
    availability,
    probingSubServer,
    onPickDaobanServer,
    onPickZxcServer,
    onPickRivoServer,
    poke,
  ]);

  /* ── Popup surface derived from the engine's panel state ────────────────── */

  const activePopup =
    panel === "subs" || panel === "captions"
      ? "subtitles"
      : panel === "audio"
        ? "audio"
        : panel
          ? "settings"
          : "none";

  useEffect(() => {
    const prev = prevPopupRef.current;
    if (prev !== activePopup) {
      if (prev !== "none" && activePopup !== "none") {
        setPopupDirection(POPUP_ORDER[activePopup] >= POPUP_ORDER[prev] ? 1 : -1);
      } else {
        setPopupDirection(0);
      }
      prevPopupRef.current = activePopup;
    }
    if (panel === "video") setSettingsPage("quality");
    else if (panel === "servers") setSettingsPage("source");
    else if (panel === "playback") setSettingsPage("playback");
    else if (panel === "appearance") setSettingsPage("appearance");
    else if (panel === "settings") setSettingsPage("root");
  }, [panel, activePopup]);

  /* ── Chrome helpers ─────────────────────────────────────────────────────── */

  /* Pointer activity reveals chrome and defers the idle pause preview. It must
     NOT dismiss an already-open preview (the pointer moves over it), and it must
     not schedule a state update on every mouse move while playing. */
  const reveal = useCallback(() => {
    poke?.();
    if (!playing && !pausePreview) setPauseTick((t) => t + 1);
  }, [poke, playing, pausePreview]);

  const closeTransient = useCallback(() => {
    setActiveTab(null);
    setCloudOpen(false);
    setPauseTick((t) => t + 1);
    if (panel) setPanel?.(null);
  }, [panel, setPanel]);

  const triggerCenter = useCallback((type) => {
    actionSeq.current += 1;
    setRewindAction(null);
    setForwardAction(null);
    setCenterAction({ id: actionSeq.current, type });
    if (timers.current.center) window.clearTimeout(timers.current.center);
    timers.current.center = window.setTimeout(() => setCenterAction(null), 820);
  }, []);

  const triggerDirection = useCallback((dir) => {
    actionSeq.current += 1;
    setCenterAction(null);
    if (dir === "rewind") {
      setForwardAction(null);
      setRewindAction((prev) => ({
        id: actionSeq.current,
        type: "rewind",
        amountSeconds: (prev?.amountSeconds ?? 0) + 10,
      }));
      if (timers.current.rewind) window.clearTimeout(timers.current.rewind);
      timers.current.rewind = window.setTimeout(() => setRewindAction(null), 950);
    } else {
      setRewindAction(null);
      setForwardAction((prev) => ({
        id: actionSeq.current,
        type: "forward",
        amountSeconds: (prev?.amountSeconds ?? 0) + 10,
      }));
      if (timers.current.forward) window.clearTimeout(timers.current.forward);
      timers.current.forward = window.setTimeout(() => setForwardAction(null), 950);
    }
  }, []);

  const handleTogglePlay = useCallback(() => {
    setPausePreview(false);
    setPauseTick((t) => t + 1);
    triggerCenter(playing ? "pause" : "play");
    togglePlay?.();
  }, [playing, togglePlay, triggerCenter]);

  const handleRewind = useCallback(() => {
    setPausePreview(false);
    triggerDirection("rewind");
    onBack10?.();
  }, [onBack10, triggerDirection]);

  const handleForward = useCallback(() => {
    setPausePreview(false);
    triggerDirection("forward");
    onForward10?.();
  }, [onForward10, triggerDirection]);

  const handleBack = useCallback(() => {
    if (pausePreview) {
      setPausePreview(false);
      return;
    }
    if (cloudOpen) {
      setCloudOpen(false);
      return;
    }
    if (libraryOpen) {
      setLibraryOpen(false);
      return;
    }
    if (panel) {
      setPanel?.(null);
      return;
    }
    if (activeTab) {
      setActiveTab(null);
      return;
    }
    onExitPlayer?.();
  }, [pausePreview, cloudOpen, libraryOpen, panel, activeTab, setPanel, onExitPlayer]);

  const handleTogglePopup = useCallback(
    (kind) => {
      setPausePreview(false);
      setPauseTick((t) => t + 1);
      setCloudOpen(false);
      setActiveTab(null);
      if (kind === "subtitles") {
        if (activePopup === "subtitles") setPanel?.(null);
        else onTogglePanel?.("subs");
      } else if (kind === "audio") {
        if (activePopup === "audio") setPanel?.(null);
        else onTogglePanel?.("audio");
      } else if (activePopup === "settings") {
        setPanel?.(null);
      } else {
        onToggleSettings?.();
      }
    },
    [activePopup, onTogglePanel, onToggleSettings, setPanel]
  );

  const handleSelectTab = useCallback(
    (tab) => {
      setPausePreview(false);
      setPauseTick((t) => t + 1);
      setCloudOpen(false);
      if (panel) setPanel?.(null);
      setActiveTab((prev) => (prev === tab ? null : tab));
    },
    [panel, setPanel]
  );

  const isInitialStage = Boolean((showStage || !everPlayed) && playerMode !== "embed");

  /* Auto pause-preview after the viewer leaves a paused title alone. */
  useEffect(() => {
    if (
      pausePreviewDelay <= 0 ||
      playing ||
      panel ||
      libraryOpen ||
      activeTab ||
      pausePreview ||
      cloudOpen ||
      isInitialStage ||
      resumeOffer ||
      fatal ||
      stillWatching ||
      scrubDragging ||
      playerMode === "embed"
    ) {
      return undefined;
    }
    const timer = window.setTimeout(() => setPausePreview(true), pausePreviewDelay * 1000);
    return () => window.clearTimeout(timer);
  }, [
    pausePreviewDelay,
    playing,
    panel,
    libraryOpen,
    activeTab,
    pausePreview,
    cloudOpen,
    isInitialStage,
    resumeOffer,
    fatal,
    stillWatching,
    scrubDragging,
    playerMode,
    pauseTick,
  ]);

  useEffect(() => {
    if (playerMode === "embed") setPausePreview(false);
  }, [playerMode]);

  useEffect(() => {
    setNextDismissed(false);
  }, [episode]);

  /* ── Buffered fraction from the element's ranges ────────────────────────── */

  let bufferedRatio = 0;
  const dur = Number(safeDuration) || 0;
  if (dur > 0 && Array.isArray(bufferedRanges)) {
    const t = Number(currentTime) || 0;
    for (const [start, end] of bufferedRanges) {
      if (start <= t && t <= end) {
        bufferedRatio = Math.min(1, end / dur);
        break;
      }
    }
  }

  /* ── Popup content models ───────────────────────────────────────────────── */

  const sourceRows = useMemo(
    () =>
      (orderedSources || []).map((s) => ({
        key: s.key,
        label: s.label || s.name || s.key,
        tag: s.tag || "",
      })),
    [orderedSources]
  );

  const qualityRows = useMemo(
    () =>
      (qualities || []).map((q) => ({
        uri: q.uri,
        height: q.height,
        label: q.label || (q.height >= 2160 ? "4K" : `${q.height}p`),
        external: q.external,
        selectedHeight: currentHeight || manualHeight,
      })),
    [qualities, currentHeight, manualHeight]
  );

  const aspectOptions = useMemo(
    () => [
      { index: 0, short: "Fit", name: "Fit to Screen" },
      { index: 1, short: "Fill", name: "Fill Screen" },
      { index: 2, short: "Zoom", name: "Zoom 125%" },
      { index: 3, short: "21:9", name: "Cinema 21:9" },
      { index: 4, short: "16:10", name: "16:10" },
      { index: 5, short: "Stretch", name: "Stretch" },
    ],
    []
  );

  const speedOptions = useMemo(
    () => [0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => ({ value: r, label: `${r}×` })),
    []
  );

  const audioRows = useMemo(() => {
    if (Array.isArray(dubTracks) && dubTracks.length > 0) {
      const rows = [
        {
          key: "dub-0",
          title: audioTrackList[0]?.label || "Original",
          sub: "Source track",
          selected: activeDub === 0,
          dubIndex: 0,
        },
      ];
      audioTrackList.slice(1).forEach((t) => {
        const index = (t.sourceIndex ?? 0) + 1;
        rows.push({
          key: `dub-${index}`,
          title: t.label,
          sub: deadDubs?.has?.(index) ? "Not available" : "",
          selected: activeDub === index,
          disabled: Boolean(deadDubs?.has?.(index)),
          dubIndex: index,
        });
      });
      return rows;
    }
    return (audioTracks || []).map((a) => ({
      key: `track-${a.index}`,
      title: a.name || a.lang || `Track ${a.index + 1}`,
      sub: a.lang && a.name && a.lang !== a.name ? a.lang : "",
      selected: a.index === audioIndex,
      trackIndex: a.index,
    }));
  }, [dubTracks, audioTrackList, audioTracks, activeDub, deadDubs, audioIndex]);

  const handlePickSource = useCallback(
    (key) => {
      pickServer?.(key);
      setCloudOpen(false);
      setPanel?.(null);
      poke?.();
    },
    [pickServer, setPanel, poke]
  );

  const handlePickQuality = useCallback(
    (q) => {
      pickQuality?.(q.uri, q.height, { external: q.external });
      poke?.();
    },
    [pickQuality, poke]
  );

  const handlePickTrack = useCallback(
    (track) => {
      if (track.dubIndex !== undefined) pickDub?.(track.dubIndex);
      else if (track.trackIndex !== undefined) pickAudio?.(track.trackIndex);
      poke?.();
    },
    [pickDub, pickAudio, poke]
  );

  const handleSelectNext = useCallback(
    (id) => {
      if (typeof id === "number") chooseEpisode?.(id);
      setActiveTab(null);
    },
    [chooseEpisode]
  );

  const handleSeekChapter = useCallback(
    (seconds) => {
      onSeekTo?.(seconds);
      setActiveTab(null);
      poke?.();
    },
    [onSeekTo, poke]
  );

  const handleSelectEpisode = useCallback(
    (number) => {
      chooseEpisode?.(number);
      setLibraryOpen(false);
      poke?.();
    },
    [chooseEpisode, poke]
  );

  const handlePickSpeed = useCallback(
    (rate) => {
      onPickPlaybackRate?.(rate);
    },
    [onPickPlaybackRate]
  );

  const handlePickAspect = useCallback(
    (index) => {
      setAspectRatioIndex?.(index);
      poke?.();
    },
    [setAspectRatioIndex, poke]
  );

  /* ── Stage click: 3-zone cinema stage like the design ───────────────────── */

  const handleStageClick = useCallback(
    (e) => {
      if (
        e.target.closest?.("[data-player-control-surface]") ||
        e.target.closest?.('[role$="dialog"]')
      ) {
        return;
      }
      if (panel || libraryOpen || cloudOpen || activeTab) {
        closeTransient();
        return;
      }
      if (e.detail > 1) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const ratioX = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
      if (ratioX < 0.28) {
        onRewindSkip?.();
        triggerDirection("rewind");
      } else if (ratioX > 0.72) {
        onForwardSkip?.();
        triggerDirection("forward");
      } else {
        handleTogglePlay();
      }
    },
    [
      panel,
      libraryOpen,
      cloudOpen,
      activeTab,
      closeTransient,
      onRewindSkip,
      onForwardSkip,
      triggerDirection,
      handleTogglePlay,
    ]
  );

  if (playerMode === "atlantic") {
    return null;
  }

  const hideChrome = pausePreview || !controlsVisible || isInitialStage;
  const hideTopBar = pausePreview || (!controlsVisible && !isInitialStage);
  const showUpNext =
    !pausePreview &&
    !libraryOpen &&
    !isInitialStage &&
    activePopup === "none" &&
    activeTab === null &&
    nextEpisode &&
    remainingSeconds > 0 &&
    remainingSeconds <= upNextWindow;
  const activeSubtitleColor = subtitleColorOverride || subtitleColorName(prefs?.subtitleColor);

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={screenRef}
        onPointerMove={reveal}
        onPointerEnter={reveal}
        onFocusCapture={reveal}
        onWheel={(e) => {
          if (panel) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.05 : -0.05;
          onVolumeChange?.(Math.min(1, Math.max(0, volume + delta)));
        }}
        className={[
          "player",
          "np-root",
          "np-apple",
          !playing ? "paused" : "",
          hideChrome && playing && !pausePreview ? "idle" : "",
          panel ? "menu" : "",
          isMuted ? "is-muted" : "",
          isFullscreen ? "is-fs" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <PlayerSvgSprite />

        {/* Video stage */}
        <div className="stage">
          {ambientEnabled && playerMode !== "embed" ? (
            <>
              {ambientSamplingBlocked && backdropUrl ? (
                <div
                  className="np-ambient-fallback"
                  style={{ backgroundImage: `url("${backdropUrl}")` }}
                  aria-hidden="true"
                />
              ) : null}
              <canvas
                ref={ambientOuterCanvasRef}
                className="np-ambient-canvas np-ambient-canvas--outer"
                aria-hidden="true"
              />
              <canvas
                ref={ambientCanvasRef}
                className="np-ambient-canvas np-ambient-canvas--inner"
                aria-hidden="true"
              />
            </>
          ) : null}

          <video
            ref={videoRef}
            playsInline
            onClick={onVideoClick}
            onTouchStart={onVideoTouchStart}
            onTouchMove={handleGestureMove}
            onTouchEnd={handleVideoTouchEnd}
            onTouchCancel={handleHoldEnd}
            style={{
              display: playerMode === "embed" ? "none" : "block",
              ...aspectVideoStyle(aspectRatioIndex),
            }}
          />

          {playerMode === "embed" ? (
            embedUrl ? (
              <iframe
                ref={embedRef}
                src={embedUrl}
                title="CineSrc embed player"
                allow="autoplay *; fullscreen *; picture-in-picture *; encrypted-media *"
                allowFullScreen
                referrerPolicy="origin"
              />
            ) : (
              <div className="np-embed-empty">This title has no playable embed.</div>
            )
          ) : null}
        </div>

        {/* Cold open art */}
        <AnimatePresence>
          {isInitialStage && !switchFrame ? (
            <motion.div
              key="cold-open"
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: LIQUID_EASE }}
              className="ap-cold-open"
            >
              {backdropUrl ? (
                <img
                  src={backdropUrl}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-35 blur-md"
                  aria-hidden="true"
                />
              ) : null}
              <div className="ap-cold-open-inner">
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={displayTitle}
                    className="h-40 object-contain drop-shadow-2xl"
                  />
                ) : (
                  <h2 className="font-display text-headline-lg text-dark-on-surface">
                    {displayTitle}
                  </h2>
                )}
                <div className="np-apple-loader" aria-hidden="true" />
                {stageNote ? (
                  <p className="font-label text-label-sm text-dark-on-surface-variant">
                    {stageNote}
                  </p>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Buffering ring */}
        <AnimatePresence>
          {!isInitialStage && (buffering || switchFrame) && playerMode !== "embed" ? (
            <motion.div
              key="buffer-ring"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
            >
              <div className="np-apple-loader" aria-hidden="true" />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Overlay */}
        <div
          className="apple-ui"
          onClick={handleStageClick}
          onTouchStart={(e) => {
            if (e.target.closest?.("[data-player-control-surface]")) return;
            if (e.target.closest?.('[role$="dialog"]')) return;
            if (panel) return;
            onVideoTouchStart?.(e);
          }}
          onTouchMove={(e) => {
            if (e.target.closest?.("[data-player-control-surface]")) return;
            if (e.target.closest?.('[role$="dialog"]')) return;
            if (panel) return;
            handleGestureMove?.(e);
          }}
          onTouchEnd={(e) => {
            if (e.target.closest?.("[data-player-control-surface]")) return;
            if (e.target.closest?.('[role$="dialog"]')) return;
            if (panel) {
              closeTransient();
              if (e.cancelable) e.preventDefault();
              return;
            }
            handleVideoTouchEnd?.(e);
          }}
          onTouchCancel={handleHoldEnd}
          onDoubleClick={(e) => {
            if (e.target.closest?.("[data-player-control-surface]")) return;
            if (e.target.closest?.('[role$="dialog"]')) return;
            if (panel || libraryOpen) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratioX = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
            if (ratioX < 1 / 3) onRewindSkip?.();
            else if (ratioX > 2 / 3) onForwardSkip?.();
            else goFullscreen?.();
          }}
        >
          <div
            className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest/95 via-dark-surface-container-lowest/15 to-transparent pointer-events-none transition-opacity duration-500"
            style={{ opacity: hideChrome ? 0.3 : 1 }}
            aria-hidden="true"
          />

          <motion.div
            animate={{ opacity: hideTopBar ? 0 : 1, y: hideTopBar ? -16 : 0 }}
            transition={{ y: LIQUID_SPRING, opacity: { duration: 0.36, ease: LIQUID_EASE } }}
            className={`pointer-events-none ${hideTopBar ? "[&_*]:pointer-events-none" : ""}`}
          >
            <TopBar
              title={displayTitle}
              subtitle={metaLabel}
              showTopTitle={playerMode === "embed"}
              cloudMenuOpen={cloudOpen}
              onToggleCloudMenu={() => {
                setCloudOpen((v) => {
                  const next = !v;
                  if (next) onRequestAvailability?.();
                  return next;
                });
              }}
              servers={sourceRows}
              activeServerKey={activeSourceKey}
              onPickServer={handlePickSource}
              subservers={subservers}
              subserverHeading={subserverHeading}
              onPickSubserver={onPickSubserver}
              onBack={handleBack}
              cloudBusy={Boolean(buffering)}
              playerMode={playerMode}
              onToggleMode={
                typeof onToggleMode === "function"
                  ? () => onToggleMode(playerMode === "embed" ? "streamly" : "embed")
                  : undefined
              }
            />
          </motion.div>

          <AnimatePresence>
            {!pausePreview && !libraryOpen && !isInitialStage ? (
              <CenterActionOverlay
                key="center-hud"
                centerAction={centerAction}
                rewindAction={rewindAction}
                forwardAction={forwardAction}
                onTogglePlay={handleTogglePlay}
                onRewind10={handleRewind}
                onForward10={handleForward}
              />
            ) : null}
          </AnimatePresence>

          {/* Keyboard volume HUD */}
          <AnimatePresence>
            {hud?.kind === "volume" && !pausePreview && !libraryOpen ? (
              <motion.div
                key="apple-volume-hud"
                initial={{ opacity: 0, y: -16, scale: 0.9, filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -12, scale: 0.92, filter: "blur(8px)" }}
                transition={{
                  ...LIQUID_SPRING,
                  opacity: { duration: 0.24, ease: LIQUID_EASE },
                }}
                className="liquid-glass ap-volume-hud"
              >
                <span className="font-mono text-mono-time text-dark-on-surface tabular-nums">
                  {isMuted ? "Muted" : `${Math.round((Number(volume) || 0) * 100)}%`}
                </span>
                <div className="relative w-28 h-1.5 rounded-full bg-dark-surface-bright/80 overflow-hidden">
                  <motion.div
                    animate={{ width: `${isMuted ? 0 : Math.round((Number(volume) || 0) * 100)}%` }}
                    transition={LIQUID_SPRING}
                    className="absolute inset-y-0 left-0 rounded-full bg-dark-on-surface"
                  />
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Up next */}
          <AnimatePresence>
            {showUpNext ? (
              <motion.div
                key="up-next-anchor"
                className="ap-upnext-anchor"
                animate={{ bottom: hideChrome ? 32 : 186 }}
                transition={FLUID_MORPH_SPRING}
              >
                <UpNextCard
                  nextEpisode={nextEpisode}
                  remainingSeconds={remainingSeconds}
                  totalCountdownSeconds={upNextWindow}
                  onWatchNow={() => {
                    handleSelectNext(nextEpisode.id);
                    setUpNext?.(null);
                    setNextDismissed(true);
                  }}
                  onDismiss={() => {
                    setUpNext?.(null);
                    setNextDismissed(true);
                  }}
                />
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Bottom stack: subtitles + skip intro stay visible while transport fades out */}
          {playerMode !== "embed" ? (
            <div className="ap-bottom-stack">
              <motion.div
                animate={{
                  opacity: pausePreview || libraryOpen || isInitialStage ? 0 : 1,
                  y: hideChrome && !pausePreview ? 156 : 0,
                }}
                transition={{ y: LIQUID_SPRING, opacity: { duration: 0.32, ease: LIQUID_EASE } }}
                className="pointer-events-none"
              >
                <SubtitleBanner
                  text={activeSubtitle}
                  size={SIZE_TO_NAME[Number(subtitleSize) || 0] || "md"}
                  color={activeSubtitleColor}
                  background={BG_TO_NAME[Number(subtitleBg) || 0] || "glass"}
                  showSkipIntro={showSkipIntro && !isInitialStage}
                  showSkipOutro={showSkipOutro && !showSkipIntro && !isInitialStage}
                  hasPopupOpen={activePopup !== "none"}
                  onSkipIntro={doSkipIntro}
                  onSkipOutro={doSkipOutro}
                  focusedId=""
                  onFocusId={() => {}}
                />
              </motion.div>

              <motion.div
                animate={{ opacity: hideChrome ? 0 : 1, y: hideChrome ? 24 : 0 }}
                transition={{ y: LIQUID_SPRING, opacity: { duration: 0.38, ease: LIQUID_EASE } }}
                className={`ap-transport-wrap ${hideChrome ? "[&_*]:pointer-events-none" : ""}`}
              >
                <TransportBar
                  title={displayTitle}
                  metaLabel={metaLabel}
                  currentSeconds={currentTime}
                  duration={safeDuration}
                  bufferedRatio={bufferedRatio}
                  isPlaying={playing}
                  volume={volume}
                  isMuted={isMuted}
                  activeTab={activeTab}
                  activePopup={activePopup}
                  iconSize={iconSize}
                  chapters={chapters}
                  previewUrl={previewUrl}
                  previewBox={previewBox}
                  hoverRatio={hoverRatio}
                  scrubDragging={scrubDragging}
                  scrubRef={scrubRef}
                  onScrubDown={onScrubDown}
                  onScrubMove={onScrubMove}
                  onScrubUp={onScrubUp}
                  onScrubCancel={onScrubCancel}
                  onScrubLeave={onScrubLeave}
                  onScrubKeyDown={onScrubKeyDown}
                  onChangeVolume={(v) => {
                    onVolumeChange?.(Math.min(1, Math.max(0, v / 100)));
                    poke?.();
                  }}
                  onToggleMute={() => {
                    toggleMute?.();
                    poke?.();
                  }}
                  onTogglePlay={handleTogglePlay}
                  onRewind10={handleRewind}
                  onForward10={handleForward}
                  onSelectTab={handleSelectTab}
                  onTogglePopup={handleTogglePopup}
                  showEpisodesButton={isSeries}
                  popupSlot={
                    <AnimatePresence mode="popLayout" custom={popupDirection}>
                      {activePopup === "settings" ? (
                        <SettingsPopup
                          key="apple-settings"
                          direction={popupDirection}
                          page={settingsPage}
                          onNavigate={setSettingsPage}
                          qualityValue={
                            autoLevel !== false
                              ? currentHeight
                                ? `Auto · ${currentHeight}p`
                                : "Auto"
                              : qualityLabel || "Manual"
                          }
                          qualityOptions={qualityRows}
                          autoLevel={autoLevel}
                          onPickQuality={handlePickQuality}
                          onPickAuto={pickAuto}
                          sources={sourceRows}
                          activeSourceKey={activeSourceKey}
                          onPickSource={handlePickSource}
                          playbackRate={playbackRate}
                          speedOptions={speedOptions}
                          onPickPlaybackRate={handlePickSpeed}
                          aspectRatioIndex={aspectRatioIndex}
                          aspectOptions={aspectOptions}
                          onPickAspect={handlePickAspect}
                          pausePreviewDelay={pausePreviewDelay}
                          onChangePausePreviewDelay={setPausePreviewDelay}
                          autoplay={autoplayEnabled}
                          onToggleAutoplay={toggleAutoplay}
                          subtitleSize={Number(subtitleSize) || 0}
                          subtitleLabel={currentSubtitle?.language || "Off"}
                          audioLabel={currentAudioLabel || "Tracks"}
                          sizeOptions={SIZE_OPTIONS}
                          onChangeSubtitleSize={setSubtitleSize}
                          subtitleBg={Number(subtitleBg) || 0}
                          bgOptions={BG_OPTIONS}
                          onChangeSubtitleBg={setSubtitleBg}
                          ambientEnabled={Boolean(ambientEnabled)}
                          onToggleAmbient={onToggleAmbient}
                          iconSize={iconSize}
                          onChangeIconSize={setIconSize}
                          playerMode={playerMode}
                          onToggleMode={
                            typeof onToggleMode === "function"
                              ? () => onToggleMode(playerMode === "embed" ? "streamly" : "embed")
                              : undefined
                          }
                          onOpenSubtitles={() => handleTogglePopup("subtitles")}
                          onOpenAudio={() => handleTogglePopup("audio")}
                        />
                      ) : null}

                      {activePopup === "audio" ? (
                        <AudioPopup
                          key="apple-audio"
                          direction={popupDirection}
                          rows={audioRows}
                          onPick={handlePickTrack}
                        />
                      ) : null}

                      {activePopup === "subtitles" ? (
                        <SubtitlesPopup
                          key="apple-subs"
                          direction={popupDirection}
                          tracks={subtitleLanguages}
                          currentLanguage={currentSubtitle?.language || ""}
                          fetching={isFetchingSubtitles}
                          error={subtitleError || ""}
                          sizeIndex={Number(subtitleSize) || 0}
                          sizeOptions={SIZE_OPTIONS}
                          onChangeSize={setSubtitleSize}
                          colorName={activeSubtitleColor}
                          onChangeColor={setSubtitleColorOverride}
                          bgIndex={Number(subtitleBg) || 0}
                          bgOptions={BG_OPTIONS}
                          onChangeBg={setSubtitleBg}
                          onSelectTrack={(track) => selectSubtitle?.(track)}
                          onTurnOff={() => selectSubtitle?.(null)}
                        />
                      ) : null}
                    </AnimatePresence>
                  }
                  focusedId=""
                  onFocusId={() => {}}
                  onOpenLibrary={() => {
                    setLibraryOpen(true);
                    setActiveTab(null);
                    setPanel?.(null);
                  }}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={goFullscreen}
                />

                <AnimatePresence>
                  {activePopup === "none" && activeTab ? (
                    <ContentDrawer
                      key="apple-drawer"
                      synopsis={synopsis}
                      nextEpisode={nextInSeries}
                      activeTab={activeTab}
                      currentSeconds={currentTime}
                      duration={safeDuration}
                      chapters={chapters}
                      onRestart={() => {
                        restartFromStart?.();
                        setActiveTab(null);
                      }}
                      onSelectNextEpisode={handleSelectNext}
                      onSeekChapter={handleSeekChapter}
                    />
                  ) : null}
                </AnimatePresence>
              </motion.div>
            </div>
          ) : null}

          {/* Episode library */}
          <AnimatePresence>
            {libraryOpen ? (
              <EpisodeLibraryOverlay
                key="apple-library"
                seasons={seasonsAvailable}
                season={season}
                onSelectSeason={(s) => onSelectSeason?.(s)}
                episodes={currentSeasonEpisodes}
                currentEpisodeNumber={episode}
                watchedEpisodes={watchedEpisodes}
                onSelectEpisode={handleSelectEpisode}
                onClose={() => setLibraryOpen(false)}
              />
            ) : null}
          </AnimatePresence>

          {/* Pause preview */}
          <AnimatePresence>
            {pausePreview && !libraryOpen ? (
              <PausePreviewOverlay
                key="apple-pause-preview"
                title={displayTitle}
                metaLabel={metaLabel}
                synopsis={synopsis}
                imageUrl={currentChapter?.thumbnailUrl || backdropUrl}
                chapterTitle={currentChapter?.title || "Episode"}
                currentSeconds={currentTime}
                duration={safeDuration}
                qualityLabel={qualityLabel}
                audioLabel={currentAudioLabel}
                onResume={() => {
                  setPausePreview(false);
                  handleTogglePlay();
                }}
                onDismissToControls={() => {
                  setPausePreview(false);
                  setPauseTick((t) => t + 1);
                }}
              />
            ) : null}
          </AnimatePresence>

          {/* Resume card */}
          <AnimatePresence>
            {resumeOffer && !pausePreview && !libraryOpen ? (
              <ResumeCard
                key="resume-card"
                offer={resumeOffer}
                fmtTime={fmtTime}
                onResume={onResumeOffer}
                onRestart={restartFromStart}
              />
            ) : null}
          </AnimatePresence>

          {/* Still watching */}
          {stillWatching ? (
            <StillWatching onContinue={onStillWatchingContinue} onExit={onStillWatchingExit} />
          ) : null}

          {/* Fatal */}
          {fatal && !panel ? (
            <FatalBanner message={fatal} onRetry={retryLoad} onBack={onExitPlayer} />
          ) : null}
        </div>
      </div>
    </MotionConfig>
  );
}
