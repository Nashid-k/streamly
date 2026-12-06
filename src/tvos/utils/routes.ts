import { APPS } from '../data/apps';
import type { AppId, MediaPlaybackItem, TopShelfHeroItem } from '../types/tvos';

export interface RouteStateSnapshot {
  activeApp: AppId | null;
  infoStack: TopShelfHeroItem[];
  showSearch: boolean;
  showControlCenter: boolean;
  activeMedia: MediaPlaybackItem | null;
  showScreenSaver: boolean;
}

export const INITIAL_ROUTE_SNAPSHOT: RouteStateSnapshot = {
  activeApp: null,
  infoStack: [],
  showSearch: false,
  showControlCenter: false,
  activeMedia: null,
  showScreenSaver: false,
};

export function snapshotToPath(snap: RouteStateSnapshot): string {
  if (snap.showScreenSaver) return '/screensaver';
  if (snap.activeMedia) {
    if (snap.activeMedia.kind === 'music') {
      return `/player/music/${encodeURIComponent(snap.activeMedia.id)}`;
    }
    return `/player/${encodeURIComponent(snap.activeMedia.id)}`;
  }
  if (snap.showControlCenter) return '/control-center';
  if (snap.showSearch) return '/search';
  if (snap.infoStack.length > 0) {
    const top = snap.infoStack[snap.infoStack.length - 1];
    if (top.tmdbId && top.mediaType) {
      return `/info/${top.mediaType}/${top.tmdbId}`;
    }
    return `/info/${encodeURIComponent(top.id)}`;
  }
  if (snap.activeApp) return `/app/${snap.activeApp}`;
  return '/';
}

export function parseInitialRoute(pathname: string): RouteStateSnapshot {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const parts = clean.split('/').filter(Boolean);

  if (parts[0] === 'app' && parts[1]) {
    const valid = APPS.find((a) => a.id === parts[1]);
    if (valid) {
      return { ...INITIAL_ROUTE_SNAPSHOT, activeApp: valid.id };
    }
  }

  if (parts[0] === 'search') {
    return { ...INITIAL_ROUTE_SNAPSHOT, showSearch: true };
  }

  if (parts[0] === 'control-center') {
    return { ...INITIAL_ROUTE_SNAPSHOT, showControlCenter: true };
  }

  if (parts[0] === 'screensaver') {
    return { ...INITIAL_ROUTE_SNAPSHOT, showScreenSaver: true };
  }

  if (parts[0] === 'info' && (parts[1] === 'movie' || parts[1] === 'tv') && parts[2]) {
    const tmdbId = Number(parts[2]);
    if (Number.isFinite(tmdbId) && tmdbId > 0) {
      return {
        ...INITIAL_ROUTE_SNAPSHOT,
        infoStack: [
          {
            id: `route-${parts[1]}-${tmdbId}`,
            tmdbId,
            mediaType: parts[1],
            title: 'Loading...',
            subtitle: '',
            category: parts[1] === 'tv' ? 'Series' : 'Movie',
            gradient: 'linear-gradient(120deg, #101826, #1f334d)',
            accentColor: '#0a84ff',
          },
        ],
      };
    }
  }

  return INITIAL_ROUTE_SNAPSHOT;
}
