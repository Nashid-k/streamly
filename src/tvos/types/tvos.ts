export type AppId =
  | 'apple-tv'
  | 'netflix'
  | 'disney-plus'
  | 'prime-video'
  | 'max'
  | 'hulu'
  | 'paramount-plus'
  | 'peacock'
  | 'crunchyroll'
  | 'mubi'
  | 'apple-music'
  | 'youtube-premium'
  | 'settings';

export type FocusState = 'default' | 'focused' | 'selected' | 'pressed' | 'receded';

export type FocusScope =
  | 'home'
  | 'more-info'
  | 'control-center'
  | 'profile-switcher'
  | 'search'
  | 'app-provider'
  | 'app-apple-music'
  | 'app-settings'
  | 'media-player'
  | 'screensaver';

export type RemoteButton =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'select'
  | 'back'
  | 'tv'
  | 'playPause'
  | 'siri';

export interface UserProfile {
  id: string;
  name: string;
  initials: string;
  accent: string;
  role: string;
  appleId: string;
}

export interface TmdbMediaItem {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  overview: string;
  backdropUrl: string | null;
  posterUrl: string | null;
  voteAverage: number;
  releaseYear: string;
  providerId?: number;
  providerName?: string;
}

export interface TmdbPersonSearchItem {
  id: number;
  name: string;
  department: string;
  profileUrl: string | null;
  knownFor: string;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface TmdbPersonLink {
  id: number;
  name: string;
  role: 'Director' | 'Creator' | 'Executive Producer';
}

export interface TmdbProductionCompany {
  id: number;
  name: string;
  logoUrl: string | null;
}

export interface TmdbCollectionRef {
  id: number;
  name: string;
  posterUrl: string | null;
  backdropUrl: string | null;
}

export interface TmdbSeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
}

export interface TmdbEpisode {
  id: number;
  episodeNumber: number;
  seasonNumber: number;
  name: string;
  overview: string;
  stillUrl: string | null;
  runtimeMinutes?: number;
  airDate?: string;
  voteAverage?: number;
  voteCount?: number;
}

export interface TmdbMediaDetails {
  title?: string;
  backdropUrl?: string | null;
  posterUrl?: string | null;
  tagline: string;
  genres: string[];
  runtimeMinutes?: number;
  numberOfSeasons?: number;
  episodesCount?: number;
  episodeRuntimeMinutes?: number;
  seasons?: TmdbSeasonSummary[];
  releaseYear: string;
  releaseDate: string;
  lastAirDate: string;
  status: string;
  certification: string;
  originalLanguage: string;
  spokenLanguages: string[];
  productionCountries: string[];
  productionCompanies: TmdbProductionCompany[];
  collection: TmdbCollectionRef | null;
  trailerKey: string | null;
  logoUrl: string | null;
  imdbId: string | null;
  voteAverage: number;
  voteCount: number;
  overview: string;
  directorOrCreator: string;
  keyPeople: TmdbPersonLink[];
  cast: TmdbCastMember[];
  similar: TmdbMediaItem[];
}

export interface TopShelfHeroItem {
  id: string;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  title: string;
  subtitle: string;
  badge?: string;
  category: string;
  duration?: string;
  rating?: string;
  gradient: string;
  accentColor: string;
  backdropUrl?: string | null;
  posterUrl?: string | null;
  backdropArt?: string;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  inDock: boolean;
  tmdbProviderId?: number;
  brandColor?: string;
  brandGradient?: string;
  topShelfType: 'carousel' | 'static' | 'none';
  topShelfItems?: TopShelfHeroItem[];
}

export interface MusicTrackItem {
  id: string;
  collectionId?: number;
  title: string;
  artist: string;
  album: string;
  genre?: string;
  releaseYear?: string;
  releaseDate?: string;
  trackNumber?: number;
  trackCount?: number;
  isExplicit?: boolean;
  fullDurationSec?: number;
  artworkUrl: string | null;
  previewUrl: string | null;
  durationSec: number;
  gradient: string;
  format: 'Hi-Res Lossless 24-bit/192kHz' | 'Dolby Atmos' | 'Spatial Audio';
  source: 'Deezer' | 'TheAudioDB' | 'Apple Music';
}

export interface MediaPlaybackItem {
  id: string;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  title: string;
  subtitle: string;
  kind: 'video' | 'music';
  durationSec: number;
  gradient: string;
  backdropUrl?: string | null;
  artworkUrl?: string | null;
  audioUrl?: string | null;
  trailerKey?: string | null;
  badge?: string;
  audioFormat?: 'Hi-Res Lossless 24-bit/192kHz' | 'Dolby Atmos' | 'Spatial Audio' | 'Stereo';
  hasCaptions?: boolean;
  hasSignLanguage?: boolean;
  musicDetails?: {
    artist: string;
    album: string;
    genre?: string;
    releaseDate?: string;
    trackNumber?: number;
    trackCount?: number;
    isExplicit?: boolean;
    fullDurationSec?: number;
    source?: string;
  };
}
