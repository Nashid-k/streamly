import tmdb from '../../api/tmdbClient';
import { logWarn } from '../../utils/debugLogger';
import type {
  TmdbEpisode,
  TmdbMediaDetails,
  TmdbMediaItem,
  TmdbPersonLink,
  TmdbProductionCompany,
} from '../types/tvos';

export const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';
export const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
export const TMDB_IMG_PROFILE = 'https://image.tmdb.org/t/p/w185';
export const TMDB_IMG_LOGO = 'https://image.tmdb.org/t/p/w500';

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

  // Keep a deeper provider-specific candidate pool. HomeScreen assigns
  // overlapping titles to one provider so each dock app can show distinct
  // hero artwork rather than repeating the same global hits.
  const combined = [...tv, ...movies]
    .filter((item) => item.backdropUrl)
    .sort((a, b) => b.voteAverage - a.voteAverage || a.title.localeCompare(b.title));
  return { movies, tv, featured: combined.slice(0, 36) };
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
