import React, { useEffect, useRef, useState } from 'react';
import { useFocusable } from '../focus/FocusManager';
import {
  fetchMusicCharts,
  fetchNewMusicTracks,
  fetchRadioStations,
  getFallbackMusicTracks,
  searchMusicTracks,
} from '../services/music';
import type { MediaPlaybackItem, MusicTrackItem } from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';
import { TvSkeletonPosterGrid } from './TvSkeleton';

interface MusicAppProps {
  hiResLossless: boolean;
  onToggleHiRes: () => void;
  autoMix: boolean;
  onToggleAutoMix: () => void;
  onPlayMedia: (item: MediaPlaybackItem) => void;
  nowPlayingMusic?: MediaPlaybackItem | null;
  musicPlaying?: boolean;
  onOpenNowPlaying?: () => void;
  onOpenSearch: () => void;
  onClose: () => void;
}

const MUSIC_TABS = [
  { id: 'home', label: 'Home' },
  { id: 'new', label: 'New' },
  { id: 'radio', label: 'Radio' },
  { id: 'library', label: 'Library' },
  { id: 'search', label: 'Search' },
] as const;

type MusicTabId = (typeof MUSIC_TABS)[number]['id'];

export const MusicApp: React.FC<MusicAppProps> = ({
  hiResLossless,
  onToggleHiRes,
  autoMix,
  onToggleAutoMix,
  onPlayMedia,
  nowPlayingMusic,
  musicPlaying = false,
  onOpenNowPlaying,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<MusicTabId>('home');
  const [tracks, setTracks] = useState<MusicTrackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const trimmedQuery = query.trim();

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (trimmedQuery) {
        setLoading(true);
        try {
          const items = await searchMusicTracks(trimmedQuery);
          if (!cancelled) {
            setTracks(items.length > 0 ? items : []);
            setLoading(false);
          }
        } catch {
          if (!cancelled) {
            setTracks(getFallbackMusicTracks());
            setLoading(false);
          }
        }
        return;
      }

      if (activeTab === 'library') {
        setTracks(getFallbackMusicTracks());
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        let items: MusicTrackItem[] = [];
        if (activeTab === 'home' || activeTab === 'search') {
          items = await fetchMusicCharts();
        } else if (activeTab === 'new') {
          items = await fetchNewMusicTracks();
        } else if (activeTab === 'radio') {
          items = await fetchRadioStations();
        }

        if (!cancelled) {
          setTracks(items.length > 0 ? items : getFallbackMusicTracks());
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setTracks(getFallbackMusicTracks());
          setLoading(false);
        }
      }
    };

    const delay = trimmedQuery ? 240 : 0;
    const timer = window.setTimeout(load, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab, trimmedQuery]);

  const sectionHeading = (() => {
    if (trimmedQuery) return `Results for "${trimmedQuery}"`;
    if (activeTab === 'home') return 'Top Charts';
    if (activeTab === 'new') return 'New Releases';
    if (activeTab === 'radio') return 'Live Radio Stations';
    if (activeTab === 'search') return 'Trending on Apple Music';
    return 'Spatial & Lossless Library';
  })();

  const playTrack = (track: MusicTrackItem) => {
    onPlayMedia({
      id: track.id,
      title: track.title,
      subtitle: track.artist,
      kind: 'music',
      durationSec: track.durationSec,
      gradient: track.gradient,
      artworkUrl: track.artworkUrl,
      audioUrl: track.previewUrl,
      badge: track.previewUrl ? `${track.source} • Audio Preview` : track.source,
      audioFormat: hiResLossless ? 'Hi-Res Lossless 24-bit/192kHz' : track.format,
      musicDetails: {
        artist: track.artist,
        album: track.album,
        genre: track.genre,
        releaseDate: track.releaseDate || track.releaseYear,
        trackNumber: track.trackNumber,
        trackCount: track.trackCount,
        isExplicit: track.isExplicit,
        fullDurationSec: track.fullDurationSec,
        source: track.source,
      },
    });
  };

  return (
    <div
      className="tvos-split-280 no-scrollbar"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 40,
        background: 'linear-gradient(155deg, #210918 0%, #100b14 55%, #08080c 100%)',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
        gap: 'var(--tvos-space-5)',
        overflowX: 'hidden',
        overflowY: 'auto',
      }}
    >
      {/* Redesigned tvOS 27 Apple Music Sidebar */}
      <aside
        className="liquid-glass-sidebar"
        style={{
          padding: '24px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          height: 'fit-content',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '4px 8px 16px',
            gap: '12px',
          }}
        >
          <h1
            style={{
              fontFamily: 'var(--tvos-font-display)',
              fontSize: '28px',
              fontWeight: 700,
              color: '#ff375f',
            }}
          >
            Music
          </h1>
          <MusicBackPill onActivate={onClose} />
        </div>
        {MUSIC_TABS.map((t) => (
          <MusicSidebarTab
            key={t.id}
            id={`music-tab-${t.id}`}
            label={t.label}
            selected={activeTab === t.id && !trimmedQuery}
            onActivate={() => {
              setActiveTab(t.id);
              if (t.id === 'search') {
                searchInputRef.current?.focus();
              } else if (trimmedQuery) {
                setQuery('');
              }
            }}
          />
        ))}
        <div style={{ marginTop: '14px', borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {nowPlayingMusic && onOpenNowPlaying && (
            <MusicSidebarTab
              id="music-now-playing"
              label={`${musicPlaying ? '▶ ' : '❚❚ '}${nowPlayingMusic.title}`}
              selected={false}
              onActivate={onOpenNowPlaying}
            />
          )}
          <MusicSidebarTab id="music-back-home" label="Back to Home" selected={false} onActivate={onClose} />
        </div>
      </aside>

      {/* Main Content */}
      <div
        style={{
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          overflowY: 'auto',
        }}
        className="no-scrollbar"
      >
        {/* Persistent Music Search Bar */}
        <div
          className="liquid-glass-surface"
          style={{
            height: '58px',
            flexShrink: 0,
            borderRadius: '999px',
            padding: '0 22px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <SystemSymbol name="search" size={20} color="rgba(255,255,255,0.75)" />
          <input
            ref={searchInputRef}
            type="search"
            aria-label="Search songs, artists, or albums"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, or albums..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#ffffff',
              fontSize: '19px',
              fontFamily: 'var(--tvos-font-text)',
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              style={{
                background: 'rgba(255,255,255,0.16)',
                border: 'none',
                borderRadius: '999px',
                color: '#fff',
                padding: '6px 14px',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              Clear
            </button>
          )}
        </div>

        {/* tvOS 27 Audio Engine Controls: AutoMix & Hi-Res Lossless */}
        <div
          className="liquid-glass-surface"
          style={{
            borderRadius: '28px',
            padding: '26px 32px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '24px',
            flexShrink: 0,
          }}
        >
          <div>
            <div
              style={{
                fontSize: '14px',
                fontWeight: 600,
                color: '#ff375f',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                marginBottom: '6px',
              }}
            >
              tvOS 27 Audio Engine
            </div>
            <h2 style={{ fontFamily: 'var(--tvos-font-display)', fontSize: '32px', fontWeight: 700, marginBottom: '6px' }}>
              {autoMix ? 'AutoMix Active' : hiResLossless ? 'Hi-Res Lossless (24-bit/192kHz)' : 'Spatial Audio • Dolby Atmos'}
            </h2>
            <p style={{ fontSize: '16px', color: 'var(--tvos-text-secondary)', maxWidth: '640px' }}>
              {autoMix
                ? 'Beatmatching and time-stretching transitions enabled for continuous playlist playback. (Hi-Res Lossless is paused while AutoMix is active.)'
                : 'Studio-quality ALAC up to 24-bit/192kHz for compatible receivers and external DACs.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '14px', flexShrink: 0 }}>
            <MusicFeaturePill
              id="music-toggle-automix"
              label={autoMix ? 'AutoMix: On' : 'AutoMix: Off'}
              active={autoMix}
              onActivate={onToggleAutoMix}
            />
            <MusicFeaturePill
              id="music-toggle-hires"
              label={hiResLossless ? 'Hi-Res Lossless: On' : 'Hi-Res Lossless: Off'}
              active={hiResLossless}
              onActivate={onToggleHiRes}
            />
          </div>
        </div>

        {/* Tracks & Albums Grid */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <h3 style={{ fontSize: '26px', fontWeight: 700 }}>{sectionHeading}</h3>
            {loading && (
              <span style={{ fontSize: '15px', color: 'var(--tvos-text-secondary)' }}>
                Loading live catalog...
              </span>
            )}
          </div>
          {loading && tracks.length === 0 ? (
            <TvSkeletonPosterGrid count={10} cardAspect="square" heading={false} label={`Loading ${sectionHeading}`} />
          ) : tracks.length === 0 && !loading ? (
            <div style={{ fontSize: '18px', color: 'var(--tvos-text-secondary)', padding: '24px 0' }}>
              No matching songs found for &ldquo;{trimmedQuery}&rdquo;.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(var(--tvos-grid-card-min), 1fr))', gap: 'var(--tvos-space-3)', padding: '4px' }}>
              {tracks.map((track) => (
                <AlbumCard
                  key={track.id}
                  id={`music-alb-${track.id}`}
                  track={track}
                  onActivate={() => playTrack(track)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const MusicBackPill: React.FC<{ onActivate: () => void }> = ({ onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'music-top-back',
    scope: 'app-apple-music',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '40px', padding: '0 14px', fontSize: '15px', fontWeight: 600 }}
    >
      <SystemSymbol name="chevronLeft" size={16} />
      <span>Back</span>
    </button>
  );
};

const MusicSidebarTab: React.FC<{
  id: string;
  label: string;
  selected: boolean;
  onActivate: () => void;
}> = ({ id, label, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-apple-music',
    selected,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        padding: '13px 18px',
        borderRadius: '16px',
        justifyContent: 'flex-start',
        fontSize: '19px',
        fontWeight: 600,
      }}
    >
      {label}
    </button>
  );
};

const MusicFeaturePill: React.FC<{
  id: string;
  label: string;
  active: boolean;
  onActivate: () => void;
}> = ({ id, label, active, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-apple-music',
    selected: active,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{
        height: '52px',
        padding: '0 24px',
        fontSize: '17px',
        fontWeight: 600,
        borderColor: active ? 'rgba(255,55,95,0.7)' : undefined,
      }}
    >
      <SystemSymbol name="waveform" size={18} />
      <span>{label}</span>
    </button>
  );
};

const AlbumCard = React.memo<{
  id: string;
  track: MusicTrackItem;
  onActivate: () => void;
}>(({ id, track, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-apple-music',
    onActivate,
  });
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable tv-media-card"
      style={{
        width: '100%',
        aspectRatio: '1 / 1',
        background: track.gradient,
        border: 'none',
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'left',
        color: '#ffffff',
      }}
    >
      {track.artworkUrl && !imgFailed && (
        <img
          src={track.artworkUrl}
          alt={track.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: track.artworkUrl && !imgFailed
            ? 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.88) 100%)'
            : 'transparent',
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            opacity: 0.84,
            marginBottom: '5px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span>{track.genre || track.format}</span>
          {track.releaseYear && <span>• {track.releaseYear}</span>}
          {track.isExplicit && (
            <span
              style={{
                padding: '1px 5px',
                borderRadius: '4px',
                background: 'rgba(255,255,255,0.22)',
                fontSize: '10px',
              }}
            >
              E
            </span>
          )}
        </div>
        <div
          style={{
            fontSize: '18px',
            fontWeight: 700,
            lineHeight: 1.2,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {track.title}
        </div>
        <div
          style={{
            fontSize: '14px',
            color: 'rgba(255,255,255,0.78)',
            marginTop: '4px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {track.artist}
        </div>
      </div>
    </button>
  );
});
