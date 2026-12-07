import { describe, expect, it } from "vitest";

import {
  DEFAULT_SERVER_ORDER,
  LANGUAGES,
  MOTION_THEME_IDS,
  SEEK_TIMES,
  SUBTITLE_COLORS,
  SUBTITLE_FONTS,
  SUPPORTED_LANGUAGE_CODES,
  THEMES,
  findSubtitleTrack,
  subtitleFontFamily,
} from "../../constants/settings";
import { PLAYER_SOURCE_LABELS } from "../../constants/sources";

/* ── Settings data contract ────────────────────────────────────────────────
   The settings UI and the player read these lists from one module on purpose:
   an id the UI offers but the player cannot resolve is a control that lies.
   These assertions keep the catalogues internally consistent. */

describe("theme catalogue", () => {
  it("has unique ids and a default", () => {
    const ids = THEMES.map((theme) => theme.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("default");
  });

  it("ships valid primary and secondary colours", () => {
    for (const theme of THEMES) {
      expect(theme.primary, `${theme.id} primary`).toMatch(/^#[0-9a-f]{6}$/i);
      expect(theme.secondary, `${theme.id} secondary`).toMatch(/^#[0-9a-f]{6}$/i);
      expect(theme.name.length).toBeGreaterThan(0);
    }
  });

  it("derives the motion-theme set from the themes that declare motion", () => {
    const withMotion = THEMES.filter((theme) => theme.motion).map((theme) => theme.id);
    expect(MOTION_THEME_IDS.size).toBe(withMotion.length);
    for (const id of withMotion) expect(MOTION_THEME_IDS.has(id)).toBe(true);

    const variants = THEMES.filter((theme) => theme.motion).map((theme) => theme.motion);
    expect(new Set(variants).size).toBe(variants.length);
  });
});

describe("language catalogue", () => {
  it("keeps language codes unique and two letters", () => {
    const codes = LANGUAGES.map((language) => language.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^[a-z]{2}$/);
  });

  it("derives the supported API codes from the same list", () => {
    expect(SUPPORTED_LANGUAGE_CODES).toEqual(LANGUAGES.map((language) => language.code));
    expect(Object.isFrozen(SUPPORTED_LANGUAGE_CODES)).toBe(true);
  });

  it("points every flag at a local svg asset", () => {
    for (const language of LANGUAGES) {
      expect(language.flag).toMatch(/^flags\/[a-z]{2}\.svg$/);
    }
    expect(new Set(LANGUAGES.map((language) => language.flag)).size).toBe(LANGUAGES.length);
  });
});

describe("playback presets", () => {
  it("offers unique seek presets in ascending order", () => {
    const values = SEEK_TIMES.map((preset) => preset.value);
    expect(new Set(values).size).toBe(values.length);
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values.every((value) => Number.isInteger(value) && value > 0)).toBe(true);
  });

  it("offers unique subtitle fonts with a usable family stack", () => {
    const ids = SUBTITLE_FONTS.map((font) => font.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const font of SUBTITLE_FONTS) {
      expect(font.family).toContain("sans-serif");
      expect(font.name.length).toBeGreaterThan(0);
    }
  });

  it("resolves a subtitle font id and falls back for an unknown one", () => {
    const classic = SUBTITLE_FONTS.find((font) => font.id === "classic");
    expect(subtitleFontFamily("classic")).toBe(classic.family);
    expect(subtitleFontFamily("does-not-exist")).toBe(SUBTITLE_FONTS[0].family);
  });

  it("offers only CSS colours for subtitles", () => {
    for (const colour of SUBTITLE_COLORS) {
      expect(colour.value).toMatch(/^(#[0-9a-f]{6}|var\(--[\w-]+\))$/i);
      expect(colour.name.length).toBeGreaterThan(0);
    }
  });
});

describe("subtitle track matching", () => {
  const tracks = [
    { language: "English", languageId: "eng" },
    { language: "French", languageId: "fre" },
  ];

  it("matches an app language by its display name", () => {
    expect(findSubtitleTrack(tracks, "en")).toEqual(tracks[0]);
    expect(findSubtitleTrack(tracks, "FR")).toEqual(tracks[1]);
  });

  it("falls back to the ISO 639-2 id when the name is absent", () => {
    expect(findSubtitleTrack([{ languageId: "eng" }], "en")).toEqual({ languageId: "eng" });
  });

  it("returns null for no match, no code or a non-list", () => {
    expect(findSubtitleTrack(tracks, "")).toBeNull();
    expect(findSubtitleTrack(tracks, "xx")).toBeNull();
    expect(findSubtitleTrack(null, "en")).toBeNull();
  });
});

describe("server order", () => {
  it("is derived from the live player catalogue", () => {
    expect(DEFAULT_SERVER_ORDER).toEqual([...PLAYER_SOURCE_LABELS]);
    // A copy, so a caller reordering the default cannot mutate the catalogue.
    expect(DEFAULT_SERVER_ORDER).not.toBe(PLAYER_SOURCE_LABELS);
    for (const label of DEFAULT_SERVER_ORDER) {
      expect(label).toMatch(/^Server \d+$/);
    }
  });
});
