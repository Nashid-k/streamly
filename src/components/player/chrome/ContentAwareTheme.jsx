/* ── Content-Aware Theme Provider ────────────────────────────────────────────
   Manages the content-adaptive color palette for the player. Extracts colors
   from backdrop/poster artwork and applies them as CSS custom properties on
   the player root element. Provides fallback palette when extraction fails
   or when user prefers reduced motion. */

import { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo } from "react";
import { extractPalette, applyPalette, clearPalette, getFallbackPalette } from "../engine/colorExtractor";

const ContentAwareThemeContext = createContext(null);

export function useContentAwareTheme() {
  const ctx = useContext(ContentAwareThemeContext);
  if (!ctx) throw new Error("useContentAwareTheme must be used within ContentAwareThemeProvider");
  return ctx;
}

export function ContentAwareThemeProvider({
  children,
  backdropUrl,
  posterUrl,
  prefersReducedMotion = false,
  enabled = true,
}) {
  const [palette, setPalette] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const playerRootRef = useRef(null);
  const abortRef = useRef(null);

  // Determine which image to use for extraction (backdrop preferred, fallback to poster)
  const sourceUrl = useMemo(() => backdropUrl || posterUrl, [backdropUrl, posterUrl]);

  const extract = useCallback(async () => {
    if (!enabled || !sourceUrl || prefersReducedMotion) {
      const fallback = getFallbackPalette();
      setPalette(fallback);
      if (playerRootRef.current) applyPalette(playerRootRef.current, fallback);
      return;
    }

    // Cancel any in-flight extraction
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsExtracting(true);
    try {
      const extracted = await extractPalette(sourceUrl);
      if (!controller.signal.aborted) {
        setPalette(extracted);
        if (playerRootRef.current) applyPalette(playerRootRef.current, extracted);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        console.warn("[Streamly][ContentAwareTheme] Extraction failed:", err);
        const fallback = getFallbackPalette();
        setPalette(fallback);
        if (playerRootRef.current) applyPalette(playerRootRef.current, fallback);
      }
    } finally {
      if (!controller.signal.aborted) setIsExtracting(false);
    }
  }, [enabled, sourceUrl, prefersReducedMotion]);

  // Extract on mount and when source changes
  useEffect(() => {
    extract();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [extract]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playerRootRef.current) clearPalette(playerRootRef.current);
    };
  }, []);

  // Re-apply palette when player root is set
  const setPlayerRoot = useCallback((el) => {
    playerRootRef.current = el;
    if (el && palette) applyPalette(el, palette);
  }, [palette]);

  const value = useMemo(() => ({
    palette,
    isExtracting,
    setPlayerRoot,
    prefersReducedMotion,
    enabled,
  }), [palette, isExtracting, prefersReducedMotion, enabled]);

  return (
    <ContentAwareThemeContext.Provider value={value}>
      {children}
    </ContentAwareThemeContext.Provider>
  );
}

/* ── Hook for components that need to read the current palette ─────────────── */

export function usePalette() {
  const { palette } = useContentAwareTheme();
  return palette;
}

/* ── Helper: Get CSS custom property value for a palette color ────────────── */

export function getPaletteVar(name) {
  return `var(--player-${name})`;
}

/* ── Palette color names for consistent usage ──────────────────────────────── */

export const PALETTE_COLORS = {
  ACCENT: "accent",
  ACCENT_SOFT: "accent-soft",
  PRIMARY: "primary",
  PRIMARY_SOFT: "primary-soft",
  SECONDARY: "secondary",
  SECONDARY_SOFT: "secondary-soft",
  ON_ACCENT: "on-accent",
};

export default ContentAwareThemeProvider;