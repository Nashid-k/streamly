import tmdb from '../../api/tmdbClient';
import { logWarn } from '../../utils/debugLogger';
import type {
  TmdbEpisode,
  TmdbMediaDetails,
  TmdbMediaItem,
  TmdbPersonLink,
  TmdbPersonSearchItem,
  TmdbProductionCompany,
} from '../types/tvos';

export const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';
export const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
export const TMDB_IMG_PROFILE = 'https://image.tmdb.org/t/p/w185';
export const TMDB_IMG_LOGO = 'https://image.tmdb.org/t/p/w500';

const MAX_CACHE_ENTRIES = 250;
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

function cacheSet(key: string, value: unknown): void {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, value);
}

/* TVOS reads go through the app's single TMDB client (`src/api/tmdbClient.js`):
   same-origin `/api/tmdb` proxy, build-time key in production, no per-service
   hardcoded key, and the app's shared language/timeout handling. The demo
   folder's key must never be imported into the app. */
async function tmdbFetch<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const cacheKey = `${path}::${JSON.stringify(params)}`;
  if (cache.has(cacheKey)) {
    const hit = cache.get(cacheKey) as T;
    // Refresh LRU order on read
    cache.delete(cacheKey);
    cache.set(cacheKey, hit);
    return hit;
  }
  const existing = inflight.get(cacheKey);
  if (existing) {
    return existing as Promise<T>;
  }
  const pending = (tmdb(path, params) as Promise<T>)
    .then((data) => {
      cacheSet(cacheKey, data);
      return data;
    })
    .finally(() => {
      inflight.delete(cacheKey);
    });
  inflight.set(cacheKey, pending);
  return pending;
}

interface RawTmdbResult {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  backdrop_path?: string | null;
  poster_path?: string | null;
  profile_path?: string | null;
  known_for_department?: string;
  known_for?: Array<{ title?: string; name?: string }>;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  media_type?: 'movie' | 'tv' | 'person';
  popularity?: number;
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

const WATCH_REGION = 'US';
const MONETIZATION = 'flatrate|ads|free';

export async function fetchProviderCatalog(
  providerId: number,
  providerName: string,
): Promise<{ movies: TmdbMediaItem[]; tv: TmdbMediaItem[]; featured: TmdbMediaItem[] }> {
  const [movieRes, tvRes] = await Promise.all([
    tmdbFetch<{ results: RawTmdbResult[] }>('/discover/movie', {
      with_watch_providers: providerId,
      watch_region: WATCH_REGION,
      with_watch_monetization_types: MONETIZATION,
      sort_by: 'popularity.desc',
      page: 1,
    }),
    tmdbFetch<{ results: RawTmdbResult[] }>('/discover/tv', {
      with_watch_providers: providerId,
      watch_region: WATCH_REGION,
      with_watch_monetization_types: MONETIZATION,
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

  // Keep a deeper provider-specific candidate pool. HomeScreen assigns
  // overlapping titles to one provider so each dock app can show distinct
  // hero artwork rather than repeating the same global hits.
  const combined = [...tv, ...movies]
    .filter((item) => item.backdropUrl)
    .sort((a, b) => b.voteAverage - a.voteAverage || a.title.localeCompare(b.title));
  return { movies, tv, featured: combined.slice(0, 36) };
}

export interface CatalogRail {
  id: string;
  title: string;
  subtitle?: string;
  items: TmdbMediaItem[];
  page: number;
  hasMore: boolean;
  mediaType: 'movie' | 'tv' | 'all';
  /** Internal query descriptor for loading more pages. */
  query: CatalogRailQuery;
  /** When true, render items as a ranked Top 10 list. */
  ranked?: boolean;
}

export type CatalogRailQuery =
  | { kind: 'trending'; mediaType: 'all' | 'movie' | 'tv'; timeWindow?: 'day' | 'week' }
  | { kind: 'top_rated'; mediaType: 'movie' | 'tv' }
  | {
      kind: 'discover';
      mediaType: 'movie' | 'tv';
      providerId?: number;
      providerName?: string;
      sortBy?: string;
      genreId?: number;
      fromYear?: number;
      toYear?: number;
      voteCountGte?: number;
      voteAverageGte?: number;
      withOriginalLanguage?: string;
      monetization?: string;
      watchRegion?: string;
    };

function dedupeItems(items: TmdbMediaItem[]): TmdbMediaItem[] {
  const seen = new Set<string>();
  const out: TmdbMediaItem[] = [];
  for (const item of items) {
    const k = `${item.mediaType}:${item.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

async function fetchDiscoverPage(
  query: Extract<CatalogRailQuery, { kind: 'discover' }>,
  page = 1,
): Promise<{ items: TmdbMediaItem[]; page: number; hasMore: boolean }> {
  const params: Record<string, string | number> = {
    page,
    include_adult: 'false',
    include_video: 'false',
    sort_by: query.sortBy || 'popularity.desc',
  };
  if (query.providerId) {
    params.with_watch_providers = query.providerId;
    params.watch_region = query.watchRegion || WATCH_REGION;
    params.with_watch_monetization_types = query.monetization || MONETIZATION;
  }
  if (query.genreId) params.with_genres = query.genreId;
  if (query.fromYear) {
    params[query.mediaType === 'tv' ? 'first_air_date.gte' : 'primary_release_date.gte'] =
      `${query.fromYear}-01-01`;
  }
  if (query.toYear) {
    params[query.mediaType === 'tv' ? 'first_air_date.lte' : 'primary_release_date.lte'] =
      `${query.toYear}-12-31`;
  }
  if (query.voteCountGte) params['vote_count.gte'] = query.voteCountGte;
  if (query.voteAverageGte) params['vote_average.gte'] = query.voteAverageGte;
  if (query.withOriginalLanguage) params.with_original_language = query.withOriginalLanguage;

  const res = await tmdbFetch<{ results?: RawTmdbResult[]; page?: number; total_pages?: number }>(
    `/discover/${query.mediaType}`,
    params,
  );
  const items = dedupeItems(
    (res.results || [])
      .filter((r) => r.backdrop_path || r.poster_path)
      .map((r) => mapRawItem(r, query.mediaType, query.providerId, query.providerName)),
  );
  const totalPages = Math.min(Number(res.total_pages || 1), 20);
  const current = Number(res.page || page);
  return { items, page: current, hasMore: current < totalPages };
}

async function fetchTrendingItems(
  mediaType: 'all' | 'movie' | 'tv',
  page = 1,
  timeWindow: 'day' | 'week' = 'week',
): Promise<{ items: TmdbMediaItem[]; page: number; hasMore: boolean }> {
  const res = await tmdbFetch<{ results?: RawTmdbResult[]; page?: number; total_pages?: number }>(
    `/trending/${mediaType}/${timeWindow}`,
    { page },
  );
  const items = dedupeItems(
    (res.results || [])
      .filter((r) => (r.media_type === 'movie' || r.media_type === 'tv') && (r.backdrop_path || r.poster_path))
      .map((r) => mapRawItem(r, r.media_type === 'tv' ? 'tv' : 'movie')),
  );
  const totalPages = Math.min(Number(res.total_pages || 1), 20);
  const current = Number(res.page || page);
  return { items, page: current, hasMore: current < totalPages };
}

async function fetchTopRatedItems(
  mediaType: 'movie' | 'tv',
  page = 1,
): Promise<{ items: TmdbMediaItem[]; page: number; hasMore: boolean }> {
  const res = await tmdbFetch<{ results?: RawTmdbResult[]; page?: number; total_pages?: number }>(
    `/${mediaType}/top_rated`,
    { page },
  );
  const items = dedupeItems(
    (res.results || [])
      .filter((r) => r.backdrop_path || r.poster_path)
      .map((r) => mapRawItem(r, mediaType)),
  );
  const totalPages = Math.min(Number(res.total_pages || 1), 20);
  const current = Number(res.page || page);
  return { items, page: current, hasMore: current < totalPages };
}

export async function fetchCatalogRailPage(
  query: CatalogRailQuery,
  page = 1,
): Promise<{ items: TmdbMediaItem[]; page: number; hasMore: boolean }> {
  if (query.kind === 'trending') return fetchTrendingItems(query.mediaType, page, query.timeWindow || 'week');
  if (query.kind === 'top_rated') return fetchTopRatedItems(query.mediaType, page);
  return fetchDiscoverPage(query, page);
}

export async function buildCatalogRail(
  id: string,
  title: string,
  query: CatalogRailQuery,
  subtitle?: string,
  options?: { ranked?: boolean; limit?: number },
): Promise<CatalogRail | null> {
  try {
    const res = await fetchCatalogRailPage(query, 1);
    let items = res.items;
    if (options?.limit) items = items.slice(0, options.limit);
    if (items.length === 0) return null;
    return {
      id,
      title,
      subtitle,
      items,
      page: res.page,
      hasMore: options?.limit ? false : res.hasMore,
      mediaType: query.kind === 'discover' ? query.mediaType : query.mediaType,
      query,
      ranked: options?.ranked,
    };
  } catch (error) {
    logWarn('tvos:tmdb', `Rail "${title}" failed to load; skipping.`, {
      message: (error as { message?: string })?.message,
      id,
    });
    return null;
  }
}

const PROVIDER_GENRES_MOVIE: Array<{ id: number; name: string }> = [
  { id: 28, name: 'Action' },
  { id: 35, name: 'Comedy' },
  { id: 18, name: 'Drama' },
  { id: 27, name: 'Horror' },
  { id: 878, name: 'Sci-Fi' },
  { id: 10749, name: 'Romance' },
  { id: 53, name: 'Thriller' },
  { id: 16, name: 'Animation' },
  { id: 10751, name: 'Family' },
  { id: 99, name: 'Documentary' },
  { id: 80, name: 'Crime' },
  { id: 14, name: 'Fantasy' },
];

const PROVIDER_GENRES_TV: Array<{ id: number; name: string }> = [
  { id: 10759, name: 'Action & Adventure' },
  { id: 35, name: 'Comedy' },
  { id: 18, name: 'Drama' },
  { id: 80, name: 'Crime' },
  { id: 10765, name: 'Sci-Fi & Fantasy' },
  { id: 9648, name: 'Mystery' },
  { id: 16, name: 'Animation' },
  { id: 10762, name: 'Kids' },
  { id: 99, name: 'Documentary' },
  { id: 10764, name: 'Reality' },
];

export interface ProviderRailBlueprint {
  id: string;
  title: string;
  subtitle?: string;
  query: CatalogRailQuery;
  ranked?: boolean;
  limit?: number;
}

export function buildProviderRailBlueprints(
  providerId: number,
  providerName: string,
): ProviderRailBlueprint[] {
  const year = new Date().getFullYear();
  const blueprints: ProviderRailBlueprint[] = [
    {
      id: `p-${providerId}-top10-movie`,
      title: `Top 10 Movies`,
      subtitle: `The most-watched movies right now`,
      query: { kind: 'discover', mediaType: 'movie', providerId, providerName, sortBy: 'popularity.desc' },
      ranked: true,
      limit: 10,
    },
    {
      id: `p-${providerId}-top10-tv`,
      title: `Top 10 Series`,
      subtitle: `The series everyone is watching right now`,
      query: { kind: 'discover', mediaType: 'tv', providerId, providerName, sortBy: 'popularity.desc' },
      ranked: true,
      limit: 10,
    },
    {
      id: `p-${providerId}-popular-movie`,
      title: `Popular Movies`,
      subtitle: `What viewers are watching right now`,
      query: { kind: 'discover', mediaType: 'movie', providerId, providerName, sortBy: 'popularity.desc' },
    },
    {
      id: `p-${providerId}-popular-tv`,
      title: `Popular Series`,
      subtitle: `Binge-worthy series streaming now`,
      query: { kind: 'discover', mediaType: 'tv', providerId, providerName, sortBy: 'popularity.desc' },
    },
    {
      id: `p-${providerId}-top-movie`,
      title: `Top Rated Movies`,
      subtitle: `Critically loved films worth your time`,
      query: { kind: 'discover', mediaType: 'movie', providerId, providerName, sortBy: 'vote_average.desc', voteCountGte: 100 },
    },
    {
      id: `p-${providerId}-top-tv`,
      title: `Top Rated Series`,
      subtitle: `Highly rated shows to binge`,
      query: { kind: 'discover', mediaType: 'tv', providerId, providerName, sortBy: 'vote_average.desc', voteCountGte: 50 },
    },
    {
      id: `p-${providerId}-new-movie`,
      title: `New Movies`,
      subtitle: `Recent movie arrivals`,
      query: { kind: 'discover', mediaType: 'movie', providerId, providerName, sortBy: 'primary_release_date.desc', fromYear: year - 1, voteCountGte: 5 },
    },
    {
      id: `p-${providerId}-new-tv`,
      title: `New Series`,
      subtitle: `Fresh series and recent seasons`,
      query: { kind: 'discover', mediaType: 'tv', providerId, providerName, sortBy: 'first_air_date.desc', fromYear: year - 1, voteCountGte: 5 },
    },
  ];

  // A curated spread of genre rails so the page feels rich and provider-specific.
  // Pick a deterministic mix per provider so each service feels distinct.
  const movieGenres = pickGenresForProvider(providerId, PROVIDER_GENRES_MOVIE, 4);
  const tvGenres = pickGenresForProvider(providerId + 7, PROVIDER_GENRES_TV, 3);
  for (const g of movieGenres) {
    blueprints.push({
      id: `p-${providerId}-movie-genre-${g.id}`,
      title: `${g.name} Movies`,
      subtitle: `${g.name} picks worth watching now`,
      query: { kind: 'discover', mediaType: 'movie', providerId, providerName, sortBy: 'popularity.desc', genreId: g.id },
    });
  }
  for (const g of tvGenres) {
    blueprints.push({
      id: `p-${providerId}-tv-genre-${g.id}`,
      title: `${g.name} Series`,
      subtitle: `${g.name} series to dive into`,
      query: { kind: 'discover', mediaType: 'tv', providerId, providerName, sortBy: 'popularity.desc', genreId: g.id },
    });
  }

  return blueprints;
}

function pickGenresForProvider<T>(seed: number, list: T[], count: number): T[] {
  // Simple deterministic shuffle so different providers surface different mixes.
  const arr = list.slice();
  let s = Math.abs(seed) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count);
}

export function buildHomeRailBlueprints(): ProviderRailBlueprint[] {
  const year = new Date().getFullYear();
  return [
    { id: 'home-top10-movies', title: 'Top 10 Movies Today', subtitle: 'The most-watched movies right now', query: { kind: 'trending', mediaType: 'movie', timeWindow: 'day' }, ranked: true, limit: 10 },
    { id: 'home-top10-tv', title: 'Top 10 Series Today', subtitle: 'Series everyone is watching right now', query: { kind: 'trending', mediaType: 'tv', timeWindow: 'day' }, ranked: true, limit: 10 },
    { id: 'home-trending-all', title: 'Trending Now', subtitle: 'What everyone is watching this week', query: { kind: 'trending', mediaType: 'all', timeWindow: 'week' } },
    { id: 'home-trending-movies', title: 'Trending Movies', subtitle: 'Popular movies right now', query: { kind: 'trending', mediaType: 'movie', timeWindow: 'week' } },
    { id: 'home-trending-tv', title: 'Trending Series', subtitle: 'Series people are talking about', query: { kind: 'trending', mediaType: 'tv', timeWindow: 'week' } },
    { id: 'home-top-movies', title: 'Top Rated Movies', subtitle: 'All-time audience favorites', query: { kind: 'top_rated', mediaType: 'movie' } },
    { id: 'home-top-tv', title: 'Top Rated Series', subtitle: 'Critically acclaimed series', query: { kind: 'top_rated', mediaType: 'tv' } },
    { id: 'home-new-movies', title: 'New Movies', subtitle: `Fresh releases from ${year - 1}-${year}`, query: { kind: 'discover', mediaType: 'movie', sortBy: 'primary_release_date.desc', fromYear: year - 1, voteCountGte: 20 } },
    { id: 'home-new-tv', title: 'New Series', subtitle: 'Recently released series', query: { kind: 'discover', mediaType: 'tv', sortBy: 'first_air_date.desc', fromYear: year - 1, voteCountGte: 20 } },
    { id: 'home-action-movies', title: 'Action & Adventure Movies', subtitle: 'Big thrills and high stakes', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 28 } },
    { id: 'home-comedy-movies', title: 'Comedy Movies', subtitle: 'Laugh-out-loud picks', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 35 } },
    { id: 'home-horror-movies', title: 'Horror Movies', subtitle: 'For when you want a scare', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 27 } },
    { id: 'home-scifi-movies', title: 'Sci-Fi Movies', subtitle: 'Futures, frontiers, and big ideas', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 878 } },
    { id: 'home-romance-movies', title: 'Romance Movies', subtitle: 'Love stories worth watching', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 10749 } },
    { id: 'home-animation-movies', title: 'Animation Movies', subtitle: 'Animated favorites for every age', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 16 } },
    { id: 'home-drama-tv', title: 'Drama Series', subtitle: 'Stories that stay with you', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 18 } },
    { id: 'home-crime-tv', title: 'Crime Series', subtitle: 'Mysteries, investigations, and twists', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 80 } },
    { id: 'home-scifi-tv', title: 'Sci-Fi & Fantasy Series', subtitle: 'Other worlds and epic sagas', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 10765 } },
    { id: 'home-comedy-tv', title: 'Comedy Series', subtitle: 'Easy watches and sharp laughs', query: { kind: 'discover', mediaType: 'tv', sortBy: 'popularity.desc', genreId: 35 } },
    { id: 'home-doc-movies', title: 'Documentaries', subtitle: 'Real stories, real impact', query: { kind: 'discover', mediaType: 'movie', sortBy: 'popularity.desc', genreId: 99 } },
  ];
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

/**
 * Reuses the exact same cached `/search/multi` TMDB request as `searchTmdbMulti`
 * so searching titles + people costs zero extra network round trips.
 */
export async function searchTmdbPeople(query: string): Promise<TmdbPersonSearchItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const res = await tmdbFetch<{ results: RawTmdbResult[] }>('/search/multi', {
    query: trimmed,
    include_adult: 'false',
  });
  return (res.results || [])
    .filter((r) => r.media_type === 'person' && r.id && r.name)
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 12)
    .map((r) => ({
      id: r.id,
      name: r.name || 'Unknown',
      department: r.known_for_department || 'Talent',
      profileUrl: r.profile_path ? `${TMDB_IMG_PROFILE}${r.profile_path}` : null,
      knownFor: (r.known_for || [])
        .map((k) => k.title || k.name)
        .filter((t): t is string => Boolean(t))
        .slice(0, 2)
        .join(' · '),
    }));
}

interface RawVideo {
  key?: string;
  site?: string;
  type?: string;
  official?: boolean;
}

function rankTrailer(video: RawVideo): number {
  if (video.type === 'Trailer' && video.official) return 0;
  if (video.type === 'Trailer') return 1;
  if (video.type === 'Teaser') return 2;
  return 3;
}

function pickTrailerKey(videos: RawVideo[] | undefined): string | null {
  const ranked = (videos || [])
    .filter((video) => video.key && (!video.site || video.site === 'YouTube'))
    .sort((a, b) => rankTrailer(a) - rankTrailer(b));
  return ranked[0]?.key ?? null;
}

export async function fetchTrailerKey(id: number, mediaType: 'movie' | 'tv'): Promise<string | null> {
  try {
    const res = await tmdbFetch<{ results?: RawVideo[] }>(`/${mediaType}/${id}/videos`);
    return pickTrailerKey(res.results);
  } catch (error) {
    logWarn('tvos:tmdb', `fetchTrailerKey failed for ${mediaType}/${id}.`, {
      message: error?.message,
    });
    return null;
  }
}

interface RawCompany {
  id?: number;
  name?: string;
  logo_path?: string | null;
}

interface RawCredit {
  id?: number;
  name?: string;
  character?: string;
  job?: string;
  department?: string;
  profile_path?: string | null;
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
  number_of_episodes?: number;
  episode_run_time?: number[];
  seasons?: { season_number: number; name: string; episode_count: number }[];
  release_date?: string;
  first_air_date?: string;
  last_air_date?: string;
  status?: string;
  original_language?: string;
  spoken_languages?: { iso_639_1?: string; english_name?: string; name?: string }[];
  production_countries?: { iso_3166_1?: string; name?: string }[];
  production_companies?: RawCompany[];
  belongs_to_collection?: {
    id?: number;
    name?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
  } | null;
  created_by?: { id?: number; name?: string }[];
  vote_average?: number;
  vote_count?: number;
  overview?: string;
  videos?: { results?: RawVideo[] };
  images?: { logos?: { file_path?: string; iso_639_1?: string; vote_average?: number }[] };
  external_ids?: { imdb_id?: string | null };
  release_dates?: {
    results?: {
      iso_3166_1?: string;
      release_dates?: { certification?: string }[];
    }[];
  };
  content_ratings?: { results?: { iso_3166_1?: string; rating?: string }[] };
  credits?: { cast?: RawCredit[]; crew?: RawCredit[] };
}

function logoUrlFromImages(logos: RawDetails['images']): string | null {
  const ranked = (logos?.logos || [])
    .filter((logo) => logo.file_path)
    .sort((a, b) => {
      const english = Number(b.iso_639_1 === 'en') - Number(a.iso_639_1 === 'en');
      if (english !== 0) return english;
      return (b.vote_average || 0) - (a.vote_average || 0);
    });
  const path = ranked[0]?.file_path;
  return path ? `${TMDB_IMG_LOGO}${path}` : null;
}

function certificationFrom(raw: RawDetails, mediaType: 'movie' | 'tv'): string {
  if (mediaType === 'tv') {
    const ratings = raw.content_ratings?.results || [];
    return (ratings.find((r) => r.iso_3166_1 === 'US') || ratings[0])?.rating || '';
  }
  const countries = raw.release_dates?.results || [];
  const preferred = ['US', 'GB', 'IN'];
  for (const code of preferred) {
    const cert = (countries.find((country) => country.iso_3166_1 === code)?.release_dates || [])
      .map((entry) => entry.certification)
      .find(Boolean);
    if (cert) return cert;
  }
  return (
    countries
      .flatMap((country) => country.release_dates || [])
      .map((entry) => entry.certification)
      .find(Boolean) || ''
  );
}

function keyPeopleFrom(raw: RawDetails, mediaType: 'movie' | 'tv'): TmdbPersonLink[] {
  const creators = (raw.created_by || []).filter(
    (person): person is { id: number; name: string } => Boolean(person.id && person.name),
  );
  if (mediaType === 'tv' && creators.length > 0) {
    return creators.slice(0, 2).map((person) => ({
      id: person.id,
      name: person.name,
      role: 'Creator',
    }));
  }
  const crew = raw.credits?.crew || [];
  const job = mediaType === 'tv' ? 'Executive Producer' : 'Director';
  return crew
    .filter((person): person is RawCredit & { id: number; name: string } =>
      Boolean(person.id && person.name && person.job === job),
    )
    .slice(0, 2)
    .map((person) => ({
      id: person.id,
      name: person.name,
      role: mediaType === 'tv' ? 'Executive Producer' : 'Director',
    }));
}

function productionCompaniesFrom(raw: RawDetails): TmdbProductionCompany[] {
  return (raw.production_companies || [])
    .filter((company): company is RawCompany & { id: number; name: string } =>
      Boolean(company.id && company.name),
    )
    .map((company) => ({
      id: company.id,
      name: company.name,
      logoUrl: company.logo_path ? `${TMDB_IMG_POSTER}${company.logo_path}` : null,
    }));
}

export async function fetchMediaDetails(
  id: number,
  mediaType: 'movie' | 'tv',
): Promise<TmdbMediaDetails> {
  const [raw, similarRes] = await Promise.all([
    tmdbFetch<RawDetails>(`/${mediaType}/${id}`, {
      // `release_dates` is a movie endpoint and `content_ratings` is a TV one;
      // sending the wrong append can fail the whole details request on TMDB.
      append_to_response:
        mediaType === 'tv'
          ? 'credits,videos,images,external_ids,content_ratings'
          : 'credits,videos,images,external_ids,release_dates',
      include_image_language: 'en,null',
    }),
    tmdbFetch<{ results?: RawTmdbResult[] }>(`/${mediaType}/${id}/similar`).catch((error) => {
      logWarn('tvos:tmdb', `Similar titles failed for ${mediaType}/${id}; details still render.`, {
        message: error?.message,
      });
      return { results: [] };
    }),
  ]);

  const date = raw.release_date || raw.first_air_date || '';
  const seasons =
    mediaType === 'tv'
      ? (raw.seasons || [])
          .filter((s) => s.season_number > 0)
          .map((s) => ({ seasonNumber: s.season_number, name: s.name, episodeCount: s.episode_count }))
      : undefined;
  const keyPeople = keyPeopleFrom(raw, mediaType);
  const collection = raw.belongs_to_collection;
  const credits = raw.credits || { cast: [], crew: [] };

  return {
    title: raw.title || raw.name,
    backdropUrl: raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}` : null,
    posterUrl: raw.poster_path ? `${TMDB_IMG_POSTER}${raw.poster_path}` : null,
    tagline: raw.tagline || '',
    genres: (raw.genres || []).map((g) => g.name),
    runtimeMinutes: raw.runtime || undefined,
    numberOfSeasons: raw.number_of_seasons,
    episodesCount: raw.number_of_episodes,
    episodeRuntimeMinutes: raw.episode_run_time?.[0] || undefined,
    seasons,
    releaseYear: date ? date.slice(0, 4) : '',
    releaseDate: date,
    lastAirDate: raw.last_air_date || '',
    status: raw.status || '',
    certification: certificationFrom(raw, mediaType),
    originalLanguage: raw.original_language || '',
    spokenLanguages: (raw.spoken_languages || [])
      .map((language) => language.english_name || language.name)
      .filter((language): language is string => Boolean(language)),
    productionCountries: (raw.production_countries || [])
      .map((country) => country.name)
      .filter((country): country is string => Boolean(country)),
    productionCompanies: productionCompaniesFrom(raw),
    collection: collection?.id
      ? {
          id: collection.id,
          name: collection.name || 'Collection',
          posterUrl: collection.poster_path ? `${TMDB_IMG_POSTER}${collection.poster_path}` : null,
          backdropUrl: collection.backdrop_path
            ? `${TMDB_IMG_BACKDROP}${collection.backdrop_path}`
            : null,
        }
      : null,
    trailerKey: pickTrailerKey(raw.videos?.results),
    logoUrl: logoUrlFromImages(raw.images),
    imdbId: raw.external_ids?.imdb_id || null,
    voteAverage:
      typeof raw.vote_average === 'number' ? Math.round(raw.vote_average * 10) / 10 : 0,
    voteCount: raw.vote_count || 0,
    overview: raw.overview || '',
    directorOrCreator: keyPeople.map((person) => person.name).join(', '),
    keyPeople,
    cast: (credits.cast || [])
      .filter((member): member is RawCredit & { id: number; name: string } =>
        Boolean(member.id && member.name),
      )
      .map((member) => ({
        id: member.id,
        name: member.name,
        character: member.character || '',
        profileUrl: member.profile_path ? `${TMDB_IMG_PROFILE}${member.profile_path}` : null,
      })),
    similar: (similarRes.results || [])
      .filter((result) => result.backdrop_path || result.poster_path)
      .map((result) => mapRawItem(result, mediaType)),
  };
}

export async function fetchCollectionParts(collectionId: number): Promise<TmdbMediaItem[]> {
  try {
    const raw = await tmdbFetch<{ parts?: RawTmdbResult[] }>(`/collection/${collectionId}`);
    return (raw.parts || [])
      .filter((part) => part.poster_path || part.backdrop_path)
      .map((part) => mapRawItem(part, part.first_air_date && !part.release_date ? 'tv' : 'movie'))
      .sort((a, b) => (a.releaseYear || '9999').localeCompare(b.releaseYear || '9999'));
  } catch (error) {
    logWarn('tvos:tmdb', `Collection ${collectionId} failed to load; the rail is omitted.`, {
      message: error?.message,
    });
    return [];
  }
}

export async function fetchCompanyTitles(
  companyId: number,
  mediaType: 'movie' | 'tv',
): Promise<TmdbMediaItem[]> {
  try {
    const res = await tmdbFetch<{ results?: RawTmdbResult[] }>(`/discover/${mediaType}`, {
      with_companies: companyId,
      sort_by: 'popularity.desc',
      page: 1,
    });
    return (res.results || [])
      .filter((result) => result.backdrop_path || result.poster_path)
      .map((result) => mapRawItem(result, mediaType));
  } catch (error) {
    logWarn('tvos:tmdb', `Studio ${companyId} catalogue failed to load; the rail is omitted.`, {
      message: error?.message,
    });
    return [];
  }
}

interface RawPersonCredit extends RawTmdbResult {
  job?: string;
  department?: string;
}

export async function fetchPersonTitles(
  personId: number,
  mediaType: 'movie' | 'tv',
): Promise<TmdbMediaItem[]> {
  try {
    const res = await tmdbFetch<{ crew?: RawPersonCredit[] }>(
      `/person/${personId}/combined_credits`,
    );
    const jobs = mediaType === 'movie' ? ['Director'] : ['Creator', 'Executive Producer', 'Producer'];
    const seen = new Set<number>();
    return (res.crew || [])
      .filter(
        (credit) =>
          credit.media_type === mediaType &&
          Boolean(credit.job && jobs.includes(credit.job)) &&
          Boolean(credit.backdrop_path || credit.poster_path),
      )
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .filter((credit) => {
        if (seen.has(credit.id)) return false;
        seen.add(credit.id);
        return true;
      })
      .slice(0, 18)
      .map((credit) => mapRawItem(credit, mediaType));
  } catch (error) {
    logWarn('tvos:tmdb', `Person ${personId} credits failed to load; the rail is omitted.`, {
      message: error?.message,
    });
    return [];
  }
}

export async function fetchTvSeasonEpisodes(id: number, season: number): Promise<TmdbEpisode[]> {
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
      vote_average?: number;
      vote_count?: number;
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
    voteAverage:
      typeof ep.vote_average === 'number' ? Math.round(ep.vote_average * 10) / 10 : undefined,
    voteCount: ep.vote_count || undefined,
  }));
}
