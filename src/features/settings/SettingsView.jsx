import React from "react";
import { motion } from "framer-motion";
import {
  Accessibility,
  Bell,
  Captions,
  Check,
  Database,
  Palette,
  Play,
  RotateCcw,
  Server,
  User,
} from "lucide-react";
import { usePreferences } from "../../context/preferences";
import { useAppAuth, useSyncStatus } from "../../context/auth";
import { useToast } from "../../components/Toast.jsx";
import {
  THEMES,
  LANGUAGES,
  SEEK_TIMES,
  SUBTITLE_FONTS,
  SUBTITLE_COLORS,
  DEFAULT_SERVER_ORDER,
} from "../../constants/settings";
import { EASE_EDITORIAL, SPRING_SNAPPY } from "../../design-system/motion";
import {
  Toggle,
  SegmentControl,
  SettingRow,
  SettingsDropdown,
  ServerOrderList,
} from "./controls";
import { Button } from "../../ui";

const SECTIONS = [
  { id: "playback", label: "Playback", icon: Play },
  { id: "subtitles", label: "Subtitles", icon: Captions },
  { id: "servers", label: "Servers", icon: Server },
  { id: "account", label: "Account", icon: User },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "data", label: "Data", icon: Database },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "accessibility", label: "Accessibility", icon: Accessibility },
];

export function SettingsView({
  section,
  onSectionChange,
  largerText,
  onToggleLargerText,
}) {
  const activeSection = SECTIONS.some((s) => s.id === section) ? section : "playback";
  const preferences = usePreferences();
  const auth = useAppAuth();
  const { syncStatus, lastSyncedAt } = useSyncStatus();
  const { toast } = useToast();

  const serverList =
    Array.isArray(preferences.serverOrder) && preferences.serverOrder.length > 0
      ? preferences.serverOrder
      : DEFAULT_SERVER_ORDER;

  const reorderServers = (next) => {
    if (Array.isArray(next) && next.length > 0) {
      preferences.setPreference("serverOrder", [...next]);
    }
  };

  const moveServerKeyboard = (index, dir) => {
    const current = [...serverList];
    const target = index + dir;
    if (target < 0 || target >= current.length) return;
    const [item] = current.splice(index, 1);
    current.splice(target, 0, item);
    preferences.setPreference("serverOrder", [...current]);
  };

  const resetServerOrder = () => {
    preferences.setPreference("serverOrder", [...DEFAULT_SERVER_ORDER]);
    toast({
      type: "info",
      title: "Server order reset",
      message: "Playback servers returned to the default priority.",
    });
  };

  return (
    <div className="st-page-container" data-larger-text={largerText ? "true" : "false"}>
      <header className="st-page-header">
        <div>
          <span className="st-eyebrow">Preferences</span>
          <h1 className="st-page-title">Settings</h1>
          <p className="st-page-subtitle">
            Configure playback, subtitles, server priority, account sync, and appearance.
          </p>
        </div>
      </header>

      <div className="st-settings-layout">
        <nav className="st-settings-nav" aria-label="Settings sections">
          {SECTIONS.map((entry) => {
            const Icon = entry.icon;
            const active = activeSection === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                className={`st-settings-nav-btn${active ? " is-active" : ""}`}
                style={{ position: "relative" }}
                aria-current={active ? "page" : undefined}
                onClick={() => onSectionChange(entry.id)}
              >
                {active && (
                  <motion.span
                    layoutId="st-settings-active-pill"
                    transition={SPRING_SNAPPY}
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: "var(--st-radius-sm)",
                      background: "var(--st-surface-3)",
                      zIndex: 0,
                    }}
                  />
                )}
                <Icon size={15} aria-hidden="true" style={{ position: "relative", zIndex: 1 }} />
                <span style={{ position: "relative", zIndex: 1 }}>{entry.label}</span>
              </button>
            );
          })}
        </nav>

        <motion.section
          key={activeSection}
          className="st-settings-panel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
        >
          {activeSection === "playback" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Playback</h2>
                  <p className="st-settings-desc">
                    How the player behaves when a title ends or a viewer skips ahead.
                  </p>
                </div>
              </div>
              <div className="st-settings-list">
                <SettingRow
                  title="Autoplay"
                  description="Start the next title automatically when one finishes."
                >
                  <Toggle
                    label="Autoplay"
                    checked={Boolean(preferences.autoplay)}
                    onChange={(v) => preferences.setPreference("autoplay", v)}
                  />
                </SettingRow>
                <SettingRow
                  title="Auto Skip Intro"
                  description="Jump straight to the opening scene instead of asking."
                >
                  <Toggle
                    label="Auto Skip Intro"
                    checked={Boolean(preferences.autoSkipIntro)}
                    onChange={(v) => preferences.setPreference("autoSkipIntro", v)}
                  />
                </SettingRow>
                <SettingRow
                  title="Still Watching"
                  description="After a long unattended stretch, ask before continuing."
                >
                  <Toggle
                    label="Still Watching"
                    checked={Boolean(preferences.stillWatching)}
                    onChange={(v) => preferences.setPreference("stillWatching", v)}
                  />
                </SettingRow>
                <SettingRow
                  title="Seek Time"
                  description="Skip forward or backward by this many seconds."
                >
                  <SettingsDropdown
                    label="Seek Time"
                    ariaLabel="Seek Time"
                    value={preferences.seekTime}
                    options={SEEK_TIMES.map((s) => ({ value: s.value, label: `${s.value} seconds` }))}
                    onChange={(v) => preferences.setPreference("seekTime", v)}
                    renderTriggerValue={(opt) => (opt ? `${opt.value} seconds` : "")}
                  />
                </SettingRow>
                <SettingRow
                  title="Mute Trailer Audio"
                  description="Mute trailer audio until the viewer chooses."
                >
                  <Toggle
                    label="Mute Trailer Audio"
                    checked={Boolean(preferences.muteTrailers)}
                    onChange={(v) => preferences.setPreference("muteTrailers", v)}
                  />
                </SettingRow>
              </div>
            </>
          )}

          {activeSection === "subtitles" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Subtitles</h2>
                  <p className="st-settings-desc">Default subtitle behaviour for every title.</p>
                </div>
              </div>
              <div className="st-settings-list">
                <SettingRow
                  title="Auto Subtitles"
                  description="Automatically select the preferred subtitle language when available."
                >
                  <Toggle
                    label="Auto Subtitles"
                    checked={Boolean(preferences.autoSubtitles)}
                    onChange={(v) => preferences.setPreference("autoSubtitles", v)}
                  />
                </SettingRow>
                <SettingRow
                  title="Default Language"
                  description="Subtitle language used when a title has no audio-language match."
                >
                  <SettingsDropdown
                    label="Default Language"
                    ariaLabel="Default Language"
                    value={preferences.defaultLanguage}
                    options={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))}
                    onChange={(code) => preferences.setPreference("defaultLanguage", code)}
                    renderTriggerValue={(opt) => opt?.label ?? ""}
                  />
                </SettingRow>
                <SettingRow title="Subtitle Font" description="Typeface used for subtitles.">
                  <SegmentControl
                    options={SUBTITLE_FONTS}
                    value={preferences.subtitleFont}
                    onChange={(font) => preferences.setPreference("subtitleFont", font)}
                    label="Subtitle Font"
                  />
                </SettingRow>
                <SettingRow title="Subtitle Color" description="Text colour used for subtitles.">
                  <SegmentControl
                    options={SUBTITLE_COLORS}
                    value={preferences.subtitleColor}
                    onChange={(color) => preferences.setPreference("subtitleColor", color)}
                    label="Subtitle Color"
                  />
                </SettingRow>
              </div>
            </>
          )}

          {activeSection === "servers" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Servers</h2>
                  <p className="st-settings-desc">Playback server priority for every title.</p>
                </div>
                <Button variant="ghost" onClick={resetServerOrder}>
                  <RotateCcw size={14} /> Reset
                </Button>
              </div>
              <p style={{ margin: 0, color: "var(--st-ink-muted)", fontSize: 13.5, lineHeight: 1.55 }}>
                The order below is the order new streams try, top first. Saved orders sync to the cloud.
              </p>
              <ServerOrderList
                list={serverList}
                onReorder={reorderServers}
                onMoveKeyboard={moveServerKeyboard}
              />
            </>
          )}

          {activeSection === "account" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Account</h2>
                  <p className="st-settings-desc">
                    Sign in and keep your library, history, and preferences in sync.
                  </p>
                </div>
              </div>
              <div className="st-account-card">
                <div className="st-account-avatar" aria-hidden="true">
                  {auth?.hasAccount
                    ? (auth.user?.name || auth.user?.email || "S").charAt(0).toUpperCase()
                    : <User size={22} />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--st-ink)" }}>
                    {auth?.hasAccount ? auth.user?.name || auth.user?.email || "Signed In" : "Guest Profile"}
                  </h3>
                  <p style={{ margin: "3px 0 0", fontSize: 13, color: "var(--st-ink-muted)" }}>
                    {auth?.hasAccount
                      ? auth.user?.email || "Cloud account connected."
                      : "Sign in to sync your watchlist, history, and preferences across devices."}
                  </p>
                </div>
                {auth?.hasAccount ? (
                  <Button variant="ghost" onClick={() => auth.logout?.()}>
                    Sign Out
                  </Button>
                ) : (
                  <Button variant="primary" onClick={() => auth.openSignIn?.("signin")}>
                    Sign In
                  </Button>
                )}
              </div>
              <div className="st-settings-list">
                <SettingRow
                  title="Cloud Sync"
                  description={`Status: ${
                    syncStatus === "synced"
                      ? "Synced"
                      : syncStatus === "syncing"
                        ? "Syncing"
                        : syncStatus === "error"
                          ? "Sync paused"
                          : "Not syncing"
                  }${lastSyncedAt ? ` · last synced ${new Date(lastSyncedAt).toLocaleDateString()}` : ""}`}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className={`st-sync-dot st-sync-dot--${syncStatus || "idle"}`} aria-hidden="true" />
                    <Button variant="ghost" onClick={() => auth.syncToCloud?.()}>
                      Sync Now
                    </Button>
                  </div>
                </SettingRow>
              </div>
            </>
          )}

          {activeSection === "notifications" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Notifications</h2>
                  <p className="st-settings-desc">In-app alerts for your library and watch history.</p>
                </div>
              </div>
              <div className="st-settings-list">
                <SettingRow title="Notifications" description="Master switch for in-app alerts.">
                  <Toggle
                    label="Notifications"
                    checked={Boolean(preferences.notifications)}
                    onChange={(v) => preferences.setPreference("notifications", v)}
                  />
                </SettingRow>
                <SettingRow title="List Adds" description="Alert me when a title lands in my list.">
                  <Toggle
                    label="List Adds"
                    checked={Boolean(preferences.notificationsListAdds)}
                    onChange={(v) => preferences.setPreference("notificationsListAdds", v)}
                  />
                </SettingRow>
                <SettingRow title="Watch Milestones" description="Alert me when a watch hits a milestone.">
                  <Toggle
                    label="Watch Milestones"
                    checked={Boolean(preferences.notificationsMilestones)}
                    onChange={(v) => preferences.setPreference("notificationsMilestones", v)}
                  />
                </SettingRow>
              </div>
            </>
          )}

          {activeSection === "data" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Data</h2>
                  <p className="st-settings-desc">Device data and preference reset.</p>
                </div>
              </div>
              <SettingRow
                title="Reset All Preferences"
                description="Restore every preference to its factory default."
              >
                <Button
                  variant="ghost"
                  onClick={() => {
                    preferences.resetPreferences();
                    toast({
                      type: "info",
                      title: "Preferences reset",
                      message: "Every setting returned to its default.",
                    });
                  }}
                >
                  Reset
                </Button>
              </SettingRow>
            </>
          )}

          {activeSection === "appearance" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Appearance</h2>
                  <p className="st-settings-desc">Theme, accent, and motion preferences.</p>
                </div>
              </div>
              <div className="st-theme-grid">
                {THEMES.map((theme) => {
                  const active = preferences.theme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      className={`st-theme-btn${active ? " is-active" : ""}`}
                      onClick={() => preferences.setPreference("theme", theme.id)}
                    >
                      <span className="st-theme-dot" style={{ background: theme.primary }} />
                      <span style={{ flex: 1, textAlign: "left" }}>{theme.name}</span>
                      {active && <Check size={14} style={{ color: "var(--st-accent)" }} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <div className="st-settings-list">
                <SettingRow title="Custom Accent" description="Pick an accent colour for the active theme.">
                  <input
                    type="color"
                    value={typeof preferences.accentSeed === "string" ? preferences.accentSeed : "#ff4d2e"}
                    onChange={(e) => preferences.setPreference("accentSeed", e.target.value)}
                    aria-label="Custom Accent"
                    style={{
                      width: 56,
                      height: 36,
                      border: "1px solid var(--st-border-strong)",
                      borderRadius: 6,
                      background: "var(--st-surface-2)",
                      padding: 2,
                      cursor: "pointer",
                    }}
                  />
                </SettingRow>
                <SettingRow title="Reduce Motion" description="Cut non-essential animation across the app.">
                  <Toggle
                    label="Reduce Motion"
                    checked={Boolean(preferences.reduceMotion)}
                    onChange={(v) => preferences.setPreference("reduceMotion", v)}
                  />
                </SettingRow>
                <SettingRow title="Play Trailers Automatically" description="Autoplay trailers on browse surfaces.">
                  <Toggle
                    label="Play Trailers Automatically"
                    checked={Boolean(preferences.trailers)}
                    onChange={(v) => preferences.setPreference("trailers", v)}
                  />
                </SettingRow>
                <SettingRow title="Spoiler-Free Mode" description="Hide episode details until watched.">
                  <Toggle
                    label="Spoiler-Free Mode"
                    checked={Boolean(preferences.spoilerFreeMode)}
                    onChange={(v) => preferences.setPreference("spoilerFreeMode", v)}
                  />
                </SettingRow>
                <SettingRow title="Hover Previews" description="Show frame previews while scrubbing.">
                  <Toggle
                    label="Hover Previews"
                    checked={Boolean(preferences.hoverPreviews)}
                    onChange={(v) => preferences.setPreference("hoverPreviews", v)}
                  />
                </SettingRow>
              </div>
            </>
          )}

          {activeSection === "accessibility" && (
            <>
              <div className="st-settings-head">
                <div>
                  <h2 className="st-settings-title">Accessibility</h2>
                  <p className="st-settings-desc">Reading and visual comfort controls.</p>
                </div>
              </div>
              <SettingRow
                title="Larger Text"
                description={largerText ? "Enabled across menus and lists." : "Standard desktop text scale."}
              >
                <Toggle
                  label="Larger Text"
                  checked={Boolean(largerText)}
                  onChange={onToggleLargerText}
                />
              </SettingRow>
            </>
          )}
        </motion.section>
      </div>
    </div>
  );
}
