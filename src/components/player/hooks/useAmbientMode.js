import { useCallback, useEffect, useRef, useState } from "react";
import { logWarn } from "../../../utils/debugLogger";

const STORAGE_KEY = "streamly_player_ambient_mode";
const CANVAS_WIDTH = 64;
const CANVAS_HEIGHT = 36;
const FALLBACK_INTERVAL_MS = 90;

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
 * Paints a tiny copy of the current video into a canvas behind the video
 * element. The canvas is CSS-blurred by the shell; frames are never read back
 * or processed on the CPU.
 */
export default function useAmbientMode(videoRef, playerMode = "streamly") {
  const canvasRef = useRef(null);
  const [enabled, setEnabled] = useState(readPreference);

  const toggle = useCallback(() => {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch (error) {
      logWarn("player", "ambient preference could not be saved", {
        message: error?.message,
      });
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || playerMode === "embed") return undefined;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return undefined;

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    let context;
    try {
      context = canvas.getContext("2d", { alpha: false, desynchronized: true });
    } catch (error) {
      logWarn("player", "ambient canvas context unavailable", {
        message: error?.message,
      });
      return undefined;
    }
    if (!context) {
      logWarn("player", "ambient canvas context unavailable");
      return undefined;
    }

    let stopped = false;
    let videoFrameId = null;
    let animationFrameId = null;
    let lastFallbackDraw = 0;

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

    const drawFrame = () => {
      if (stopped || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return;
      }
      try {
        context.drawImage(video, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      } catch (error) {
        logWarn("player", "ambient frame could not be drawn", {
          message: error?.message,
        });
      }
    };

    const scheduleNextFrame = () => {
      if (stopped || video.paused || video.ended || videoFrameId !== null || animationFrameId !== null) return;
      if (typeof video.requestVideoFrameCallback === "function") {
        videoFrameId = video.requestVideoFrameCallback(() => {
          videoFrameId = null;
          drawFrame();
          scheduleNextFrame();
        });
        return;
      }
      animationFrameId = requestAnimationFrame((timestamp) => {
        animationFrameId = null;
        if (timestamp - lastFallbackDraw >= FALLBACK_INTERVAL_MS) {
          drawFrame();
          lastFallbackDraw = timestamp;
        }
        scheduleNextFrame();
      });
    };

    const onPlaybackStart = () => {
      drawFrame();
      scheduleNextFrame();
    };
    const onPause = () => {
      drawFrame();
      cancelScheduledFrame();
    };
    const onMediaReset = () => {
      cancelScheduledFrame();
      context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    };

    video.addEventListener("playing", onPlaybackStart);
    video.addEventListener("play", onPlaybackStart);
    video.addEventListener("loadeddata", onPlaybackStart);
    video.addEventListener("seeked", drawFrame);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onPause);
    video.addEventListener("emptied", onMediaReset);

    drawFrame();
    scheduleNextFrame();

    return () => {
      stopped = true;
      cancelScheduledFrame();
      video.removeEventListener("playing", onPlaybackStart);
      video.removeEventListener("play", onPlaybackStart);
      video.removeEventListener("loadeddata", onPlaybackStart);
      video.removeEventListener("seeked", drawFrame);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onPause);
      video.removeEventListener("emptied", onMediaReset);
    };
  }, [enabled, playerMode, videoRef]);

  return { enabled, toggle, canvasRef };
}
