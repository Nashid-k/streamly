import React, { useState } from 'react';
import type { ScreenSaverCategory } from '../data/content';
import { useFocusable } from '../focus/FocusManager';
import { SystemSymbol } from './SystemSymbol';

interface SettingsAppProps {
  screenSaverCategory: ScreenSaverCategory;
  onChangeScreenSaverCategory: (cat: ScreenSaverCategory) => void;
  hiResLossless: boolean;
  onToggleHiRes: () => void;
  largerText: boolean;
  onToggleLargerText: () => void;
  onLaunchScreenSaver: () => void;
  onClose: () => void;
}

const SECTIONS = [
  { id: 'screensaver', label: 'Screen Saver' },
  { id: 'remotes', label: 'Remotes and Devices' },
  { id: 'audio', label: 'Video and Audio' },
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'system', label: 'System • tvOS 27.2' },
] as const;

export const SettingsApp: React.FC<SettingsAppProps> = ({
  screenSaverCategory,
  onChangeScreenSaverCategory,
  hiResLossless,
  onToggleHiRes,
  largerText,
  onToggleLargerText,
  onLaunchScreenSaver,
  onClose,
}) => {
  const [section, setSection] = useState<string>('screensaver');
  const [iphonePhotosLinked, setIphonePhotosLinked] = useState(true);
  const [findMyRemoteChime, setFindMyRemoteChime] = useState(false);

  return (
    <div
      className="tvos-split-420 no-scrollbar tvos-settings-layout"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 40,
        background: 'linear-gradient(155deg, #16181f 0%, #0c0d12 100%)',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
        gap: 'var(--tvos-space-5)',
      }}
    >
      {/* Left Navigation */}
      <div className="liquid-glass-sidebar tvos-settings-nav" style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '10px', height: 'fit-content' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px 16px', gap: '12px' }}>
          <div style={{ fontFamily: 'var(--tvos-font-display)', fontSize: '32px', fontWeight: 700 }}>
            Settings
          </div>
          <SettingsBackPill onActivate={onClose} />
        </div>
        {SECTIONS.map((s) => (
          <SettingsNavRow
            key={s.id}
            id={`set-nav-${s.id}`}
            label={s.label}
            selected={section === s.id}
            onActivate={() => setSection(s.id)}
          />
        ))}
      </div>

      {/* Right Detail Pane */}
      <div className="liquid-glass-surface tvos-settings-panel" style={{ borderRadius: '34px', padding: '40px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {section === 'screensaver' && (
          <>
            <h2 style={{ fontSize: '34px', fontWeight: 700, marginBottom: '6px' }}>Screen Saver</h2>
            <p style={{ fontSize: '17px', color: 'var(--tvos-text-secondary)', marginBottom: '10px' }}>
              tvOS 27.2 Shuffle cycles Aerials, Memories, Portraits, and Snoopy automatically.
            </p>
            {(
              [
                { id: 'shuffle', label: 'Shuffle (tvOS 27.2)', desc: 'Automatically cycle through all selected categories' },
                { id: 'aerials', label: 'Aerials', desc: '4K Dolby Vision landscapes and cityscapes' },
                { id: 'memories', label: 'Memories & Slideshows', desc: 'Curated highlights and albums' },
                { id: 'portraits', label: 'Portraits', desc: 'Depth-layered people & pets' },
                { id: 'snoopy', label: 'Snoopy', desc: 'Animated Peanuts scenes' },
              ] as const
            ).map((opt) => (
              <SettingsOptionRow
                key={opt.id}
                id={`set-ss-${opt.id}`}
                title={opt.label}
                subtitle={opt.desc}
                checked={screenSaverCategory === opt.id}
                onActivate={() => onChangeScreenSaverCategory(opt.id)}
              />
            ))}
            <SettingsOptionRow
              id="set-ss-iphone"
              title="Photo Personalization via iPhone"
              subtitle={iphonePhotosLinked ? 'Alex’s iPhone • 34 Selected Photos Synced' : 'Tap to pair iPhone'}
              checked={iphonePhotosLinked}
              onActivate={() => setIphonePhotosLinked((v) => !v)}
            />
            <SettingsOptionRow
              id="set-ss-preview"
              title="Preview Screen Saver Now"
              subtitle="Launch full-screen idle experience"
              onActivate={onLaunchScreenSaver}
            />
          </>
        )}

        {section === 'remotes' && (
          <>
            <h2 style={{ fontSize: '34px', fontWeight: 700, marginBottom: '6px' }}>Remotes and Devices</h2>
            <SettingsOptionRow
              id="set-rem-findmy"
              title="Find My Siri Remote (tvOS 27.2)"
              subtitle={
                findMyRemoteChime
                  ? 'Precision Finding active on iPhone • Remote chiming'
                  : 'Locate Siri Remote (2nd gen or later) in the Find My app'
              }
              checked={findMyRemoteChime}
              onActivate={() => setFindMyRemoteChime((v) => !v)}
            />
            <SettingsOptionRow
              id="set-rem-ctrl"
              title="Siri Remote (3rd generation)"
              subtitle="USB-C • Battery 88% • Firmware 27.2"
              checked
              onActivate={() => {}}
            />
          </>
        )}

        {section === 'audio' && (
          <>
            <h2 style={{ fontSize: '34px', fontWeight: 700, marginBottom: '6px' }}>Video and Audio</h2>
            <SettingsOptionRow
              id="set-aud-hires"
              title="Apple Music Hi-Res Lossless (24-bit/192kHz)"
              subtitle={hiResLossless ? 'Enabled for compatible HDMI receivers' : 'Standard Lossless / Dolby Atmos'}
              checked={hiResLossless}
              onActivate={onToggleHiRes}
            />
            <SettingsOptionRow
              id="set-aud-dv"
              title="Format: 4K Dolby Vision (60Hz)"
              subtitle="Match Dynamic Range & Frame Rate: On"
              checked
              onActivate={() => {}}
            />
          </>
        )}

        {section === 'accessibility' && (
          <>
            <h2 style={{ fontSize: '34px', fontWeight: 700, marginBottom: '6px' }}>Accessibility</h2>
            <SettingsOptionRow
              id="set-a11y-text"
              title="Larger Text (tvOS 27)"
              subtitle={largerText ? 'Enabled across system menus' : 'Standard viewing distance scale'}
              checked={largerText}
              onActivate={onToggleLargerText}
            />
          </>
        )}

        {section === 'system' && (
          <>
            <h2 style={{ fontSize: '34px', fontWeight: 700, marginBottom: '6px' }}>About Apple TV 4K</h2>
            <SettingsOptionRow
              id="set-sys-ver"
              title="tvOS 27.2 (24K610)"
              subtitle="Apple TV 4K (3rd generation) • 128 GB • December 2026"
              checked
              onActivate={() => {}}
            />
          </>
        )}
      </div>
    </div>
  );
};

const SettingsBackPill: React.FC<{ onActivate: () => void }> = ({ onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'set-top-back',
    scope: 'app-settings',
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

const SettingsNavRow: React.FC<{
  id: string;
  label: string;
  selected: boolean;
  onActivate: () => void;
}> = ({ id, label, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-settings',
    selected,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-nav-tab"
      style={{
        padding: '15px 20px',
        borderRadius: '16px',
        justifyContent: 'flex-start',
        fontSize: '20px',
        fontWeight: 600,
      }}
    >
      {label}
    </button>
  );
};

const SettingsOptionRow: React.FC<{
  id: string;
  title: string;
  subtitle: string;
  checked?: boolean;
  onActivate: () => void;
}> = ({ id, title, subtitle, checked, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-settings',
    selected: checked,
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable system-material-tile"
      style={{
        padding: '20px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        textAlign: 'left',
      }}
    >
      <div>
        <div style={{ fontSize: '20px', fontWeight: 600 }}>{title}</div>
        <div style={{ fontSize: '15px', opacity: 0.72, marginTop: '4px' }}>{subtitle}</div>
      </div>
      {checked && <SystemSymbol name="checkmark" size={22} />}
    </button>
  );
};
