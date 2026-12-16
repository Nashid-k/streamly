import { describe, expect, it } from "vitest";
import {
  DOUBLE_TAP_WINDOW_MS,
  TOUCH_CLICK_GUARD_MS,
  isSyntheticTouchClick,
  resolveTap,
} from "../components/player/nativePlayerGestures";

/* The player has two input paths for the same surface: touch events (which own
   the mobile gestures) and click/dblclick (which own the mouse ones). These
   tests pin the arbitration so a mobile gesture can never be double-applied. */

describe("isSyntheticTouchClick", () => {
  it("suppresses the click a touch synthesises", () => {
    expect(isSyntheticTouchClick(1000, 900)).toBe(true);
  });

  it("lets a mouse click through when no touch has happened", () => {
    // lastTouchAt = 0 on a desktop; a click 200ms after load must still count.
    expect(isSyntheticTouchClick(200, 0)).toBe(false);
  });

  it("lets a deliberate mouse click through after the guard window", () => {
    expect(isSyntheticTouchClick(900 + TOUCH_CLICK_GUARD_MS, 900)).toBe(false);
  });

  it("does not swallow clicks when the clock origin differs", () => {
    expect(isSyntheticTouchClick(10, 5000)).toBe(false);
  });

  it("outlasts the double-tap window, so the second tap's click is covered", () => {
    // The tap pair completes inside DOUBLE_TAP_WINDOW_MS; its click lands after.
    expect(TOUCH_CLICK_GUARD_MS).toBeGreaterThan(DOUBLE_TAP_WINDOW_MS);
    const firstTouchAt = 1000;
    // The click for the second tap arrives one full window after the first tap.
    expect(isSyntheticTouchClick(firstTouchAt + DOUBLE_TAP_WINDOW_MS, firstTouchAt)).toBe(true);
  });
});

describe("resolveTap (mobile double-tap map)", () => {
  it("defers a lone tap so it never changes playback", () => {
    const first = resolveTap({ zone: "center", now: 500, prevTap: null });
    expect(first.action).toBe("defer");
    expect(first.tap).toEqual({ time: 500, zone: "center" });
  });

  it("toggles on a centre double tap", () => {
    const prevTap = { time: 500, zone: "center" };
    expect(resolveTap({ zone: "center", now: 600, prevTap }).action).toBe("toggle");
  });

  it("seeks backwards on the left and forwards on the right", () => {
    const left = resolveTap({ zone: "left", now: 500 + 100, prevTap: { time: 500, zone: "left" } });
    const right = resolveTap({ zone: "right", now: 500 + 100, prevTap: { time: 500, zone: "right" } });
    expect(left).toMatchObject({ action: "seek", direction: -1 });
    expect(right).toMatchObject({ action: "seek", direction: 1 });
  });

  it("does not pair taps from different zones", () => {
    const cross = resolveTap({ zone: "right", now: 600, prevTap: { time: 500, zone: "left" } });
    expect(cross.action).toBe("defer");
  });

  it("ignores edge taps while rebuffering but still honours centre pause", () => {
    const prevTap = { time: 500, zone: "left" };
    expect(resolveTap({ zone: "left", buffering: true, now: 600, prevTap }).action).toBe("ignore");
    expect(
      resolveTap({ zone: "center", buffering: true, now: 600, prevTap: { time: 500, zone: "center" } }).action,
    ).toBe("toggle");
  });
});
