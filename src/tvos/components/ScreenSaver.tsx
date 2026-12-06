import React, { useEffect, useRef, useState } from 'react';
import type { ScreenSaverCategory } from '../data/content';
import { useFocusable } from '../focus/FocusManager';
import {
  fetchAmbientScenes,
  getFallbackAmbientScenes,
  type AmbientScene,
} from '../services/ambient';
import { fetchAmbientWeather, type AmbientWeather } from '../services/weather';
import type { MediaPlaybackItem } from '../types/tvos';
import { SystemSymbol } from './SystemSymbol';

interface ScreenSaverProps {
  category: ScreenSaverCategory;
  nowPlayingMusic?: MediaPlaybackItem | null;
  musicPlaying?: boolean;
  onChangeCategory: (cat: ScreenSaverCategory) => void;
  onDismiss: () => void;
}

function getClockStrings() {
  const now = new Date();
  return {
    time: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    date: now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }),
  };
}

export const ScreenSaver: React.FC<ScreenSaverProps> = ({
  category,
  nowPlayingMusic,
  musicPlaying = false,
  onChangeCategory,
  onDismiss,
}) => {
  const [scenes, setScenes] = useState<AmbientScene[]>(() => getFallbackAmbientScenes(category));
  const [index, setIndex] = useState(0);
  const [clock, setClock] = useState(() => getClockStrings());
  const [weather, setWeather] = useState<AmbientWeather | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAmbientScenes(category)
      .then((loaded) => {
        if (!cancelled && loaded.length > 0) {
          setScenes(loaded);
          setIndex(0);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setScenes(getFallbackAmbientScenes(category));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [category]);

  const current = scenes[index % scenes.length];
  const nextScene = scenes[(index + 1) % scenes.length];

  // Preload next 4K ambient image for seamless crossfade rotation
  useEffect(() => {
    if (!nextScene?.imageUrl) return;
    const img = new Image();
    img.src = nextScene.imageUrl;
  }, [nextScene?.imageUrl]);

  // Cycle ambient scenes every 8s
  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % scenes.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [scenes.length]);

  // Update ambient clock every second for exact minute transitions
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(getClockStrings());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Load live ambient weather widget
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

  // Auto-hide top controls after 3.5s of inactivity for pure ambient mode
  useEffect(() => {
    const scheduleHide = () => {
      setControlsVisible(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3500);
    };

    scheduleHide();
    window.addEventListener('mousemove', scheduleHide);
    window.addEventListener('keydown', scheduleHide);
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      window.removeEventListener('mousemove', scheduleHide);
      window.removeEventListener('keydown', scheduleHide);
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-label="Apple TV Ambient Screen Saver"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 80,
        background: current.gradient,
        transition: 'background 1400ms ease',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
        overflow: 'hidden',
      }}
    >
      {/* Slow-Motion Aerial / Ambient 4K Photo & Drift Layer */}
      {current.imageUrl ? (
        <img
          key={current.id}
          src={current.imageUrl}
          alt={current.title}
          className="tvos-aerial-motion tvos-pane-fade"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            pointerEvents: 'none',
          }}
        />
      ) : (
        <div
          className="tvos-aerial-motion"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background: `radial-gradient(ellipse 80% 65% at 72% 34%, ${current.accent}44 0%, transparent 65%), radial-gradient(ellipse 70% 60% at 24% 78%, rgba(255,255,255,0.12) 0%, transparent 60%)`,
          }}
        >
          <svg
            viewBox="0 0 1920 1080"
            preserveAspectRatio="xMidYMid slice"
            style={{ width: '100%', height: '100%', opacity: 0.42 }}
          >
            <circle cx="1340" cy="420" r="340" fill={current.accent} fillOpacity="0.2" />
            <circle cx="520" cy="760" r="260" fill="#ffffff" fillOpacity="0.09" />
            {current.category === 'snoopy' && (
              <g transform="translate(860, 440)">
                <rect x="0" y="90" width="210" height="120" rx="12" fill="#d93829" />
                <ellipse cx="105" cy="76" rx="54" ry="26" fill="#ffffff" />
                <circle cx="152" cy="64" r="14" fill="#1c1c1e" />
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Subtle Ambient Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.28) 0%, transparent 28%, transparent 65%, rgba(0,0,0,0.58) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Category Switcher (Auto-hides in pure ambient mode) */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: controlsVisible ? 1 : 0,
          transform: controlsVisible ? 'translateY(0)' : 'translateY(-12px)',
          transition: 'opacity 420ms ease, transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: controlsVisible ? 'auto' : 'none',
        }}
      >
        <div
          className="liquid-glass-surface"
          style={{
            display: 'inline-flex',
            gap: '6px',
            padding: '5px',
            borderRadius: '999px',
          }}
        >
          {(
            [
              { id: 'shuffle', label: 'Shuffle' },
              { id: 'aerials', label: 'Aerials' },
              { id: 'memories', label: 'Memories' },
              { id: 'portraits', label: 'Portraits' },
              { id: 'snoopy', label: 'Snoopy' },
            ] as const
          ).map((c) => (
            <SSCategoryPill
              key={c.id}
              id={`ss-cat-${c.id}`}
              label={c.label}
              selected={category === c.id}
              isShuffle={c.id === 'shuffle'}
              onActivate={() => onChangeCategory(c.id)}
            />
          ))}
        </div>

        <SSExitPill onActivate={onDismiss} />
      </div>

      {/* Bottom Ambient HUD: Location + Live Clock + Optional Now Playing Music */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '32px',
        }}
      >
        <div>
          <div style={{ fontSize: '16px', fontWeight: 600, color: 'rgba(255,255,255,0.78)', marginBottom: '6px' }}>
            {current.location}
          </div>
          <div
            style={{
              fontFamily: 'var(--tvos-font-display)',
              fontSize: '46px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              textShadow: '0 6px 28px rgba(0,0,0,0.45)',
            }}
          >
            {current.title}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {weather && (
              <div
                className="liquid-glass-clock"
                style={{
                  padding: '9px 18px',
                  borderRadius: '999px',
                  fontSize: '15px',
                  fontWeight: 600,
                }}
              >
                {weather.temperatureC}°C • {weather.condition}
              </div>
            )}

            {nowPlayingMusic && (
              <div
                className="liquid-glass-clock"
                style={{
                  padding: '9px 18px 9px 12px',
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '12px',
                  maxWidth: '340px',
                }}
              >
                <span
                  className={musicPlaying ? undefined : 'tvos-eq-paused'}
                  style={{ display: 'inline-flex', alignItems: 'flex-end', gap: '2.5px', height: '13px', color: '#ff375f' }}
                >
                  <span className="tvos-eq-bar" />
                  <span className="tvos-eq-bar" />
                  <span className="tvos-eq-bar" />
                </span>
                <span style={{ fontSize: '15px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {nowPlayingMusic.title} • {nowPlayingMusic.subtitle}
                </span>
              </div>
            )}
          </div>

          <div
            className="liquid-glass-clock"
            style={{
              padding: '20px 30px',
              borderRadius: '28px',
              textAlign: 'right',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--tvos-font-display)',
                fontSize: '68px',
                fontWeight: 700,
                lineHeight: 0.95,
                letterSpacing: '-0.03em',
                fontVariantNumeric: 'tabular-nums',
                textShadow: '0 4px 24px rgba(0,0,0,0.25)',
              }}
            >
              {clock.time}
            </div>
            <div style={{ fontSize: '16px', fontWeight: 600, color: 'rgba(255,255,255,0.82)', marginTop: '8px' }}>
              {clock.date}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const SSCategoryPill: React.FC<{
  id: string;
  label: string;
  selected: boolean;
  isShuffle?: boolean;
  onActivate: () => void;
}> = ({ id, label, selected, isShuffle, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'screensaver',
    selected,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        height: '42px',
        padding: '0 20px',
        fontSize: '16px',
        fontWeight: 600,
      }}
    >
      {isShuffle && <SystemSymbol name="shuffle" size={16} />}
      <span>{label}</span>
    </button>
  );
};

const SSExitPill: React.FC<{ onActivate: () => void }> = ({ onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'ss-exit',
    scope: 'screensaver',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '46px', padding: '0 22px', fontSize: '16px', fontWeight: 600 }}
    >
      <SystemSymbol name="chevronLeft" size={16} />
      <span>Exit Ambient Mode</span>
    </button>
  );
};
