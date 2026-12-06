import tmdb from '../../api/tmdbClient';
import type { TmdbEpisode, TmdbMediaDetails, TmdbMediaItem } from '../types/tvos';

export const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';
export const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
export const TMDB_IMG_PROFILE = 'https://image.tmdb.org/t/p/w185';

const cache = new Map<string, unknown>();

/* TVOS reads go through the app's single TMDB client (`src/api/tmdbClient.js`):
   same-origin `/api/tmdb` proxy, build-time key in production, no per-service
   hardcoded key, and the app's shared language/timeout handling. The demo
   folder's key must never be imported into the app. */
async function tmdbFetch<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const cacheKey = `${path}::${JSON.stringify(params)}`;
  if (cache.has(cacheKey)) {
    return cache.get(cacheKey) as T;
  }
  const data = (await tmdb(path, params)) as T;
  cache.set(cacheKey, data);
  return data;
}

interface RawTmdbResult {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  backdrop_path?: string | null;
  poster_path?: string | null;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  media_type?: 'movie' | 'tv' | 'person';
}

function mapRawItem(
  raw: RawTmdbResult,
  fallbackType: 'movie' | 'tv',
  providerId?: number,
  providerName?: string,
): TmdbMediaItem {
  const mediaType = raw.media_type === 'movie' || raw.media_type === 'tv' ? raw.media_type : fallbackType;
  const date = raw.release_date || raw.first_air_date || '';
  return {
    id: raw.id,
    mediaType,
    title: raw.title || raw.name || 'Untitled',
    overview: raw.overview || '',
    backdropUrl: raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}` : null,
    posterUrl: raw.poster_path ? `${TMDB_IMG_POSTER}${raw.poster_path}` : null,
    voteAverage: typeof raw.vote_average === 'number' ? Math.round(raw.vote_average * 10) / 10 : 0,
    releaseYear: date ? date.slice(0, 4) : '',
    providerId,
    providerName,
  };
}

export async function fetchProviderCatalog(
  providerId: number,
  providerName: string,
): Promise<{ movies: TmdbMediaItem[]; tv: TmdbMediaItem[]; featured: TmdbMediaItem[] }> {
  const [movieRes, tvRes] = await Promise.all([
    tmdbFetch<{ results: RawTmdbResult[] }>('/discover/movie', {
      with_watch_providers: providerId,
      watch_region: 'US',
      sort_by: 'popularity.desc',
      page: 1,
    }),
    tmdbFetch<{ results: RawTmdbResult[] }>('/discover/tv', {
      with_watch_providers: providerId,
      watch_region: 'US',
      sort_by: 'popularity.desc',
      page: 1,
    }),
  ]);

  const movies = (movieRes.results || [])
    .filter((r) => r.backdrop_path || r.poster_path)
    .map((r) => mapRawItem(r, 'movie', providerId, providerName));

  const tv = (tvRes.results || [])
    .filter((r) => r.backdrop_path || r.poster_path)
    .map((r) => mapRawItem(r, 'tv', providerId, providerName));

  // Interleave top TV & Movies with backdrops for Top Shelf / Hero
  const combined = [...tv.slice(0, 4), ...movies.slice(0, 4)].filter((item) => item.backdropUrl);
  return { movies, tv, featured: combined.slice(0, 6) };
}

export async function fetchTrendingAll(): Promise<TmdbMediaItem[]> {
  const res = await tmdbFetch<{ results: RawTmdbResult[] }>('/trending/all/week');
  return (res.results || [])
    .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
    .map((r) => mapRawItem(r, r.media_type === 'tv' ? 'tv' : 'movie'));
}

export async function searchTmdbMulti(query: string): Promise<TmdbMediaItem[]> {
  if (!query.trim()) return fetchTrendingAll();
  const res = await tmdbFetch<{ results: RawTmdbResult[] }>('/search/multi', {
    query: query.trim(),
    include_adult: 'false',
  });
  return (res.results || [])
    .filter((r) => (r.media_type === 'movie' || r.media_type === 'tv') && (r.backdrop_path || r.poster_path))
    .map((r) => mapRawItem(r, r.media_type === 'tv' ? 'tv' : 'movie'));
}

export async function fetchTrailerKey(id: number, mediaType: 'movie' | 'tv'): Promise<string | null> {
  try {
    const res = await tmdbFetch<{
      results: { key: string; site: string; type: string; official?: boolean }[];
    }>(`/${mediaType}/${id}/videos`);
    const trailer =
      (res.results || []).find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
      (res.results || []).find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
      (res.results || []).find((v) => v.site === 'YouTube');
    return trailer?.key ?? null;
  } catch {
    return null;
  }
}

interface RawDetails {
  title?: string;
  name?: string;
  backdrop_path?: string | null;
  poster_path?: string | null;
  tagline?: string;
  genres?: { name: string }[];
  runtime?: number;
  number_of_seasons?: number;
  seasons?: { season_number: number; name: string; episode_count: number }[];
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  overview?: string;
}

interface RawCredits {
  cast?: { id: number; name: string; character?: string; profile_path?: string | null }[];
  crew?: { name: string; job?: string }[];
}

export async function fetchMediaDetails(
  id: number,
  mediaType: 'movie' | 'tv',
): Promise<TmdbMediaDetails> {
  const [raw, credits, similarRes] = await Promise.all([
    tmdbFetch<RawDetails>(`/${mediaType}/${id}`),
    tmdbFetch<RawCredits>(`/${mediaType}/${id}/credits`).catch(() => ({ cast: [], crew: [] })),
    tmdbFetch<{ results?: RawTmdbResult[] }>(`/${mediaType}/${id}/similar`).catch(() => ({ results: [] })),
  ]);

  const date = raw.release_date || raw.first_air_date || '';
  const seasons =
    mediaType === 'tv'
      ? (raw.seasons || [])
          .filter((s) => s.season_number > 0)
          .map((s) => ({ seasonNumber: s.season_number, name: s.name, episodeCount: s.episode_count }))
      : undefined;
  const creators = (credits.crew || [])
    .filter((c) => (mediaType === 'tv' ? c.job === 'Executive Producer' : c.job === 'Director'))
    .map((c) => c.name);

  return {
    title: raw.title || raw.name,
    backdropUrl: raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}` : null,
    posterUrl: raw.poster_path ? `${TMDB_IMG_POSTER}${raw.poster_path}` : null,
    tagline: raw.tagline || '',
    genres: (raw.genres || []).map((g) => g.name),
    runtimeMinutes: raw.runtime || undefined,
    numberOfSeasons: raw.number_of_seasons,
    seasons,
    releaseYear: date ? date.slice(0, 4) : '',
    voteAverage:
      typeof raw.vote_average === 'number' ? Math.round(raw.vote_average * 10) / 10 : 0,
    overview: raw.overview || '',
    directorOrCreator: creators.slice(0, 2).join(', '),
    cast: (credits.cast || []).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character || '',
      profileUrl: c.profile_path ? `${TMDB_IMG_PROFILE}${c.profile_path}` : null,
    })),
    similar: (similarRes.results || [])
      .filter((r) => r.backdrop_path || r.poster_path)
      .map((r) => mapRawItem(r, mediaType)),
  };
}

export async function fetchTvSeasonEpisodes(id: number, season: number): Promise<TmdbEpisode[]> {
  try {
    const raw = await tmdbFetch<{
      episodes?: {
        id: number;
        episode_number: number;
        season_number: number;
        name: string;
        overview?: string;
        still_path?: string | null;
        runtime?: number;
        air_date?: string;
      }[];
    }>(`/tv/${id}/season/${season}`);
    return (raw.episodes || []).map((ep) => ({
      id: ep.id,
      episodeNumber: ep.episode_number,
      seasonNumber: ep.season_number,
      name: ep.name,
      overview: ep.overview || '',
      stillUrl: ep.still_path ? `${TMDB_IMG_BACKDROP}${ep.still_path}` : null,
      runtimeMinutes: ep.runtime || undefined,
      airDate: ep.air_date || undefined,
    }));
  } catch {
    return [];
  }
}
