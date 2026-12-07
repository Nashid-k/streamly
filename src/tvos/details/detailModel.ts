import type { TmdbEpisode, TmdbMediaDetails, TmdbMediaItem } from '../types/tvos';
import { progressPct, remainingSeconds } from '../../utils/resumeProgress';

/* Pure model helpers for the tvOS detail page. Keeping the date/runtime/fact
   formatting and the resume-target math here means the component only renders
   and the playback contract is unit-testable without a browser. */

export interface WatchedEntry {
  timestamp?: number | null;
  savedSeason?: number | null;
  savedEpisode?: number | null;
  watchedEpisodes?: Record<string, number[]> | null;
  durationMins?: number | null;
  runtime?: number | null;
  duration?: string | number | null;
}

export interface FactRow {
  label: string;
  value: string;
  uppercase?: boolean;
}

export interface ResumeTarget {
  timestamp: number;
  season: number | null;
  episode: number | null;
  sameSeason: boolean;
  progress: number;
  remainingSeconds: number | null;
}

export function formatRuntime(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatDate(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function buildFactRows(
  details: TmdbMediaDetails | null,
  mediaType: 'movie' | 'tv' | undefined,
): FactRow[] {
  if (!details) return [];
  const rows: FactRow[] = [];
  const isTv = mediaType === 'tv';

  if (details.status) rows.push({ label: 'Status', value: details.status });
  if (isTv) {
    if (details.releaseDate) rows.push({ label: 'First Aired', value: formatDate(details.releaseDate) });
    if (details.lastAirDate) rows.push({ label: 'Last Aired', value: formatDate(details.lastAirDate) });
    const seasonCount = details.seasons?.length || details.numberOfSeasons || 0;
    if (seasonCount > 0) rows.push({ label: 'Seasons', value: String(seasonCount) });
    if (details.episodesCount) rows.push({ label: 'Episodes', value: String(details.episodesCount) });
    if (details.episodeRuntimeMinutes) {
      rows.push({ label: 'Episode Runtime', value: formatRuntime(details.episodeRuntimeMinutes) });
    }
  } else {
    if (details.runtimeMinutes) rows.push({ label: 'Runtime', value: formatRuntime(details.runtimeMinutes) });
    if (details.releaseDate) rows.push({ label: 'Release Date', value: formatDate(details.releaseDate) });
  }

  if (details.certification) rows.push({ label: 'Certification', value: details.certification });
  if (details.spokenLanguages.length > 0) {
    rows.push({
      label: details.spokenLanguages.length > 1 ? 'Languages' : 'Language',
      value: details.spokenLanguages.join(', '),
    });
  }
  if (details.productionCountries.length > 0) {
    rows.push({ label: 'Country', value: details.productionCountries.join(', ') });
  }
  if (details.collection) rows.push({ label: 'Collection', value: details.collection.name });
  if (details.voteCount > 0) {
    rows.push({ label: 'TMDB Votes', value: details.voteCount.toLocaleString() });
  }
  return rows;
}

export function describeResume(
  watchedEntry: WatchedEntry | null | undefined,
  mediaType: 'movie' | 'tv' | undefined,
  selectedSeason: number,
  runtimeMinutes?: number,
): ResumeTarget | null {
  if (!watchedEntry) return null;
  const timestamp = Number(watchedEntry.timestamp) || 0;
  if (timestamp <= 0) return null;

  const withRuntime: WatchedEntry = {
    ...watchedEntry,
    durationMins: watchedEntry.durationMins || runtimeMinutes,
  };
  const base = {
    timestamp,
    progress: progressPct(withRuntime),
    remainingSeconds: remainingSeconds(withRuntime),
  };

  if (mediaType !== 'tv') {
    return { ...base, season: null, episode: null, sameSeason: true };
  }

  const season = Number(watchedEntry.savedSeason) || null;
  const episode = Number(watchedEntry.savedEpisode) || null;
  if (!season || !episode) return null;
  return {
    ...base,
    season,
    episode,
    sameSeason: season === Number(selectedSeason),
  };
}

export function pickPlaybackEpisode(
  episodes: TmdbEpisode[],
  resume: ResumeTarget | null,
): TmdbEpisode | null {
  if (resume?.season != null) {
    return episodes.find((episode) => episode.episodeNumber === resume.episode) || episodes[0] || null;
  }
  return episodes[0] || null;
}

export interface PlaybackEpisode {
  number: number;
  title: string;
  name: string;
  still?: string;
  overview?: string;
  airDate?: string;
  runtimeMinutes?: number;
  voteAverage?: number;
}

/* The player's episodes pane reads `number`, `title`, `still` and `airDate`
   (not the detail card's `name`/`stillUrl`). One conversion keeps both surfaces
   in sync, including the aired-date gate the player uses for paging. */
export function buildPlaybackEpisodes(episodes: TmdbEpisode[]): PlaybackEpisode[] {
  return episodes.map((episode) => ({
    number: episode.episodeNumber,
    title: episode.name,
    name: episode.name,
    still: episode.stillUrl || undefined,
    overview: episode.overview || undefined,
    airDate: episode.airDate || undefined,
    runtimeMinutes: episode.runtimeMinutes || undefined,
    voteAverage: episode.voteAverage || undefined,
  }));
}

export function withoutCurrentTitle(
  titles: TmdbMediaItem[],
  tmdbId: number | undefined,
  mediaType: 'movie' | 'tv' | undefined,
): TmdbMediaItem[] {
  if (!tmdbId) return titles;
  return titles.filter((title) => !(title.id === tmdbId && title.mediaType === mediaType));
}

export function castMonogram(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return '?';
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
