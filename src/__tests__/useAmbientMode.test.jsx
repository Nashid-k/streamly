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
  const innerDraw = vi.fn();
  const outerDraw = vi.fn();
  const innerCanvas = document.createElement("canvas");
  const outerCanvas = document.createElement("canvas");
  vi.spyOn(innerCanvas, "getContext").mockReturnValue({ drawImage: innerDraw, clearRect: vi.fn() });
  vi.spyOn(outerCanvas, "getContext").mockReturnValue({ drawImage: outerDraw, clearRect: vi.fn() });
  return { videoRef: { current: video }, innerCanvas, outerCanvas, innerDraw, outerDraw };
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

  it("samples inner and outer canvases at small resolutions and stops after disabling", () => {
    const harness = createMediaHarness();
    localStorage.setItem("streamly_player_ambient_mode", "1");
    const { result } = renderHook(() => useAmbientMode(harness.videoRef, "streamly"));
    result.current.canvasRef.current = harness.innerCanvas;
    result.current.outerCanvasRef.current = harness.outerCanvas;

    // Re-run the effect after both canvas refs are attached, as in PlayerShell.
    act(() => result.current.toggle());
    act(() => result.current.toggle());

    expect(harness.innerDraw).toHaveBeenCalledWith(harness.videoRef.current, 0, 0, 64, 36);
    expect(harness.outerDraw).toHaveBeenCalledWith(harness.videoRef.current, 0, 0, 24, 14);
    expect(harness.innerCanvas.width).toBe(64);
    expect(harness.innerCanvas.height).toBe(36);
    expect(harness.outerCanvas.width).toBe(24);
    expect(harness.outerCanvas.height).toBe(14);

    const innerCalls = harness.innerDraw.mock.calls.length;
    const outerCalls = harness.outerDraw.mock.calls.length;
    act(() => result.current.toggle());
    fireEvent(harness.videoRef.current, new Event("seeked"));
    expect(harness.innerDraw).toHaveBeenCalledTimes(innerCalls);
    expect(harness.outerDraw).toHaveBeenCalledTimes(outerCalls);
  });

  it("does not sample cross-origin embed playback", () => {
    const harness = createMediaHarness();
    localStorage.setItem("streamly_player_ambient_mode", "1");
    const { result } = renderHook(() => useAmbientMode(harness.videoRef, "embed"));
    result.current.canvasRef.current = harness.innerCanvas;
    result.current.outerCanvasRef.current = harness.outerCanvas;

    expect(result.current.enabled).toBe(true);
    expect(harness.innerDraw).not.toHaveBeenCalled();
    expect(harness.outerDraw).not.toHaveBeenCalled();
    expect(harness.innerCanvas.getContext).not.toHaveBeenCalled();
    expect(harness.outerCanvas.getContext).not.toHaveBeenCalled();
  });
});
