// ABR seed tuning. The browser's Network Information API is only a PRIOR —
// hls.js's real measurement must still be able to override it, so these tests
// check the shape of the seed and, above all, that every path degrades to the
// previous fixed 10Mbps rather than to something clever and wrong.
import { describe, expect, it } from "vitest";
import {
  pickInitialBandwidthBits,
  pickVariantForBandwidth,
  variantBitrateBits,
  DEFAULT_INITIAL_BW_BITS,
  MIN_SEED_BITS,
  MAX_SEED_BITS,
} from "../utils/streamTuning.js";

describe("pickInitialBandwidthBits", () => {
  it("falls back to the fixed seed when the API is absent (Safari, Firefox)", () => {
    expect(pickInitialBandwidthBits(undefined)).toBe(DEFAULT_INITIAL_BW_BITS);
    expect(pickInitialBandwidthBits(null)).toBe(DEFAULT_INITIAL_BW_BITS);
    expect(pickInitialBandwidthBits({})).toBe(DEFAULT_INITIAL_BW_BITS);
    // A non-object must not throw — this runs during playback.
    expect(pickInitialBandwidthBits("nope")).toBe(DEFAULT_INITIAL_BW_BITS);
  });

  it("honours Data Saver instead of optimising against the viewer's wish", () => {
    // They explicitly asked to use less data; a fast-looking seed is wrong here
    // no matter what downlink claims.
    expect(pickInitialBandwidthBits({ saveData: true, downlink: 100, effectiveType: "4g" })).toBe(MIN_SEED_BITS);
  });

  it("stays low on a slow link, so the first rung can actually survive", () => {
    const seed = pickInitialBandwidthBits({ effectiveType: "2g", downlink: 0.4 });
    expect(seed).toBeLessThanOrEqual(2 * 1000 * 1000);
    expect(seed).toBeGreaterThanOrEqual(MIN_SEED_BITS);
  });

  it("does not let a generous downlink talk a slow class UP", () => {
    // Chromium reports a rounded `downlink` that can disagree with the
    // effectiveType. The class is the safer signal and must win.
    const seed = pickInitialBandwidthBits({ effectiveType: "2g", downlink: 50 });
    expect(seed).toBeLessThanOrEqual(2 * 1000 * 1000);
  });

  it("scales with a fast link but not without bound", () => {
    const seed = pickInitialBandwidthBits({ effectiveType: "4g", downlink: 80 });
    // Trust is deliberately partial (0.75) and the result is capped: there is no
    // rung above the top variant for the headroom to buy.
    expect(seed).toBeLessThan(80 * 1e6);
    expect(seed).toBeLessThanOrEqual(MAX_SEED_BITS);
    expect(seed).toBeGreaterThan(DEFAULT_INITIAL_BW_BITS);
  });

  it("always lands inside the bounds, for every shape of input", () => {
    const inputs = [
      { downlink: -5 },
      { downlink: 0 },
      { downlink: NaN },
      { downlink: Infinity },
      { downlink: "50" },
      { effectiveType: "slow-2g" },
      { effectiveType: "unknown-class" },
      { effectiveType: "4g", downlink: 0.001 },
    ];
    for (const input of inputs) {
      const seed = pickInitialBandwidthBits(input);
      expect(seed).toBeGreaterThanOrEqual(MIN_SEED_BITS);
      expect(seed).toBeLessThanOrEqual(MAX_SEED_BITS);
      expect(Number.isFinite(seed)).toBe(true);
    }
  });

  it("treats a numeric-string downlink as usable but a junk one as absent", () => {
    expect(pickInitialBandwidthBits({ downlink: "50" })).toBeGreaterThan(DEFAULT_INITIAL_BW_BITS);
    expect(pickInitialBandwidthBits({ downlink: "fast" })).toBe(DEFAULT_INITIAL_BW_BITS);
  });

  it("respects an explicit fallback argument", () => {
    expect(pickInitialBandwidthBits(undefined, 6 * 1000 * 1000)).toBe(6 * 1000 * 1000);
  });

  it("uses a measured provider prior when the Network API says nothing", () => {
    // 30Mbps measured last session → 80% trust = 24Mbps, no blind 10Mbps seed.
    expect(pickInitialBandwidthBits(undefined, DEFAULT_INITIAL_BW_BITS, 30_000_000)).toBe(
      24_000_000,
    );
    expect(pickInitialBandwidthBits({}, DEFAULT_INITIAL_BW_BITS, 30_000_000)).toBe(24_000_000);
    expect(
      pickInitialBandwidthBits({ effectiveType: "4g" }, DEFAULT_INITIAL_BW_BITS, 30_000_000),
    ).toBe(24_000_000);
  });

  it("takes the LOWER of the measured and connection priors", () => {
    // Measured slow, connection claims fast: do not over-seed the first rung.
    expect(pickInitialBandwidthBits({ downlink: 100 }, DEFAULT_INITIAL_BW_BITS, 4_000_000)).toBe(
      3_200_000,
    );
    // Measured fast, browser class says slow: the class wins.
    const seed = pickInitialBandwidthBits({ effectiveType: "2g" }, DEFAULT_INITIAL_BW_BITS, 30_000_000);
    expect(seed).toBeLessThanOrEqual(2_000_000);
    expect(seed).toBe(MIN_SEED_BITS);
  });

  it("honours Data Saver over a fast measured prior", () => {
    expect(
      pickInitialBandwidthBits({ saveData: true }, DEFAULT_INITIAL_BW_BITS, 50_000_000),
    ).toBe(MIN_SEED_BITS);
  });

  it("bounds a measured prior and ignores junk", () => {
    expect(pickInitialBandwidthBits(undefined, DEFAULT_INITIAL_BW_BITS, 1_000)).toBe(MIN_SEED_BITS);
    expect(pickInitialBandwidthBits(undefined, DEFAULT_INITIAL_BW_BITS, 10_000_000_000)).toBe(
      MAX_SEED_BITS,
    );
    for (const junk of [0, -1, NaN, Infinity, "fast", null, undefined]) {
      expect(pickInitialBandwidthBits(undefined, DEFAULT_INITIAL_BW_BITS, junk)).toBe(
        DEFAULT_INITIAL_BW_BITS,
      );
    }
  });
});


describe("pickVariantForBandwidth (high-quality-first ladder selection)", () => {
  const variants = [
    { uri: "480.m3u8", height: 480, bandwidth: 1_600_000 },
    { uri: "1080.m3u8", height: 1080, bandwidth: 9_000_000 },
    { uri: "1440.m3u8", height: 1440, bandwidth: 18_000_000 },
    { uri: "2160.m3u8", height: 2160, bandwidth: 32_000_000 },
  ];

  it("reads advertised bandwidth or falls back by height", () => {
    expect(variantBitrateBits({ height: 1080, bandwidth: 12_000_000 })).toBe(12_000_000);
    expect(variantBitrateBits({ height: 2160 })).toBe(32_000_000);
    expect(variantBitrateBits({ height: 1080, bandwidth: 0 })).toBe(9_000_000);
    expect(variantBitrateBits({ height: 0 })).toBe(0);
  });

  it("reaches 4K when the connection can sustain it", () => {
    expect(pickVariantForBandwidth(variants, 60_000_000).height).toBe(2160);
  });

  it("picks 1440p/1080p when that is what the pipe can carry", () => {
    expect(pickVariantForBandwidth(variants, 25_000_000).height).toBe(1440);
    expect(pickVariantForBandwidth(variants, 12_000_000).height).toBe(1080);
    expect(pickVariantForBandwidth(variants, 2_000_000).height).toBe(480);
  });

  it("returns the lowest rung rather than null when even that exceeds the budget", () => {
    expect(pickVariantForBandwidth(variants, 500_000).height).toBe(480);
    expect(pickVariantForBandwidth(variants, 0).height).toBe(2160);
    expect(pickVariantForBandwidth([], 50_000_000)).toBeNull();
  });

  it("still supports an explicit maxHeight ceiling when a caller wants one", () => {
    expect(pickVariantForBandwidth(variants, 60_000_000, { maxHeight: 1080 }).height).toBe(1080);
  });
});
