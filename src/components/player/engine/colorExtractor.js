/* ── Color Extraction for Content-Aware Theming ──────────────────────────────
   Extracts dominant colors from artwork (backdrop/poster) to generate a
   content-adaptive palette for the player chrome. Uses a simple canvas-based
   quantization (no external deps) with caching. */

const CACHE_KEY = "streamly_palette_cache_v1";
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days

const paletteCache = new Map();

function loadCache() {
  try {
    const stored = localStorage.getItem(CACHE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      const now = Date.now();
      for (const [url, { palette, timestamp }] of Object.entries(parsed)) {
        if (now - timestamp < CACHE_TTL) {
          paletteCache.set(url, palette);
        }
      }
    }
  } catch {
    // Ignore cache errors
  }
}

function saveCache() {
  try {
    const obj = {};
    for (const [url, palette] of paletteCache.entries()) {
      obj[url] = { palette, timestamp: Date.now() };
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore cache errors
  }
}

loadCache();

/**
 * Resizes an image to a small size for faster processing while preserving
 * color distribution.
 */
function resizeImage(img, maxDim = 100) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Simple K-means quantization to find dominant colors.
 * Returns the top N colors by pixel count.
 */
function quantizeColors(imageData, colorCount = 5) {
  const pixels = imageData.data;
  const pixelCount = pixels.length / 4;

  // Sample every 4th pixel for speed
  const samples = [];
  for (let i = 0; i < pixelCount; i += 4) {
    const r = pixels[i * 4];
    const g = pixels[i * 4 + 1];
    const b = pixels[i * 4 + 2];
    const a = pixels[i * 4 + 3];
    if (a > 128) {
      samples.push([r, g, b]);
    }
  }

  if (samples.length === 0) return [[0, 0, 0]];

  // Initialize centroids with random samples
  const centroids = [];
  for (let i = 0; i < colorCount; i++) {
    centroids.push([...samples[Math.floor(Math.random() * samples.length)]]);
  }

  // K-means iterations
  for (let iter = 0; iter < 10; iter++) {
    const clusters = Array.from({ length: colorCount }, () => []);
    for (const sample of samples) {
      let minDist = Infinity;
      let bestIdx = 0;
      for (let c = 0; c < colorCount; c++) {
        const [cr, cg, cb] = centroids[c];
        const dist = (sample[0] - cr) ** 2 + (sample[1] - cg) ** 2 + (sample[2] - cb) ** 2;
        if (dist < minDist) {
          minDist = dist;
          bestIdx = c;
        }
      }
      clusters[bestIdx].push(sample);
    }

    let moved = false;
    for (let c = 0; c < colorCount; c++) {
      if (clusters[c].length === 0) continue;
      let r = 0, g = 0, b = 0;
      for (const [sr, sg, sb] of clusters[c]) {
        r += sr; g += sg; b += sb;
      }
      const newCentroid = [r / clusters[c].length, g / clusters[c].length, b / clusters[c].length];
      const [ocr, ocg, ocb] = centroids[c];
      if (Math.abs(newCentroid[0] - ocr) > 1 || Math.abs(newCentroid[1] - ocg) > 1 || Math.abs(newCentroid[2] - ocb) > 1) {
        moved = true;
      }
      centroids[c] = newCentroid;
    }
    if (!moved) break;
  }

  // Sort by cluster size (dominance)
  const clusters = Array.from({ length: colorCount }, () => []);
  for (const sample of samples) {
    let minDist = Infinity;
    let bestIdx = 0;
    for (let c = 0; c < colorCount; c++) {
      const [cr, cg, cb] = centroids[c];
      const dist = (sample[0] - cr) ** 2 + (sample[1] - cg) ** 2 + (sample[2] - cb) ** 2;
      if (dist < minDist) {
        minDist = dist;
        bestIdx = c;
      }
    }
    clusters[bestIdx].push(sample);
  }

  return clusters
    .map((cluster, idx) => ({ color: centroids[idx], count: cluster.length }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((c) => c.color.map(Math.round));
}

/**
 * Converts RGB to HSL
 */
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

/**
 * Converts HSL to RGB
 */
function hslToRgb([h, s, l]) {
  h /= 360; s /= 100; l /= 100;
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1/3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1/3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/**
 * Determines if a color is "vibrant" enough to be a good accent.
 * Prefers colors with decent saturation and not too dark/light.
 */
function isVibrant([r, g, b]) {
  const [_h, s, l] = rgbToHsl([r, g, b]);
  return s > 25 && l > 15 && l < 85;
}

/**
 * Gets a contrasting text color (black or white) for a background color.
 */
function getContrastColor([r, g, b]) {
  // WCAG luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? [0, 0, 0] : [255, 255, 255];
}

/**
 * Generates a soft/transparent variant of a color.
 */
function getSoftVariant([r, g, b], alpha = 0.15) {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Generates a palette from dominant colors.
 * Primary = most vibrant dominant color
 * Secondary = second most vibrant or primary with adjusted lightness
 * Accent = primary
 * OnPrimary = contrasting text color
 */
function generatePalette(dominantColors) {
  const vibrant = dominantColors.filter(isVibrant);

  let primary = vibrant[0] || dominantColors[0] || [232, 108, 0]; // fallback orange
  let secondary = vibrant[1] || dominantColors[1] || primary;

  // If only one vibrant color, create secondary by shifting hue
  if (vibrant.length === 1 && dominantColors.length > 1) {
    const [h, s, l] = rgbToHsl(primary);
    secondary = hslToRgb([(h + 30) % 360, Math.min(s + 10, 100), Math.min(l + 10, 85)]);
  }

  const onPrimary = getContrastColor(primary);

  return {
    primary: `rgb(${primary.join(",")})`,
    secondary: `rgb(${secondary.join(",")})`,
    accent: `rgb(${primary.join(",")})`,
    onPrimary: `rgb(${onPrimary.join(",")})`,
    primarySoft: getSoftVariant(primary, 0.15),
    secondarySoft: getSoftVariant(secondary, 0.12),
    accentSoft: getSoftVariant(primary, 0.15),
  };
}

/**
 * Main export: extracts a palette from an image URL.
 * Returns a Promise that resolves to the palette object.
 * Uses caching to avoid re-processing the same image.
 */
export async function extractPalette(imageUrl) {
  if (!imageUrl) return getFallbackPalette();

  // Check cache first
  if (paletteCache.has(imageUrl)) {
    return paletteCache.get(imageUrl);
  }

  try {
    const img = await loadImage(imageUrl);
    const imageData = resizeImage(img);
    const dominantColors = quantizeColors(imageData, 6);
    const palette = generatePalette(dominantColors);

    paletteCache.set(imageUrl, palette);
    saveCache();

    return palette;
  } catch (err) {
    console.warn("[Streamly][colorExtractor] Failed to extract palette:", err);
    return getFallbackPalette();
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function getFallbackPalette() {
  // Streamly brand orange as fallback
  return {
    primary: "rgb(232, 108, 0)",
    secondary: "rgb(255, 160, 60)",
    accent: "rgb(232, 108, 0)",
    onPrimary: "rgb(0, 0, 0)",
    primarySoft: "rgba(232, 108, 0, 0.15)",
    secondarySoft: "rgba(255, 160, 60, 0.12)",
    accentSoft: "rgba(232, 108, 0, 0.15)",
  };
}

/**
 * Applies a palette to a target element (usually the player root) via CSS custom properties.
 */
export function applyPalette(element, palette) {
  if (!element || !palette) return;
  const style = element.style;
  style.setProperty("--player-accent", palette.accent);
  style.setProperty("--player-accent-soft", palette.accentSoft);
  style.setProperty("--player-primary", palette.primary);
  style.setProperty("--player-primary-soft", palette.primarySoft);
  style.setProperty("--player-secondary", palette.secondary);
  style.setProperty("--player-secondary-soft", palette.secondarySoft);
  style.setProperty("--player-on-accent", palette.onPrimary);
}

/**
 * Removes applied palette custom properties.
 */
export function clearPalette(element) {
  if (!element) return;
  const style = element.style;
  style.removeProperty("--player-accent");
  style.removeProperty("--player-accent-soft");
  style.removeProperty("--player-primary");
  style.removeProperty("--player-primary-soft");
  style.removeProperty("--player-secondary");
  style.removeProperty("--player-secondary-soft");
  style.removeProperty("--player-on-accent");
}