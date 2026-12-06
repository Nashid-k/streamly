import type { MediaPlaybackItem, UserProfile } from '../types/tvos';

export const USER_PROFILES: UserProfile[] = [
  {
    id: 'profile-alex',
    name: 'Alex',
    initials: 'AR',
    accent: 'linear-gradient(135deg, #0a84ff, #5e5ce6)',
    role: 'Primary User',
    appleId: 'alex@icloud.com',
  },
  {
    id: 'profile-maya',
    name: 'Maya',
    initials: 'MK',
    accent: 'linear-gradient(135deg, #ff375f, #ff9f0a)',
    role: 'Family Member',
    appleId: 'maya@icloud.com',
  },
  {
    id: 'profile-guest',
    name: 'Living Room',
    initials: 'LR',
    accent: 'linear-gradient(135deg, #30d158, #64d2ff)',
    role: 'Shared Guest Profile',
    appleId: 'Shared Watchlist',
  },
];

export interface ShowCard {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  badge?: string;
  gradient: string;
  progress?: number;
  media: MediaPlaybackItem;
}

export const APPLE_TV_CONTINUE_WATCHING: ShowCard[] = [
  {
    id: 'cw-severance',
    title: 'Severance',
    subtitle: 'S2 E4 • Woe’s Hollow',
    meta: '24m left',
    badge: 'Apple TV+',
    gradient: 'linear-gradient(135deg, #0c2330 0%, #19475c 60%, #2a6e82 100%)',
    progress: 58,
    media: {
      id: 'm-severance',
      title: 'Severance — S2 E4: Woe’s Hollow',
      subtitle: 'Apple TV+ • 4K Dolby Vision',
      kind: 'video',
      durationSec: 3120,
      gradient: 'linear-gradient(125deg, #091720 0%, #143747 50%, #255a6e 100%)',
      badge: 'Dolby Vision • Atmos',
      audioFormat: 'Dolby Atmos',
      hasCaptions: true,
    },
  },
  {
    id: 'cw-silo',
    title: 'Silo',
    subtitle: 'S2 E7 • The Dive',
    meta: '31m left',
    badge: 'Apple TV+',
    gradient: 'linear-gradient(135deg, #1b1d22 0%, #383e48 60%, #5c503e 100%)',
    progress: 36,
    media: {
      id: 'm-silo',
      title: 'Silo — S2 E7: The Dive',
      subtitle: 'Apple TV+ • 4K Dolby Vision',
      kind: 'video',
      durationSec: 2940,
      gradient: 'linear-gradient(125deg, #13151a 0%, #2e333c 50%, #524535 100%)',
      badge: 'Dolby Vision • Atmos',
      audioFormat: 'Dolby Atmos',
      hasCaptions: true,
    },
  },
  {
    id: 'cw-shrinking',
    title: 'Shrinking',
    subtitle: 'S2 E9 • Full Grown',
    meta: '12m left',
    badge: 'Apple TV+',
    gradient: 'linear-gradient(135deg, #1b362b 0%, #2d624d 55%, #d48c46 100%)',
    progress: 72,
    media: {
      id: 'm-shrinking',
      title: 'Shrinking — S2 E9: Full Grown',
      subtitle: 'Apple TV+ • 4K HDR',
      kind: 'video',
      durationSec: 2040,
      gradient: 'linear-gradient(125deg, #172e25 0%, #285644 55%, #b8773b 100%)',
      badge: '4K HDR',
      audioFormat: 'Dolby Atmos',
      hasCaptions: true,
    },
  },
  {
    id: 'cw-slow-horses',
    title: 'Slow Horses',
    subtitle: 'S4 E3 • Penny for Your Thoughts',
    meta: '41m left',
    badge: 'Apple TV+',
    gradient: 'linear-gradient(135deg, #181a24 0%, #2f3548 55%, #5b3a2e 100%)',
    progress: 18,
    media: {
      id: 'm-slow-horses',
      title: 'Slow Horses — S4 E3',
      subtitle: 'Apple TV+ • 4K Dolby Vision',
      kind: 'video',
      durationSec: 2760,
      gradient: 'linear-gradient(125deg, #141620 0%, #293040 55%, #4d3228 100%)',
      badge: 'Dolby Vision',
      audioFormat: 'Dolby Atmos',
      hasCaptions: true,
    },
  },
];

export const MUSIC_ALBUMS = [
  {
    id: 'alb-1',
    title: 'Midnight Frequencies',
    artist: 'Ólafur Arnalds & Nils Frahm',
    format: 'Hi-Res Lossless 24-bit/192kHz' as const,
    gradient: 'linear-gradient(135deg, #121b33 0%, #2a3c6b 55%, #5b4b8a 100%)',
    durationSec: 284,
  },
  {
    id: 'alb-2',
    title: 'Neon Horizon (AutoMix)',
    artist: 'Apple Music Electronic',
    format: 'Dolby Atmos' as const,
    gradient: 'linear-gradient(135deg, #2b0920 0%, #7d1947 55%, #c93852 100%)',
    durationSec: 242,
  },
  {
    id: 'alb-3',
    title: 'Acoustic Sessions in Studio A',
    artist: 'Phoebe Bridgers',
    format: 'Hi-Res Lossless 24-bit/192kHz' as const,
    gradient: 'linear-gradient(135deg, #1c2420 0%, #3a5248 55%, #6e8777 100%)',
    durationSec: 265,
  },
  {
    id: 'alb-4',
    title: 'Spatial Classics: Symphony No. 9',
    artist: 'Berliner Philharmoniker',
    format: 'Spatial Audio' as const,
    gradient: 'linear-gradient(135deg, #211912 0%, #59412b 55%, #99744d 100%)',
    durationSec: 412,
  },
  {
    id: 'alb-5',
    title: 'Glass & Chrome',
    artist: 'RÜFÜS DU SOL',
    format: 'Dolby Atmos' as const,
    gradient: 'linear-gradient(135deg, #0b222e 0%, #154e66 55%, #2f8aa3 100%)',
    durationSec: 318,
  },
];

export const PODCAST_SHOWS = [
  {
    id: 'pod-1',
    title: 'Design & Silicon',
    host: 'Cupertino Studio',
    episode: 'Ep. 142 • Liquid Glass & Spatial Depth',
    isVideo: true,
    smartDownloaded: true,
    durationSec: 2760,
    gradient: 'linear-gradient(135deg, #23113b 0%, #4b2078 55%, #7f38b8 100%)',
  },
  {
    id: 'pod-2',
    title: 'Acquired',
    host: 'Ben Gilbert & David Rosenthal',
    episode: 'Apple TV & The Living Room',
    isVideo: true,
    smartDownloaded: true,
    durationSec: 5400,
    gradient: 'linear-gradient(135deg, #0f2521 0%, #1d574c 55%, #308a77 100%)',
  },
  {
    id: 'pod-3',
    title: '99% Invisible',
    host: 'Roman Mars',
    episode: 'Ep. 598 • Television Safe Areas',
    isVideo: false,
    smartDownloaded: true,
    durationSec: 2140,
    gradient: 'linear-gradient(135deg, #2e1d12 0%, #6b4125 55%, #b36b3c 100%)',
  },
  {
    id: 'pod-4',
    title: 'Waveform: The MKBHD Podcast',
    host: 'Marques Brownlee',
    episode: '4K OLED & Apple TV 4K',
    isVideo: true,
    smartDownloaded: false,
    durationSec: 3620,
    gradient: 'linear-gradient(135deg, #1b1b22 0%, #3a3a4a 55%, #c93030 100%)',
  },
];

export type ScreenSaverCategory = 'shuffle' | 'aerials' | 'memories' | 'portraits' | 'snoopy';

export interface ScreenSaverScene {
  id: string;
  category: Exclude<ScreenSaverCategory, 'shuffle'>;
  title: string;
  location: string;
  gradient: string;
  accent: string;
}

export const SCREENSAVER_SCENES: ScreenSaverScene[] = [
  {
    id: 'ss-aerial-1',
    category: 'aerials',
    title: 'Tahiti Coastline',
    location: 'French Polynesia • 4K Dolby Vision Aerial',
    gradient: 'radial-gradient(circle at 68% 35%, #2ba8c9 0%, #0d4a6b 45%, #061c2e 100%)',
    accent: '#64d2ff',
  },
  {
    id: 'ss-aerial-2',
    category: 'aerials',
    title: 'Dolomites at Dusk',
    location: 'Northern Italy • 4K HDR Aerial',
    gradient: 'linear-gradient(160deg, #1a1b36 0%, #4b3869 42%, #b5655d 78%, #1e1824 100%)',
    accent: '#ff9f68',
  },
  {
    id: 'ss-memories-1',
    category: 'memories',
    title: 'Big Sur Weekend',
    location: 'Memories • Personalized from iPhone',
    gradient: 'linear-gradient(145deg, #0f2c33 0%, #275e63 48%, #8ea37e 100%)',
    accent: '#a8e6cf',
  },
  {
    id: 'ss-portraits-1',
    category: 'portraits',
    title: 'Maya & Alex',
    location: 'Portraits • Depth Effect',
    gradient: 'linear-gradient(135deg, #281b2e 0%, #5c3a5e 52%, #b57b70 100%)',
    accent: '#ffd3b6',
  },
  {
    id: 'ss-snoopy-1',
    category: 'snoopy',
    title: 'Snoopy & Woodstock',
    location: 'Peanuts • Animated Screen Saver',
    gradient: 'linear-gradient(175deg, #1d5ca8 0%, #4d91d9 58%, #347843 59%, #23592f 100%)',
    accent: '#ffd60a',
  },
];

export const HOMEKIT_SCENES = [
  { id: 'hk-movie', name: 'Movie Night', detail: 'Living Room Lights 15%', active: true },
  { id: 'hk-bright', name: 'Evening Relax', detail: 'Warm 40%', active: false },
  { id: 'hk-goodnight', name: 'Good Night', detail: 'All Off • Lock Doors', active: false },
];

export const HOMEKIT_CAMERAS = [
  { id: 'cam-front', name: 'Front Door', status: 'Live • Motion Clear', gradient: 'linear-gradient(135deg, #16242b 0%, #2b444f 100%)' },
  { id: 'cam-patio', name: 'Back Patio', status: 'Live • Quiet', gradient: 'linear-gradient(135deg, #17261f 0%, #294537 100%)' },
];
