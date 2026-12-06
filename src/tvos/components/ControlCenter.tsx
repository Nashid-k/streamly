import React, { useEffect, useState } from 'react';
import { HOMEKIT_CAMERAS, HOMEKIT_SCENES, USER_PROFILES } from '../data/content';
import { useFocusable } from '../focus/FocusManager';
import { fetchAmbientWeather, type AmbientWeather } from '../services/weather';
import type { MediaPlaybackItem, UserProfile } from '../types/tvos';
import { SystemSymbol, type SymbolName } from './SystemSymbol';

function getControlCenterClock() {
  const now = new Date();
  return {
    timeStr: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    dateStr: now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }),
  };
}

export type ControlCenterTab = 'general' | 'profiles' | 'audio' | 'home';

interface ControlCenterProps {
  initialTab?: ControlCenterTab;
  activeProfile: UserProfile;
  onSelectProfile: (profile: UserProfile) => void;
  audioOutput: string;
  onSelectAudioOutput: (output: string) => void;
  doNotDisturb: boolean;
  onToggleDnd: () => void;
  largerText: boolean;
  onToggleLargerText: () => void;
  nowPlaying: MediaPlaybackItem | null;
  nowPlayingActive?: boolean;
  nowPlayingProgressPct?: number;
  onToggleNowPlaying?: () => void;
  onOpenNowPlaying?: () => void;
  onOpenSearch: () => void;
  onOpenScreenSaver: () => void;
  onClose: () => void;
}

export const ControlCenter: React.FC<ControlCenterProps> = ({
  initialTab = 'general',
  activeProfile,
  onSelectProfile,
  audioOutput,
  onSelectAudioOutput,
  doNotDisturb,
  onToggleDnd,
  largerText,
  onToggleLargerText,
  nowPlaying,
  nowPlayingActive = false,
  nowPlayingProgressPct = 0,
  onToggleNowPlaying,
  onOpenNowPlaying,
  onOpenSearch,
  onOpenScreenSaver,
  onClose,
}) => {
  const [tab, setTab] = useState<ControlCenterTab>(initialTab);
  const [activeScene, setActiveScene] = useState<string>('hk-movie');
  const [remotePinged, setRemotePinged] = useState(false);
  const [clock, setClock] = useState(() => getControlCenterClock());
  const [weather, setWeather] = useState<AmbientWeather | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => {
      setClock(getControlCenterClock());
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAmbientWeather()
      .then((w) => {
        if (!cancelled) setWeather(w);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const tabs: { id: ControlCenterTab; label: string; icon: SymbolName }[] = [
    { id: 'general', label: 'General', icon: 'gear' },
    { id: 'profiles', label: 'Profiles', icon: 'person' },
    { id: 'audio', label: 'Audio', icon: 'airplay' },
    { id: 'home', label: 'Home', icon: 'home' },
  ];

  return (
    <div
      role="dialog"
      aria-label="Control Center"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 60,
        background: 'rgba(0, 0, 0, 0.2)',
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'stretch',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="liquid-glass-surface"
        style={{
          width: '620px',
          borderRadius: '36px',
          padding: '30px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          overflow: 'hidden',
          backgroundImage: `radial-gradient(circle at 90% 0%, ${activeProfile.accent}24 0%, transparent 52%)`,
        }}
      >
        {/* Top Status Header: Back Pill + Live Clock + Interactive Profile Pill */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <CCBackButton onActivate={onClose} />
            <div
              className="liquid-glass-clock"
              style={{
                padding: '8px 16px',
                borderRadius: '20px',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--tvos-font-display)',
                  fontSize: '26px',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.05,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {clock.timeStr}
              </div>
              <div style={{ fontSize: '12px', opacity: 0.82, marginTop: '2px' }}>
                {clock.dateStr}
                {weather ? ` • ${weather.temperatureC}°C ${weather.condition}` : ''}
              </div>
            </div>
          </div>

          <CCHeaderProfileButton
            profile={activeProfile}
            selected={tab === 'profiles'}
            onActivate={() => setTab('profiles')}
          />
        </div>

        {/* tvOS 27 Liquid Glass Segmented Tab Strip */}
        <div
          role="tablist"
          aria-label="Control Center Sections"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '6px',
            padding: '6px',
            borderRadius: '999px',
            background: 'rgba(0, 0, 0, 0.26)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
          }}
        >
          {tabs.map((t, idx) => (
            <CCTabButton
              key={t.id}
              id={`cc-tab-${t.id}`}
              label={t.label}
              icon={t.icon}
              selected={tab === t.id}
              nextLeft={idx > 0 ? `cc-tab-${tabs[idx - 1].id}` : undefined}
              nextRight={idx < tabs.length - 1 ? `cc-tab-${tabs[idx + 1].id}` : undefined}
              onActivate={() => setTab(t.id)}
            />
          ))}
        </div>

        {/* Tab Body */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            overflowY: 'auto',
            padding: '8px 10px 12px',
            margin: '-8px -10px 0',
          }}
          className="no-scrollbar"
        >
          {tab === 'general' && (
            <>
              {/* Quick Profile Switcher Strip (Clubbed in Control Center) */}
              <div
                className="system-material-tile"
                style={{
                  padding: '14px 16px',
                  borderRadius: '22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', opacity: 0.65 }}>
                    PROFILES
                  </span>
                  <span style={{ fontSize: '16px', fontWeight: 600 }}>
                    {activeProfile.name}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {USER_PROFILES.map((p) => (
                    <CCQuickAvatar
                      key={p.id}
                      profile={p}
                      selected={p.id === activeProfile.id}
                      onActivate={() => onSelectProfile(p)}
                    />
                  ))}
                </div>
              </div>

              {nowPlaying && (
                <CCNowPlayingCard
                  item={nowPlaying}
                  playing={nowPlayingActive}
                  progressPct={nowPlayingProgressPct}
                  subtitle={`${nowPlaying.musicDetails?.artist || nowPlaying.subtitle} • ${nowPlaying.audioFormat ?? 'Dolby Atmos'}`}
                  onTogglePlay={onToggleNowPlaying}
                  onOpenPlayer={() => {
                    onClose();
                    onOpenNowPlaying?.();
                  }}
                />
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <CCActionTile
                  id="cc-sleep"
                  icon="moon"
                  title="Sleep / Screen Saver"
                  subtitle="Aerials & Shuffle"
                  onActivate={onOpenScreenSaver}
                />
                <CCActionTile
                  id="cc-search"
                  icon="search"
                  title="Search"
                  subtitle="TV, Music, Apps"
                  onActivate={onOpenSearch}
                />
                <CCActionTile
                  id="cc-dnd"
                  icon="power"
                  title="Do Not Disturb"
                  subtitle={doNotDisturb ? 'On' : 'Off'}
                  active={doNotDisturb}
                  onActivate={onToggleDnd}
                />
                <CCActionTile
                  id="cc-a11y"
                  icon="accessibility"
                  title="Larger Text"
                  subtitle={largerText ? 'Enabled (tvOS 27)' : 'Standard'}
                  active={largerText}
                  onActivate={onToggleLargerText}
                />
              </div>

              <CCWideTile
                id="cc-find-remote"
                icon="remote"
                title="Find My Siri Remote"
                subtitle={
                  remotePinged
                    ? 'Playing Precision Chime • 2.4 ft away'
                    : 'Supported on Siri Remote (2nd gen or later)'
                }
                active={remotePinged}
                onActivate={() => setRemotePinged((v) => !v)}
              />

              <CCWideTile
                id="cc-wifi"
                icon="wifi"
                title="Wi-Fi • Living Room 6GHz"
                subtitle="Connected • 940 Mbps"
                onActivate={() => {}}
              />
            </>
          )}

          {tab === 'profiles' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div
                style={{
                  fontSize: '14px',
                  color: 'var(--tvos-text-secondary)',
                  lineHeight: 1.4,
                  padding: '2px 4px 4px',
                }}
              >
                Switch household profiles to update Up Next, Apple Music, and personalized recommendations.
              </div>
              {USER_PROFILES.map((p) => (
                <CCProfileRow
                  key={p.id}
                  profile={p}
                  selected={p.id === activeProfile.id}
                  onActivate={() => onSelectProfile(p)}
                />
              ))}
            </div>
          )}

          {tab === 'audio' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {nowPlaying && (
                <CCNowPlayingCard
                  item={nowPlaying}
                  playing={nowPlayingActive}
                  progressPct={nowPlayingProgressPct}
                  subtitle={`${nowPlaying.musicDetails?.artist || nowPlaying.subtitle} • ${audioOutput}`}
                  onTogglePlay={onToggleNowPlaying}
                  onOpenPlayer={() => {
                    onClose();
                    onOpenNowPlaying?.();
                  }}
                />
              )}
              {['HomePod Stereo Pair', 'Living Room TV Speakers', 'AirPods Pro (Alex)'].map((out) => (
                <CCWideTile
                  key={out}
                  id={`cc-audio-${out.replace(/\s+/g, '-').toLowerCase()}`}
                  icon="speaker"
                  title={out}
                  subtitle={audioOutput === out ? 'Active Audio Output • Spatial Audio' : 'Tap to route audio'}
                  active={audioOutput === out}
                  onActivate={() => onSelectAudioOutput(out)}
                />
              ))}
            </div>
          )}

          {tab === 'home' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--tvos-text-secondary)', letterSpacing: '0.06em' }}>
                SCENES
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                {HOMEKIT_SCENES.map((s) => (
                  <CCActionTile
                    key={s.id}
                    id={`cc-scene-${s.id}`}
                    icon="home"
                    title={s.name}
                    subtitle={s.detail}
                    active={activeScene === s.id}
                    onActivate={() => setActiveScene(s.id)}
                  />
                ))}
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--tvos-text-secondary)', letterSpacing: '0.06em', marginTop: '4px' }}>
                CAMERAS
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                {HOMEKIT_CAMERAS.map((cam) => (
                  <div
                    key={cam.id}
                    style={{
                      height: '124px',
                      borderRadius: '18px',
                      background: cam.gradient,
                      border: '1px solid rgba(255,255,255,0.16)',
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#30d158' }} />
                      LIVE
                    </div>
                    <div>
                      <div style={{ fontSize: '17px', fontWeight: 600 }}>{cam.name}</div>
                      <div style={{ fontSize: '13px', color: 'var(--tvos-text-secondary)' }}>{cam.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

const CCNowPlayingCard: React.FC<{
  item: MediaPlaybackItem;
  playing: boolean;
  progressPct: number;
  subtitle: string;
  onTogglePlay?: () => void;
  onOpenPlayer: () => void;
}> = ({ item, playing, progressPct, subtitle, onTogglePlay, onOpenPlayer }) => {
  const { focusProps: openProps } = useFocusable<HTMLButtonElement>({
    id: 'cc-np-open',
    scope: 'control-center',
    onActivate: onOpenPlayer,
  });
  const { focusProps: playProps } = useFocusable<HTMLButtonElement>({
    id: 'cc-np-playpause',
    scope: 'control-center',
    onActivate: () => onTogglePlay?.(),
  });

  return (
    <div
      className="system-material-tile"
      style={{
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <button
          {...openProps}
          type="button"
          className="tv-focusable"
          title="Open Full Player"
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            background: 'transparent',
            border: 'none',
            padding: 0,
            color: 'inherit',
            textAlign: 'left',
          }}
        >
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '12px',
              overflow: 'hidden',
              background: item.gradient,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {item.artworkUrl ? (
              <img
                src={item.artworkUrl}
                alt={item.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <SystemSymbol name="waveform" size={22} color="#ff375f" />
            )}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
              <span
                className={playing ? undefined : 'tvos-eq-paused'}
                style={{ display: 'inline-flex', alignItems: 'flex-end', gap: '2px', height: '12px', color: '#ff375f' }}
              >
                <span className="tvos-eq-bar" />
                <span className="tvos-eq-bar" />
                <span className="tvos-eq-bar" />
              </span>
              <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', opacity: 0.65 }}>
                {playing ? 'NOW PLAYING' : 'PAUSED'}
              </span>
            </div>
            <div style={{ fontSize: '16px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {item.title}
            </div>
            <div style={{ fontSize: '12px', opacity: 0.72, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {subtitle}
            </div>
          </div>
        </button>

        {onTogglePlay && (
          <button
            {...playProps}
            type="button"
            aria-label={playing ? 'Pause' : 'Play'}
            className="tv-focusable liquid-glass-pill"
            style={{ width: '42px', height: '42px', padding: 0, flexShrink: 0 }}
          >
            <SystemSymbol name={playing ? 'pause' : 'play'} size={16} />
          </button>
        )}
      </div>

      <div style={{ height: '4px', borderRadius: '999px', background: 'rgba(255,255,255,0.16)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${Math.min(100, Math.max(0, progressPct))}%`,
            height: '100%',
            background: '#ff375f',
            borderRadius: '999px',
            transition: 'width 200ms linear',
          }}
        />
      </div>
    </div>
  );
};

const CCBackButton: React.FC<{ onActivate: () => void }> = ({ onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'cc-back',
    scope: 'control-center',
    nextRight: 'cc-header-profile',
    nextDown: 'cc-tab-general',
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '42px', padding: '0 14px', fontSize: '15px', fontWeight: 600 }}
    >
      <SystemSymbol name="chevronLeft" size={16} />
      <span>Back</span>
    </button>
  );
};

const CCHeaderProfileButton: React.FC<{
  profile: UserProfile;
  selected: boolean;
  onActivate: () => void;
}> = ({ profile, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'cc-header-profile',
    scope: 'control-center',
    selected,
    nextDown: 'cc-tab-profiles',
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      title="Switch Profile"
      className="tv-focusable liquid-glass-pill"
      style={{
        height: '48px',
        padding: '0 14px 0 6px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
      }}
    >
      <span
        style={{
          width: '36px',
          height: '36px',
          borderRadius: '50%',
          background: profile.accent,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: '14px',
          color: '#fff',
          border: '1.5px solid rgba(255,255,255,0.45)',
        }}
      >
        {profile.initials}
      </span>
      <span style={{ textAlign: 'left', lineHeight: 1.15 }}>
        <span style={{ display: 'block', fontSize: '15px', fontWeight: 600 }}>{profile.name}</span>
        <span style={{ display: 'block', fontSize: '11px', opacity: 0.72 }}>Switch Profile</span>
      </span>
    </button>
  );
};

const CCQuickAvatar: React.FC<{
  profile: UserProfile;
  selected: boolean;
  onActivate: () => void;
}> = ({ profile, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `cc-quick-profile-${profile.id}`,
    scope: 'control-center',
    selected,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      title={`Switch to ${profile.name}`}
      className="tv-focusable cc-avatar-chip"
      style={{
        width: '40px',
        height: '40px',
        borderRadius: '50%',
        background: profile.accent,
        border: selected ? '2.5px solid #ffffff' : '1.5px solid rgba(255,255,255,0.35)',
        color: '#fff',
        fontSize: '13px',
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {profile.initials}
    </button>
  );
};

const CCTabButton: React.FC<{
  id: string;
  label: string;
  icon: SymbolName;
  selected: boolean;
  nextLeft?: string;
  nextRight?: string;
  onActivate: () => void;
}> = ({ id, label, icon, selected, nextLeft, nextRight, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'control-center',
    selected,
    nextLeft,
    nextRight,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      role="tab"
      aria-selected={selected}
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        padding: '9px 6px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '5px',
        fontSize: '12px',
        fontWeight: 600,
      }}
    >
      <SystemSymbol name={icon} size={17} />
      <span>{label}</span>
    </button>
  );
};

const CCActionTile: React.FC<{
  id: string;
  icon: SymbolName;
  title: string;
  subtitle: string;
  active?: boolean;
  onActivate: () => void;
}> = ({ id, icon, title, subtitle, active, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'control-center',
    selected: active,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable system-material-tile"
      style={{
        padding: '16px 18px',
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <div
          className="cc-icon-well"
          data-active={active ? 'true' : 'false'}
          style={{ width: '38px', height: '38px' }}
        >
          <SystemSymbol name={icon} size={18} />
        </div>
        {active && (
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: 'var(--tvos-accent-blue)',
              boxShadow: '0 0 8px var(--tvos-accent-blue)',
            }}
          />
        )}
      </div>
      <div>
        <div style={{ fontSize: '17px', fontWeight: 600, marginBottom: '2px' }}>{title}</div>
        <div style={{ fontSize: '13px', opacity: 0.72 }}>{subtitle}</div>
      </div>
    </button>
  );
};

const CCWideTile: React.FC<{
  id: string;
  icon: SymbolName;
  title: string;
  subtitle: string;
  active?: boolean;
  onActivate: () => void;
}> = ({ id, icon, title, subtitle, active, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'control-center',
    selected: active,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable system-material-tile"
      style={{
        padding: '16px 18px',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
      }}
    >
      <div
        className="cc-icon-well"
        data-active={active ? 'true' : 'false'}
        style={{ width: '42px', height: '42px', flexShrink: 0 }}
      >
        <SystemSymbol name={icon} size={20} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '17px', fontWeight: 600 }}>{title}</div>
        <div style={{ fontSize: '13px', opacity: 0.72 }}>{subtitle}</div>
      </div>
      {active && <SystemSymbol name="checkmark" size={20} />}
    </button>
  );
};

const CCProfileRow: React.FC<{
  profile: UserProfile;
  selected: boolean;
  onActivate: () => void;
}> = ({ profile, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `cc-profile-${profile.id}`,
    scope: 'control-center',
    selected,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable system-material-tile"
      style={{
        padding: '16px 18px',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        textAlign: 'left',
      }}
    >
      <div
        style={{
          width: '50px',
          height: '50px',
          borderRadius: '50%',
          background: profile.accent,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: '18px',
          color: '#fff',
          border: selected ? '2.5px solid #ffffff' : '1.5px solid rgba(255,255,255,0.35)',
          flexShrink: 0,
        }}
      >
        {profile.initials}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '19px', fontWeight: 600 }}>{profile.name}</span>
          {selected && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'rgba(120, 124, 136, 0.28)',
              }}
            >
              Active
            </span>
          )}
        </div>
        <div style={{ fontSize: '14px', opacity: 0.72, marginTop: '2px' }}>
          {profile.role} • {profile.appleId}
        </div>
      </div>
      {selected && <SystemSymbol name="checkmark" size={22} />}
    </button>
  );
};
