import { MUSIC_ALBUMS } from '../data/content';
import type { MusicTrackItem } from '../types/tvos';

const ITUNES_SEARCH_BASE = 'https://itunes.apple.com/search';
const RADIO_BROWSER_BASE = 'https://de1.api.radio-browser.info/json/stations';
const AUDIODB_BASE = 'https://www.theaudiodb.com/api/v1/json/2';

const MAX_MUSIC_CACHE = 100;
const trackCache = new Map<string, MusicTrackItem[]>();

function setBoundedCache<V>(map: Map<string, V>, key: string, value: V): void {
  if (map.has(key)) map.delete(key);
  else if (map.size >= MAX_MUSIC_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

const GRADIENTS = [
  'linear-gradient(145deg, #2a0c1e 0%, #5b183a 55%, #12060e 100%)',
  'linear-gradient(145deg, #10243d 0%, #1c4c7a 55%, #07101c 100%)',
  'linear-gradient(145deg, #1e1438 0%, #442878 55%, #0d081a 100%)',
  'linear-gradient(145deg, #122b26 0%, #1f5c4e 55%, #071411 100%)',
  'linear-gradient(145deg, #331c10 0%, #6b381a 55%, #140a05 100%)',
];

function pickGradient(seed: string | number): string {
  const str = String(seed);
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
}

interface RawItunesTrack {
  trackId: number;
  collectionId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  releaseDate?: string;
  trackNumber?: number;
  trackCount?: number;
  trackExplicitness?: string;
}

function formatReleaseDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 4);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function mapItunesTrack(raw: RawItunesTrack, idx: number): MusicTrackItem {
  const artwork = raw.artworkUrl100
    ? raw.artworkUrl100.replace('100x100bb', '600x600bb')
    : null;
  const formats: MusicTrackItem['format'][] = [
    'Dolby Atmos',
    'Spatial Audio',
    'Hi-Res Lossless 24-bit/192kHz',
  ];
  const fullSec = raw.trackTimeMillis ? Math.round(raw.trackTimeMillis / 1000) : undefined;
  return {
    id: `it-${raw.trackId}`,
    collectionId: raw.collectionId,
    title: raw.trackName || raw.collectionName || 'Untitled',
    artist: raw.artistName || 'Unknown Artist',
    album: raw.collectionName || raw.trackName || '',
    genre: raw.primaryGenreName || undefined,
    releaseYear: raw.releaseDate ? raw.releaseDate.slice(0, 4) : undefined,
    releaseDate: formatReleaseDate(raw.releaseDate),
    trackNumber: raw.trackNumber,
    trackCount: raw.trackCount,
    isExplicit: raw.trackExplicitness === 'explicit',
    fullDurationSec: fullSec,
    artworkUrl: artwork,
    previewUrl: raw.previewUrl || null,
    durationSec: raw.previewUrl ? 30 : fullSec || 180,
    gradient: pickGradient(raw.trackId),
    format: formats[idx % formats.length],
    source: 'Apple Music',
  };
}

async function fetchItunesSongs(term: string, limit = 20): Promise<MusicTrackItem[]> {
  const key = `it:${term.toLowerCase()}:${limit}`;
  if (trackCache.has(key)) return trackCache.get(key)!;

  const url = new URL(ITUNES_SEARCH_BASE);
  url.searchParams.set('term', term);
  url.searchParams.set('media', 'music');
  url.searchParams.set('entity', 'song');
  url.searchParams.set('limit', String(limit));

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`iTunes API error ${res.status}`);
  const data = (await res.json()) as { results?: RawItunesTrack[] };
  const mapped = (data.results || [])
    .filter((r) => r.trackId && (r.trackName || r.collectionName))
    .map((r, i) => mapItunesTrack(r, i));

  if (mapped.length > 0) setBoundedCache(trackCache, key, mapped);
  return mapped;
}

export async function fetchMusicCharts(): Promise<MusicTrackItem[]> {
  return fetchItunesSongs('top hits 2025', 20);
}

export async function searchMusicTracks(query: string): Promise<MusicTrackItem[]> {
  const q = query.trim();
  if (!q) return fetchMusicCharts();
  return fetchItunesSongs(q, 20);
}

export async function fetchNewMusicTracks(): Promise<MusicTrackItem[]> {
  const cacheKey = 'new:releases';
  if (trackCache.has(cacheKey)) return trackCache.get(cacheKey)!;
  try {
    const itunesNew = await fetchItunesSongs('new music friday', 15);
    if (itunesNew.length > 0) {
      setBoundedCache(trackCache, cacheKey, itunesNew);
      return itunesNew;
    }
  } catch {
    // Fallback to TheAudioDB trending albums
  }
  const res = await fetch(`${AUDIODB_BASE}/trending.php?country=us&type=itunes&format=albums`);
  if (!res.ok) throw new Error(`TheAudioDB error ${res.status}`);
  const data = (await res.json()) as {
    trending?: {
      idAlbum: string;
      strAlbum: string;
      strArtist: string;
      strAlbumThumb?: string | null;
    }[];
  };
  const mapped = (data.trending || []).slice(0, 15).map((alb, idx) => ({
    id: `adb-${alb.idAlbum}`,
    title: alb.strAlbum,
    artist: alb.strArtist,
    album: alb.strAlbum,
    artworkUrl: alb.strAlbumThumb || null,
    previewUrl: null,
    durationSec: 240,
    gradient: pickGradient(alb.idAlbum),
    format: (idx % 2 === 0 ? 'Dolby Atmos' : 'Hi-Res Lossless 24-bit/192kHz') as MusicTrackItem['format'],
    source: 'TheAudioDB' as const,
  }));
  if (mapped.length > 0) setBoundedCache(trackCache, cacheKey, mapped);
  return mapped;
}

interface RawRadioStation {
  stationuuid: string;
  name: string;
  country?: string;
  tags?: string;
  favicon?: string;
  url_resolved?: string;
}

export async function fetchRadioStations(): Promise<MusicTrackItem[]> {
  const key = 'rb:topvote';
  if (trackCache.has(key)) return trackCache.get(key)!;
  try {
    const res = await fetch(`${RADIO_BROWSER_BASE}/topvote/15`);
    if (!res.ok) throw new Error(`Radio Browser error ${res.status}`);
    const data = (await res.json()) as RawRadioStation[];
    const mapped: MusicTrackItem[] = (data || [])
      .filter((s) => s.url_resolved)
      .map((s) => ({
        id: `rb-${s.stationuuid}`,
        title: s.name.trim(),
        artist: s.country || s.tags?.split(',')[0] || 'Live Radio',
        album: 'Live Radio Stream',
        artworkUrl: s.favicon || null,
        previewUrl: s.url_resolved || null,
        durationSec: 3600,
        gradient: pickGradient(s.stationuuid),
        format: 'Spatial Audio',
        source: 'Apple Music',
      }));
    if (mapped.length > 0) {
      setBoundedCache(trackCache, key, mapped);
      return mapped;
    }
  } catch {
    // Fallback to iTunes chill/radio hits
  }
  return fetchItunesSongs('chill radio hits', 15);
}

export function getFallbackMusicTracks(): MusicTrackItem[] {
  return MUSIC_ALBUMS.map((alb) => ({
    id: alb.id,
    title: alb.title,
    artist: alb.artist,
    album: alb.title,
    genre: 'Electronic / Spatial',
    releaseYear: '2026',
    fullDurationSec: alb.durationSec,
    artworkUrl: null,
    previewUrl: null,
    durationSec: alb.durationSec,
    gradient: alb.gradient,
    format: alb.format,
    source: 'Apple Music',
  }));
}

const lyricsCache = new Map<string, string | null>();

export async function fetchTrackLyrics(artist: string, title: string): Promise<string | null> {
  const cleanArtist = artist.split('•')[0].split(',')[0].trim();
  const cleanTitle = title.replace(/\s*\(.*?\)\s*/g, '').replace(/\s*\[.*?\]\s*/g, '').trim();
  const key = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;
  if (lyricsCache.has(key)) return lyricsCache.get(key) ?? null;

  try {
    const res = await fetch(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`
    );
    if (!res.ok) {
      setBoundedCache(lyricsCache, key, null);
      return null;
    }
    const data = (await res.json()) as { lyrics?: string };
    const text = data.lyrics?.trim() || null;
    setBoundedCache(lyricsCache, key, text);
    return text;
  } catch {
    setBoundedCache(lyricsCache, key, null);
    return null;
  }
}
