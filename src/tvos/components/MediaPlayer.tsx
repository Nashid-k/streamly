import React, { useEffect, useState } from 'react';
import { useFocusable } from '../focus/FocusManager';
import { fetchTrackLyrics, searchMusicTracks } from '../services/music';
import { fetchMediaDetails, fetchTrailerKey } from '../services/tmdb';
import type { MediaPlaybackItem, MusicTrackItem, TmdbCastMember } from '../types/tvos';
import { SystemSymbol, type SymbolName } from './SystemSymbol';

interface MediaPlayerProps {
  item: MediaPlaybackItem;
  externalPlaying?: boolean;
  externalElapsed?: number;
  externalDuration?: number;
  onExternalTogglePlay?: () => void;
  onExternalSeek?: (sec: number) => void;
  onPlaySoundtrack?: (item: MediaPlaybackItem) => void;
  onClose: () => void;
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const MediaPlayer: React.FC<MediaPlayerProps> = ({
  item,
  externalPlaying,
  externalElapsed,
  externalDuration,
  onExternalTogglePlay,
  onExternalSeek,
  onPlaySoundtrack,
  onClose,
}) => {
  const isExternalMusic = item.kind === 'music' && typeof externalPlaying === 'boolean';

  const [localPlaying, setLocalPlaying] = useState(true);
  const [localElapsed, setLocalElapsed] = useState(Math.round(item.durationSec * 0.12));
  const [captionsOn, setCaptionsOn] = useState(Boolean(item.hasCaptions));
  const [trailerKey, setTrailerKey] = useState<string | null>(item.trailerKey ?? null);
  const [musicPane, setMusicPane] = useState<'lyrics' | 'details'>('lyrics');
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(item.kind === 'music');
  const [showInSight, setShowInSight] = useState(false);
  const [inSightCast, setInSightCast] = useState<TmdbCastMember[]>([]);
  const [inSightSoundtrack, setInSightSoundtrack] = useState<MusicTrackItem[]>([]);
  const [inSightLoading, setInSightLoading] = useState(false);

  const playing = isExternalMusic ? externalPlaying : localPlaying;
  const elapsed = isExternalMusic ? (externalElapsed ?? 0) : localElapsed;
  const effectiveDuration = isExternalMusic ? (externalDuration ?? item.durationSec) : item.durationSec;

  useEffect(() => {
    if (!item.tmdbId || !item.mediaType || item.trailerKey) return;
    let cancelled = false;
    fetchTrailerKey(item.tmdbId, item.mediaType).then((key) => {
      if (!cancelled && key) setTrailerKey(key);
    });
    return () => {
      cancelled = true;
    };
  }, [item.tmdbId, item.mediaType, item.trailerKey]);

  useEffect(() => {
    if (item.kind !== 'music') return;
    let cancelled = false;
    const artist = item.musicDetails?.artist || item.subtitle;
    fetchTrackLyrics(artist, item.title)
      .then((text) => {
        if (!cancelled) {
          setLyrics(text);
          setLyricsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item.kind, item.title, item.subtitle, item.musicDetails?.artist]);

  useEffect(() => {
    if (!showInSight || item.kind !== 'video') return;
    let cancelled = false;
    setInSightLoading(true);
    const baseTitle = item.title.split('—')[0].trim();

    Promise.all([
      item.tmdbId && item.mediaType
        ? fetchMediaDetails(item.tmdbId, item.mediaType)
            .then((d) => d.cast.slice(0, 6))
            .catch(() => [] as TmdbCastMember[])
        : Promise.resolve([] as TmdbCastMember[]),
      searchMusicTracks(`${baseTitle} soundtrack`).catch(() => [] as MusicTrackItem[]),
    ]).then(([cast, tracks]) => {
      if (!cancelled) {
        setInSightCast(cast);
        setInSightSoundtrack(tracks.slice(0, 4));
        setInSightLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [showInSight, item.kind, item.tmdbId, item.mediaType, item.title]);

  useEffect(() => {
    if (isExternalMusic || !localPlaying || trailerKey) return;
    const t = window.setInterval(() => {
      setLocalElapsed((e) => (e + 1 >= item.durationSec ? 0 : e + 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [isExternalMusic, localPlaying, trailerKey, item.durationSec]);

  const pct = Math.min(100, (elapsed / Math.max(1, effectiveDuration)) * 100);

  const handleTogglePlay = () => {
    if (isExternalMusic) {
      onExternalTogglePlay?.();
    } else {
      setLocalPlaying((p) => !p);
    }
  };

  const handleSeekTo = (targetSec: number) => {
    const clamped = Math.max(0, Math.min(effectiveDuration, targetSec));
    if (isExternalMusic) {
      onExternalSeek?.(clamped);
    } else {
      setLocalElapsed(clamped);
    }
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    handleSeekTo(Math.round(ratio * effectiveDuration));
  };

  const md = item.musicDetails;

  return (
    <div
      role="dialog"
      aria-label={`Now Playing: ${item.title}`}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 75,
        background: item.gradient,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
        overflow: 'hidden',
      }}
    >
      {/* Ambient Drifting Artwork Backdrop for tvOS 27 Liquid Glass Music Refraction */}
      {item.kind === 'music' && item.artworkUrl && (
        <img
          src={item.artworkUrl}
          alt=""
          className="tvos-music-ambient"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'blur(80px) saturate(1.6) brightness(0.38)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}

      {/* Backdrop or Live YouTube Trailer */}
      {trailerKey ? (
        <iframe
          title={`${item.title} Trailer`}
          src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&rel=0&modestbranding=1`}
          allow="autoplay; encrypted-media; fullscreen"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            border: 'none',
            zIndex: 0,
          }}
        />
      ) : (
        item.backdropUrl && (
          <img
            src={item.backdropUrl}
            alt={item.title}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.45,
              zIndex: 0,
            }}
          />
        )
      )}

      {/* Top Bar */}
      <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <PlayerPill
            id="mp-close"
            label="Back"
            icon="chevronLeft"
            onActivate={onClose}
          />
          {item.audioFormat && (
            <span
              className="liquid-glass-surface"
              style={{
                padding: '8px 18px',
                borderRadius: '999px',
                fontSize: '15px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              {item.kind === 'music' && (
                <span
                  className={playing ? undefined : 'tvos-eq-paused'}
                  style={{ display: 'inline-flex', alignItems: 'flex-end', gap: '2.5px', height: '14px', color: '#ff375f' }}
                >
                  <span className="tvos-eq-bar" />
                  <span className="tvos-eq-bar" />
                  <span className="tvos-eq-bar" />
                  <span className="tvos-eq-bar" />
                </span>
              )}
              <span>{item.audioFormat}</span>
            </span>
          )}
          {item.badge && (
            <span
              className="liquid-glass-surface"
              style={{ padding: '8px 18px', borderRadius: '999px', fontSize: '15px', fontWeight: 600 }}
            >
              {item.badge}
            </span>
          )}
        </div>

        {item.kind === 'video' && (
          <PlayerPill
            id="mp-insight"
            label={showInSight ? 'Hide InSight' : 'InSight'}
            icon="info"
            onActivate={() => setShowInSight((v) => !v)}
          />
        )}
      </div>

      {/* tvOS InSight Floating Overlay (Cast + Soundtrack) */}
      {item.kind === 'video' && showInSight && (
        <aside
          aria-label="InSight Cast and Soundtrack"
          className="liquid-glass-surface tvos-pane-fade no-scrollbar"
          style={{
            position: 'absolute',
            top: '110px',
            right: 'var(--tvos-safe-horizontal)',
            bottom: trailerKey ? '96px' : '180px',
            width: '400px',
            zIndex: 6,
            borderRadius: '28px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            overflowY: 'auto',
          }}
        >
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0a84ff', marginBottom: '4px' }}>
              tvOS InSight
            </div>
            <div style={{ fontFamily: 'var(--tvos-font-display)', fontSize: '22px', fontWeight: 700 }}>
              Cast &amp; Soundtrack
            </div>
          </div>

          {inSightLoading && (
            <div style={{ fontSize: '15px', color: 'var(--tvos-text-secondary)' }}>
              Identifying cast &amp; music...
            </div>
          )}

          {inSightCast.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, letterSpacing: '0.05em', opacity: 0.65 }}>
                ON SCREEN / CAST
              </div>
              {inSightCast.map((actor) => (
                <div
                  key={actor.id}
                  className="system-material-tile"
                  style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '12px', borderRadius: '16px' }}
                >
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      overflow: 'hidden',
                      background: 'rgba(255,255,255,0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '14px',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {actor.profileUrl ? (
                      <img src={actor.profileUrl} alt={actor.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      actor.name.split(' ').map((n) => n[0]).slice(0, 2).join('')
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '15px', fontWeight: 600 }}>{actor.name}</div>
                    {actor.character && (
                      <div style={{ fontSize: '12px', opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        as {actor.character}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {inSightSoundtrack.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, letterSpacing: '0.05em', opacity: 0.65 }}>
                SOUNDTRACK (APPLE MUSIC)
              </div>
              {inSightSoundtrack.map((track) => (
                <InSightTrackRow
                  key={track.id}
                  track={track}
                  onActivate={() =>
                    onPlaySoundtrack?.({
                      id: track.id,
                      title: track.title,
                      subtitle: track.artist,
                      kind: 'music',
                      durationSec: track.durationSec,
                      gradient: track.gradient,
                      artworkUrl: track.artworkUrl,
                      audioUrl: track.previewUrl,
                      badge: 'InSight Soundtrack',
                      audioFormat: track.format,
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
                    })
                  }
                />
              ))}
            </div>
          )}
        </aside>
      )}

      {/* Center Stage: tvOS 27 Split-Screen Music Player OR Standard Video Info */}
      {!trailerKey && item.kind === 'music' && (
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: '420px 1fr',
            gap: '48px',
            alignItems: 'center',
            padding: '24px 0',
          }}
        >
          {/* Left Pane: Album Art with Play/Pause Spring Physics & Real Track Metadata */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            <div
              className="tvos-music-artwork"
              data-playing={playing ? 'true' : 'false'}
              style={{
                width: '290px',
                height: '290px',
                borderRadius: '28px',
                overflow: 'hidden',
                background: item.gradient,
                boxShadow: playing
                  ? '0 34px 80px rgba(0, 0, 0, 0.72)'
                  : '0 18px 40px rgba(0, 0, 0, 0.45)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {item.artworkUrl ? (
                <img
                  src={item.artworkUrl}
                  alt={item.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <SystemSymbol name="waveform" size={76} color="rgba(255,255,255,0.65)" />
              )}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <h2
                  style={{
                    fontFamily: 'var(--tvos-font-display)',
                    fontSize: '36px',
                    fontWeight: 700,
                    lineHeight: 1.1,
                  }}
                >
                  {item.title}
                </h2>
                {md?.isExplicit && (
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: '5px',
                      background: 'rgba(255, 255, 255, 0.22)',
                      fontSize: '12px',
                      fontWeight: 800,
                    }}
                  >
                    E
                  </span>
                )}
              </div>
              <div style={{ fontSize: '21px', fontWeight: 600, color: 'rgba(255,255,255,0.88)' }}>
                {md?.artist || item.subtitle}
              </div>
              {md?.album && (
                <div style={{ fontSize: '16px', color: 'rgba(255,255,255,0.68)', marginTop: '4px' }}>
                  {md.album}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}>
                {md?.genre && <DetailChip label={md.genre} />}
                {md?.releaseDate && <DetailChip label={md.releaseDate} />}
                {md?.trackNumber && (
                  <DetailChip
                    label={
                      md.trackCount
                        ? `Track ${md.trackNumber} of ${md.trackCount}`
                        : `Track ${md.trackNumber}`
                    }
                  />
                )}
                {md?.fullDurationSec && (
                  <DetailChip label={`Full Length ${formatTime(md.fullDurationSec)}`} />
                )}
              </div>
            </div>
          </div>

          {/* Right Pane: tvOS 27 Lyrics / Sing & Real Track Details */}
          <div
            className="liquid-glass-surface"
            style={{
              height: '100%',
              maxHeight: '460px',
              borderRadius: '30px',
              padding: '26px 32px',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div
                style={{
                  display: 'inline-flex',
                  gap: '6px',
                  padding: '5px',
                  borderRadius: '999px',
                  background: 'rgba(0, 0, 0, 0.28)',
                }}
              >
                <PlayerPaneTab
                  id="mp-pane-lyrics"
                  label="Lyrics & Sing"
                  selected={musicPane === 'lyrics'}
                  onActivate={() => setMusicPane('lyrics')}
                />
                <PlayerPaneTab
                  id="mp-pane-details"
                  label="Track Details"
                  selected={musicPane === 'details'}
                  onActivate={() => setMusicPane('details')}
                />
              </div>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.65)' }}>
                {musicPane === 'lyrics' ? 'tvOS 27 Sing View' : 'Verified Metadata'}
              </span>
            </div>

            <div
              key={musicPane}
              className="no-scrollbar tvos-pane-fade"
              style={{ flex: 1, overflowY: 'auto', paddingRight: '6px' }}
            >
              {musicPane === 'lyrics' ? (
                lyricsLoading ? (
                  <div style={{ fontSize: '20px', color: 'rgba(255,255,255,0.68)', paddingTop: '12px' }}>
                    Loading lyrics...
                  </div>
                ) : lyrics ? (
                  <div
                    style={{
                      fontFamily: 'var(--tvos-font-display)',
                      fontSize: '25px',
                      fontWeight: 600,
                      lineHeight: 1.55,
                      color: 'rgba(255,255,255,0.92)',
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {lyrics}
                  </div>
                ) : (
                  <div style={{ fontSize: '20px', lineHeight: 1.5, color: 'rgba(255,255,255,0.72)', paddingTop: '12px' }}>
                    Synced lyrics are unavailable for this track. Switch to <strong>Track Details</strong> to view full album &amp; audio specs.
                  </div>
                )
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <MetadataRow label="Title" value={item.title} />
                  <MetadataRow label="Artist" value={md?.artist || item.subtitle} />
                  <MetadataRow label="Album" value={md?.album || item.title} />
                  <MetadataRow label="Genre" value={md?.genre || 'Music'} />
                  <MetadataRow label="Release Date" value={md?.releaseDate || 'Recent Release'} />
                  <MetadataRow
                    label="Track Number"
                    value={
                      md?.trackNumber
                        ? `${md.trackNumber}${md.trackCount ? ` of ${md.trackCount}` : ''}`
                        : 'Single / Featured'
                    }
                  />
                  <MetadataRow
                    label="Full Duration"
                    value={md?.fullDurationSec ? formatTime(md.fullDurationSec) : formatTime(effectiveDuration)}
                  />
                  <MetadataRow
                    label="Audio Engine"
                    value={item.audioFormat || 'Spatial Audio'}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!trailerKey && item.kind !== 'music' && (
        <div style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'var(--tvos-font-display)', fontSize: '54px', fontWeight: 700, marginBottom: '10px' }}>
            {item.title}
          </h2>
          <p style={{ fontSize: '22px', color: 'rgba(255,255,255,0.82)' }}>{item.subtitle}</p>
          {captionsOn && item.kind === 'video' && (
            <div
              style={{
                display: 'inline-block',
                marginTop: '34px',
                padding: '10px 22px',
                borderRadius: '10px',
                background: 'rgba(0,0,0,0.68)',
                fontSize: '22px',
              }}
            >
              [Spatial Audio & Live Captions Active]
            </div>
          )}
        </div>
      )}

      {/* Bottom Liquid Glass Transport HUD */}
      {!trailerKey ? (
        <div
          className="liquid-glass-surface"
          style={{
            position: 'relative',
            zIndex: 2,
            borderRadius: '28px',
            padding: '22px 30px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <span style={{ fontSize: '16px', fontWeight: 600, width: '58px', fontVariantNumeric: 'tabular-nums' }}>
              {formatTime(elapsed)}
            </span>
            <div
              onClick={handleScrub}
              title="Click to seek"
              style={{
                flex: 1,
                height: '10px',
                borderRadius: '999px',
                background: 'rgba(255,255,255,0.22)',
                overflow: 'hidden',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  background: '#ffffff',
                  borderRadius: '999px',
                  transition: 'width 180ms linear',
                }}
              />
            </div>
            <span
              style={{
                fontSize: '16px',
                fontWeight: 600,
                width: '58px',
                textAlign: 'right',
                color: 'var(--tvos-text-secondary)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              -{formatTime(Math.max(0, effectiveDuration - elapsed))}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '14px' }}>
              <PlayerPill
                id="mp-playpause"
                label={playing ? 'Pause' : 'Play'}
                icon={playing ? 'pause' : 'play'}
                onActivate={handleTogglePlay}
              />
              <PlayerPill
                id="mp-back10"
                label="-10s"
                onActivate={() => handleSeekTo(elapsed - 10)}
              />
              <PlayerPill
                id="mp-fwd10"
                label="+10s"
                onActivate={() => handleSeekTo(elapsed + 10)}
              />
            </div>

            {item.kind === 'music' ? (
              <PlayerPill
                id="mp-toggle-pane"
                label={musicPane === 'lyrics' ? 'Show Details' : 'Show Lyrics'}
                icon={musicPane === 'lyrics' ? 'info' : 'mic'}
                onActivate={() => setMusicPane((p) => (p === 'lyrics' ? 'details' : 'lyrics'))}
              />
            ) : (
              <PlayerPill
                id="mp-captions"
                label={captionsOn ? 'Captions: On' : 'Captions: Off'}
                icon="captions"
                onActivate={() => setCaptionsOn((c) => !c)}
              />
            )}
          </div>
        </div>
      ) : (
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'flex-end' }}>
          <span
            className="liquid-glass-surface"
            style={{ padding: '10px 20px', borderRadius: '999px', fontSize: '15px', fontWeight: 600 }}
          >
            Press Esc / Done to return
          </span>
        </div>
      )}
    </div>
  );
};

const InSightTrackRow: React.FC<{
  track: MusicTrackItem;
  onActivate: () => void;
}> = ({ track, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `mp-insight-track-${track.id}`,
    scope: 'media-player',
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable system-material-tile"
      style={{
        padding: '10px 12px',
        borderRadius: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        textAlign: 'left',
      }}
    >
      <div
        style={{
          width: '44px',
          height: '44px',
          borderRadius: '10px',
          overflow: 'hidden',
          background: track.gradient,
          flexShrink: 0,
        }}
      >
        {track.artworkUrl && (
          <img src={track.artworkUrl} alt={track.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '14px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {track.title}
        </div>
        <div style={{ fontSize: '12px', opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {track.artist}
        </div>
      </div>
      <SystemSymbol name="play" size={14} />
    </button>
  );
};

const DetailChip: React.FC<{ label: string }> = ({ label }) => (
  <span
    style={{
      padding: '5px 12px',
      borderRadius: '999px',
      background: 'rgba(255, 255, 255, 0.14)',
      border: '1px solid rgba(255, 255, 255, 0.18)',
      fontSize: '13px',
      fontWeight: 600,
      color: 'rgba(255, 255, 255, 0.9)',
    }}
  >
    {label}
  </span>
);

const MetadataRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div
    style={{
      padding: '14px 16px',
      borderRadius: '16px',
      background: 'rgba(255, 255, 255, 0.08)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
    }}
  >
    <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', opacity: 0.62, marginBottom: '4px' }}>
      {label}
    </div>
    <div style={{ fontSize: '17px', fontWeight: 600 }}>{value}</div>
  </div>
);

const PlayerPaneTab: React.FC<{
  id: string;
  label: string;
  selected: boolean;
  onActivate: () => void;
}> = ({ id, label, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'media-player',
    selected,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        height: '38px',
        padding: '0 18px',
        fontSize: '15px',
        fontWeight: 600,
      }}
    >
      {label}
    </button>
  );
};

const PlayerPill: React.FC<{
  id: string;
  label: string;
  icon?: SymbolName;
  onActivate: () => void;
}> = ({ id, label, icon, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'media-player',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '50px', padding: '0 24px', fontSize: '17px', fontWeight: 600 }}
    >
      {icon && <SystemSymbol name={icon} size={18} />}
      <span>{label}</span>
    </button>
  );
};
