import { useCallback, useEffect, useRef, useState } from "react";
import { logWarn } from "../../../utils/debugLogger";

const STORAGE_KEY = "streamly_player_ambient_mode";
const INNER_SIZE = { width: 64, height: 36 };
const OUTER_SIZE = { width: 24, height: 14 };
const SAMPLE_INTERVAL_MS = 84; // ~12 samples/s; the blur is compositor work.

function readPreference() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch (error) {
    logWarn("player", "ambient preference could not be read", {
      message: error?.message,
    });
    return false;
  }
}

/**
 * Samples two tiny copies of the native video for a layered Ambilight bloom.
 * Pixels are never read back: canvas downscaling is the colour reduction step,
 * and CSS performs the soft inner/outer blur on the compositor.
 */
export default function useAmbientMode(videoRef, playerMode = "streamly") {
  const canvasRef = useRef(null);
  const outerCanvasRef = useRef(null);
  const [enabled, setEnabled] = useState(readPreference);
  const [samplingBlocked, setSamplingBlocked] = useState(false);

  const toggle = useCallback(() => {
    setEnabled((current) => {
      const next = !current;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch (error) {
        logWarn("player", "ambient preference could not be saved", {
          message: error?.message,
        });
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!enabled || playerMode === "embed") {
      setSamplingBlocked(false);
      return undefined;
    }

    setSamplingBlocked(false);
    const video = videoRef.current;
    const innerCanvas = canvasRef.current;
    const outerCanvas = outerCanvasRef.current;
    if (!video || !innerCanvas || !outerCanvas) return undefined;

    innerCanvas.width = INNER_SIZE.width;
    innerCanvas.height = INNER_SIZE.height;
    outerCanvas.width = OUTER_SIZE.width;
    outerCanvas.height = OUTER_SIZE.height;

    let innerContext;
    let outerContext;
    try {
      innerContext = innerCanvas.getContext("2d", { alpha: false, desynchronized: true });
      outerContext = outerCanvas.getContext("2d", { alpha: false, desynchronized: true });
    } catch (error) {
      logWarn("player", "ambient canvas context unavailable", { message: error?.message });
      return undefined;
    }
    if (!innerContext || !outerContext) {
      logWarn("player", "ambient canvas context unavailable");
      return undefined;
    }

    let stopped = false;
    let inViewport = true;
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let videoFrameId = null;
    let animationFrameId = null;
    let lastDraw = -Infinity;
    let drawBlocked = false;
    let drawFailureLogged = false;
    let sampledSource = video.currentSrc || "";

    const cancelScheduledFrame = () => {
      if (videoFrameId !== null && typeof video.cancelVideoFrameCallback === "function") {
        video.cancelVideoFrameCallback(videoFrameId);
        videoFrameId = null;
      }
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
    };

    const drawFrame = (force = false, timestamp = performance.now()) => {
      if (
        stopped ||
        document.hidden ||
        !inViewport ||
        video.readyState < 2 ||
        !video.videoWidth ||
        !video.videoHeight ||
        (!force && timestamp - lastDraw < SAMPLE_INTERVAL_MS)
      ) return;

      try {
        innerContext.drawImage(video, 0, 0, INNER_SIZE.width, INNER_SIZE.height);
        outerContext.drawImage(video, 0, 0, OUTER_SIZE.width, OUTER_SIZE.height);
        lastDraw = timestamp;
        return true;
      } catch (error) {
        // Cross-origin/DRM media can block frame sampling. Keep playback
        // untouched, switch to the artwork glow, and stop retrying this source.
        drawBlocked = true;
        setSamplingBlocked(true);
        if (!drawFailureLogged) {
          drawFailureLogged = true;
          logWarn("player", "ambient frame sampling unavailable for this source", {
            name: error?.name,
            message: error?.message,
          });
        }
        return false;
      }
    };

    const scheduleNextFrame = () => {
      if (
        stopped ||
        drawBlocked ||
        prefersReducedMotion ||
        document.hidden ||
        !inViewport ||
        video.paused ||
        video.ended ||
        videoFrameId !== null ||
        animationFrameId !== null
      ) return;

      if (typeof video.requestVideoFrameCallback === "function") {
        videoFrameId = video.requestVideoFrameCallback((now) => {
          videoFrameId = null;
          drawFrame(false, now);
          scheduleNextFrame();
        });
        return;
      }

      animationFrameId = requestAnimationFrame((timestamp) => {
        animationFrameId = null;
        drawFrame(false, timestamp);
        scheduleNextFrame();
      });
    };

    const onPlaybackStart = () => {
      const nextSource = video.currentSrc || "";
      if (nextSource && nextSource !== sampledSource) {
        sampledSource = nextSource;
        drawBlocked = false;
        drawFailureLogged = false;
        lastDraw = -Infinity;
        setSamplingBlocked(false);
      }
      drawFrame(true);
      scheduleNextFrame();
    };
    const onPause = () => {
      drawFrame(true);
      cancelScheduledFrame();
    };
    const onSeeked = () => drawFrame(true);
    const onMediaReset = () => {
      cancelScheduledFrame();
      sampledSource = video.currentSrc || "";
      drawBlocked = false;
      drawFailureLogged = false;
      lastDraw = -Infinity;
      setSamplingBlocked(false);
      innerContext.clearRect(0, 0, INNER_SIZE.width, INNER_SIZE.height);
      outerContext.clearRect(0, 0, OUTER_SIZE.width, OUTER_SIZE.height);
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelScheduledFrame();
      } else {
        drawFrame(true);
        scheduleNextFrame();
      }
    };

    const observer = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          inViewport = Boolean(entry?.isIntersecting);
          if (inViewport) {
            drawFrame(true);
            scheduleNextFrame();
          } else {
            cancelScheduledFrame();
          }
        }, { threshold: 0 })
      : null;

    observer?.observe(video);
    video.addEventListener("playing", onPlaybackStart);
    video.addEventListener("play", onPlaybackStart);
    video.addEventListener("loadeddata", onPlaybackStart);
    video.addEventListener("canplay", onPlaybackStart);
    video.addEventListener("resize", onPlaybackStart);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onPause);
    video.addEventListener("emptied", onMediaReset);
    document.addEventListener("visibilitychange", onVisibilityChange);

    drawFrame(true);
    scheduleNextFrame();

    return () => {
      stopped = true;
      cancelScheduledFrame();
      observer?.disconnect();
      video.removeEventListener("playing", onPlaybackStart);
      video.removeEventListener("play", onPlaybackStart);
      video.removeEventListener("loadeddata", onPlaybackStart);
      video.removeEventListener("canplay", onPlaybackStart);
      video.removeEventListener("resize", onPlaybackStart);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onPause);
      video.removeEventListener("emptied", onMediaReset);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, playerMode, videoRef]);

  return { enabled, toggle, canvasRef, outerCanvasRef, samplingBlocked };
}
