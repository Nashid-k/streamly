import React, { useEffect, useState } from 'react';
import type { ScreenSaverCategory } from '../data/content';
import { useFocusable } from '../focus/FocusManager';
import { SystemSymbol } from './SystemSymbol';
import { usePreferences } from '../../context/preferences';
import { useAppAuth, useSyncStatus } from '../../context/auth';
import { useToast } from '../../components/Toast.jsx';
import { THEMES, LANGUAGES, SEEK_TIMES, SUBTITLE_FONTS, SUBTITLE_COLORS, DEFAULT_SERVER_ORDER } from '../../constants/settings';
import Toggle from '../../components/settings/Toggle';
import SegmentControl from '../../components/settings/SegmentControl';
import SettingRow from '../../components/settings/SettingRow';
import SettingsDropdown from '../../components/settings/SettingsDropdown';
import ServerOrderList from '../../components/settings/ServerOrderList';

export interface SettingsAppProps {
  initialSection?: string;
  onSectionChange?: (section: string) => void;
  screenSaverCategory: ScreenSaverCategory;
  onChangeScreenSaverCategory: (cat: ScreenSaverCategory) => void;
  largerText: boolean;
  onToggleLargerText: () => void;
  onLaunchScreenSaver: () => void;
  onClose: () => void;
}

type SectionId =
  | 'screen-saver'
  | 'playback'
  | 'subtitles'
  | 'servers'
  | 'account'
  | 'notifications'
  | 'data'
  | 'appearance'
  | 'accessibility';

const SECTIONS: ReadonlyArray<{ id: SectionId; label: string }> = [
  { id: 'screen-saver', label: 'Screen Saver' },
  { id: 'playback', label: 'Playback' },
  { id: 'subtitles', label: 'Subtitles' },
  { id: 'servers', label: 'Servers' },
  { id: 'account', label: 'Account' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'data', label: 'Data' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'accessibility', label: 'Accessibility' },
];

const SCREEN_SAVER_OPTIONS = [
  { id: 'shuffle', label: 'Shuffle (tvOS 27.2)', desc: 'Automatically cycle through all selected categories' },
  { id: 'aerials', label: 'Aerials', desc: '4K Dolby Vision landscapes and cityscapes' },
  { id: 'memories', label: 'Memories & Slideshows', desc: 'Curated highlights and albums' },
  { id: 'portraits', label: 'Portraits', desc: 'Depth-layered people & pets' },
  { id: 'snoopy', label: 'Snoopy', desc: 'Animated Peanuts scenes' },
] as const;

/* Glass option row: title + supporting copy on the left, an optional
   checkmark on the right. One component so every section renders its rows
   with the same tvOS material treatment and the same focus contract. */
const GlassRow: React.FC<{
  id: string;
  title: string;
  subtitle?: string;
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
      style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left' }}
    >
      <div>
        <div style={{ fontSize: '20px', fontWeight: 600 }}>{title}</div>
        {subtitle ? <div style={{ fontSize: '15px', opacity: 0.72, marginTop: '4px' }}>{subtitle}</div> : null}
      </div>
      {checked ? <SystemSymbol name="checkmark" size={22} /> : null}
    </button>
  );
};

const PillButton: React.FC<{
  id: string;
  label: string;
  onActivate: () => void;
}> = ({ id, label, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-settings',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ minHeight: '44px', padding: '0 18px', fontSize: '14px', fontWeight: 600 }}
    >
      {label}
    </button>
  );
};

const SectionHead = ({
  title,
  description,
  aside,
}: {
  title: string;
  description?: string;
  aside?: React.ReactNode;
}) => (
  <header className="settings-panel__head" style={{ alignItems: 'flex-start' }}>
    <span className="settings-panel__icon" aria-hidden="true">
      <SystemSymbol name="gear" size={30} />
    </span>
    <div className="settings-panel__heading">
      <h2 className="settings-panel__title">{title}</h2>
      {description ? <p className="settings-panel__desc">{description}</p> : null}
    </div>
    {aside ? <div className="settings-panel__aside">{aside}</div> : null}
  </header>
);

const NavRow: React.FC<{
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

const ResetButton: React.FC<{ onActivate: () => void }> = ({ onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: 'set-nav-reset-servers',
    scope: 'app-settings',
    onActivate,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-pill"
      style={{ height: '44px', padding: '0 16px', fontSize: '14px', fontWeight: 600 }}
    >
      <SystemSymbol name="rotateCcw" size={16} />
      <span>Reset</span>
    </button>
  );
};

const BackButton: React.FC<{ onActivate: () => void }> = ({ onActivate }) => {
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

const ThemeRow: React.FC<{
  id: string;
  name: string;
  color: string;
  selected: boolean;
  onSelect: () => void;
}> = ({ id, name, color, selected, onSelect }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id,
    scope: 'app-settings',
    selected,
    onSelect,
  });
  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-nav-tab"
      style={{ padding: '15px 20px', borderRadius: '16px', justifyContent: 'flex-start', fontSize: '18px', fontWeight: 600, textAlign: 'left' }}
      data-selected={selected}
      onClick={onSelect}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: color, border: '1px solid rgba(255,255,255,0.25)' }} />
        {name}
      </span>
    </button>
  );
};

export const SettingsApp: React.FC<SettingsAppProps> = ({
  initialSection = 'screen-saver',
  onSectionChange,
  screenSaverCategory,
  onChangeScreenSaverCategory,
  largerText,
  onToggleLargerText,
  onLaunchScreenSaver,
  onClose,
}) => {
  const validInitial = SECTIONS.some((s) => s.id === initialSection) ? initialSection : 'screen-saver';
  const [section, setSection] = useState<string>(validInitial);

  useEffect(() => {
    if (SECTIONS.some((s) => s.id === initialSection)) {
      setSection(initialSection);
    }
  }, [initialSection]);

  const selectSection = (nextSection: string) => {
    setSection(nextSection);
    onSectionChange?.(nextSection);
  };
  const [iphonePhotosLinked, setIphonePhotosLinked] = useState(true);
  const preferences = usePreferences();
  const auth = useAppAuth();
  const { syncStatus, lastSyncedAt } = useSyncStatus();
  const { toast } = useToast();

  const serverList = Array.isArray(preferences.serverOrder) && preferences.serverOrder.length > 0
    ? preferences.serverOrder
    : DEFAULT_SERVER_ORDER;

  const reorderServers = (next: unknown) => {
    if (Array.isArray(next) && next.length > 0) {
      preferences.setPreference('serverOrder', [...next]);
    }
  };

  const moveServerKeyboard = (index: number, dir: number) => {
    const current = [...serverList];
    const target = index + dir;
    if (target < 0 || target >= current.length) return;
    const [item] = current.splice(index, 1);
    current.splice(target, 0, item);
    preferences.setPreference('serverOrder', [...current]);
  };

  const resetServerOrder = () => {
    preferences.setPreference('serverOrder', [...DEFAULT_SERVER_ORDER]);
    toast({
      type: 'info',
      title: 'Server order reset',
      message: 'Playback servers returned to the default priority.',
    });
  };

  return (
    <div className="tvos-split-420 no-scrollbar tvos-settings-layout" style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'linear-gradient(155deg, #16181f 0%, #0c0d12 100%)', padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)', gap: 'var(--tvos-space-5)' }}>
      {/* Left Navigation */}
      <div className="liquid-glass-sidebar tvos-settings-nav" style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '10px', height: 'fit-content' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px 16px', gap: '12px' }}>
          <div style={{ fontFamily: 'var(--tvos-font-display)', fontSize: '32px', fontWeight: 700 }}>
            Settings
          </div>
          <BackButton onActivate={onClose} />
        </div>
        {SECTIONS.map((entry) => (
          <React.Fragment key={entry.id}>
            <NavRow
              id={`set-nav-${entry.id}`}
              label={entry.label}
              selected={section === entry.id}
              onActivate={() => selectSection(entry.id)}
            />
          </React.Fragment>
        ))}
      </div>

      {/* Right Detail Pane */}
      <div className="liquid-glass-surface tvos-settings-panel" style={{ borderRadius: '34px', padding: '40px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {section === 'screen-saver' && (
          <>
            <SectionHead
              title="Screen Saver"
              description="tvOS 27.2 Shuffle cycles Aerials, Memories, Portraits, and Snoopy automatically."
            />
            {SCREEN_SAVER_OPTIONS.map((opt) => (
              <GlassRow
                key={opt.id}
                id={`set-ss-${opt.id}`}
                title={opt.label}
                subtitle={opt.desc}
                checked={screenSaverCategory === opt.id}
                onActivate={() => onChangeScreenSaverCategory(opt.id)}
              />
            ))}
            <GlassRow
              id="set-ss-iphone"
              title="Photo Personalization via iPhone"
              subtitle={iphonePhotosLinked ? 'Alex’s iPhone • 34 Selected Photos Synced' : 'Tap to pair iPhone'}
              checked={iphonePhotosLinked}
              onActivate={() => setIphonePhotosLinked((v) => !v)}
            />
            <GlassRow
              id="set-ss-preview"
              title="Preview Screen Saver Now"
              subtitle="Launch full-screen idle experience"
              checked={false}
              onActivate={onLaunchScreenSaver}
            />
          </>
        )}

        {section === 'playback' && (
          <>
            <SectionHead title="Playback" description="How the player behaves when a title ends or a viewer skips ahead." />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <SettingRow title="Autoplay" description="Start the next title automatically when one finishes.">
                <Toggle
                  label="Autoplay"
                  checked={Boolean(preferences.autoplay)}
                  onChange={(v) => preferences.setPreference('autoplay', v)}
                />
              </SettingRow>
              <SettingRow title="Auto Skip Intro" description="Jump straight to the opening scene instead of asking.">
                <Toggle
                  label="Auto Skip Intro"
                  checked={Boolean(preferences.autoSkipIntro)}
                  onChange={(v) => preferences.setPreference('autoSkipIntro', v)}
                />
              </SettingRow>
              <SettingRow title="Still Watching" description="After a long unattended stretch, ask before continuing.">
                <Toggle
                  label="Still Watching"
                  checked={Boolean(preferences.stillWatching)}
                  onChange={(v) => preferences.setPreference('stillWatching', v)}
                />
              </SettingRow>
              <SettingRow title="Seek Time" description="Skip forward or backward by this many seconds.">
                <SettingsDropdown
                  label="Seek Time"
                  ariaLabel="Seek Time"
                  value={preferences.seekTime}
                  options={SEEK_TIMES.map((s) => ({ value: s.value, label: `${s.value} seconds` }))}
                  onChange={(v) => preferences.setPreference('seekTime', v)}
                  renderTriggerValue={(opt) => (opt ? `${opt.value} seconds` : '')}
                />
              </SettingRow>
              <SettingRow title="Mute Trailer Audio" description="Mute trailer audio until the viewer chooses.">
                <Toggle
                  label="Mute Trailer Audio"
                  checked={Boolean(preferences.muteTrailers)}
                  onChange={(v) => preferences.setPreference('muteTrailers', v)}
                />
              </SettingRow>
            </div>
          </>
        )}

        {section === 'subtitles' && (
          <>
            <SectionHead title="Subtitles" description="Default subtitle behaviour for every title." />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <SettingRow title="Auto Subtitles" description="Automatically select the preferred subtitle language when one is available.">
                <Toggle
                  label="Auto Subtitles"
                  checked={Boolean(preferences.autoSubtitles)}
                  onChange={(v) => preferences.setPreference('autoSubtitles', v)}
                />
              </SettingRow>
              <SettingRow title="Default Language" description="The subtitle language used when a title has no audio-language match.">
                <SettingsDropdown
                  label="Default Language"
                  ariaLabel="Default Language"
                  value={preferences.defaultLanguage}
                  options={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))}
                  onChange={(code) => preferences.setPreference('defaultLanguage', code)}
                  renderTriggerValue={(opt) => opt?.label ?? ''}
                />
              </SettingRow>
              <SettingRow title="Subtitle Font" description="The typeface used for subtitles.">
                <SegmentControl
                  options={SUBTITLE_FONTS}
                  value={preferences.subtitleFont}
                  onChange={(font) => preferences.setPreference('subtitleFont', font)}
                  label="Subtitle Font"
                />
              </SettingRow>
              <SettingRow title="Subtitle Color" description="The text colour used for subtitles.">
                <SegmentControl
                  options={SUBTITLE_COLORS}
                  value={preferences.subtitleColor}
                  onChange={(color) => preferences.setPreference('subtitleColor', color)}
                  label="Subtitle Color"
                />
              </SettingRow>
            </div>
          </>
        )}

        {section === 'servers' && (
          <>
            <SectionHead title="Servers" description="Playback server priority for every title." aside={<ResetButton onActivate={resetServerOrder} />} />
            <p style={{ margin: 0, color: 'var(--tvos-text-secondary)', fontSize: '15px', lineHeight: 1.6 }}>
              The order below is the order new streams try, top first. Saved orders sync to the cloud.
            </p>
            <ServerOrderList list={serverList} onReorder={reorderServers} onMoveKeyboard={moveServerKeyboard} />
          </>
        )}

        {section === 'account' && (
          <>
            <SectionHead title="Account" description="Sign in and keep your library, history and preferences in sync." />
            <SettingRow
              title={auth?.hasAccount ? auth.user?.name || auth.user?.email || 'Signed In' : 'Signed Out'}
              description={auth?.hasAccount ? auth.user?.email || 'Cloud account connected.' : 'Sign in to sync your library across devices.'}
            >
              {auth?.hasAccount ? (
                <PillButton id="set-account-signout" label="Sign Out" onActivate={() => auth.logout?.()} />
              ) : (
                <PillButton id="set-account-signin" label="Sign In" onActivate={() => auth.openSignIn?.('signin')} />
              )}
            </SettingRow>
            <SettingRow
              title="Cloud Sync"
              description={`Status: ${syncStatus === 'synced' ? 'Synced' : syncStatus === 'syncing' ? 'Syncing' : syncStatus === 'error' ? 'Sync paused' : 'Not syncing'}${lastSyncedAt ? ` · last synced ${new Date(lastSyncedAt).toLocaleDateString()}` : ''}`}
            >
              <PillButton id="set-account-sync" label="Sync Now" onActivate={() => auth.syncToCloud?.()} />
            </SettingRow>
          </>
        )}

        {section === 'notifications' && (
          <>
            <SectionHead title="Notifications" description="In-app alerts for your library and watch history." />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <SettingRow title="Notifications" description="Master switch for in-app alerts.">
                <Toggle
                  label="Notifications"
                  checked={Boolean(preferences.notifications)}
                  onChange={(v) => preferences.setPreference('notifications', v)}
                />
              </SettingRow>
              <SettingRow title="List Adds" description="Alert me when a movie or show lands in my list.">
                <Toggle
                  label="List Adds"
                  checked={Boolean(preferences.notificationsListAdds)}
                  onChange={(v) => preferences.setPreference('notificationsListAdds', v)}
                />
              </SettingRow>
              <SettingRow title="Watch Milestones" description="Alert me when a watch hits a milestone.">
                <Toggle
                  label="Watch Milestones"
                  checked={Boolean(preferences.notificationsMilestones)}
                  onChange={(v) => preferences.setPreference('notificationsMilestones', v)}
                />
              </SettingRow>
            </div>
          </>
        )}

        {section === 'data' && (
          <>
            <SectionHead title="Data" description="Device data and preference reset." />
            <SettingRow title="Reset All Preferences" description="Restore every preference to its factory default.">
              <PillButton
                id="set-data-reset"
                label="Reset"
                onActivate={() => {
                  preferences.resetPreferences();
                  toast({ type: 'info', title: 'Preferences reset', message: 'Every setting returned to its default.' });
                }}
              />
            </SettingRow>
          </>
        )}

        {section === 'appearance' && (
          <>
            <SectionHead title="Appearance" description="Theme, accent and motion for the whole app." />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {THEMES.map((theme) => (
                <ThemeRow
                  key={theme.id}
                  id={`set-app-${theme.id}`}
                  name={theme.name}
                  color={theme.primary}
                  selected={preferences.theme === theme.id}
                  onSelect={() => preferences.setPreference('theme', theme.id)}
                />
              ))}
              <SettingRow title="Custom Accent" description="Pick any accent colour for the active theme.">
                <input
                  type="color"
                  value={typeof preferences.accentSeed === 'string' ? preferences.accentSeed : '#95ff50'}
                  onChange={(e) => preferences.setPreference('accentSeed', e.target.value)}
                  aria-label="Custom Accent"
                  style={{ width: '64px', height: '44px', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', background: 'rgba(255,255,255,0.06)', padding: '4px' }}
                />
              </SettingRow>
              <SettingRow title="Ambient Background" description="Drifting liquid-blob wash behind every page.">
                <Toggle
                  label="Ambient Background"
                  checked={Boolean(preferences.ambientBackground)}
                  onChange={(v) => preferences.setPreference('ambientBackground', v)}
                />
              </SettingRow>
              <SettingRow title="Dynamic Seasonal Effects" description="Calendar-driven seasonal motion backdrop.">
                <Toggle
                  label="Dynamic Seasonal Effects"
                  checked={Boolean(preferences.dynamic)}
                  onChange={(v) => preferences.setPreference('dynamic', v)}
                />
              </SettingRow>
              <SettingRow title="Reduce Motion" description="Cut non-essential animation across the app.">
                <Toggle
                  label="Reduce Motion"
                  checked={Boolean(preferences.reduceMotion)}
                  onChange={(v) => preferences.setPreference('reduceMotion', v)}
                />
              </SettingRow>
              <SettingRow title="Play Trailers Automatically" description="Autoplay trailers on browse surfaces.">
                <Toggle
                  label="Play Trailers Automatically"
                  checked={Boolean(preferences.trailers)}
                  onChange={(v) => preferences.setPreference('trailers', v)}
                />
              </SettingRow>
              <SettingRow title="Spoiler-Free Mode" description="Hide information about episodes until watched.">
                <Toggle
                  label="Spoiler-Free Mode"
                  checked={Boolean(preferences.spoilerFreeMode)}
                  onChange={(v) => preferences.setPreference('spoilerFreeMode', v)}
                />
              </SettingRow>
              <SettingRow title="Hover Previews" description="Show frame previews while scrubbing.">
                <Toggle
                  label="Hover Previews"
                  checked={Boolean(preferences.hoverPreviews)}
                  onChange={(v) => preferences.setPreference('hoverPreviews', v)}
                />
              </SettingRow>
            </div>
          </>
        )}

        {section === 'accessibility' && (
          <>
            <SectionHead title="Accessibility" description="System-level comfort controls." />
            <GlassRow
              id="set-a11y-text"
              title="Larger Text"
              subtitle={largerText ? 'Enabled across system menus' : 'Standard viewing distance scale'}
              checked={largerText}
              onActivate={onToggleLargerText}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default SettingsApp;
