# Design: Consolidate real Streamly settings into the tvOS Settings app

- Date: 2026-12-09
- Topic: `/settings` — tvOS Settings app real sections + removal of placeholder rows
- Status: approved (2026-12-09, user directive: "analyse our settings and add those in settings app as we have plenty of things in our old settings, and remove unwanted settings from(static) the app")

## Intent and why

The 2026-12-06 tvOS consolidation moved `/settings` (and the Home dock settings
app) onto the demo `SettingsApp` (`src/tvos/components/SettingsApp.tsx`) with five
placeholder sections. The real Streamly settings surface (themes, playback,
subtitles, servers, account, notifications, data, appearance) still existed in
the pre-consolidation `SettingsPage` and in the preference/auth/device-data
machinery, but nothing in the current settings app let a viewer change any of it.

The user asked: add the old settings into the settings app, and remove the
unwanted placeholder ("static") settings.

## What exists today (recon findings)

1. **Old settings** (`git show e8c5921e^:src/pages/SettingsPage.jsx`): 8 real tabs —
   All, Playback, Subtitles, Servers, Account, Notifications, Data, Appearance —
   with groups for profile/library, theme/layout/artwork/effects, playback,
   navigation, audio, subtitle defaults, captions, alerts, device data, factory
   reset. Backed by `usePreferences()` (`src/context/preferences.js`), i18n,
   auth (`useAppAuth`), device-data utils, server order.
2. **Current tvOS Settings app**: 5 demo sections — Screen Saver, Remotes and
   Devices, Video and Audio, Accessibility, System • tvOS 27.2 — rendered through
   the `tvos-split-420` glass split, `liquid-glass-sidebar`,
   `liquid-glass-surface`, `SettingsOptionRow`, etc. Several rows are fictional or
   static: "Siri Remote (3rd generation) USB-C …", "Find My Siri Remote (tvOS
   27.2)", "Format: 4K Dolby Vision (60Hz)", "tvOS 27.2 (24K610)" version row.
3. **State wiring**: `HomePage`/`SettingsPage` hold `screenSaverCategory`,
   `hiResLossless`, `largerText` etc. as local `useState` — not persisted through
   `PreferencesContext`. So even the semi-real toggles weren't wired to the real
   preference store.

## Goals / non-goals / anti-goals

- Goals: the settings app a viewer actually reaches via the tvOS dock / remote
  exposes the real Streamly settings; placeholder rows are gone; preference writes
  persist via the existing preference store.
- Non-goals: rebuilding the old web settings UI pixel-for-pixel; migrating the
  old i18n keys wholesale.
- Anti-goals: leaving both surfaces half-wired; adding new backend endpoints.

## Approaches considered

1. **Port real sections into the tvOS `SettingsApp`** (chosen): keep the tvOS glass
   shell, add the old sections' real rows using existing primitives, drop
   placeholder-only sections.
2. Revert `/settings` to the old web `SettingsPage`: rejected — user asked to add
   into the settings app, and the tvOS shell is the incumbent direction.
3. Keep the demo sections and add real ones alongside: rejected — leaves dead
   placeholders in place, which the user explicitly wanted removed.

## Design decisions (my calls, to be confirmed by builder-check if requested)

- The tvOS `SettingsApp` becomes the single settings surface for `/settings` and
  the Home dock settings app.
- "Screen Saver" remains (genuinely tvOS-native) and is backed by the
  screen-saver preference/state already plumbed through `HomePage`/`SettingsPage`.
- Real sections added: Playback, Subtitles, Servers, Account, Notifications,
  Data, Appearance — using existing `src/components/settings/*` primitives and
  contexts, styled with tvOS tokens (`liquid-glass-*`, `--tvos-*`).
- Removed from the app settings surface: "Remotes and Devices" placeholder rows,
  static "Format: 4K Dolby Vision" row, static System version row, and any other
  demo-only fiction.

## What the builder must do

1. Extend `src/tvos/components/SettingsApp.tsx` (TSX) to render the real section
   set, receiving preference/auth callbacks from the shells
   (`src/pages/SettingsPage.jsx`, `src/pages/HomePage.jsx`).
2. Wire preference writes (`setPreference`, `resetPreferences`) instead of local
   `useState` where a real preference exists; keep the screen-saver/larger-text
   state that genuinely lives there.
3. Remove placeholder-only sections/rows from the rendered output.
4. Style new sections with tvOS glass patterns (reuse `tvos-split-420` layout;
   add CSS via a new/existing tvos stylesheet without disturbing incumbent mobile
   overrides).
5. Update/extend `src/__tests__/settings/tvosSettingsApp.test.jsx` accordingly;
   keep focus-manager registration contract (`data-focus-id`, `data-focus-state`,
   ≥10 controls).
6. Gates: `npm run lint`, `npm run test`, `npm run build`; update `docs/task.md`.

## What's left to the builder

- Exact mapping of old settings rows → tvOS primitives (Toggle / SegmentControl /
  SettingRow / SettingsDropdown / ServerOrderList / LanguageFlag).
- i18n key coverage for new section titles/descriptions.
- Order of sections in the sidebar (zone grouping: player / space / personalize).

## Open items (answered by builder, flagged only if they change scope)

- Whether to port the full old Account/Notifications/Data UIs verbatim into the
  tvOS glass shell or as compact tvOS-style rows.
- Whether "Accessibility → Larger Text" and screen-saver remain separate nav rows.
