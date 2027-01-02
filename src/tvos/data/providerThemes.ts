import type { AppId } from '../types/tvos';

export type ProviderRankStyle = 'outline' | 'solid' | 'silver' | 'gradient';
export type ProviderCardStyle = 'cinema' | 'minimal' | 'editorial' | 'vibrant';

export interface ProviderTheme {
  id: AppId | 'default';
  /** Short uppercase kicker shown above the hero title. */
  kickerLabel: string;
  /** Optional subtle pill next to metadata (e.g., "Included with Prime"). */
  perksPill?: string;
  /** Primary brand accent color. */
  accent: string;
  /** Secondary supporting accent color. */
  accentSecondary: string;
  /** Text color when placed directly on the primary CTA fill. */
  accentInk: string;
  /** Subtle background gradient for the whole page canvas. */
  canvasBg: string;
  /** Ambient radial glow 1 (top-left). */
  glow1: string;
  /** Ambient radial glow 2 (right/mid). */
  glow2: string;
  /** Tinted hero left scrim color (rgba). */
  scrimTint: string;
  /** Primary Watch CTA background. */
  ctaBg: string;
  /** Primary Watch CTA border. */
  ctaBorder: string;
  /** Primary Watch CTA shadow. */
  ctaShadow: string;
  /** Subtle glass tint for active tab / header pills. */
  activeTabBg: string;
  /** Active tab text color. */
  activeTabInk: string;
  /** Ranked Top 10 numeral style. */
  rankStyle: ProviderRankStyle;
  /** Numeral fill color. */
  rankFill: string;
  /** Numeral stroke color. */
  rankStroke: string;
  /** Numeral subtle glow. */
  rankGlow: string;
  /** Card aesthetic modifier. */
  cardStyle: ProviderCardStyle;
  /** Optional 1-2px accent strip under the scrolled glass header. */
  headerAccentLine?: string;
  /** Brand wordmark monogram rendered in the header badge. */
  monogram: string;
  /** Whether the monogram uses a filled badge or bare typography. */
  monogramStyle: 'pill' | 'square' | 'glyph';
  /** Optional serif display accent for editorial brands (e.g. MUBI). */
  heroTaglineFont?: 'display' | 'editorial';
}

export const PROVIDER_THEMES: Record<string, ProviderTheme> = {
  'apple-tv': {
    id: 'apple-tv',
    kickerLabel: 'Apple Original',
    perksPill: 'Spatial Audio',
    accent: '#ffffff',
    accentSecondary: '#c7d2e0',
    accentInk: '#0a0a0c',
    canvasBg: 'linear-gradient(180deg, #0b0d11 0%, #06070a 48%, #040507 100%)',
    glow1: 'rgba(180, 200, 230, 0.14)',
    glow2: 'rgba(120, 145, 185, 0.08)',
    scrimTint: 'rgba(6, 7, 10, 0.92)',
    ctaBg: '#ffffff',
    ctaBorder: 'rgba(255, 255, 255, 0.95)',
    ctaShadow: '0 10px 28px rgba(255, 255, 255, 0.18)',
    activeTabBg: 'rgba(255, 255, 255, 0.92)',
    activeTabInk: '#0a0a0c',
    rankStyle: 'silver',
    rankFill: 'rgba(255, 255, 255, 0.14)',
    rankStroke: 'rgba(255, 255, 255, 0.72)',
    rankGlow: 'rgba(255, 255, 255, 0.16)',
    cardStyle: 'minimal',
    monogram: 'tv+',
    monogramStyle: 'glyph',
  },

  netflix: {
    id: 'netflix',
    kickerLabel: 'Netflix Original',
    perksPill: 'Top Pick',
    accent: '#e50914',
    accentSecondary: '#ff3b30',
    accentInk: '#ffffff',
    canvasBg: 'linear-gradient(180deg, #140506 0%, #090405 42%, #050506 100%)',
    glow1: 'rgba(229, 9, 20, 0.24)',
    glow2: 'rgba(130, 12, 20, 0.14)',
    scrimTint: 'rgba(10, 4, 5, 0.94)',
    ctaBg: 'linear-gradient(180deg, #f21b25 0%, #c90812 100%)',
    ctaBorder: 'rgba(255, 92, 98, 0.55)',
    ctaShadow: '0 12px 32px rgba(229, 9, 20, 0.42)',
    activeTabBg: 'rgba(229, 9, 20, 0.88)',
    activeTabInk: '#ffffff',
    rankStyle: 'outline',
    rankFill: 'rgba(22, 6, 8, 0.86)',
    rankStroke: 'rgba(229, 9, 20, 0.9)',
    rankGlow: 'rgba(229, 9, 20, 0.3)',
    cardStyle: 'cinema',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(229, 9, 20, 0.65) 50%, transparent 100%)',
    monogram: 'N',
    monogramStyle: 'square',
  },

  'prime-video': {
    id: 'prime-video',
    kickerLabel: 'Prime Original',
    perksPill: 'Included with Prime',
    accent: '#00a8e1',
    accentSecondary: '#38bdf8',
    accentInk: '#03121a',
    canvasBg: 'linear-gradient(180deg, #061420 0%, #050e17 44%, #04080e 100%)',
    glow1: 'rgba(0, 168, 225, 0.22)',
    glow2: 'rgba(15, 118, 168, 0.14)',
    scrimTint: 'rgba(5, 14, 23, 0.94)',
    ctaBg: 'linear-gradient(180deg, #27c0f5 0%, #0095cc 100%)',
    ctaBorder: 'rgba(120, 220, 255, 0.55)',
    ctaShadow: '0 12px 30px rgba(0, 168, 225, 0.36)',
    activeTabBg: 'rgba(0, 168, 225, 0.9)',
    activeTabInk: '#03121a',
    rankStyle: 'gradient',
    rankFill: 'rgba(0, 168, 225, 0.18)',
    rankStroke: 'rgba(56, 189, 248, 0.85)',
    rankGlow: 'rgba(0, 168, 225, 0.32)',
    cardStyle: 'cinema',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(0, 168, 225, 0.6) 50%, transparent 100%)',
    monogram: 'prime',
    monogramStyle: 'pill',
  },

  'disney-plus': {
    id: 'disney-plus',
    kickerLabel: 'Disney+ Original',
    perksPill: 'IMAX Enhanced',
    accent: '#1f80e0',
    accentSecondary: '#58b4ff',
    accentInk: '#ffffff',
    canvasBg: 'linear-gradient(180deg, #081538 0%, #060f28 46%, #040814 100%)',
    glow1: 'rgba(31, 128, 224, 0.26)',
    glow2: 'rgba(88, 180, 255, 0.12)',
    scrimTint: 'rgba(5, 11, 30, 0.94)',
    ctaBg: 'linear-gradient(180deg, #3294f2 0%, #1060c4 100%)',
    ctaBorder: 'rgba(130, 200, 255, 0.5)',
    ctaShadow: '0 12px 32px rgba(31, 128, 224, 0.4)',
    activeTabBg: 'rgba(31, 128, 224, 0.9)',
    activeTabInk: '#ffffff',
    rankStyle: 'silver',
    rankFill: 'rgba(88, 180, 255, 0.18)',
    rankStroke: 'rgba(165, 215, 255, 0.82)',
    rankGlow: 'rgba(88, 180, 255, 0.28)',
    cardStyle: 'vibrant',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(88, 180, 255, 0.6) 50%, transparent 100%)',
    monogram: 'D+',
    monogramStyle: 'square',
  },

  max: {
    id: 'max',
    kickerLabel: 'Max Original',
    perksPill: 'Dolby Vision',
    accent: '#3e63ff',
    accentSecondary: '#8198ff',
    accentInk: '#ffffff',
    canvasBg: 'linear-gradient(180deg, #080c2c 0%, #06081d 46%, #04050e 100%)',
    glow1: 'rgba(42, 74, 255, 0.26)',
    glow2: 'rgba(129, 152, 255, 0.12)',
    scrimTint: 'rgba(5, 7, 24, 0.94)',
    ctaBg: 'linear-gradient(180deg, #5273ff 0%, #1c3ce6 100%)',
    ctaBorder: 'rgba(155, 175, 255, 0.5)',
    ctaShadow: '0 12px 32px rgba(42, 74, 255, 0.4)',
    activeTabBg: 'rgba(62, 99, 255, 0.9)',
    activeTabInk: '#ffffff',
    rankStyle: 'outline',
    rankFill: 'rgba(10, 14, 42, 0.82)',
    rankStroke: 'rgba(129, 152, 255, 0.88)',
    rankGlow: 'rgba(62, 99, 255, 0.34)',
    cardStyle: 'editorial',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(129, 152, 255, 0.6) 50%, transparent 100%)',
    monogram: 'max',
    monogramStyle: 'pill',
  },

  hulu: {
    id: 'hulu',
    kickerLabel: 'Hulu Original',
    perksPill: 'New Episode',
    accent: '#1ce783',
    accentSecondary: '#5ef2a6',
    accentInk: '#04170d',
    canvasBg: 'linear-gradient(180deg, #061810 0%, #06100c 46%, #040806 100%)',
    glow1: 'rgba(28, 231, 131, 0.2)',
    glow2: 'rgba(16, 130, 74, 0.14)',
    scrimTint: 'rgba(5, 14, 10, 0.94)',
    ctaBg: 'linear-gradient(180deg, #3bf297 0%, #16cc72 100%)',
    ctaBorder: 'rgba(130, 255, 192, 0.55)',
    ctaShadow: '0 12px 30px rgba(28, 231, 131, 0.32)',
    activeTabBg: 'rgba(28, 231, 131, 0.92)',
    activeTabInk: '#04170d',
    rankStyle: 'outline',
    rankFill: 'rgba(6, 22, 14, 0.84)',
    rankStroke: 'rgba(28, 231, 131, 0.88)',
    rankGlow: 'rgba(28, 231, 131, 0.28)',
    cardStyle: 'vibrant',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(28, 231, 131, 0.58) 50%, transparent 100%)',
    monogram: 'hulu',
    monogramStyle: 'pill',
  },

  'paramount-plus': {
    id: 'paramount-plus',
    kickerLabel: 'Paramount+ Original',
    perksPill: '4K HDR',
    accent: '#0064ff',
    accentSecondary: '#66a3ff',
    accentInk: '#ffffff',
    canvasBg: 'linear-gradient(180deg, #061330 0%, #050d21 46%, #040710 100%)',
    glow1: 'rgba(0, 100, 255, 0.24)',
    glow2: 'rgba(102, 163, 255, 0.12)',
    scrimTint: 'rgba(5, 12, 30, 0.94)',
    ctaBg: 'linear-gradient(180deg, #2b7fff 0%, #0052d4 100%)',
    ctaBorder: 'rgba(130, 185, 255, 0.5)',
    ctaShadow: '0 12px 30px rgba(0, 100, 255, 0.36)',
    activeTabBg: 'rgba(0, 100, 255, 0.9)',
    activeTabInk: '#ffffff',
    rankStyle: 'silver',
    rankFill: 'rgba(102, 163, 255, 0.18)',
    rankStroke: 'rgba(200, 224, 255, 0.82)',
    rankGlow: 'rgba(0, 100, 255, 0.26)',
    cardStyle: 'cinema',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(102, 163, 255, 0.55) 50%, transparent 100%)',
    monogram: 'P+',
    monogramStyle: 'square',
  },

  peacock: {
    id: 'peacock',
    kickerLabel: 'Peacock Original',
    perksPill: 'Featured',
    accent: '#ffca00',
    accentSecondary: '#38bdf8',
    accentInk: '#111113',
    canvasBg: 'linear-gradient(180deg, #131316 0%, #0b0b0e 48%, #060608 100%)',
    glow1: 'rgba(255, 202, 0, 0.12)',
    glow2: 'rgba(98, 108, 255, 0.11)',
    scrimTint: 'rgba(10, 10, 13, 0.93)',
    ctaBg: 'linear-gradient(180deg, #ffd83d 0%, #f0b900 100%)',
    ctaBorder: 'rgba(255, 228, 120, 0.55)',
    ctaShadow: '0 10px 28px rgba(255, 202, 0, 0.28)',
    activeTabBg: 'rgba(255, 202, 0, 0.92)',
    activeTabInk: '#111113',
    rankStyle: 'silver',
    rankFill: 'rgba(255, 255, 255, 0.12)',
    rankStroke: 'rgba(255, 202, 0, 0.78)',
    rankGlow: 'rgba(255, 202, 0, 0.22)',
    cardStyle: 'vibrant',
    headerAccentLine:
      'linear-gradient(90deg, #ff3b30 0%, #ff9500 22%, #ffca00 42%, #34c759 62%, #007aff 82%, #af52de 100%)',
    monogram: 'peacock',
    monogramStyle: 'pill',
  },

  crunchyroll: {
    id: 'crunchyroll',
    kickerLabel: 'Crunchyroll Simulcast',
    perksPill: 'Sub • Dub',
    accent: '#f47521',
    accentSecondary: '#ff9a4d',
    accentInk: '#170a02',
    canvasBg: 'linear-gradient(180deg, #1b0e05 0%, #0f0905 46%, #070504 100%)',
    glow1: 'rgba(244, 117, 33, 0.24)',
    glow2: 'rgba(255, 154, 77, 0.12)',
    scrimTint: 'rgba(15, 9, 5, 0.94)',
    ctaBg: 'linear-gradient(180deg, #ff8f40 0%, #e66615 100%)',
    ctaBorder: 'rgba(255, 180, 120, 0.55)',
    ctaShadow: '0 12px 30px rgba(244, 117, 33, 0.36)',
    activeTabBg: 'rgba(244, 117, 33, 0.92)',
    activeTabInk: '#170a02',
    rankStyle: 'outline',
    rankFill: 'rgba(26, 13, 5, 0.84)',
    rankStroke: 'rgba(244, 117, 33, 0.9)',
    rankGlow: 'rgba(244, 117, 33, 0.3)',
    cardStyle: 'vibrant',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(244, 117, 33, 0.65) 50%, transparent 100%)',
    monogram: 'CR',
    monogramStyle: 'square',
  },

  mubi: {
    id: 'mubi',
    kickerLabel: 'Curated Cinema',
    perksPill: 'Auteur Pick',
    accent: '#4f5bff',
    accentSecondary: '#a4abff',
    accentInk: '#ffffff',
    canvasBg: 'linear-gradient(180deg, #090c24 0%, #060816 48%, #04050b 100%)',
    glow1: 'rgba(45, 55, 255, 0.2)',
    glow2: 'rgba(164, 171, 255, 0.08)',
    scrimTint: 'rgba(6, 7, 20, 0.94)',
    ctaBg: '#f2f2f7',
    ctaBorder: 'rgba(255, 255, 255, 0.8)',
    ctaShadow: '0 10px 26px rgba(255, 255, 255, 0.14)',
    activeTabBg: 'rgba(242, 242, 247, 0.92)',
    activeTabInk: '#090c24',
    rankStyle: 'silver',
    rankFill: 'rgba(255, 255, 255, 0.06)',
    rankStroke: 'rgba(242, 242, 247, 0.56)',
    rankGlow: 'rgba(79, 91, 255, 0.2)',
    cardStyle: 'editorial',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(242, 242, 247, 0.35) 50%, transparent 100%)',
    monogram: 'MUBI',
    monogramStyle: 'glyph',
    heroTaglineFont: 'editorial',
  },

  'youtube-premium': {
    id: 'youtube-premium',
    kickerLabel: 'YouTube Originals',
    perksPill: 'Ad-Free',
    accent: '#ff0033',
    accentSecondary: '#ff526d',
    accentInk: '#ffffff',
    canvasBg: 'linear-gradient(180deg, #16070a 0%, #0b0708 46%, #060607 100%)',
    glow1: 'rgba(255, 0, 51, 0.2)',
    glow2: 'rgba(120, 120, 128, 0.08)',
    scrimTint: 'rgba(10, 6, 7, 0.94)',
    ctaBg: 'linear-gradient(180deg, #ff214d 0%, #d9002b 100%)',
    ctaBorder: 'rgba(255, 110, 138, 0.5)',
    ctaShadow: '0 12px 30px rgba(255, 0, 51, 0.34)',
    activeTabBg: 'rgba(255, 0, 51, 0.9)',
    activeTabInk: '#ffffff',
    rankStyle: 'outline',
    rankFill: 'rgba(22, 6, 9, 0.85)',
    rankStroke: 'rgba(255, 0, 51, 0.86)',
    rankGlow: 'rgba(255, 0, 51, 0.26)',
    cardStyle: 'cinema',
    headerAccentLine: 'linear-gradient(90deg, transparent 0%, rgba(255, 0, 51, 0.55) 50%, transparent 100%)',
    monogram: '▶',
    monogramStyle: 'square',
  },

  default: {
    id: 'default',
    kickerLabel: 'Featured Collection',
    perksPill: '4K HDR',
    accent: '#0a84ff',
    accentSecondary: '#64d2ff',
    accentInk: '#ffffff',
    canvasBg: 'linear-gradient(180deg, #070d18 0%, #060810 48%, #040509 100%)',
    glow1: 'rgba(10, 132, 255, 0.22)',
    glow2: 'rgba(100, 210, 255, 0.1)',
    scrimTint: 'rgba(6, 9, 16, 0.93)',
    ctaBg: 'linear-gradient(180deg, #2e9aff 0%, #0a72e6 100%)',
    ctaBorder: 'rgba(130, 200, 255, 0.52)',
    ctaShadow: '0 12px 30px rgba(10, 132, 255, 0.34)',
    activeTabBg: 'rgba(10, 132, 255, 0.9)',
    activeTabInk: '#ffffff',
    rankStyle: 'silver',
    rankFill: 'rgba(255, 255, 255, 0.12)',
    rankStroke: 'rgba(100, 210, 255, 0.78)',
    rankGlow: 'rgba(10, 132, 255, 0.24)',
    cardStyle: 'cinema',
    monogram: 'S',
    monogramStyle: 'square',
  },
};

export function getProviderTheme(
  appId: AppId | string,
  catalogMode: 'provider' | 'discover' | 'movies' | 'series' = 'provider',
): ProviderTheme {
  if (catalogMode !== 'provider') return PROVIDER_THEMES.default;
  return PROVIDER_THEMES[appId] ?? PROVIDER_THEMES.default;
}
