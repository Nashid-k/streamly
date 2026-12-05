import { act, fireEvent, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useAmbientMode from "../components/player/hooks/useAmbientMode";

function createMediaHarness() {
  const video = document.createElement("video");
  Object.defineProperties(video, {
    readyState: { configurable: true, value: 2 },
    videoWidth: { configurable: true, value: 1920 },
    videoHeight: { configurable: true, value: 1080 },
  });
  const drawImage = vi.fn();
  const clearRect = vi.fn();
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getContext").mockReturnValue({ drawImage, clearRect });
  return { videoRef: { current: video }, canvas, drawImage, clearRect };
}

describe("useAmbientMode", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("is opt-in and persists the viewer's toggle", () => {
    const { result } = renderHook(() => useAmbientMode({ current: null }));

    expect(result.current.enabled).toBe(false);
    act(() => result.current.toggle());

    expect(result.current.enabled).toBe(true);
    expect(localStorage.getItem("streamly_player_ambient_mode")).toBe("1");
    act(() => result.current.toggle());
    expect(result.current.enabled).toBe(false);
    expect(localStorage.getItem("streamly_player_ambient_mode")).toBe("0");
  });

  it("draws a small frame while enabled and stops after disabling", () => {
    const { videoRef, canvas, drawImage } = createMediaHarness();
    localStorage.setItem("streamly_player_ambient_mode", "1");
    const { result } = renderHook(() => useAmbientMode(videoRef, "streamly"));
    result.current.canvasRef.current = canvas;

    // Re-run the effect after the canvas ref is attached, as React does when
    // the canvas is mounted in PlayerShell.
    act(() => result.current.toggle());
    act(() => result.current.toggle());

    expect(drawImage).toHaveBeenCalledWith(videoRef.current, 0, 0, 64, 36);
    expect(canvas.width).toBe(64);
    expect(canvas.height).toBe(36);
    const drawsBeforeDisable = drawImage.mock.calls.length;
    act(() => result.current.toggle());
    fireEvent(videoRef.current, new Event("seeked"));
    expect(drawImage).toHaveBeenCalledTimes(drawsBeforeDisable);
  });

  it("does not sample cross-origin embed playback", () => {
    const { videoRef, canvas, drawImage } = createMediaHarness();
    localStorage.setItem("streamly_player_ambient_mode", "1");
    const { result } = renderHook(() => useAmbientMode(videoRef, "embed"));
    result.current.canvasRef.current = canvas;

    expect(result.current.enabled).toBe(true);
    expect(drawImage).not.toHaveBeenCalled();
    expect(canvas.getContext).not.toHaveBeenCalled();
  });
});
