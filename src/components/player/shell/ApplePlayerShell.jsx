// Apple-TV player surface — view layer for the native player shell.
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
  ShortcutsModal,
  SubtitleBanner,
  TopBar,
  TransportBar,
  UpNextCard,
} from "../apple";
import { AudioPopup, SettingsPopup, SubtitlesPopup } from "../apple/PlayerPopups";
import { FLUID_MORPH_SPRING, LIQUID_EASE, LIQUID_SPRING } from "../apple/motion";
import FatalBanner from "../chrome/FatalBanner";
import ResumeCard from "../chrome/ResumeCard";
import StillWatching from "../../../components/StillWatching";
import { aspectVideoStyle } from "../../../constants/playerUi";
import {
  AUTO_SOURCE,
  DEFAULT_SOURCE_KEY,
  sourceByKey,
  sourceByServer,
} from "../../../constants/sources";
import { logWarn } from "../../../utils/debugLogger";
import { formatAirsDate, isEpAired } from "../../../utils/titleDetails";
import { fmtTime } from "../nativePlayerHelpers";
import { isSyntheticTouchClick } from "../nativePlayerGestures";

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
const SIZE_TO_NAME = ["sm", "md", "lg", "xl"];
/* Vertical pixel shift for the subtitle layer: 0 = low, 1 = standard, 2 = high.
   A negative shift sits closer to the bottom edge (the default standard line
   was too high above the transport). */
const SUB_POS_SHIFT = [-30, 0, 44];
const SUB_POS_OPTIONS = [
  { value: 0, label: "Low" },
  { value: 1, label: "Mid" },
  { value: 2, label: "High" },
];
const BG_TO_NAME = ["none", "glass", "solid", "outline"];
const EMBED_LOAD_TIMEOUT_MS = 20_000;
const SUB_COLOR_STORAGE_KEY = "streamly_player_v4_cc";

function chaptersFromCues(cueBoundaries, { duration = 0, isSeries = false } = {}) {
  if (Array.isArray(cueBoundaries)) {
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

  // Only build boundary chapters for series when real intro/credits markers exist;
  // movies without explicit chapter cues never show an empty or fabricated Chapters tab.
  if (!isSeries || !cueBoundaries || typeof cueBoundaries !== "object") return [];
  const dur = Number(duration) || 0;
  const introEnd = Number(cueBoundaries.introEndSeconds) || 0;
  const creditsStart = Number(cueBoundaries.creditsStartSeconds) || 0;
  if (introEnd <= 0 && creditsStart <= 0) return [];

  const out = [];
  let bodyStart = 0;
  if (introEnd > 0 && (dur <= 0 || introEnd < dur)) {
    const introStart = Math.max(0, Number(cueBoundaries.introStartSeconds) || 0);
    if (introStart > 0) {
      out.push({ start: 0, end: introStart, title: "Cold Open" });
    }
    out.push({ start: introStart, end: introEnd, title: "Opening Credits" });
    bodyStart = introEnd;
  }
  const bodyEnd =
    creditsStart > bodyStart && (dur <= 0 || creditsStart < dur) ? creditsStart : dur;
  if (bodyEnd > bodyStart) {
    out.push({ start: bodyStart, end: bodyEnd, title: "Episode" });
  }
  if (creditsStart > bodyStart && (dur <= 0 || creditsStart < dur)) {
    const creditsEnd = Math.max(creditsStart + 1, Number(cueBoundaries.creditsEndSeconds) || dur);
    out.push({ start: creditsStart, end: creditsEnd, title: "Credits" });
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

function readStoredSubtitleColor() {
  try {
    const val = window.localStorage.getItem(SUB_COLOR_STORAGE_KEY);
    return val ? subtitleColorName(val) : null;
  } catch {
    return null;
  }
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
    deadDubs,
    desktopHoldRelease,
    dismissStillWatching,
    displaySubtitle = "",
    displayTitle,
    doSkipIntro,
    doSkipOutro,
    dropdownSwitch = false,
    dubTracks = [],
    embedRef,
    embedUrl,
    ended = false,
    episode,
    episodes = [],
    everPlayed,
    fatal,
    goEpNext,
    goEpPrev,
    goFullscreen,
    handleGestureMove,
    handleHoldEnd,
    handleVideoTouchEnd,
    hold2x = false,
    hoverRatio,
    hud,
    hudSeq = 0,
    isFetchingSubtitles,
    isFullscreen,
    manualHeight,
    mediaType,
    muted,
    nextDisabled = true,
    onBack10,
    onExitPlayer,
    onForward10,
    onForwardHoldStart,
    onPickPlaybackRate,
    onPickRivoServer,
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
    overview = "",
    panel,
    panelBackRef,
    pickAudio,
    pickAuto,
    pickDub,
    pickQuality,
    pickServer,
    pickSourceQuality,
    pipActive = false,
    pipSupported = false,
    playbackRate,
    playerMode,
    playing,
    poke,
    posterUrl,
    prefs,
    prevDisabled = true,
    previewBox,
    previewUrl,
    probingSubServer = null,
    qualities = [],
    qualityNote = "",
    requestedServer,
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
    setVolHover,
    showEpisodeNav = false,
    showSkipIntro,
    showSkipOutro,
    showStage,
    skipSeconds = 10,
    sourceHeight = null,
    sourceVariants = [],
    spinner = false,
    stageNote,
    stillWatching,
    subtitleBg,
    subtitleEnabled = true,
    subtitleError,
    subtitleLanguages = [],
    subtitleSize,
    subtitlePos,
    setSubtitlePos,
    volumeBoost = 1,
    onChangeVolumeBoost,
    switchFrame,
    toggleAutoplay,
    toggleMute,
    togglePip,
    togglePlay,
    upNext,
    upNextMs,
    videoRef,
    volume,
    watchedEpisodes,
    activeDub,
  } = props;

  const [activeTab, setActiveTab] = useState(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState("root");
  const [pausePreview, setPausePreview] = useState(false);
  const [pausePreviewDelay, setPausePreviewDelay] = useState(5);
  const [pauseTick, setPauseTick] = useState(0);
  const [iconSize, setIconSize] = useState("md");
  const [subtitleColorOverride, setSubtitleColorOverride] = useState(readStoredSubtitleColor);
  const [popupDirection, setPopupDirection] = useState(0);
  const [centerAction, setCenterAction] = useState(null);
  const [rewindAction, setRewindAction] = useState(null);
  const [forwardAction, setForwardAction] = useState(null);
  const episodeKey = `${season ?? ""}:${episode ?? ""}`;
  const [dismissedEpisodeKey, setDismissedEpisodeKey] = useState(null);
  const [endedTick, setEndedTick] = useState({ epKey: null, sec: 0 });
  const nextDismissed = dismissedEpisodeKey === episodeKey;
  const endedElapsedSec = endedTick.epKey === episodeKey ? endedTick.sec : 0;
  const [embedNonce, setEmbedNonce] = useState(0);
  const [embedLoadedKey, setEmbedLoadedKey] = useState("");
  const [embedTimedOutKey, setEmbedTimedOutKey] = useState("");
  const [hoveringControls, setHoveringControls] = useState(false);

  const actionSeq = useRef(0);
  const prevPopupRef = useRef("none");
  const lastHudSeqRef = useRef(hudSeq);
  const prevPlayingRef = useRef(playing);
  const prevEverPlayedRef = useRef(everPlayed);
  const suppressNextTransitionHudRef = useRef(false);
  /* A touch tap ALSO ends in a synthesised click/dblclick. The touch handlers
     own mobile gestures (double tap = seek/toggle), so the mouse handlers must
     ignore that synthetic pair — otherwise one centre double tap paused via
     touch AND toggled via click (net: nothing), went fullscreen via dblclick,
     and a side double tap seeked three times. */
  const lastTouchAtRef = useRef(0);
  const timers = useRef({
    center: null,
    rewind: null,
    forward: null,
    sideClick: null,
  });

  const skipStep = Math.max(1, Number(skipSeconds) || 10);

  const clearTimers = useCallback(() => {
    for (const key of Object.keys(timers.current)) {
      if (timers.current[key]) window.clearTimeout(timers.current[key]);
      timers.current[key] = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  /* ── Effective source resolution (never highlight `__auto__`) ──────────── */

  const effectiveSourceKey = useMemo(() => {
    const requested =
      requestedServer && requestedServer !== AUTO_SOURCE.key ? requestedServer : null;
    const committed =
      activeSourceKey && activeSourceKey !== AUTO_SOURCE.key ? activeSourceKey : null;
    const raw = requested || committed || DEFAULT_SOURCE_KEY;
    const resolved = sourceByKey(raw) || sourceByServer(raw);
    return resolved?.key || raw;
  }, [requestedServer, activeSourceKey]);

  /* ── Data derived from the real player state ───────────────────────────── */

  /* `episodes` arrives as buildPlaybackEpisodes output
     ({ number, title, name, still, overview, runtimeMinutes, airDate }), so
     every read goes through one adapter rather than assuming TMDB's raw shape. */
  const normalizedEpisodes = useMemo(
    () =>
      (Array.isArray(episodes) ? episodes : []).map((e) => {
        const aired = e.aired !== undefined ? Boolean(e.aired) : isEpAired(e);
        return {
          ...e,
          number: e.number ?? e.episodeNumber,
          title: e.title || e.name || "",
          thumbnailUrl: e.still || e.thumbnailUrl || null,
          description: e.overview || e.description || "",
          duration: e.duration || (e.runtimeMinutes ? `${e.runtimeMinutes}m` : ""),
          aired,
          airLabel: !aired && e.airDate ? `Airs ${formatAirsDate(e.airDate)}` : "",
        };
      }),
    [episodes]
  );

  const currentEpisode = useMemo(
    () => normalizedEpisodes.find((e) => e.number === episode) || null,
    [normalizedEpisodes, episode]
  );

  const isSeries =
    mediaType === "tv" ||
    normalizedEpisodes.length > 0 ||
    Number(season) > 1 ||
    Number(episode) > 1;
  const metaLabel = isSeries ? `Season ${season} · Episode ${episode}` : "";

  const chapters = useMemo(() => {
    const parsed = chaptersFromCues(cueBoundaries, { duration: safeDuration, isSeries });
    const still = currentEpisode?.thumbnailUrl || backdropUrl || "";
    return parsed.map((c) => ({ ...c, thumbnailUrl: still }));
  }, [cueBoundaries, safeDuration, isSeries, currentEpisode, backdropUrl]);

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

  const remainingSeconds = Math.max(
    0,
    Math.round((Number(safeDuration) || 0) - (Number(currentTime) || 0))
  );
  const upNextWindow = Math.max(1, Math.round((Number(upNextMs) || 10_000) / 1000));

  const isMuted = muted || autoMuted || volume === 0;
  // A manual pick's rung (manualHeight) wins over a stale currentHeight:
  // manualHeight is set the moment a rung is picked (and only cleared on
  // rollback/Auto), so the summary must read the picked rung, not the
  // pre-switch current one.
  const qualityLabel = manualHeight
    ? manualHeight >= 2160
      ? "4K"
      : `${manualHeight}p`
    : currentHeight
      ? currentHeight >= 2160
        ? "4K"
        : `${currentHeight}p`
      : "";

  const normalizedOverview =
    overview ||
    (displaySubtitle && !/^S\d+:E\d+$/i.test(String(displaySubtitle).trim())
      ? displaySubtitle
      : "");
  const synopsis = currentEpisode?.description || normalizedOverview || "";
  const currentSeasonEpisodes = useMemo(() => {
    if (!normalizedEpisodes.length) return [];
    const same = normalizedEpisodes.filter(
      (e) => !e.seasonNumber || e.seasonNumber === season
    );
    return same.length ? same : normalizedEpisodes;
  }, [normalizedEpisodes, season]);

  const nextInSeries = useMemo(() => {
    const idx = currentSeasonEpisodes.findIndex((e) => e.number === episode);
    const next = idx >= 0 ? currentSeasonEpisodes[idx + 1] : null;
    if (!next || next.aired === false) return null;
    return {
      id: next.number,
      label: `Next · E${next.number}`,
      title: next.title || `Episode ${next.number}`,
      thumbnailUrl: next.thumbnailUrl || backdropUrl,
    };
  }, [currentSeasonEpisodes, episode, backdropUrl]);

  /* ── Subserver list for the Cloud menu (RIVO backends only) ────────────── */

  const { subserverHeading, subservers, onPickSubserver } = useMemo(() => {
    const rivoLabel =
      orderedSources.find((s) => s.key === "rivo-1")?.label || "RIVO";

    if (rivoServers.length > 0) {
      const rows = rivoServers.map((b) => ({
        key: b.server,
        label: b.name,
        tag: b.tag || "",
        available: availability?.rivoServers?.[b.server] ?? null,
        probing: probingSubServer === `rivo:${b.server}`,
        selected: effectiveSourceKey === "rivo-1" && rivoServer === b.server,
      }));
      return {
        subserverHeading: `${rivoLabel} · Backends`,
        subservers: rows,
        onPickSubserver: async (srv) => {
          if (effectiveSourceKey !== "rivo-1") pickServer?.("rivo-1");
          await onPickRivoServer?.(srv);
          setCloudOpen(false);
          poke?.();
        },
      };
    }

    return { subserverHeading: `${rivoLabel} · Backends`, subservers: [], onPickSubserver: null };
  }, [
    orderedSources,
    effectiveSourceKey,
    rivoServers,
    rivoServer,
    availability,
    probingSubServer,
    pickServer,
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
  }, [panel, activePopup]);

  const effectiveSettingsPage =
    panel === "video"
      ? "quality"
      : panel === "servers"
        ? "source"
        : panel === "playback"
          ? "playback"
          : panel === "appearance"
            ? "appearance"
            : panel === "settings"
              ? settingsPage
              : "root";

  const handleSettingsNavigate = useCallback(
    (nextPage) => {
      setSettingsPage(nextPage);
      if (nextPage === "root" && panel && panel !== "settings") {
        setPanel?.("settings");
      }
      poke?.();
    },
    [panel, setPanel, poke]
  );

  /* ── Chrome & Action HUD helpers ────────────────────────────────────────── */

  const reveal = useCallback(() => {
    poke?.();
    if (!playing && !pausePreview) setPauseTick((t) => t + 1);
  }, [poke, playing, pausePreview]);

  const closeTransient = useCallback(() => {
    setActiveTab(null);
    setCloudOpen(false);
    setShortcutsOpen(false);
    setSettingsPage("root");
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

  const triggerDirection = useCallback(
    (dir, step = skipStep) => {
      actionSeq.current += 1;
      setCenterAction(null);
      /* No stage translation here: the ambient light wave and the centre orbs
         already communicate the jump, and nudging the video made the whole
         frame slide on every skip. */
      if (dir === "rewind") {
        setForwardAction(null);
        setRewindAction((prev) => ({
          id: actionSeq.current,
          type: "rewind",
          amountSeconds: (prev?.amountSeconds ?? 0) + step,
        }));
        if (timers.current.rewind) window.clearTimeout(timers.current.rewind);
        timers.current.rewind = window.setTimeout(() => setRewindAction(null), 950);
      } else {
        setRewindAction(null);
        setForwardAction((prev) => ({
          id: actionSeq.current,
          type: "forward",
          amountSeconds: (prev?.amountSeconds ?? 0) + step,
        }));
        if (timers.current.forward) window.clearTimeout(timers.current.forward);
        timers.current.forward = window.setTimeout(() => setForwardAction(null), 950);
      }
    },
    [skipStep]
  );

  /* Mirror keyboard / MediaSession / touch-gesture HUD flashes (`play`, `pause`,
     `seek`) into the Apple CenterActionOverlay so keyboard shortcuts produce the
     same fluid orbs as clicking the transport buttons. */
  useEffect(() => {
    if (!hud || hudSeq === lastHudSeqRef.current) return;
    lastHudSeqRef.current = hudSeq;
    if (hud.kind === "play" || hud.kind === "pause") {
      setPausePreview(false);
      triggerCenter(hud.kind);
    } else if (hud.kind === "seek" && typeof hud.value === "number" && hud.value !== 0) {
      setPausePreview(false);
      triggerDirection(hud.value < 0 ? "rewind" : "forward", Math.abs(Math.round(hud.value)));
    }
  }, [hud, hudSeq, triggerCenter, triggerDirection]);

  const handleTogglePlay = useCallback(() => {
    setPausePreview(false);
    setPauseTick((t) => t + 1);
    suppressNextTransitionHudRef.current = true;
    triggerCenter(playing ? "pause" : "play");
    togglePlay?.();
  }, [playing, togglePlay, triggerCenter]);

  const handleRewind = useCallback(() => {
    setPausePreview(false);
    triggerDirection("rewind", skipStep);
    onBack10?.();
  }, [onBack10, skipStep, triggerDirection]);

  const handleForward = useCallback(() => {
    setPausePreview(false);
    triggerDirection("forward", skipStep);
    onForward10?.();
  }, [onForward10, skipStep, triggerDirection]);

  const handleBack = useCallback(() => {
    if (shortcutsOpen) {
      setShortcutsOpen(false);
      return;
    }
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
  }, [shortcutsOpen, pausePreview, cloudOpen, libraryOpen, panel, activeTab, setPanel, onExitPlayer]);

  /* Wire `?` keyboard shortcut for the quick reference modal. */
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) {
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === "Escape" && shortcutsOpen) {
        e.preventDefault();
        setShortcutsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcutsOpen]);

  /* Wire Escape back-step for `usePlayerKeyboard` without mutating refs during render. */
  useEffect(() => {
    if (!panelBackRef) return undefined;
    panelBackRef.current = () => {
      if (activePopup === "settings" && effectiveSettingsPage !== "root") {
        setSettingsPage("root");
        setPanel?.("settings");
        poke?.();
        return;
      }
      if (panel) {
        setSettingsPage("root");
        setPanel?.(null);
        poke?.();
        return;
      }
      if (cloudOpen) {
        setCloudOpen(false);
        poke?.();
        return;
      }
      if (libraryOpen) {
        setLibraryOpen(false);
        poke?.();
        return;
      }
      if (activeTab) {
        setActiveTab(null);
        poke?.();
        return;
      }
      if (shortcutsOpen) {
        setShortcutsOpen(false);
        poke?.();
        return;
      }
      if (pausePreview) {
        setPausePreview(false);
        poke?.();
      }
    };
    return undefined;
  }, [panelBackRef, activePopup, effectiveSettingsPage, panel, cloudOpen, libraryOpen, activeTab, shortcutsOpen, pausePreview, setPanel, poke]);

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
        setSettingsPage("root");
        setPanel?.(null);
      } else {
        setSettingsPage("root");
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

  /* Keep PausePreview strictly synchronized with playback transitions (including
     Space / k / external resume) and mirror keyboard Play/Pause transitions into
     the fluid center orb. */
  useEffect(() => {
    if (playing && pausePreview) {
      setPausePreview(false);
      setPauseTick((t) => t + 1);
    }
    if (prevEverPlayedRef.current && everPlayed && !isInitialStage && prevPlayingRef.current !== playing) {
      if (!suppressNextTransitionHudRef.current) {
        triggerCenter(playing ? "play" : "pause");
        poke?.();
      }
      suppressNextTransitionHudRef.current = false;
    }
    prevPlayingRef.current = playing;
    prevEverPlayedRef.current = everPlayed;
  }, [playing, everPlayed, isInitialStage, pausePreview, triggerCenter, poke]);

  const isPausePreviewVisible = Boolean(
    pausePreview &&
      !playing &&
      !libraryOpen &&
      !isInitialStage &&
      !resumeOffer &&
      !fatal &&
      !stillWatching &&
      !ended &&
      playerMode !== "embed"
  );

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
      ended ||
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
    ended,
    playerMode,
    pauseTick,
  ]);

  useEffect(() => {
    if (playerMode === "embed") setPausePreview(false);
  }, [playerMode]);

  /* ── Embed load watchdog ─────────────────────────────────────────────────── */

  const activeEmbedKey = playerMode === "embed" && embedUrl ? `${embedUrl}#${embedNonce}` : "";
  const embedLoaded = Boolean(activeEmbedKey && embedLoadedKey === activeEmbedKey);
  const embedTimedOut = Boolean(activeEmbedKey && embedTimedOutKey === activeEmbedKey && !embedLoaded);

  useEffect(() => {
    if (!activeEmbedKey || embedLoaded) return undefined;
    const timer = window.setTimeout(() => {
      setEmbedTimedOutKey(activeEmbedKey);
    }, EMBED_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [activeEmbedKey, embedLoaded]);

  const retryEmbed = useCallback(() => {
    setEmbedLoadedKey("");
    setEmbedTimedOutKey("");
    setEmbedNonce((n) => n + 1);
  }, []);

  /* ── Up Next countdown tick when episode has ended ───────────────────────── */

  const hasChaptersTab = chapters.length > 0 || (isSeries && currentSeasonEpisodes.length > 0);
  const effectiveTab = activeTab === "chapters" && !hasChaptersTab ? null : activeTab;
  const isOverlayOpen = Boolean(panel || effectiveTab || cloudOpen || libraryOpen || hoveringControls);
  const hideChrome = isPausePreviewVisible || (!controlsVisible && !isOverlayOpen) || isInitialStage;
  const hideTopBar = isPausePreviewVisible || (!controlsVisible && !isInitialStage && !isOverlayOpen);

  const showUpNext = Boolean(
    nextEpisode &&
      !isPausePreviewVisible &&
      !libraryOpen &&
      !isInitialStage &&
      activePopup === "none" &&
      effectiveTab === null &&
      (ended || remainingSeconds <= upNextWindow)
  );

  useEffect(() => {
    if (!showUpNext || (!ended && remainingSeconds > 0)) return undefined;
    const id = window.setInterval(() => {
      setEndedTick((prev) => ({
        epKey: episodeKey,
        sec: Math.min(upNextWindow, (prev.epKey === episodeKey ? prev.sec : 0) + 1),
      }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [showUpNext, ended, remainingSeconds, upNextWindow, episodeKey]);

  const upNextRemaining =
    ended || remainingSeconds <= 0
      ? Math.max(0, upNextWindow - endedElapsedSec)
      : remainingSeconds;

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
        // A manual pick (manualHeight) is the optimistic highlight: the row
        // the viewer clicked must show as selected right away, even before
        // the switch lands and LEVEL_SWITCHED writes the new currentHeight.
        selectedHeight: manualHeight ?? currentHeight,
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

  const handlePickSourceQuality = useCallback(
    (height) => {
      pickSourceQuality?.(height);
      poke?.();
    },
    [pickSourceQuality, poke]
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
      poke?.();
    },
    [onPickPlaybackRate, poke]
  );

  const handlePickAspect = useCallback(
    (index) => {
      setAspectRatioIndex?.(index);
      poke?.();
    },
    [setAspectRatioIndex, poke]
  );

  const handleChangeSubtitleColor = useCallback((nextColor) => {
    setSubtitleColorOverride(nextColor);
    try {
      window.localStorage.setItem(SUB_COLOR_STORAGE_KEY, nextColor);
    } catch (error) {
      logWarn("player", "Could not persist subtitle color preference.", {
        message: error?.message,
      });
    }
  }, []);

  /* ── Stage click: 3-zone cinema stage like the design ───────────────────── */

  const handleStageClick = useCallback(
    (e) => {
      if (
        e.target.closest?.("[data-player-control-surface]") ||
        e.target.closest?.('[role$="dialog"]')
      ) {
        return;
      }
      // Synthetic click from a touch: the touch release already decided.
      if (isSyntheticTouchClick(performance.now(), lastTouchAtRef.current)) return;
      if (panel || libraryOpen || cloudOpen || activeTab) {
        closeTransient();
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const ratioX = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
      if (ratioX < 0.28) {
        onRewindSkip?.();
      } else if (ratioX > 0.72) {
        onForwardSkip?.();
      } else if (e.detail >= 2) {
        if (timers.current.sideClick) {
          window.clearTimeout(timers.current.sideClick);
          timers.current.sideClick = null;
        }
      } else {
        if (timers.current.sideClick) window.clearTimeout(timers.current.sideClick);
        timers.current.sideClick = window.setTimeout(() => {
          timers.current.sideClick = null;
          handleTogglePlay();
        }, 190);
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
      handleTogglePlay,
    ]
  );

  if (playerMode === "atlantic") {
    return null;
  }

  const activeSubtitleLanguage = subtitleEnabled ? currentSubtitle?.language || "" : "";
  const visibleSubtitleText = subtitleEnabled ? activeSubtitle : "";
  const activeSubtitleColor = subtitleColorOverride || subtitleColorName(prefs?.subtitleColor);

  const isLoadingRingVisible =
    !isInitialStage &&
    !dropdownSwitch &&
    (buffering || spinner || Boolean(switchFrame)) &&
    playerMode !== "embed";

  const showTopHudPill =
    !isPausePreviewVisible &&
    !libraryOpen &&
    playerMode !== "embed" &&
    (hold2x ||
      hud?.kind === "volume" ||
      hud?.kind === "aspect" ||
      hud?.kind === "speed" ||
      hud?.kind === "subs");

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={screenRef}
        onPointerMove={reveal}
        onPointerEnter={reveal}
        onPointerLeave={() => setHoveringControls(false)}
        onPointerDown={dismissStillWatching}
        onFocusCapture={reveal}
        onWheel={(e) => {
          if (
            panel ||
            libraryOpen ||
            cloudOpen ||
            effectiveTab ||
            e.target.closest?.(".np-apple-scroll, [data-player-control-surface]")
          ) {
            return;
          }
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.05 : -0.05;
          onVolumeChange?.(Math.min(1, Math.max(0, volume + delta)));
        }}
        className={[
          "player",
          "np-root",
          "np-apple",
          !playing ? "paused" : "",
          ended ? "ended" : "",
          hideChrome && playing && !isPausePreviewVisible ? "idle" : "",
          panel ? "menu" : "",
          isMuted ? "is-muted" : "",
          isFullscreen ? "is-fs" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={{
          "--ap-subtitle-shift": `${SUB_POS_SHIFT[Number(subtitlePos) || 0] ?? 0}px`,
        }}
      >
        <div
          className="stage"
        >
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

          <motion.div
            className="ap-video-stage"
            animate={{ scale: isPausePreviewVisible ? 1.032 : 1 }}
            transition={{ scale: LIQUID_SPRING }}
          >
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
                pointerEvents: playerMode === "embed" ? "none" : "auto",
                ...aspectVideoStyle(aspectRatioIndex),
              }}
            />

            {typeof switchFrame === "string" && switchFrame && playerMode !== "embed" ? (
              <img src={switchFrame} alt="" className="ap-switch-frame" aria-hidden="true" />
            ) : null}
          </motion.div>

          {playerMode === "embed" ? (
            embedUrl ? (
              <>
                <iframe
                  key={activeEmbedKey}
                  ref={embedRef}
                  src={embedUrl}
                  title="CineSrc embed player"
                  onLoad={() => {
                    setEmbedTimedOutKey("");
                    setEmbedLoadedKey(activeEmbedKey);
                  }}
                  allow="autoplay *; fullscreen *; picture-in-picture *; encrypted-media *"
                  allowFullScreen
                  referrerPolicy="origin"
                />
                {!embedLoaded && !embedTimedOut ? (
                  <div className="np-embed-loader">
                    <div className="np-apple-loader" aria-hidden="true" />
                  </div>
                ) : null}
                {embedTimedOut ? (
                  <div className="ap-embed-fallback" role="alert">
                    <div className="liquid-glass ap-embed-card">
                      <p className="font-headline text-title-md text-dark-on-surface">
                        Embed player took too long to respond
                      </p>
                      <p className="font-body text-body-md text-dark-on-surface-variant">
                        Retry loading the embed or switch back to Streamly native playback.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={retryEmbed}
                          className="ap-upnext-primary-btn font-label text-label-lg"
                        >
                          Retry
                        </button>
                        {typeof onToggleMode === "function" ? (
                          <button
                            type="button"
                            onClick={() => onToggleMode("streamly")}
                            className="glass-track ap-upnext-dismiss-btn font-label text-label-sm"
                          >
                            Use Streamly
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </>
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
              transition={{ duration: 0.42, ease: LIQUID_EASE }}
              className="ap-cold-open st-cold-open"
            >
              {backdropUrl ? (
                <img
                  src={backdropUrl}
                  alt=""
                  className="st-cold-open-bg"
                  aria-hidden="true"
                />
              ) : null}
              <div className="st-cold-open-vignette" aria-hidden="true" />
              <div className="ap-cold-open-inner st-cold-open-inner">
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={displayTitle}
                    className="st-cold-open-logo"
                  />
                ) : (
                  <div className="st-cold-open-title-wrap">
                    {metaLabel ? (
                      <span className="st-cold-open-eyebrow">{metaLabel}</span>
                    ) : null}
                    <h2 className="st-cold-open-title">{displayTitle}</h2>
                  </div>
                )}
                <div className="st-cold-open-bar" aria-hidden="true">
                  <span className="st-cold-open-bar-fill" />
                </div>
                <div className="st-cold-open-status">
                  <span className="np-apple-loader st-cold-open-spinner" aria-hidden="true" />
                  <p className="st-cold-open-note">
                    {stageNote || "Preparing stream…"}
                  </p>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Buffering / stream-switch ring */}
        <AnimatePresence>
          {isLoadingRingVisible ? (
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
          style={playerMode === "embed" ? { pointerEvents: "none" } : undefined}
          onClick={handleStageClick}
          onTouchStart={(e) => {
            if (e.target.closest?.("[data-player-control-surface]")) return;
            if (e.target.closest?.('[role$="dialog"]')) return;
            if (panel || libraryOpen || cloudOpen || activeTab) return;
            // Mark the whole touch sequence: its synthetic click/dblclick is
            // handled by the touch path below, not by the mouse handlers.
            lastTouchAtRef.current = performance.now();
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
            if (panel || libraryOpen || cloudOpen || activeTab) {
              // A tap outside an open sheet dismisses it — it must not also
              // seek or toggle playback underneath.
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
            // Double tap on a phone must not toggle fullscreen — rotate/chrome
            // changes mid-gesture are what made centre double tap feel broken.
            if (isSyntheticTouchClick(performance.now(), lastTouchAtRef.current)) return;
            if (timers.current.sideClick) {
              window.clearTimeout(timers.current.sideClick);
              timers.current.sideClick = null;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const ratioX = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
            if (ratioX >= 0.28 && ratioX <= 0.72) {
              goFullscreen?.();
            }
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
            onPointerEnter={() => {
              if (!hideTopBar) setHoveringControls(true);
            }}
            onPointerLeave={() => setHoveringControls(false)}
            className={`pointer-events-none ${hideTopBar ? "[&_*]:pointer-events-none" : ""}`}
          >
            <TopBar
              title={displayTitle}
              subtitle={metaLabel}
              showTopTitle={playerMode === "embed"}
              qualityLabel={
                autoLevel !== false
                  ? currentHeight
                    ? `AUTO ${currentHeight >= 2160 ? "4K" : `${currentHeight}p`}`
                    : "AUTO"
                  : qualityLabel
              }
              audioLabel={currentAudioLabel || ""}
              activeSourceLabel={
                sourceRows.find((s) => s.key === effectiveSourceKey)?.label || ""
              }
              cloudMenuOpen={cloudOpen}
              onToggleCloudMenu={() => {
                setShortcutsOpen(false);
                setCloudOpen((v) => {
                  const next = !v;
                  if (next) onRequestAvailability?.();
                  return next;
                });
              }}
              shortcutsOpen={shortcutsOpen}
              onToggleShortcuts={() => {
                setCloudOpen(false);
                setShortcutsOpen((v) => !v);
                poke?.();
              }}
              servers={[]}
              activeServerKey={effectiveSourceKey}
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
            {!isPausePreviewVisible && !libraryOpen && !isInitialStage ? (
              <CenterActionOverlay
                key="center-hud"
                centerAction={centerAction}
                rewindAction={rewindAction}
                forwardAction={forwardAction}
                skipSeconds={skipStep}
                onTogglePlay={handleTogglePlay}
                onRewind10={handleRewind}
                onForward10={handleForward}
              />
            ) : null}
          </AnimatePresence>

          {/* Top-center transient HUD (Volume / Aspect / Speed / Subs / Hold 2×) */}
          <div className="ap-volume-hud-anchor">
            <AnimatePresence>
              {showTopHudPill ? (
                <motion.div
                  key={hold2x ? "apple-hold2x-hud" : `apple-hud-${hud?.kind}`}
                  initial={{ opacity: 0, y: -10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96 }}
                  transition={{
                    ...LIQUID_SPRING,
                    opacity: { duration: 0.16, ease: LIQUID_EASE },
                  }}
                  aria-live="polite"
                  className="liquid-glass ap-volume-hud"
                >
                  {hold2x ? (
                    <span className="font-mono text-mono-time text-dark-on-surface tabular-nums font-semibold">
                      2× Speed
                    </span>
                  ) : hud?.kind === "volume" ? (
                    <>
                      <span className="font-mono text-mono-time text-dark-on-surface tabular-nums">
                        {isMuted
                          ? "Muted"
                          : `${Math.round((Number(volume) || 0) * 100)}%${
                              Number(volumeBoost) > 1 ? ` · ${volumeBoost}×` : ""
                            }`}
                      </span>
                      <div className="relative w-28 h-1.5 rounded-full bg-dark-surface-bright/80 overflow-hidden">
                        <motion.div
                          animate={{
                            width: `${isMuted ? 0 : Math.round((Number(volume) || 0) * 100)}%`,
                          }}
                          transition={LIQUID_SPRING}
                          className="absolute inset-y-0 left-0 rounded-full"
                          style={{ background: "#ff4d2e" }}
                        />
                      </div>
                    </>
                  ) : (
                    <span className="font-label text-label-sm text-dark-on-surface">
                      {String(hud?.value || "")}
                    </span>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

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
                  remainingSeconds={upNextRemaining}
                  totalCountdownSeconds={upNextWindow}
                  onWatchNow={() => {
                    handleSelectNext(nextEpisode.id);
                    setUpNext?.(null);
                    setDismissedEpisodeKey(episodeKey);
                  }}
                  onDismiss={() => {
                    setUpNext?.(null);
                    setDismissedEpisodeKey(episodeKey);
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
                  opacity: isPausePreviewVisible || libraryOpen || isInitialStage ? 0 : 1,
                }}
                transition={{ opacity: { duration: 0.32, ease: LIQUID_EASE } }}
                className="ap-subtitle-layer pointer-events-none"
                data-idle={
                  hideChrome && !isPausePreviewVisible && !isInitialStage ? "true" : undefined
                }
                data-raised={effectiveTab || libraryOpen ? "true" : undefined}
              >
                <SubtitleBanner
                  text={visibleSubtitleText}
                  size={SIZE_TO_NAME[[0, 1, 2, 3].includes(Number(subtitleSize)) ? Number(subtitleSize) : 1]}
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
                onPointerEnter={() => {
                  if (!hideChrome) setHoveringControls(true);
                }}
                onPointerLeave={() => setHoveringControls(false)}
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
                  activeTab={effectiveTab}
                  activePopup={activePopup}
                  iconSize={iconSize}
                  skipSeconds={skipStep}
                  chapters={chapters}
                  isSeries={isSeries}
                  episodeCount={currentSeasonEpisodes.length}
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
                  onScrubFocus={poke}
                  onScrubKeyDown={onScrubKeyDown}
                  onChangeVolume={(v) => {
                    onVolumeChange?.(Math.min(1, Math.max(0, v / 100)));
                    poke?.();
                  }}
                  onVolumeHoverChange={(hovering) => setVolHover?.(hovering)}
                  onToggleMute={() => {
                    toggleMute?.();
                    poke?.();
                  }}
                  onTogglePlay={handleTogglePlay}
                  onRewind10={handleRewind}
                  onForward10={handleForward}
                  onForwardHoldStart={onForwardHoldStart}
                  onForwardHoldEnd={desktopHoldRelease}
                  onSelectTab={handleSelectTab}
                  onOpenLibrary={() => {
                    setPausePreview(false);
                    setActiveTab(null);
                    setPanel?.(null);
                    setCloudOpen(false);
                    setLibraryOpen(true);
                  }}
                  onTogglePopup={handleTogglePopup}
                  playbackRate={playbackRate}
                  onCycleSpeed={handlePickSpeed}
                  subtitleEnabled={Boolean(subtitleEnabled && activeSubtitleLanguage)}
                  pipSupported={Boolean(pipSupported)}
                  pipActive={Boolean(pipActive)}
                  onTogglePip={() => {
                    togglePip?.();
                    poke?.();
                  }}
                  popupSlot={
                    <AnimatePresence mode="popLayout" custom={popupDirection}>
                      {activePopup === "settings" ? (
                        <SettingsPopup
                          key="apple-settings"
                          direction={popupDirection}
                          page={effectiveSettingsPage}
                          onNavigate={handleSettingsNavigate}
                          qualityValue={
                            autoLevel !== false
                              ? currentHeight
                                ? `Auto · ${currentHeight}p`
                                : "Auto"
                              : qualityLabel || "Manual"
                          }
                          qualityOptions={qualityRows}
                          autoLevel={autoLevel}
                          qualityNote={qualityNote}
                          sourceVariants={sourceVariants}
                          sourceHeight={sourceHeight}
                          onPickSourceQuality={handlePickSourceQuality}
                          onPickQuality={handlePickQuality}
                          onPickAuto={pickAuto}
                          sources={sourceRows}
                          activeSourceKey={effectiveSourceKey}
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
                          subtitleSize={[0, 1, 2, 3].includes(Number(subtitleSize)) ? Number(subtitleSize) : 1}
                          subtitleLabel={activeSubtitleLanguage || "Off"}
                          audioLabel={currentAudioLabel || "Tracks"}
                          sizeOptions={SIZE_OPTIONS}
                          onChangeSubtitleSize={setSubtitleSize}
                          subtitleBg={Number(subtitleBg) || 0}
                          bgOptions={BG_OPTIONS}
                          onChangeSubtitleBg={setSubtitleBg}
                          subtitlePos={[0, 1, 2].includes(Number(subtitlePos)) ? Number(subtitlePos) : 1}
                          posOptions={SUB_POS_OPTIONS}
                          onChangeSubtitlePos={setSubtitlePos}
                          volumeBoost={volumeBoost}
                          onChangeVolumeBoost={onChangeVolumeBoost}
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
                          currentLanguage={activeSubtitleLanguage}
                          fetching={isFetchingSubtitles}
                          error={subtitleError || ""}
                          sizeIndex={[0, 1, 2, 3].includes(Number(subtitleSize)) ? Number(subtitleSize) : 1}
                          sizeOptions={SIZE_OPTIONS}
                          onChangeSize={setSubtitleSize}
                          colorName={activeSubtitleColor}
                          onChangeColor={handleChangeSubtitleColor}
                          bgIndex={Number(subtitleBg) || 0}
                          bgOptions={BG_OPTIONS}
                          onChangeBg={setSubtitleBg}
                          positionIndex={[0, 1, 2].includes(Number(subtitlePos)) ? Number(subtitlePos) : 1}
                          positionOptions={SUB_POS_OPTIONS}
                          onChangePosition={setSubtitlePos}
                          onSelectTrack={(track) => selectSubtitle?.(track)}
                          onTurnOff={() => selectSubtitle?.(null)}
                        />
                      ) : null}
                    </AnimatePresence>
                  }
                  focusedId=""
                  onFocusId={() => {}}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={goFullscreen}
                  volumeBoost={volumeBoost}
                  onChangeVolumeBoost={onChangeVolumeBoost}
                />

                <AnimatePresence>
                  {activePopup === "none" && effectiveTab ? (
                    <ContentDrawer
                      key="apple-drawer"
                      isSeries={isSeries}
                      infoMeta={[metaLabel, qualityLabel, currentAudioLabel]
                        .filter(Boolean)
                        .join(" · ")}
                      synopsis={synopsis}
                      nextEpisode={nextInSeries}
                      activeTab={effectiveTab}
                      currentSeconds={currentTime}
                      duration={safeDuration}
                      chapters={chapters}
                      episodes={currentSeasonEpisodes}
                      currentEpisodeNumber={episode}
                      onSelectEpisode={(number) => {
                        chooseEpisode?.(number);
                        setActiveTab(null);
                        poke?.();
                      }}
                      showEpisodeNav={showEpisodeNav}
                      prevDisabled={prevDisabled}
                      nextDisabled={nextDisabled}
                      onPrevEpisode={() => {
                        goEpPrev?.();
                        setActiveTab(null);
                      }}
                      onNextEpisode={() => {
                        goEpNext?.();
                        setActiveTab(null);
                      }}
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
                showEpisodeNav={showEpisodeNav}
                prevDisabled={prevDisabled}
                nextDisabled={nextDisabled}
                onPrevEpisode={() => {
                  goEpPrev?.();
                  setLibraryOpen(false);
                }}
                onNextEpisode={() => {
                  goEpNext?.();
                  setLibraryOpen(false);
                }}
                onSelectEpisode={handleSelectEpisode}
                onClose={() => setLibraryOpen(false)}
              />
            ) : null}
          </AnimatePresence>

          {/* Pause preview */}
          <AnimatePresence>
            {isPausePreviewVisible ? (
              <PausePreviewOverlay
                key="apple-pause-preview"
                title={displayTitle}
                metaLabel={metaLabel}
                synopsis={synopsis}
                imageUrl={currentChapter?.thumbnailUrl || backdropUrl}
                chapterTitle={
                  currentChapter?.title || (isSeries ? `Episode ${episode}` : displayTitle)
                }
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
                  poke?.();
                }}
              />
            ) : null}
          </AnimatePresence>

          {/* Resume card */}
          <AnimatePresence>
            {resumeOffer && !isPausePreviewVisible && !libraryOpen ? (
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

          {/* Keyboard shortcuts modal */}
          <ShortcutsModal
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
          />

          {/* Fatal */}
          {fatal && !panel ? (
            <FatalBanner message={fatal} onRetry={retryLoad} onBack={onExitPlayer} />
          ) : null}
        </div>
      </div>
    </MotionConfig>
  );
}
