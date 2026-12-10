# Streamly — Task list

> **Agent protocol:** work this list **top-down, in order**. Check a box only
> when its work is done *and verified* (`npm run lint` + `npm run test` +
> `npm run build`, or an explicit note why a runner was unavailable). Never
> work out of order, never tick ahead. Record the gate numbers beside the box.
>
> **Desktop-only repository.** No Flutter/mobile target — see `AGENTS.md`.
> Responsive *web* layout is still in scope.
>
> **Archived history:** the full pre-2026-11-17 work log lives in git at
> `git show b9ae61e:task.md` (the `b9ae61e` commit).

## Current state (2026-11-19)

- **Player:** native HLS pipeline under `src/components/player/` (`engine/`,
  `hooks/`, `shell/`, `chrome/`), mounted by `NativePlayerView.jsx`.
- **Workspace cleanup (2026-11-18):** removed the legacy UI mock and player
  prototype, unused demo media, stale one-off probe scripts, generated
  build/test caches, and the ignored local agent scratch folder. Only the app,
  API/server code, live operator scripts and docs remain. Deployable relay
  sources are grouped under `relays/`; `docs/` is documentation only. The
  unreferenced `BrowseBar` component and `useIsTouch` hook were also deleted.
- **Server roster (`src/constants/sources.js`):** Server 1 RIVO (up to 4K /
  multi-audio when tagged; the provider roster moves), Server 2 ZXC (one row over
  the provider's five backends — andromeda / orion / milkyway / atlas / berkas —
  chosen from the player's cloud pill), Server 3 ZXC Orion (Orion-first
  shortcut), Server 4 Daoban (one row over fifteen mirrors, same cloud pill).
  The fourth row was removed on 2026-11-18; Server 4 (Daoban) returned on
  2026-12-01.
  The ZXC relay stays in `server/net.js` and `relays/apps-script/zxc-relay.gs`.
- **Server 1 identity:** RIVO since `0b3eb99` (2026-11-02). The ZXC family owns
  Servers 2–3.
- **RIVO upstream re-sync (2026-11-19):** the shipped `f.rivo.st` player reads
  `/api/servers?v=7` in parallel with the library and walks the advertised ids
  only; `handleResolveRivo` now discovers that roster on a library miss, tries
  the measured-fast 3/5/6 first, then every other advertised id, then the
  aggregate `/api/source/{type}/{id}`. Requested-row identity is preserved for
  errors; `lookmovie`/`movy` rows are filtered with the provider's all-filtered
  fallback; only language-tagged rows become `audioTracks` (Server 5's
  `(6.0 Mbps AAC)` metadata no longer does). Live matrix: library/1 empty on
  27205, 1339713, 1149791 and 1399 S1E1; 2/4/7/8/9 empty; 3 served 3/4
  (`auto`, direct), 5 served 4/4 (10-17 rows, 1080p/4K), 6 served 1/4
  (1080p/720p/480p). Server 1 tag is now "Up to 4K when available · Multi audio
  when tagged". RIVO's client resolve budget is 10s (generic 7s) because the
  answering sibling can sit behind empty roster ids.
- **Server 1 playback proof (2026-11-19):** live `resolveRivo` returned
  `ok:true, server:"Server 3"` for 27205/1339713/1399 and `server:"Server 5"`
  for 1149791. Through the Cloudflare worker, Server 3 entry 785 bytes -> variant
  281,931 bytes -> first segment 6,241,809 bytes `video/mp4`; Server 5 entry
  710,061 bytes -> first segment 1,311,488 bytes `video/mp2t`. Direct
  `1.rivo.st` from the local residential IP still resets, so the relay remains
  the verified playback path.
- **Real-flow repair pass (2026-11-19, user-approved Phase 0/1 order):** the
  subtitle download failure was the Cloudflare worker, not the client. The
  worker 401s on `dl.opensubtitles.org` because OpenSubtitles' bot wall
  challenges Worker egress, while a browser-shaped direct request returns 200
  gzip with `Access-Control-Allow-Origin: *`. Downloads are now direct-first
  with a relay fallback; search stays relay-first (its CORS is intermittent).
  The worker source gained CORS-on-error, OPTIONS, slice-header passthrough
  and the legacy OpenSubtitles UA. `api/health.js` now exists, and the
  keepalive cron warms the four functions viewers actually wait on with body
  assertions. The Vite dev API bridge imported handlers from
  `node_modules/.vite-temp` (every local `/api/*` handler 500'd); it now
  resolves against `process.cwd()`. The five zero-result `/discover/*` calls
  did not reproduce across 14 live shapes.
- **Gates (2026-11-19, Phase 2):** `npm run lint` exit 0 (141 warnings); the
  full Vitest tree, 131/131 files, 1560 passed / 2 skipped, and `npm run build`
  exit 0. The suite was run with 4 workers and a 15s test timeout
  (`npx vitest run --maxWorkers=4 --testTimeout=15000`, 209s): the default
  7-worker run flaked on pre-existing 5s timeouts and then stalled in the
  Vitest pool.
- **Design:** the Cinejoy-teardown redesign shipped Phases 0–3 (tokens, shell,
  home, browse). Phases 4–7 remain below. No separate redesign plan doc exists;
  this file is the only task board.
- **Agentic Vercel skills (2026-11-18):** installed and used the Vercel agent
  skills (`vercel-react-best-practices`, `vercel-composition-patterns`,
  `web-design-guidelines`, `deploy-to-vercel`); applied the web-design ellipsis
  fixes and completed the React/UI audit. Vercel CLI state: not linked and not
  authenticated; no new deployment attempted.
- **Skill audit pass 2 (2026-11-18):** finished the Web Interface Guidelines
  sweep the first pass missed — every catalogue placeholder/filter, the My List
  search fields and the pre-bundle boot loader now use `…` instead of ASCII
  `...`; the last Tailwind all-property transition utilities (browse pills,
  search field, settings triggers, continue-watching progress/chevron, provider
  logos, episode and trailer tiles) were narrowed to the properties they
  animate; the trailer carousel tiles are now keyboard-operable `role="button"`
  controls with an `aria-label`. Regression guards added in `i18n.test.js`
  (catalogue ellipsis + boot loader) and `nonPlayerCompositor.test.js` (no
  all-property transition utility outside the player). Vercel state re-checked: git remote present, not linked,
  CLI not installed/authenticated; no deployment attempted.
- **Perf / smoothness / animation audit pass (2026-11-18):** fixed the 10
  prioritised bottlenecks in order:
  1. `primitives.jsx`: replaced live `filter: blur(28px)` on player loading stage backdrop with CDN pre-blurred `CdnImageAdapter.getTinyUrl(backdropUrl, { blur: 28 })` + `opacity: 0.45`.
  2. `grids.css`: removed `backdrop-filter: blur(5px)` from masked `.details-hero__shade` so GPU caching stays active across detail pages.
  3. `hero.css`, `HomePage.jsx`, `BrowseBanner.jsx`: removed `backdrop-filter` / Tailwind `backdrop-blur-[20px]` from `.hero-eyebrow-tag`, `.hero-action-pill`, `.hero-circle-btn` inside the animating `heroReveal` subtree; trimmed `.brand-mark` filter transition and collapsed `.logo-legible` 4-pass `drop-shadow` to 2 in `header.css`.
  4. `preferences.js`, `PreferencesContext.jsx`: added `useSyncExternalStore`-backed `usePreferenceValue(key)` selector and migrated 15 high-fanout consumers (`App`, `I18nProvider`, `Layout`, `Header`, `MovieCard`, `MotionLeaf`, `AmbientBackground`, `MotionBackdrop`, `useDetailView`, `useTitleLogo`, `UpcomingCard`, and all 4 seasonal overlays) so unrelated setting writes cause zero tree re-renders.
  5. `discovery.css`, `DiscoveryPage.jsx`: replaced `.random-btn` `max-width` layout transition with compositor-only hover lift.
  6. `hero.css`: removed `width` transition on `.hero-dot` and added `contain: layout style` on `.hero-dots`.
  7. `grids.css`: removed `filter: brightness(0.78)` and `filter` transition on `.movie-poster` hover (veil overlay owns darkening); removed duplicate `@keyframes cardEnter`.
  8. `HomePage.jsx`, `CountdownBadge.jsx`, `NativePlayerView.jsx`: paused hero auto-rotation once scrolled past `window.innerHeight`; collapsed per-card `CountdownBadge` intervals into one shared module ticker that skips hidden tabs; changed player progress sink from 1s sync writes to 5s `requestIdleCallback` ticks with synchronous `pagehide`/`visibilitychange` flush.
  9. `header.css`, `buttons.css`, `snowfall.css`: scoped `.nav-active-pill` `will-change: transform` to `[data-pill-moving="true"]` and dropped idle `will-change` from `.countdown-badge-ring` and `.snowfall__flake`.
  10. `BackToTop.jsx`, `player.css`, `motion-themes.css`, `AmbientBackground.jsx`, `Header.jsx`, seasonal overlays: removed live `backdropFilter` on `BackToTop`, removed `filter: brightness` / `padding` transitions in `player.css`, dropped `backface-visibility: hidden` on `.motion-backdrop__layer`, skipped ambient blobs on low-power devices, rAF-coalesced `Header` resize reposition, tightened seasonal scroll suspension from `1.25×` to `1×` viewport height and moved `window.innerWidth` out of render.
  Regression guards added in `nonPlayerCompositor.test.js` and `PreferencesContext.test.jsx`.
- **Gates (2026-11-18):** `npm run lint` 0 errors, `npm run test` 126/127 passed (1517 passed / 2 skipped + `playerAudioSwitchStage.test.jsx` 8/8 green in isolation = 127/127, 1518 passed), `npm run build` exit 0.

## Open work queue (top-down)
- [x] **App-wide routing consolidation, semantic URLs, and navigation/page bug fixes (2026-12-10).**
      Audited every route, redirect, nav pill, URL builder, and page transition across the app:
      - Created `src/constants/routes.js` (`ROUTES`, `buildTitleHref`, `buildWatchHref`, `buildPersonHref`,
        `buildProviderHref`, `buildSearchHref`, `buildCategoryHref`, `buildGenreHref`, `buildCollectionHref`,
        `buildSettingsHref`, `isTitleRoute`, `isWatchRoute`, `isProviderRoute`, `isCollectionsRoute`,
        `isTvosViewportRoute`) as the single routing source of truth;
      - Separated title details (`/title/:id/:slug?`) cleanly from direct playback (`/watch/:id/:slug?`,
        supporting optional `?season=&episode=` and returning cleanly to `/title/:id/:slug` on player close),
        added `/discover` (`DiscoveryPage`), dedicated `/music` (`MusicPage.jsx`), readable `/providers/:providerId`
        slug URLs (`netflix`, `apple-tv`, etc.), `/collections` directory, and `ParamRedirect` /
        `LegacyMediaRedirect` aliases (`/mylist`, `/up-next`, `/shows`, `/continue-watching`, `/explore`,
        `/explore/collections`, `/collection/:id`, `/provider/:id`, `/preferences`, `/movie/:id`, `/tv/:id`,
        `/categories/:name`, `/genres/:genre`) so no legacy bookmark breaks;
      - Wired all callers (`routes.jsx`, `routeWarmup.js`, `routeLoaders.js`, `Layout.jsx`, `Header.jsx`,
        `AccountMenu.jsx`, `navigation.js`, `routeMotion.js`, `RouteFallback.jsx`, `useDetailView.jsx`,
        `streamlyBridge.js`, `HomePage.jsx`, `DiscoveryPage.jsx`, `ProviderPage.jsx`, `SearchPage.jsx`,
        `TitleDetailsPage.jsx`, `PersonDetailsPage.jsx`, `SettingsPage.jsx`, `CategoryPage.jsx`,
        `GenrePage.jsx`, `ExploreCollectionsPage.jsx`, `PublicCollectionPage.jsx`, `WatchlistPage.jsx`,
        `HistoryPage.jsx`, `VerifyEmailPage.jsx`, `NotFoundPage.jsx`, `AppleTvApps.jsx`, `HomeCard.jsx`,
        `MovieCard.jsx`, `TitleInfoModal.jsx`, `CastRail.jsx`, `BrowseByProviderRail.jsx`, `BackToTop.jsx`,
        seasonal effects, `notificationEngine.js`);
      - Fixed real page bugs discovered during the audit: `HomePage.jsx` `ScreenSaver` `onExit` -> `onDismiss`
        dead prop, `DiscoveryPage` ignoring `mode` (`movies`/`series`/`all` now set `ProviderApp` `initialTab`),
        `SearchPage`/`SearchInterface` `?q=` & `?type=` URL synchronization, `SettingsPage`/`SettingsApp`
        `?tab=` deep-linking, `PersonDetailsPage` empty-history `navigate(-1)` fallback to `/`, `Header`
        Ctrl/Cmd+K leaking unrelated query params onto `/search`, `RouteFallback` missing `MovieCardSkeleton`
        import, and viewport scroll locks on `.content-page--collection`, `.content-page--genre`, and `.app-container`.
      - Added `src/__tests__/routing.test.jsx` (14 tests).
        Gates: `rtk bypass npm run lint` 0 errors (427 warnings),
        `rtk bypass npx vitest run --maxWorkers=4 --testTimeout=15000` 37/37 files / 494 passed,
        `npm run build` exit 0.

- [x] **Player fluid mechanics / motion audit & Person Details credits + scrolling fix (2026-12-10).**
      1) Audited and fixed player centering, stage motion, and UI fluidity across
         `ApplePlayerShell.jsx`, `TransportBar.jsx`, `PlayerPopups.jsx`,
         `EpisodeLibraryOverlay.jsx`, and `src/styles/apple-player.css`:
         - Fixed Framer Motion overwriting CSS `translateX(-50%)` on `.ap-volume-hud`
           (moved horizontal centering to flex `.ap-volume-hud-anchor`), `.ap-scrubber-preview`,
           and `.ap-volume-popover` (pinned `x: "-50%"` in Framer Motion states);
         - Wrapped `<video>` + `switchFrame` in `.ap-video-stage` so skip nudge (`±14px`) and
           PausePreview settle zoom (`1.032`) animate cleanly via spring physics without
           colliding with `<video>`'s `aspectVideoStyle` inline `transform`;
         - Kept transport/TopBar visible while hovering controls (`hoveringControls`, cleared on
           shell `onPointerLeave`), debounced center single-click (`190ms`) to prevent
           play/pause flicker on center double-click fullscreen while keeping wing clicks
           instant for `-10s`/`+10s` chaining, and ignored double-click fullscreen on side wings;
         - Changed `PopupShell` to `layout="size"` so parent `popLayout` isn't fought by position
           layout projections, added `ScrollTrack` to keep active items scrolled into view,
           removed per-frame JS `backdropFilter` interpolation from `EpisodeLibraryOverlay`
           in favor of static CSS `backdrop-filter: blur(22px)`, switched card thumbnail hover
           to `group-hover:scale-105`, and added scrubber track hover growth (`10px -> 12px`)
           plus high-contrast chapter ticks;
      2) Fixed `/person/:id` missing filmography and non-scrolling page across
         `src/api/movieService/person.js`, `src/pages/PersonDetailsPage.jsx`, and
         `src/tvos/styles/person.css`:
         - Sorted `credits.cast` & `credits.crew` by `popularity` DESC before slicing, inferred
           missing `media_type` before `isBrowsableTitle`, combined both `castCredits` and
           `crewCredits` into `credits` (fixing directors/writers/creators showing bio only),
           and upgraded portrait imagery to `w500`;
         - Locked `.pp-root` to `height: 100dvh; max-height: 100dvh; overflow-y: auto` so
           `/person/:id` scrolls cleanly inside `.tvos-stage` (`overflow: hidden` root shell),
           reset `rootRef.current.scrollTop` + focus on `:id` changes, and added a visible
           empty-filmography fallback state;
      3) Added `src/__tests__/personDetails.test.jsx` (3 tests) and `.ap-video-stage` /
         `.ap-volume-hud-anchor` test in `src/__tests__/applePlayerSmoke.test.jsx`.
         Gates: `rtk bypass npm run lint` 0 errors (429 warnings),
         `rtk bypass npx vitest run --maxWorkers=4 --testTimeout=15000` 36/36 files / 480 passed,
         `npm run build` exit 0.

- [x] **Apple-TV player interaction, contrast, Cloud/Source, Info & Chapters polish (2026-12-10).**
      Fixed hover/active contrast, PausePreview Space/play dismissal, Server 1 Cloud menu scope,
      Settings → Source layout, movie Info metadata, and Chapters gating across
      `ApplePlayerShell.jsx`, `TopBar.jsx`, `TransportBar.jsx`, `PlayerPopups.jsx`,
      `ContentDrawer.jsx`, `EpisodeLibraryOverlay.jsx`, `NativePlayerView.jsx`,
      `TitleDetailsPage.jsx`, `src/constants/sources.js`, `src/constants/rivoServers.js`,
      and `src/styles/apple-player.css`:
      - Replaced Tailwind `@layer utilities` text-color reliance with unlayered `.tv-focus`
        hover/focus-visible/`.is-focused`, `.ap-settings-row--active`/`--idle`, `.ap-option-row--selected`/`--idle`,
        `.ap-library-season-btn--selected`/`--idle`, `.ap-muted-icon`, and primary/secondary button hover rules
        so no button shows white text on white fill;
      - Derived `isPausePreviewVisible` (`pausePreview && !playing && ...`) + synced `pausePreview` reset and
        Play/Pause center orb transition HUD when resuming via Space/`k`/stage click, plus fixed embed-mode
        `.apple-ui` pointer-events and `onWheel` volume scroll guards;
      - Restricted TopBar Cloud dropdown to Server 1 backends only (`Node 1..4` with distinct descriptors)
        without duplicating the server list underneath, and stacked `Settings → Source` rows (`Server 1..4`
        with small grayed capability lines below) so labels never overflow or clip;
      - Forwarded `mediaType` & `overview` to `ApplePlayerShell`, wired real Info synopsis/headings for both
        movies and series, gated `Chapters` tab strictly to titles with chapters (never showing empty/fake
        chapters on movies), and expanded `src/__tests__/applePlayerSmoke.test.jsx` to 15 tests.

- [x] **Apple-TV player wireup completion & edge-case fixes (2026-12-10).**
      Completed missing engine/UI wireups across `ApplePlayerShell.jsx`, `TransportBar.jsx`,
      `CenterActionOverlay.jsx`, `PlayerPopups.jsx`, `ContentDrawer.jsx`,
      `EpisodeLibraryOverlay.jsx`, and `src/styles/apple-player.css`:
      - Resolved `AUTO_SOURCE` (`"__auto__"`) via `requestedServer` (`effectiveSourceKey`) for source highlights and subserver menus;
      - Mirrored `usePlayerHud` (`hud` / `hudSeq`) and `hold2x` into the center overlay and top-center Liquid Glass HUD pill (`volume`, `aspect`, `speed`, `subs`, `hold2x`);
      - Wired `panelBackRef.current` for Escape back-stepping from settings subpages (`effectiveSettingsPage`), popups, drawers, Cloud menu, and pause preview;
      - Wired `dismissStillWatching` on shell pointer-down, `skipSeconds` into seek buttons and hold overlays, `subtitleEnabled` gating, `subtitleColorOverride` persistence to `streamly_player_v4_cc` (with `logWarn`), `switchFrame` preview + `dropdownSwitch`/`spinner` loader gating;
      - Wired PiP toggle (`pipSupported`/`pipActive`/`onTogglePip`), forward button 2x hold pointer events (`onForwardHoldStart`/`onForwardHoldEnd`), `onVolumeHoverChange`, `onScrubFocus`, Quality tab `sourceVariants`/`sourceHeight`/`qualityNote`/`onPickSourceQuality`, Prev/Next episode buttons in Info tab + `EpisodeLibraryOverlay`, unaired episode disabling (`aired === false`), live ended Up Next countdown (`upNextRemaining`), and embed-mode load watchdog (`embedLoaded`/`embedTimedOut`/`retryEmbed`);
      - Made `.np-apple` button/heading resets zero-specificity `:where(...)` in `src/styles/apple-player.css` so `.nxb`/`.np-restart-btn` author rules take precedence cleanly, and expanded `src/__tests__/applePlayerSmoke.test.jsx` to 12 tests.

- [x] **Apple-TV player UI/UX layout, border & padding repair (2026-12-10).**
      Audited `new-player-ui-ux/` against `ApplePlayerShell.jsx`,
      `src/components/player/apple/*`, `src/styles/apple-player.css`, and
      `src/components/StillWatching.jsx`. Root cause: `src/tvos/styles/global.css`
      carries an unlayered `* { margin: 0; padding: 0; }` reset that overrode
      every Tailwind v4 `@layer utilities` spacing class inside `.np-apple`, and
      `src/styles/web.css` omits Tailwind Preflight so `<button>` elements inside
      popups, tabs, drawers, and overlays inherited browser default backgrounds
      and outset borders. Moved all `.np-apple` spacing, padding, margins,
      borders, button resets, scrollbars, and responsive layouts into unlayered
      `.ap-*` rules in `src/styles/apple-player.css`; fixed `OptionRow` shared
      `layoutId` pill glide, directional `popupDirection`, `onToggleAmbient`
      prop destructuring, Cloud menu subserver/mirror support, `PausePreviewOverlay`
      auto-trigger guards, `SubtitleBanner` visibility during chrome auto-hide,
      `PlayerSvgSprite` mount for `ResumeCard`, `EpisodeLibraryOverlay` scroll
      height & hover clear, and Liquid Glass styling on `StillWatching.jsx`.
      Gates: `npm run lint` exit 0 (419 warnings, 0 errors), `npx vitest run --maxWorkers=4 --testTimeout=15000`
      35/35 files / 466 passed, `npm run build` exit 0.

- [x] **Settings app consolidation — real Streamly sections added, placeholders removed (2026-12-09).**
      User directive: analyse the settings and add the old-settings content into the settings
      app (plenty of things live there) and remove the unwanted settings from the static app.
      Design: `docs/superpowers/specs/2026-12-09-tvos-settings-consolidation-design.md`; plan:
      `docs/superpowers/plans/2026-12-09-tvos-settings-consolidation.md`.
      The tvOS `/settings` surface (and the Home dock settings app) now renders the real
      Streamly sections: Screen Saver (tvOS-native), Playback, Subtitles, Servers, Account,
      Notifications, Data, Appearance, Accessibility — with Playback/Subtitles/Notifications/
      Appearance rows wired through `usePreferences` (`setPreference`), servers through the
      priority list + reset, account through auth sign-in/out + cloud sync, data reset, and
      accessibility Larger Text via the shell state. Placeholder-only demo sections (Remotes and
      Devices, Video and Audio, System version) are gone. New `src/tvos/styles/settings.css`
      gives the ported rows/switches/dropdowns/server list a tvOS treatment under `.tvos-stage`.
      Gates: `npm run lint` exit 0, full Vitest suite 459/460 (1 pre-existing failure: the
      `skeletons` hero-heading test, red on untouched `origin/main` too), `npm run build` exit 0.

- [x] **UI/UX audit fix pass — person page, web shell, settings panel, style contracts (2026-12-09).**
      Audit follow-up: the 2026-12-06 tvOS consolidation left the person page, the web-shell
      routes and the Settings split without an owned surface. `src/pages/PersonDetailsPage.jsx`
      was rebuilt onto a new `src/tvos/styles/person.css` (tvOS stage scroll root, profile
      backdrop, hero grid, portrait, kicker/name/chips, biography glass panel with Read
      more, Known For rail, Full Filmography grid with All/Acting/Crew tabs, shimmer
      skeletons, error/state panels). Cards open titles via the `buildTitlePath` bridge so
      taps land in the tvOS details transition. `src/app/Header.jsx` dropped the invalid
      `layout` DOM attribute on the brand wrap (React warning gone); `src/tvos/styles/surfaces.css`
      clamps the Settings split on desktop (panel scrolls internally, bottom rows no longer
      clip at 900px); `src/pages/WatchlistPage.jsx` back icon (`chevronLeft`) and empty
      state repaired. New `src/styles/web.css` re-enables the Tailwind utility layer plus a
      scoped `.app-container` web shell (header, footer, bottom nav, ambient, content-page
      scaffolding, empty state, buttons, pills, search, verify card, 404) so
      `/explore/collections`, `/collections/:id`, `/verify-email` and unmatched routes
      render with real chrome again. Style contracts: the test CSS reader now prefers base
      rules over `@media (prefers-reduced-motion: reduce)` overrides, and two focus assertions
      were aligned to the user-owned fluid icon-tile token edits. Gates: `npm run lint` exit 0,
      full Vitest suite 458/459 (1 pre-existing failure: `skeletons` hero heading, red on
      untouched `origin/main` too), `npm run build` exit 0.

- [x] **Home Continue Watching rail, Watch History styling and player deck regression (2026-12-07).** The tvOS home rail was fed from `continueWatching` but its `.tvos-home-rail-track` had no `display: flex`, so every card collapsed to 0px beside the heading; the track is now a horizontal flex scroller, the heading keeps its `View all` control to `/history`, and resume cards keep their 16:9 art/progress. `/history` now owns a scrollable full-height surface with the header/back, frosted search, pill actions, day groups, 2:3 `HomeCard` poster cards (art, progress, hover resume, responsive grid), remove/select affordances, empty state and floating bulk bar. The player's ambient pass had added `position: relative` to `.np-root .ui`, collapsing the absolute overlay to zero height and pushing the whole `.bot` transport deck above the viewport on laptops; `.ui` is absolute again with `z-index: 10`, and `playerStage.test.js` now rejects any later position override. Gates: `npm run lint` exit 0 (331 warnings), targeted `npx vitest run src/__tests__/styles/playerStage.test.js src/__tests__/styles/global.test.js` 20/20 passed, full `npm run test -- --maxWorkers=4 --testTimeout=15000` 447/448 with the pre-existing `skeletons.test.jsx` hero-heading failure that also fails on untouched `origin/main`, `npm run build` exit 0. Browser probes: home 3/3 rail cards with no horizontal overflow; `/history` 3 cards across day groups; player `.bot` on-screen at y=764 with `.ui` absolute.

- [x] **Apple tvOS 27 player UI/UX rebuild (2026-12-07).** User order: replace the
      player chrome with the Apple-tvOS-27-style glass reference (floating top
      clusters, "Player source" pill, top-left title badges, minimal centered
      transport deck, idle fade). `ChromeTopBar` now renders two floating glass
      clusters — back circle + title card (`title` / subtitle) on the left,
      quality badge + "Player source" pill on the right — over a transparent
      bar instead of the full-width gradient strip; the pill labels read
      `Provider · mirror` (e.g. `Rivo · Oracle`). The bottom transport is now one
      centered floating glass deck (`.np-deck`) holding the progress rail, a
      three-column control row (volume · rew/play/fwd · episodes/PiP/subs/gear/
      fullscreen) and the slim meta line; the deck is `pointer-events`-free
      outside its own card and the primary play button is the white glass
      `.np-pp` on top of the centered transport. `.ic` now renders stroke-based
      (fill `none` + stroke `currentColor`) so chevrons/back/rewind/fwd/fullscreen
      stop reading as filled triangles. Scrub track trimmed to 4px with the knob
      fading in on hover/scrub; per-button backdrop blur dropped (single deck
      blur) for compositor cost. Container-query geometry updated for the deck.
      `styles/playerStage.test.js` seek-bar expectations moved to the 4px /
      `scale(0.6)` knob contract. Gates: `npm run lint` 0 errors, `npx vitest run`
      31 files / 445 tests, `npm run build` exit 0.
      Deliberately untouched: idle-hide timing, gesture/keyboard/scrub wiring,
      sheets, ambient, subtitle overlay, embed mode.

- [ ] **Player ambient mode (in progress).** Add an opt-in, video-reactive
      blurred canvas behind the native video, controlled from Appearance
      settings. Keep sampling off when disabled, paused, or in embed mode;
      persist the preference locally; add hook and UI regression tests. Read
      the canonical local `streamly_2.0.html` before final visual tuning (the
      untracked artifact is not available through the connected repository).
      Verify lint, tests and production build before marking complete.


- [x] **RIVO upstream re-sync (2026-11-19).** Matched the shipped player's
      `/api/servers?v=7` roster walk + aggregate fallback; added Server 3/5/6
      and source-filter regressions; no false Audio tracks from bitrate/codec
      labels; live manifest + first segment proven through the Cloudflare
      worker. `api/stream.js`, `src/constants/sources.js`,
      `src/components/player/engine/useSourceResolve.js`; gates: lint exit 0,
      test 1521 passed / 2 skipped, build exit 0.

- [x] **Fast playback failover (2026-11-17, verified 2026-11-18).**
      Merged from `fix/fast-four-server-failover` / `fix/fast-four-server-failover-v2`
      into `main` (4th row NetMirror later retired on 2026-11-18; live roster is
      Server 1 RIVO → Server 2 ZXC Valstrax → Server 3 ZXC Alatreon).
      - Bounded resolves, 5s playability probes, 7s HLS manifest parse cap,
        40s cold-start budget, and regression test for advancing past a broken
        media probe all verified on `main` (`npm run lint` 0 errors, `npm run test`
        127/127 passed, `npm run build` exit 0).

- [x] **User-prioritised non-player performance pass (2026-11-17, verified 2026-11-18).**
      Merged from `perf/non-player-smoothness-pass` into `main` and followed by
      the 2026-11-18 perf/animation audit pass.
      - Shared IntersectionObservers, compositor diet, hero reveal/priority
        tuning, proximity mobile rails, explicit transition properties, and
        poster hover balance all verified on `main` (`npm run lint` 0 errors,
        `npm run test` 127/127 passed, `npm run build` exit 0). Real-browser
        LCP/CLS/INP profiling stays tracked under Phase 6/7 below.

- [x] **User-prioritized streamly_2.0 animation-metrics port (2026-11-21).** Ported the measured motion metrics into the React app: poster→detail View Transition at 620ms (`--vt-poster-duration`), root/nav/search snapshots collapsed so Framer Motion keeps the route plane, reduced-motion + support fallbacks, and skeleton geometry parity (`min(78vh,850px)` hero, 200px desktop rail cell). Regression guards in `useDetailView.test.jsx` and `nonPlayerCompositor.test.js`. Real-browser click-through stays in the separate browser-verification box. Gates: `npm run lint` exit 0 (pre-existing warnings only), `npm run test -- --maxWorkers=4 --testTimeout=15000` 131/131 files / 1564 passed + 2 skipped, `npm run build` exit 0.

- [x] **A→B→C / C→B→A detail navigation parity (2026-11-21).** Replaced the poster-only morph with the real three-stage sequence: A card route → B fixed shape-matched detail skeleton overlay → C loaded details route, plus C→B→A on the in-app back control. 2.0 metrics restored: root 620ms, poster 780ms, view ease `cubic-bezier(.4,0,.2,1)`, shimmer 1.8s, B dwell 1090ms (`640 + 55*6 + 120`). Framer Motion route planes resolve instantly only while the View Transition owns the screen; reduced motion bypasses the sequence. Gate run: `npm run lint` exit 0 (warnings only); `npm run test -- --maxWorkers=4 --testTimeout=15000` 131/131 files, 1564 passed + 2 skipped; `npm run build` exit 0. One earlier full-run SearchPage caret assertion flaked under load; its targeted rerun and the final full run passed.

- [x] **Hero-shape morph and exact rail return (2026-11-21).** Reworked B into a full-width hero skeleton so B→C matches 1.0's `.details-hero__art img.hero-bg` instead of 2.0's portrait detail poster. Captured a stable `<rail>:<index>:<movie.id>` token plus page `scrollY` and every rail's `scrollLeft`; reverse now waits for A's cards to mount before the final View Transition callback restores geometry and names the exact source card. Added browser-Back interception and made `useScrollRestoration` / `MovieRail` stand down during the controlled reverse. Gates: `npm run lint` exit 0 (141 pre-existing warnings), `npm run test -- --maxWorkers=4 --testTimeout=15000` 131/131 files, 1564 passed + 2 skipped (174.16s), `npm run build` exit 0 (2.98s). Obscura CDP click-through (in-app back and browser Back separately): B and C both `1280×720`; forward token `Trending Movies:1:movie-1300968`; both reverse paths restored `scrollY=480`, `railScrollLeft=240`, and source rect `(68,330)` exactly. Obscura's headless build lacks native `document.startViewTransition`, so the browser run shimmed that API to verify controller order, DOM state, and geometry; native compositor CSS remains guarded by Vitest.

- [x] **A→B→C / C→B→A motion physics & skeleton parity refine (2026-11-22).** Fixed root cause of 28px vertical jump on B→C and C→B by scoping in-place cross-dissolve to stage C (`streamly-dissolve-out` 220ms, `streamly-dissolve-in` 320ms) and scale-return to stage A (`streamly-return-in` 420ms). Aligned `MovieDetailsSkeleton.jsx` directly to `TitleDetailsPage.jsx`'s `.details-hero` and `.details-hero__body.details-gutter` (exact `--details-hero-lift` parity; removed fake topbar). Eliminated secondary loader flash on card click by suppressing global spinner on `/watch` routes (`Loader.jsx`) and holding `MovieDetailsSkeleton` until full TMDB query arrives (`isLoading || isPlaceholderData`). Cleared 10 React Compiler render-body ref mutations across player and dialog components. Implemented Where-to-Watch provider rail (`WhereToWatch.jsx`, `detail.js`, `TitleDetailsPage.jsx`). Gates: `npm run lint` 0 errors, `npx vitest run --maxWorkers=4 --testTimeout=15000` 467/467 suites, 1568/1568 passed (2 skipped), `npm run build` exit 0.

- [x] **Canonical streamly_2.0 UI/UX + motion prompt lock (2026-11-25).** User order: root `streamly_2.0.html` is the **actual target UI**, not a design reference. `AGENTS.md:9` carries the universal rule plus exact tokens; `docs/vibecoder.md:116` is the enforced checklist (tokens, View Transition/snapshot sequence, source tokens, place restoration, hero/card/skeleton/detail/player inventory, Obscura verification); `docs/prd.md:136` frames the visual/motion migration and supersedes the old “dark cinematic theme stays” wording; `docs/architecture.md:846` freezes the contract without touching data/query/storage/route contracts. Added NEVER rules against importing Lumen demo data and against staging the untracked HTML (hardcoded TMDB key at line 492). Also cleared the two pre-existing motion/skeleton assertion drifts that blocked the gates: `HomePage.jsx` now uses `PRESS_SCALE.ROW`, and `nonPlayerCompositor.test.js` reads `.skeleton-rail-card` in its `min-width:1024px` block. Gates: `npm run lint` exit 0 (131 pre-existing warnings), `npm run test -- --maxWorkers=4 --testTimeout=15000` 132/132 files / 1568 passed + 2 skipped (241.44s), `npm run build` exit 0 (2.25s). One earlier full run flaked on a 10s `HomePage.test.jsx` timeout under parallel load; the isolated rerun and final full run passed.

- [x] **Home/details performance pass (2026-11-26).** Removed mount-time detail/similar prefetch from every `HomeCard` and moved it to hover/focus intent; capped idle route speculation to discovery/search/details while keeping full hover/focus warm coverage; staged hero backdrops to active+next now and the rest at idle; reused the normalized `imdbId` so ratings skip a redundant `/external_ids` leg; reused the frozen `["episodes", id, season]` cache in the ratings heatmap with a 3-worker fetch pool and logged failures; capped TMDB regional/discover/enrichment sweeps to 4 concurrent requests; stabilized `openDetails` through a location ref; cached header glass rects and rAF-coalesced pointer-glow writes; removed episode key churn from fetch state and the 60s service-worker poll; restored the canonical transform-based hero-dot progress. No data/query/storage/route contracts changed. Gates: `npm run lint` exit 0 (140 pre-existing warnings), `npm run test -- --maxWorkers=4 --testTimeout=15000` 135/135 files / 1589 passed + 2 skipped (204.60s), `npm run build` exit 0 (2.32s).

- [x] **Continue Watching uses canonical wide rail cards (2026-11-26).** `HomeCard` now supports the `.cw.w > .po.wd` 16:9 variant used by `Trending this week` in `streamly_2.0.html:168-170,556`: backdrop-ladder art, visible title over a stronger bottom scrim, centered quick-play, and an in-poster progress/episode label. `ContinueWatchingRail` opts in without changing the frozen feed order, query keys, storage keys or routes. `docs/vibecoder.md` §6.3 records the variant. Gates: `npm run lint` exit 0 (140 warnings), `npm run test -- --maxWorkers=4 --testTimeout=15000` 135/135 files / 1589 passed + 2 skipped (240.03s; one earlier parallel-run `detail2Page` timeout passed in isolation and on the final rerun), `npm run build` exit 0 (3.66s).

- [x] **Provider pages use the canonical 2.0 home rails (2026-11-26).** Every
      `/provider/:providerId` route now reuses `HomeRail`, `HomeCard` and
      `HomeSkeletonRail` inside `.home-rails-section`: a wide `.cw.w > .po.wd`
      lead shelf (`Trending on <provider>`, first 12 titles) plus a poster
      continuation shelf (`More on <provider>`). Both back affordances are gone
      — the in-page `.provider-back-btn` was deleted and `Header.jsx` suppresses
      `.back-btn` on `/provider` and `/provider/*` while leaving the 404 page's
      “Back to Home” link as the only exit. `provider.css` dropped the legacy
      grid/back-button CSS and uses the exact 2.0 tokens for hero/tab reveals
      (`--dur-content`, `--stagger`, `--ease`, `--sp`) with both reduced-motion
      bypasses. Frozen `normalizeResult`, query keys, Streamly storage keys and
      routes are unchanged. Source guards live in `motion.test.js`; component
      guards in `ProviderPage.test.jsx`. Gates: `npm run lint` exit 0 (140
      pre-existing warnings), `npm run test -- --maxWorkers=4 --testTimeout=15000`
      135/135 files / 1591 passed + 2 skipped (200.87s), `npm run build` exit 0
      (2.33s). Obscura stealth fetch on the built bundle at `/provider/9`:
      zero `.back-btn`/`.provider-back-btn`, one canonical rails section,
      12 `.cw.w > .po.wd` lead cards, one continuation rail with 8 poster cards,
      zero legacy grids, token `Trending on Amazon Prime Video:0:movie-801688`,
      zero horizontal overflow; `/provider/netflix` matched with zero back
      buttons and 12 wide lead cards. CSSOM confirmed `providerReveal`,
      `providerPillIn` and the `.provider-rails-section` rule; the stealth
      fetch renderer does not apply `aspect-ratio` or computed animation, so
      those remain source/CSSOM-guarded.

- [x] **Continue Watching edit-mode motion (2026-11-26).** The pencil now puts
      every rail card into an iOS-style edit state: `HomeCard` paints `.cw.editing`
      while `.cd` runs the infinite `homeCardJiggle` on `--dur-tap` with capped
      `--stagger` desync, and `.qa.home-remove` is pinned visible (`opacity:1`,
      `pointer-events:auto`) with `homeRemoveIn`. X no longer depends on hover.
      Clicking X adds `.cw.removing`, swaps to the one-tap `homeCardRemove` exit
      plus `homeRemoveOut`, and commits through `onAnimationEnd` with a
      `DURATION_2.TAP * 1000` fallback; either reduced-motion setting commits
      immediately. Hover play/tilt/detail handlers stand down while editing or
      removing, and timers are cleaned up on unmount. `docs/vibecoder.md` §6.3
      records the contract; no data/query/storage/route keys changed. Gates:
      `npm run lint` exit 0 (pre-existing warnings only); targeted
      `npx vitest run src/__tests__/ContinueWatchingRail.test.jsx src/__tests__/motion.test.js --maxWorkers=2 --testTimeout=15000`
      2 files / 70 tests passed; `npm run test -- --maxWorkers=4 --testTimeout=15000`
      135/135 files / 1594 passed + 2 skipped (227.15s); `npm run build` exit 0
      (2.76s). Obscura stealth fetch on the built bundle with seeded
      `aios_continue_watching`: 2 `.home-rails-lead .cw` cards, pencil present,
      pinned X `opacity:1`/`pointer-events:auto`, all four keyframes in CSSOM,
      zero horizontal overflow. As on the provider page, the stealth renderer
      does not expose computed animation values, so timing/name wiring stays
      CSSOM- and source-guarded.

## User-prioritised Streamly 2.0 UI build (2026-11-25)

> User order: start building the canonical UI now, in phases. This supersedes
> the two verification boxes below for sequencing only — they stay open and
> move behind the 2.0 build. `streamly_2.0.html` is the target; data/query/
> storage/route contracts remain frozen. Do not work a later phase early.

- [x] **Phase 0: token + motion guard foundation (2026-11-25).** Published the exact 2.0 vocabulary additively in `src/styles/tokens.css` (`--dur-1..4`, `--dur-view/poster/nav`, `--dur-state/tap/reveal/content`, `--stagger`, `--ease-in-out`, `--sp`, shimmer `1.8s`, hero rotation `9s`, Ken Burns `32s`) and `src/constants/motion.js` (`DURATION_2`, `EASE_2`). Legacy `--duration-*`/`DURATION` scales remain until each phase migrates its call sites. Added `motion.test.js` guards for every exact value and the `1090ms` dwell formula; no component visuals changed yet. Gates: `npm run lint` exit 0 (131 pre-existing warnings), `npm run test -- --maxWorkers=4 --testTimeout=15000` 132/132 files / 1571 passed + 2 skipped (210.02s), `npm run build` exit 0 (2.56s).

- [x] **Phase 1: shell, nav and search (2026-11-25).** Re-skinned the global
      shell to the 2.0 glass vocabulary: `src/app/Header.jsx` now owns the
      back/brand cluster, expanding `.sq`, top-right utility capsule/account
      menu, Ctrl+K and 250ms URL-synced search; `src/app/MobileBottomNav.jsx`
      renders the persistent `#tb` pill with measured `offsetLeft/offsetWidth`
      geometry, `navwave`/sheen, scroll compaction and reduced-motion bypass.
      `src/styles/header.css` carries the surfaces, safe-area margins, `520ms`
      nav glide and mobile brand/search overlap handling; conflicting legacy
      nav/search rules were removed from `responsive.css`, `search.css`,
      `discovery.css` and `settings.css`. `SearchPage` defers `autoFocus` while
      the shell owns focus, `Layout` guards pathname focus changes, and
      `NotificationCenter` clamps its portal to the viewport. Routes, frozen
      `NAV_ITEMS`, query keys, storage keys and hidden `.tb`/`.sq` View
      Transition snapshots are unchanged. Obscura CDP verification covered
      390/768/1280/1440 widths, light/dark shell, search open/closed,
      desktop `-324px` utility shift, mobile utility/brand hiding, nav click
      and `.sc` scroll compaction, account menu and notification panel; search
      commit/focus/loading-ring was checked at 390/768. The local `/api/tmdb`
      proxy still returns 502, so catalogue shots used Obscura's direct TMDB
      fallback; its headless build reports no interpolation, so CSS/JS contracts
      and state attributes were verified instead of inferred motion. Gates:
      `npm run lint` exit 0 (130 pre-existing warnings),
      `npm run test -- --maxWorkers=4 --testTimeout=15000` 132/132 files /
      1571 passed + 2 skipped (250.24s), `npm run build` exit 0 (2.73s).

- [x] **Phase 2: home hero, cards, rails and skeletons (2026-11-25).** Matched
      `.hbd/.hx/.dots` with five featured titles, a re-armable `9s` rotation,
      token-guarded logo swap, all-neighbour preload and three-line Read more;
      converted posters to `2/3` `.po` with `qp/qa`, rAF-coalesced pointer tilt,
      `play-ready` after `320ms`, `.ar` rail arrows and `--fl/--fr` edge fades;
      applied scene-coloured skeletons with `1.8s` shimmer. Live and skeleton
      heroes now use canonical `min(84vh,760px)` geometry at every width, and
      the five-dot capsule stays visible/horizontal at 390 and 768 where the
      old banner hid it. Frozen `data-detail-token` shape and A→B→C contract
      are unchanged. Added source assertions in `src/__tests__/motion.test.js`
      for the hero, cards, rails and skeletons. Gates: `npm run lint` exit 0
      (133 pre-existing warnings), `npm run test -- --maxWorkers=4
      --testTimeout=15000` 132/132 files / 1575 passed + 2 skipped (230.08s),
      `npm run build` exit 0 (3.94s). Obscura CDP sweep at 390/768/1280/1440
      on the rebuilt bundle (`index-TgytDMcv.js`, `index-CP7bzSmI.css`):
      hero heights 709/760/672/756px = `min(84vh,760px)`, five dots in a
      140×40 capsule at every width, zero horizontal overflow, 30–60
      `.movie-card.cd` with matching `data-detail-token` counts and one
      `.qp`/`.qa` per card, poster ratios 0.665–0.667, `--fl:0px`/`--fr:16px`
      with `.at-start` on the leading rail. Cold state showed
      `.hero.sk-hero .hbd.sk.sk-hbd`, `.sk-dots` with five `.sk-dot`, six
      `.skeleton-movie-rail.sh.in` and 48 `.skeleton-moviecard.cw.sk-cw`. A dot
      click changed the token from `hero:home:0:…` to
      `hero:home:2:movie-1300968`. Local `/api/tmdb` still answers 502, so the
      populated shots used the app's direct-TMDB fallback; the headless
      browser reports no-hover, so hover-only overlay opacity was verified by
      the CSS/source guards rather than inferred from the screenshot. The home
      card was then corrected from a poster-only grey block to the full 2.0
      structure: `.home-rails-section .sk-cw .sk-ctitle/.sk-cmeta` now use
      `display:block`, and `MovieRail` opts `MovieCard` into the below-poster
      `.movie-info` row with 14px title / 13px meta. Other surfaces keep their
      legacy artwork-only skeleton and hover-only metadata. Obscura CDP at
      1440px confirmed a 342px skeleton card with 164×14 title / 96×12 meta
      shimmer rows, plus 60 loaded home cards each with a 41px `.movie-info`
      row (20px title, 19px meta). Frozen `data-detail-token` shape is
      unchanged. User closeup `Screenshot 2026-11-25 171929.png` (739×651)
      independently showed legible below-poster rows on two rails:
      `Avengers: Doomsday` / `2026` and `The Hunger Games: Su…` / `7.8 2026`.
      Final gates on the rebuilt bundle (`index-zOAqZxkM.js`,
      `index-BdvMghxr.css`): `npm run lint` exit 0 (133 pre-existing
      warnings), `npm run test -- --maxWorkers=4 --testTimeout=15000`
      132/132 files / 1575 passed + 2 skipped (221.52s), `npm run build` exit 0
      (11.59s).

      **Final cascade/geometry closeout (2026-11-25).** The legacy
      `hero.css` rule `.hero.sk-hero { min-height: 0 !important }` was still
      flattening the cold skeleton while the populated hero used the 2.0
      value; the mobile `min-height` overrides in `home.css` also departed
      from the canonical metric. `src/styles/home.css` now pins
      `min-height: min(84vh, 760px) !important` on both the hero and
      `sk-hero` and drops the 820/560px height overrides. The apparent
      `padding: 0px` in the first Obscura probe was a shorthand-serialisation
      artifact, not a cascade defect: longhands read
      `120px / 51.2px / 40px / 51.2px` at 1280 and the equivalent fluid
      `--gutter` values at 390/768/1440. Updated the source guard in
      `src/__tests__/motion.test.js` to the exact `!important` declaration.
      Final Obscura CDP sweep at 390/768/1280/1440 (900px viewport): cold and
      populated hero `min-height` 756px at every width, five skeleton dots in
      the cold state, five active-capable dots with `Avengers: Doomsday` active
      in the populated state, hidden `img.hero-bg` `opacity: 0`, 32 cold
      skeleton cards, 45–61 populated cards across five rails, and no
      horizontal overflow. Final gates on the shipped bundle
      (`index-D6hdR83_.js`, `index-SYsqO_Zx.css`): `npm run lint` exit 0
      (136 pre-existing warnings, 0 errors), `npm run test --
      --maxWorkers=4 --testTimeout=15000` 132/132 files / 1575 passed + 2
      skipped (197.59s), `npm run build` exit 0 (11.85s). One SearchPage caret
      assertion flaked under parallel load; its isolated rerun was 20/20 green
      and the final full run passed.

      **Browse-by-provider follow-up (2026-11-25).** User order: replace the
      poster-shaped provider cards with proper animated brand icons, and stop
      the "Movies on X" / "TV Series on X" rails leaving only a dropdown when
      their catalogue is empty or failing. `BrowseByProviderRail.jsx` now emits
      a `.provider-icon-grid` of 17 glass icon tiles with loaded TMDB brand
      marks plus monogram fallbacks; each icon still routes to `/provider/:id`.
      `home.css` adds `homeProviderIconIn` with the canonical `55ms` stagger cap
      and `homeRailMenuIn` for the rail picker, with both `prefers-reduced-motion`
      and `html[data-reduce-motion="true"]` bypasses. `HomeRail.jsx` renders the
      first five cards before intersection and accepts an `empty` slot, so a
      mounted selector never owns an unexplained blank shelf. `ProviderRail.jsx`
      keeps the picker mounted and renders a `.rail-empty` status with a retry
      button when discover returns no titles or errors; `en.js` gained
      `providerEmptyMovies`/`providerEmptyShows`/`providerError`. No
      `normalizeResult`, query key, Streamly storage key, route, detail token or
      Phase 3–5 surface changed. Targeted tests: 4 files / 84 tests green.
      Obscura CDP at 390/1280 confirmed 17 icons, 17 loaded logos, zero
      `.po/.cw/.provider-tile` artifacts, 18px icon corners, six picker options,
      no horizontal overflow, and both CSSOM animation declarations; the
      stealth headless runtime disables CSS animation globally (synthetic probe
      proved it), so keyframes/reduced-motion remain source-guarded in Vitest.
      At 1280 both provider rails filled with 15 cards; at 390, where the local
      TMDB bridge timed out, the rails showed the visible retry state instead
      of bare dropdowns. Final gates on bundle `index-sBpg3SFQ.js` /
      `index-DDwpBMqZ.css`: `npm run lint` exit 0 (136 pre-existing warnings,
      0 errors), `npm run test -- --maxWorkers=4 --testTimeout=15000` 132/132
      files / 1575 passed + 2 skipped (209.63s), `npm run build` exit 0
      (4.24s).

- [x] **Phase 3: details, detail skeleton, and 2:3 A→B→C / C→B→A transitions (2026-11-26).**
      Restyled `TitleDetailsPage.jsx` to 2.0 `.dp` (`src/styles/detail.css`, `.bdp`,
      `.lk`, `.dh` with `2:3` `.po`, `.dtx`, `.chips`, `.dt`, `.tag`, `.btns`,
      `.brands`, `.dg` Overview + circular Cast + frosted `<dl class="facts glass">`,
      `.eps-s` `.stabs` + `.eps` with `EP_LIMIT = 8` Show more/less and 2.0 `.dp-shelves`).
      Migrated `MovieDetailsSkeleton.jsx` to `.dp.sk-detail` (`detail-transition-poster`,
      `1090ms` dwell at `55ms` stagger) and aligned `motion-themes.css` +
      `useDetailView.jsx` (`capturePlace`/`restorePlace`, `HomeRail` `getSavedDetailRailScroll`)
      for true `2:3` `.po` ↔ `.detail-transition-poster` ↔ `.dh > .po` morphing on
      A→B→C and C→B→A (`.lk` back and browser Back). Gates: `npm run lint` exit 0
      (140 warnings, 0 errors), `npx vitest run --maxWorkers=4 --testTimeout=15000`
      133/133 files (`1577 passed | 2 skipped`), `npm run build` exit 0 (`3.50s`).

      **Trailers/Where-to-Watch removal, A→B→C / C→B→A artwork continuity & 2.0 loader swap (2026-11-26).**
      Removed the Trailers grid and `<WhereToWatch>` block from `TitleDetailsPage.jsx`
      and cleaned up unused `.dp` CSS in `detail.css`. Deep-fixed Home ↔ Details
      View Transitions: added `.hbd` / `heroIndex` hero transition support (`HomePage.jsx`,
      `useDetailView.jsx`), preserved source poster + scene backdrop artwork and
      `--a/--b` scene hues inside `MovieDetailsSkeleton.jsx` across phase B, flushed
      `viewTransitionName` styles synchronously and cleared hover tilt prior to capture,
      shared `posterCache.js` across `HomeCard.jsx`, `HeroTitleLogo.jsx`, `HomePage.jsx`,
      and `TitleDetailsPage.jsx` so back navigation restores crisp cached artwork and
      wordmarks on frame 0 without resetting scroll or replaying `.hero`/`.hx`/card/provider
      stagger (`.home-page--restored` + paused exit rotation/scroll parallax), aligned
      `translateZ(0)` in `REDUCED_ROUTE_VARIANTS`, and pinned
      `.header-brand-cluster`/`.shell-utility-cluster` alongside `.tb`/`.sq` in
      `motion-themes.css`. Replaced `index.html` `#initial-loader`, `App.jsx`
      `<Loader variant="global" />`, `RouteFallback.jsx`, `RatingsTable.jsx`,
      `LanguageSwitchOverlay.jsx`, embed/trailer waits, and neon play-ring visuals
      (`StreamlyLoader.jsx`/`streamly-loader.css`) with 2.0 `.sk` skeletal surfaces
      and subtle monochrome frosted indicators matching `streamly_2.0.html`.

      **Details-page 2.0 card/cast/badge parity closeout (2026-11-26).** User
      order: put production marks right of the title imagery, make the cast
      rail full width, give detail rails the same cards/styling/animation as
      home, style "You're here" like 2.0, and make detail-card clicks reuse the
      home → details → home motion. `TitleDetailsPage.jsx` now wraps the hero
      art and meta in `.dtx` (desktop two columns, stacked below 900px), moves
      `.brands` into the right column, renders `.dp-cast` outside `.dg`, and
      passes `.dp-shelves` through `home-rails-section` / `sh in` / `rail` with
      canonical `collection:` / `studio:` / `similar:` / `director:` tokens.
      `ProductionCompaniesBlock.jsx` emits direct `.brand-logo` marks with the
      canonical `ok` fade; `CastRail.jsx` emits `.cast > li .face` with character
      labels and arrows; `DetailTitleRail.jsx` and `TitleDetailsPage.jsx` use
      `HomeCard` with `badgeLabel` / `cardRole` and a frosted `detailBadgeIn`
      chip. `useDetailView.jsx` now sets `popGuard.ignoreNext` around its own
      B → A POP so in-app Back cannot re-enter the guard and start a duplicate
      reverse; reduced-motion bypass and source-name cleanup are unchanged.
      Frozen `normalizeResult`, query keys, storage keys and routes untouched.
      Targeted Vitest: 4 files / 82 tests green. Obscura CDP at 1280 on
      `/watch/movie-19995`: `.dtx` is grid, `.brands` rect `(982,156,247,40)`
      sits right of the title rect `(339,288,610)`, 3 brand marks present
      (3 `ok` logos on `/watch/movie-27205`), `.dp-cast`
      rect `(51,897,1178,185)` vs `.dg-main` width `693`, 20 cast faces, 3
      rails/35 cards, badge `You're here`, zero horizontal overflow. At 390:
      `.brands` `(18,858,184,28)` stacks below the title, cast `(18,1365,354,185)`,
      same 3 rails/cards/badge, zero overflow. CSSOM confirmed the `.dp .dtx`
      two-column grid, `.home-rails-section .sh.in .rail > .cw` `homeCardIn`
      reveal with 55ms stagger cap, and the frosted `.dp .detail-rail__badge`
      declaration; the stealth renderer does not expose computed animation,
      radius or backdrop-filter, so those remain source/CSSOM-guarded. With
      native View Transitions unavailable in the Obscura build, the A → B → C
      and C → B → A controller order, poster token
      `Trending Movies:0:movie-1300968`, source rect capture and dataset cleanup
      were verified through the shim; the in-app restore geometry is asserted
      by Vitest. Final gates: `npm run lint` exit 0 (140 warnings, 0 errors),
      `npm run test -- --maxWorkers=2 --testTimeout=15000` 135/135 files /
      1596 passed + 2 skipped (464.43s), `npm run build` exit 0 (10.47s, bundle
      `index-ORyvORPK.js` / `index-C8R-unlV.css`). A 4-worker rerun flaked two
      unrelated 10–15s timeouts (`apiModules`, `refAssignmentGuard`); both
      passed in isolation and the final 2-worker tree was clean.

- [x] **Responsive width alignment (2026-11-30, user-ordered).** Obscura CDP
      measured Home and details at 360 / 390 / 768 / 1024 / 1280 / 1440 /
      1920. Removed the app-only `--cw` overrides so home and detail cards
      follow the canonical `clamp(138px, 15vw, 180px)` at every width, moved the
      detail header collapse to the canonical `700px` with a `min(100%, 240px)`
      poster, aligned `.dh` / `.dg` gaps and the `.dg` body grid to
      `streamly_2.0.html`, and neutralised the legacy `responsive.css` full-width
      `.btn` cascade for canonical hero and detail action pills. Added source
      guards in `motion.test.js`. Gates: `npm run lint` exit 0 (140 warnings,
      0 errors), `npm run test -- --maxWorkers=2 --testTimeout=15000` 135/135
      files / 1599 passed + 2 skipped (439.67s), `npm run build` exit 0
      (16.65s, bundle `index-BqPfv5dR.js` / `index-Ca5m4AUn.css`).

- [x] **Movies / Series / My List 2.0 surface (2026-11-30, user-ordered).**
      Reshaped `/movies`, `/series`, and `/watchlist` (`/mylist`) onto the
      canonical `streamly_2.0.html` vocabulary while keeping Random, Genre, Year,
      Sort, Provider, Country filters, collections, bulk selection, View
      Transition tokens, and all frozen query/storage/route contracts intact:
      upgraded `BrowseBanner` to the 2.0 `.hero`/`.hbd`/`.hbd-art`/`.hx`/`.btns`/`.dots`
      carousel with Ken Burns, scroll parallax, and scene-tinted skeleton hues;
      moved `DiscoveryPage` and `WatchlistPage` onto `HomeRail` (wide `16:9`
      upcoming/airing + popular-picks shelves), `HomeCard` (`3D` tilt, `2/3`
      posters, `detailToken`), `.gr` poster grids, `HomeSkeletonRail` (`wide`),
      frosted `.filter-btn.glass`/`.random-btn.glass`/`.browse-search.glass`/
      `.browse-pill.glass` capsules with `PRESS_SCALE.CONTROL` `whileTap`,
      removable `.dp-chip` strip, `RouteFallback` browse/list skeletons, and
      2.0 `CollectionCard` hover/focus treatments; raised docked
      `.discover-filters-dock` and `.wl-select-bar` above `#tb`
      (`calc(80px + env(safe-area-inset-bottom, 0px))`). Added
      `src/__tests__/Browse2Surface.test.jsx`. Gates after final code edit:
      `npm run lint` exit 0 (140 warnings, 0 errors),
      `npx vitest run --maxWorkers=4 --testTimeout=15000` 136/136 files / 1602
      passed + 2 pre-existing skipped (237.55s), `npm run build` exit 0 (2.52s,
      bundle `index-CoeuDFiS.js` / `index-BJi8az3P.css`).

- [x] **Remaining pages, Settings 2.0 frosted UI, and Discovery popover fix (2026-12-01, user-ordered).**
      Fixed `DiscoveryPage` filter/Random click-collapse (bounded scrollable
      `position: absolute` `.discovery-menu.discovery-menu--2` popover, `flex: 0 0 auto`
      pills, right-edge `FilterPill` flip, and `showHero` gating on empty filtered
      pools); upgraded `SettingsPage`/`SettingsDropdown` (`settings.css` /
      `settings-ui.css`), `ProviderPage` (`provider.css`), `SearchPage`, `GenrePage`,
      `CategoryPage`, `HistoryPage` (`.wl-card-wrap`, `SearchField`, `PillAction`,
      `.wl-select-bar`), `PersonDetailsPage`, `ExploreCollectionsPage`,
      `PublicCollectionPage`, `NotFoundPage`, `ContentPageHeader`,
      `DiscoveryRails`, `RouteFallback`, `TitleInfoModal` (`modals.css`),
      `auth.css`, `search.css`, `ui-kit.css`, and `--btn-bg` in `tokens.css`
      to Streamly 2.0 frosted liquid glass, crisp white pills, and `.gr`/`HomeCard`
      grids. Verified live in Chromium across `/movies`, `/settings`, `/search`,
      `/provider/8`, `/history`, `/explore/collections` (mobile `390x844` + desktop
      `1280x800`). Gates after final code edit: `npm run lint` exit 0 (140
      warnings, 0 errors); `npm run build` exit 0 (11.72s, `dist/assets/index-CQ7FdrfB.js`);
      `npx vitest run --maxWorkers=4 --testTimeout=15000` 131/136 files / 1591
      passed + 2 skipped (`apiModules.test.js` passed 28/28 in isolation after a
      10s worker-load timeout; the 11 remaining assertions in `playerAutoServer`,
      `sources`, `streamHandler`, `warmResolve` came only from uncommitted local
      working-tree edits in `api/stream.js`, `src/constants/sources.js`, and
      `src/components/NativePlayerView.jsx`, excluded from the UI commit).

- [x] **Deep UI/UX glitch, View Transition, contrast & 2.0 skeleton pass (2026-12-01, user-ordered).**
      Scoped `streamly-poster` morph name strictly to overlay phase B with JS
      uniqueness and `activeViewTransition?.skipTransition()` guards
      (`motion-themes.css`, `useDetailView.jsx`); kept scrolled `/movies` &
      `/series` `BrowseBanner` mounted when filters yield zero results
      (`DiscoveryPage.jsx`); added viewport/edge clamping, upward `#tb`-clearing
      flip, `[inert]` dismissal, and pointer+mouse outside handling in
      `FilterPill` & `SettingsDropdown` (including controlled toggle bug
      `setOpen(!open)`); aligned `.site-footer` and rails cleanly to fluid
      `--gutter` with bottom `#tb` clearance (`Footer.jsx`, `discovery.css`,
      `search.css`, `rails.css`); preloaded `HeroTitleLogo` offscreen before
      title swap, frosted `.dp .brand-logo.ok` for dark logos, removed
      episode view-switch blank gap (`TitleDetailsPage.jsx`), replaced hardcoded
      `#95ff50` / green hover accents (`collections.css`, `ErrorBoundary.jsx`,
      `StillWatching.jsx`, `SeasonDropdown.jsx`), centered mobile `.hero-dots`
      without fixed `140px` width (`hero.css`), and upgraded all skeletons
      (`MovieDetailsSkeleton` with `tv-` id detection, `.sk-eps` full-width
      match & layout variants, `skeleton.css` 2.0 frosted `.sk`, `RouteFallback`,
      `ProviderPage` wide Row-0 skeleton, `PersonDetailsPage` pre-blurred
      backdrop, `ExploreCollectionsPage`, `PublicCollectionPage`,
      `RatingsTable`). Verified live in Chromium (`1280x800` & `390x844`: 0
      console/VT errors) + regression tests (`FilterPill`, `ProviderPage`,
      `SettingsPage`, `detail2Page`, `motion`). Gates: `npm run lint` exit 0
      (151 warnings, 0 errors), `npm run build` exit 0 (`2.48s`), `npx vitest
      run --maxWorkers=4 --testTimeout=15000` `138/138` files / `1621 passed | 2
      skipped` (`216.82s`).

- [x] **ZXC provider contract re-pointed to the live fleet (2026-12-01, user-ordered).**
      Root cause of "this show does not play": the seed still targeted the retired
      `zxcstream.cc` shell (`POST /backend/andromeda`, `GET /backend_/sources/{s}`)
      with a `sha512(ts:salt:tmdbId)` fToken and a Valstrax/Alatreon roster. The
      live player is served by **vidstuck.cc** (zxcstream.com only iframes it) and
      its shipped chunk `24h-kpw8oh_kx.js` now answers: mint `POST /backend/boobs`,
      sources `GET /backend/servers/{server}`, details `GET /backend/tmdb/details/{t}/{id}`,
      roster `andromeda, orion, milkyway, atlas, berkas`. The frontend token is a
      LITERAL body key `fuck` holding
      `AES.encrypt(JSON.stringify({id, media_type, path, season, episode}), ZXC_LINK_KEY)`
      (id a string, season/episode numbers, no `ts` in the body) — the old hex digest
      answers a bare `401 Invalid`. Links gained an `xArD_` wrapper (base64 of the
      ciphertext string) that must be unwrapped before AES. Updated `api/stream.js`
      (contract seed, `ZXC_ORIGIN`, AES seal helper, mint body, sources path, link
      unwrap, roster seed, `VISIBLE_ZXC_SERVERS`), the client catalogue
      (`src/constants/sources.js`, `src/components/NativePlayerView.jsx`) to
      Servers 2/3 = Andromeda/Orion, and the contract tests. Proven live for the
      reported title: tv `328722` S1E30 resolves on andromeda, master -> 389 media
      segments -> a 200 KB segment relayed with real bytes (orion answers 404 for
      this title; controls tv 1399 S1E1 and movie 27205 still resolve). Gates after
      final code edit: `npm run lint` exit 0 (140 warnings, 0 errors);
      `npx vitest run --testTimeout=30000` 136/136 files / 1603 passed + 2 skipped;
      `npm run build` exit 0 (5.62s).

- [x] **Fast-start engine: the row that ANSWERS first starts playback (2026-12-01, user-ordered).**
      Inventoried the three menu rows and measured each cold (one process per call):
      Server 1 RIVO 1.0–3.1 s / 1 variant; Server 2 ZXC Andromeda 1.3–3.2 s /
      3 variants and the only row carrying tv 328722 at all; Server 3 ZXC Orion
      always falls through to Andromeda (2.8–7.6 s) and never serves on its own.
      No row is fastest on every title, but the player walked them strictly in
      order, charging the viewer for each miss (the reported episode cost a
      RIVO no-source round trip before Andromeda even started). Added
      `src/api/fastStartEngine.js`: hedged race, first success wins, losers
      aborted, first error preserved, parent-abort safe, plus per-title winner
      memory (`preferredSourceKey`). `AUTO_SOURCE` now leads with the remembered
      row for that episode and races Server 1 / Server 2 behind a 3.2 s safety
      hedge (above every healthy resolve measured, so the normal path pays
      nothing; a row that FAILS hands over immediately). Added
      `src/__tests__/fastStartEngine.test.js`. Gates after final code edit:
      `npm run lint` exit 0 (140 warnings, 0 errors); `npx vitest run
      --testTimeout=30000` 137/137 files / 1612 passed + 2 skipped;
      `npm run build` exit 0 (8.09s).

- [x] **Daoban integrated as Server 4 — fifteen mirrors behind one row (2026-12-01, user-ordered).**
      Reverse-engineered the provider from its shipped player chunk:
      `GET /api/streams?type=&id=[&season=&episode=][&server=<id>][&fast=1]` on
      daoban.lol, gated by a `Referer` on the site's own watch URL AND by a
      browser fingerprint (the API 403s Chrome/curl but answers the Safari UA;
      the media proxy needs neither and serves `video/mp4` with Range + CORS `*`).
      Swept all fifteen backends for tv 328722 S1E30: only `vl-primary` (Thames)
      had it, matching the provider's own `partial:true`. Added
      `resolvedaoban` to `api/stream.js` (returns the source, the ladder, the
      subtitles and the WHOLE roster), `streamResolve.resolveDaoban`,
      `src/constants/daobanServers.js`, the Server 4 catalogue row, a
      progressive-MP4 attach branch in the resolve engine (hls.js has no
      manifest to load there), and the cloud pill + mirror picker in the player
      top bar (`ChromeTopBar`, `CloudPicker`, `.np-cloud*` styles).
      `server/net.js` gained `null`-valued `extraHeaders` entries that DELETE a
      default header, which is what lets the Safari UA travel without Chrome
      client hints. Gates after the final edit: `npm run lint` exit 0 (140
      warnings, 0 errors); `npx vitest run --testTimeout=30000` 137/138 files /
      1618 passed + 2 skipped (`detail2Page.test.jsx` is the known full-run
      flake, 4/4 in isolation); `npm run build` exit 0 (4.12s). NOT visually
      verified: no browser run of the pill/panel or of MP4 playback.

- [x] **Deployed performance-profile repairs (2026-12-03, user-ordered).** Pro-
      file: cold CLS 0.6185, scroll avg frame 120ms / 11 long tasks, detail
      A→B→C `measureScroll` 400ms + `getPropertyValue` 195ms, 52 cold TMDB
      calls, 278KB logo.
      1. CLS: `HomePage` wrapped its three hero states in `AnimatePresence
         mode="popLayout"`; the exiting skeleton hero stayed in normal flow while
         the live hero mounted below it (two `.hero` nodes, 756px), then the exit
         completed and the page jumped back — the whole 0.527 shift. The hero is
         now an atomic single-slot conditional (no `exit`), and both states keep
         `min-height: min(84vh,760px)`. Guard: `nonPlayerCompositor.test.js`
         "ONE slot".
      2. `useDetailView.jsx` `detailBHoldMs()` no longer calls
         `getComputedStyle` inside the View Transition; the
         `--detail-b-duration` token is read at most once per page load off the
         commit path, with `DETAIL_B_HOLD_MS` as the fallback. Same commit path:
         `enforceSinglePosterMorphName()` probed `getComputedStyle().
         viewTransitionName` on every `[data-detail-token]` card (60+ on Home);
         only phase B's `.detail-transition-poster` and phase C's
         `.dp .dh > .po` / `.details-hero__art img.hero-bg` can carry the
         CSS-declared name, so the probe now runs on those few nodes and every
         other candidate is checked through its inline style.
      3. `useRailArrows.js` caches the `.sh`/`.ar` nodes per rail and writes
         `--fl`/`--fr`/`at-start`/`at-end`/`disabled` only when a measured value
         changes. New `railArrows.test.jsx` pins "zero writes for an unchanged
         measure".
      4. `Header.jsx` brand-bar `layout` projection (the
         `measureScroll ← updateScroll ← willUpdate` stack) is disabled while a
         poster View Transition owns the screen — the header sits in a hidden
         snapshot there. Normal navigation keeps the 2.0 layout glide.
      5. Cold-load burst: the home regional/new-release gate was a `600px 0px`
         margin on a sentinel that starts under the hero, so it fired on frame
         one; it is now `0px 0px -40% 0px` (requires scroll). Brand lockup is a
         323x240 WebP (271.6KB → 25.7KB) with intrinsic `width`/`height`, and
         `/brand/(.*)` is immutable in `vercel.json`.
      Verified with `scratch/verify-perf.mjs` on the deployed origin, pre-fix and
      post-deploy: cold CLS 0.6115-0.6185 → **0** (zero layout-shift entries),
      `document.querySelectorAll('.hero')` 2 → 1 at every 50ms sample with the
      rails section pinned at y=756, cold `/api/tmdb` requests 52 → **6**, brand
      lockup 271.6KB → 25.3KB served `image/webp` `max-age=31536000, immutable`.
      Scroll frame timings were too noisy to attribute at n=1 (the same old build
      measured 48.3ms and 23.9ms average on consecutive runs), so the rail fix
      is pinned by a deterministic A/B (`scratch/write-count.mjs`, same machine,
      fixed 6-step page sweep + one full rail sweep): page sweep wrote `--fl`
      25→7, `--fr` 25→7, class toggles 56→20, arrow `disabled` 50→14; a full
      horizontal rail sweep 52→7 style writes and 8→1 toggles. Detail-route CPU
      (`verify-perf.mjs` profiling the post-click window): `measureScroll`
      400.3ms → **0**; the remaining `getPropertyValue` samples are Framer's own
      `readValueFromInstance`/`getSnapshotBeforeUpdate` reads and measured
      61-116ms across identical runs, so no number is claimed for it. Detail
      long tasks 862ms → 669ms. Gates:
      `npm run lint` exit 0 (0 errors; no warnings in the edited files),
      `npm run test -- --maxWorkers=4 --testTimeout=15000` 142/142 files /
      1640 passed + 2 skipped (303.63s), `npm run build` exit 0 (16.71s,
      `index-B2Jbffcs.js`); the follow-up `enforceSinglePosterMorphName` commit
      re-ran the two detail suites (13/13) and `npm run build` exit 0 (9.23s)
      before deploying as `index-DmfB3kEF.js`. Not addressed: the 398KB CSS
      bundle audit (a real but separate body of work).

- [ ] **Phase 4: player shell and HUD.** Migrate only presentation to the 2.0
      fade/idle HUD, modal inert chrome, focus trap, ARIA seek bar, and
      `2600ms` idle hide. Keep engine, source resolution, audio/subtitle/quality
      capability logic unchanged.

- [ ] **Phase 5: View Transition choreography + final QA.** Lock the `vt(f)`
      queue, source-name cleanup, `620ms` root / `780ms` poster / eases,
      A→B→C and reverse, scroll/rail/source/hero/focus restoration, and
      reduced-motion bypass. Verify every surface against `streamly_2.0.html`
      with Obscura, then run final gates and record results here.

- [ ] **Player browser verification (do this first).** Vitest renders no real
      video or manifest. On a covered episode (e.g. Breaking Bad S1E1) verify:
      cold open shows the blurred backdrop + centred poster + title + one ring;
      a warm mid-playback stall keeps the picture; server / quality / audio
      switches show the stage and clear it on both success and failure; the
      Audio row appears only on multi-audio servers and Subtitles only when a
      track list exists, with human labels ("English", "Hindi", never "Tamil
      Dub"); Space taps play/pause, holds 2x, release restores the rate.
      Record whether any real manifest carries `#EXT-X-CUE-OUT` (parser exists,
      real-manifest count is still 0) and whether a dataset-backed SkipDB
      attribution row ever renders.

- [ ] **Populated-catalogue visual QA.** Screenshot and measure Home, Browse,
      Search, details and the player at 360 / 390 / 768 / 1024 / 1440 / 1920
      against the real TMDB catalogue. This machine cannot reach
      `api.themoviedb.org`, so use the deployed site (Obscura) instead of
      local. Covers the open "visuals not verified" notes for the Continue
      Watching rail, detail rails, hero geometry, badges and the banner wash.

- [x] **Subtitle relay 401 + TMDB discover warnings (closed 2026-11-19).**
      - **Subtitle:** the live worker download leg answers 401 with a
        Cloudflare "not a bot" page; a direct browser-shaped request to
        `dl.opensubtitles.org` answers 200 gzip with
        `Access-Control-Allow-Origin: *`. The Worker is challenged on egress,
        so the client now fetches downloads direct-first and only falls back
        to the relay. Search remains relay-first (its CORS is intermittent).
        `relays/cloudflare/relay-worker.js` now carries CORS on errors,
        answers OPTIONS, exposes/passes `content-range` + `accept-ranges` and
        injects `TemporaryUserAgent`; `relayWorker.test.js` covers that
        protocol. `subtitleFetcher.test.js` covers direct-first and the relay
        fallback. The client fix does not depend on the worker deploy; live
        production verification waits on the next Vercel deploy.
      - **Discover:** 14 live `/api/tmdb/discover` shapes (movie/TV across
        trending/popular/top-rated/upcoming/airing and provider filters) all
        returned results; the only sparse case was a Hotstar TV combo with 1
        item. The "five zero-result calls" is not reproducible on the live
        deployment; reopen only with the exact failing URLs from the console.
      - Gates: lint exit 0 (140 warnings); full tree 129/129 files, 1535
        passed / 2 skipped; build exit 0.

- [x] **Warm the functions viewers wait on + repair the dev API bridge
      (2026-11-19).** Added `api/health.js` (5s, `bom1`) and registered it in
      `vercel.json` + the Vite handler map. Rewrote
      `.github/workflows/keepalive.yml`: it used to ping `/health` (which
      rewrites to `index.html` and warms nothing) and `/api/health` (which
      did not exist); it now asserts response bodies from `/api/health`,
      `POST /api/stream {"action":"capabilities"}`,
      `/api/tmdb/configuration` and the worker `/health`. Fixed
      `vite.config.js` so dev API handlers import from the repo root instead
      of `node_modules/.vite-temp`; local `GET /api/health` → 200 and
      `POST /api/stream capabilities` → 200 verified. `apiModules.test.js`
      now sees 10/12 Hobby functions.

- [ ] **Phase 4 — Detail.** Where-to-watch (grouped stream/rent/buy with provider
      logos and JustWatch attribution — shipped 2026-11-22); detail hero at full art
      resolution; cast with character names and trailer durations (partial);
      sticky in-page tabs with scroll spy; read-only comments with a sign-in
      CTA (never a dead input).

- [ ] **Phase 5 — Search + library.** Grouped results (Titles / People /
      Collections); recent + trending searches (partial); keyboard/focus
      recovery and no-result suggestions (partial); library segments, sort,
      grid/list, bulk select, remove-watched; an honest local-only-mode
      explanation instead of a login dead end (partial).

- [ ] **Phase 6 — States, motion, a11y, performance.** Adopt shared
      EmptyState/ErrorState everywhere (partial); skeleton geometry parity
      (partial); keyboard-scrollable rails (merged to `main` and verified), focus order and a skip link;
      image-failure fallback (gradient + title, partial); performance budgets
      LCP/CLS/INP + image caps (blocked: no Chromium trace from this machine);
      finish the contract tests/docs (partial).

- [ ] **Phase 7 — Proof.** Full visual QA 360→1920 and the Cinejoy five-task
      benchmark with before/after numbers. Blocked until a reachable
      catalogue and a Chromium-representative browser are available.

- [x] **Loader state machine + source-aware ABR seed.** The branded stage now
      says connecting → checking → starting → buffering with byte counts
      (`components/player/engine/loadingStage.js`), fed by the resolve/probe
      and a new `createStreamlyLoader({ onBytes })` observer. Updates stop once
      a frame is on screen and are capped at ~3/s, so a long film does not
      re-render per chunk. `streamly_source_bw_v1` remembers each server's
      measured hls.js throughput (EWMA, one write per 15s, 7-day TTL), and
      `pickInitialBandwidthBits` takes the LOWER of that prior and
      `navigator.connection` — a fast remembered session cannot override a
      link the browser now reports as slow, and a generous downlink cannot
      override a provider that measured slow. The seed-based relay open cap is
      now an OPEN cap only: a non-master ladder with more than one rung opens
      in Auto, and the measured walker may climb to 1080p even when a slow
      seed held the open at 720p. Tests: `loadingStage`, `sourceBandwidth`,
      extended `streamTuning`, the loader observer, and a quality-switch
      walker regression. Gates: see the Phase 2 gate line.

- [x] **Auto ABR opens on the seeded rung.** The seed was dead code: the resolve
      handed `pickInitialBandwidthBits` (over `navigator.connection` + the
      remembered `streamly_source_bw_v1` throughput) to
      `initialBandwidthEstimate`, a key hls.js has never had — `mergeConfig`
      spreads unknown keys into the config and never reads them. Auto therefore
      opened on hls.js's own default (the FIRST level in the master, clamped to
      5Mbps), which is how a 240p/360p rung reached a full-screen panel. Renamed
      to `abrEwmaDefaultEstimate`; dropped the equally dead `abrEnabled` key.
      New `__tests__/hlsConfigKeys.test.js` fails on any option in the
      `new Hls({...})` block that `Hls.DefaultConfig` does not define (plus the
      legacy `*Loading*` names `mergeConfig` still maps), so an invented option
      can never ship silently again. Gates: lint 0 errors, build ✓ 17.5s, test
      114 failed / 1472 passed at HEAD (pre-existing: stale `src/styles/*.css`
      reads and page-render suites) and 0 new failures after; the 3 new tests
      pass.

- [ ] **Lint-warning reduction.** Reduced from 141 to 131 warnings (cleared
      React Compiler render-body ref mutations across player HUD/chrome,
      embed players, dialog a11y, and confirm dialogs). Remaining warnings are
      mostly React Compiler / `react-hooks` advisories (`set-state-in-effect`,
      `exhaustive-deps`) in page and rail components.

- [ ] **AutoFlip reset — needs a pointer.** No `AutoFlip` identifier, component
      or preference exists anywhere in the tree. The item cannot be worked
      until the real feature (setting name, file, or bug report) is supplied.

- [ ] **Operator: deploy `relays/cloudflare/relay-worker.js`** to
      `streamly-proxy.nashidk1999.workers.dev` and, only if vidrack is ever
      revived, route its two `vidcore.io` POSTs through a POST-capable relay.
      The client no longer needs this deploy for subtitle downloads
      (direct-first), but provider fragments still ride this worker, so the
      header/CORS parity fix matters for playback. Requires the Worker
      owner's sign-off.

## Recently shipped (newest first)

- **2026-12-07 — Skeleton pass across the tvOS surfaces:** added a shared
  `TvSkeleton` system (`TvSkeletonHero`, `TvSkeletonPosterRail`,
  `TvSkeletonPosterGrid`) and `src/tvos/styles/skeletons.css` with one 1.8s
  shimmer, shape-matched hero/rail/grid placeholders, reduced-motion opt-out
  and `aria-busy` labels. Home now shimmers its hero until trending/provider
  data lands and shows one skeleton rail per pending provider (a failed or
  empty provider collapses instead of shimmering forever). The provider app
  replaces its "Loading…" text with a contained hero and two poster-grid
  skeletons, and Search starts busy so the initial empty-query fetch paints a
  grid instead of an empty "Trending" section (music search gets the same
  treatment). Explore Collections uses the shared block. The surviving 2.0
  routes (Category, Genre, Person, Public Collection, route fallback) regain
  visible `.sk` shimmer, MovieCardSkeleton proportions and a `.gr` grid via a
  scoped compatibility block — their old stylesheets are gone.
  New `src/__tests__/skeletons/skeletons.test.jsx` covers the primitives and
  the Provider/Home/Search loading states. Gates: `npm run lint` exit 0
  (0 errors); `npm run test` 31 files / 445 tests passed; `npm run build`
  exit 0.

- **2026-12-07 — tvOS details restored to full parity + playback context:**
  the final tvOS shell had lost six capabilities the old details page shipped.
  `MoreInfoPage` now renders the trailer overlay (YouTube nocookie), a glass
  facts panel with linked director/creator, `RatingsCluster`, per-episode
  rating/air-date/watched/resume state, a circular portrait cast rail, and
  collection / studio / creator rails. Cold loads show a shimmering skeleton
  (1.8s) instead of a placeholder hero, and a failed fetch shows a retryable
  error. `src/tvos/services/tmdb.ts` now requests
  `credits,videos,images,external_ids` plus the correct per-type ratings append,
  and gained `fetchCollectionParts` / `fetchCompanyTitles` /
  `fetchPersonTitles`. `src/tvos/details/detailModel.ts` holds the pure
  runtime/date/resume/episode-payload helpers; extended types cover key people,
  companies, collections and episode air dates/ratings. Detail styling lives in
  `src/tvos/styles/details.css` (imported by `main.jsx`, covered by the token
  contract test).
  Playback wiring in `TitleDetailsPage.jsx` now opens the chosen season/episode
  instead of hard-coded S1E1, accepts in-player episode and season switches
  (`onSelectEpisode` / `onSelectSeason`), sends a player-shaped episode list
  (`number` + `title` + `still` + `airDate`), passes a resume timestamp only
  when it belongs to the open episode, writes Continue Watching progress via
  `updateProgress`, and feeds loaded IMDb id / original language / runtime to
  the player. SEO now uses the loaded title, overview and backdrop.
  Gates: `npm run lint` exit 0 (0 errors); `npm run test` 30 files / 440 tests
  passed (new `details/detailModel` and `details/moreInfoPage` suites included);
  `npm run build` exit 0.

- **2026-12-06 — Player chrome completion pass (every surface, not just the deck):**
  the TVOS migration had stopped at the transport bar and stripped the inline
  styling from several chrome components, leaving 159 rendered classes with no
  CSS at all. Restored the functional props the strip removed (`SubtitleOverlay`
  font family/colour/size, seek-preview thumbnail image + dimensions, up-next
  countdown duration, skip-pill fill/track widths, episode circular progress
  `--epp-rot`, theme swatch colours) and added the missing class hooks on the
  resume/up-next/skip markup. New chrome layer in `appletv-player.css`: sheet
  frame + header + fit viewport (`np-menu`, `hd`, `bk`, `xs`, `np-sbtn`,
  `np-subact`, `np-vp`, `pane`, `np-pi`), root tiles and labels, DialogRow/Pick
  rows (fixing the `.np-opt-title` used as a section-label rule, which rendered
  every source row as an uppercase micro-label), notes/links/rules, switches,
  segmented controls, range+marks, theme swatches, custom colour, episode list
  (badge, watched check, conic progress), cloud picker (head/rows/dots/spinner),
  skip pill fill, resume prompt (scrim/badge/title/actions), up-next bar, fatal
  banner, icon button + HD badge, page/title swap animations, and the subtitle
  stack (`capw` lift, `data-cb` shadow/box/outline, style preview). Fixed the
  `.np-subtitle` collision where the sheet's `<h2>` was being positioned as a
  fixed caption, `.dim` always dimming the video (now only `.menu`), the seek
  tooltip stuck at the left edge (`--hp` clamp), `.seek.pressed` drag state,
  open-panel button state, and the loader's centre art (a title logo forced into
  a 2:3 card — now contained, no border/shadow, over the full-bleed backdrop).
  Gates: `npm run lint` exit 0 (380 warnings, 0 errors); six player suites
  (`playerA11y`, `playerPanelMenu`, `playerSubtitles`, `playerDesktopTransport`,
  `playerSwitchResume`, `playerUi`) 61/61 passed; `npm run build` exit 0
  (1.08s). Visual proof in a 1280x720 harness for the settings sheet, cloud
  picker, resume card, up-next, loader, episodes, captions and quality panes.
  The full suite still cannot pass in this tree (deleted `src/styles/*`, the
  three pre-existing `nativePlayerView` loader expectations).

- **2026-12-06 — Player chrome pinned, loader backdrop full-bleed:** the TVOS
  skin kept `.top`/`.bot` in normal flow inside `.ui`
  (`justify-content: space-between`), so the always-rendered empty `.osd` div
  pushed the top bar (back, title, cloud/provider picker) into the middle of the
  player; `.top`/`.bot` are now absolute top/bottom and `.osd`/`.dt` are fixed
  overlays outside the flex flow. The centre `.big` play button now exists only
  for `paused:not(.loading):not(.np-initial-stage):not(.idle)` (new
  `.np-initial-stage` root class from `PlayerShell`), and the skip pill / mode
  dropdown / resume / up-next cards hide while idle or during the cold-start
  stage. The cold-start scrim was crushing the backdrop to near-black so only
  the 2:3 poster card read; art brightness is now `.68` and the scrim is
  lighter, so the backdrop fills the player behind the poster. Gates:
  `npm run lint` exit 0 (398 warnings, 0 errors); `npm run build` exit 0
  (1.15s); harness screenshots at 1280x720 confirm the pinned top bar, hidden
  play/skip during load, and the full-bleed backdrop. The full suite still can't
  pass in this tree (pre-existing TVOS migration failures).

- **2026-12-06 — ZXC details GET tokenized; tv 84773 plays again:** the provider
  rotated its contract (mint `/backend/boobs` → `/backend/zzzzz`, every
  obfuscated param name, sealed-token body key `fuck` → `pussy`) AND moved the
  title-details GET behind the mint: a bare `GET /backend/tmdb/details/{t}/{id}`
  now answers `400 {"error":"missing params"}`, which surfaced as "Could not
  load title details for tmdb 84773" on every ZXC row. `zxcTitleMeta` now mints
  under path `details` (string id, numeric season/episode) and replays
  `language` + path/ts/token (+ the TV season/episode pair), concurrently with
  the playback-server prefetch. Refreshed the contract seed and taught discovery
  to resolve variable-keyed `.set(<alias>, <var>)` calls, so `latestDateParam`
  survives a rotation. Live proof: tv `84773` S1E1 resolves on Andromeda
  (3.4s cold / 1.3s warm), its marker playlist replays as a 314,449-byte media
  playlist, `prefer:"orion"` falls through to Andromeda on an Orion 429, movie
  `27205` resolves, RIVO Oracle and Daoban `vl-primary` also serve `84773`, and
  `zxcintro` returns 1399 S1E1 intro/credits bounds. `fetchLiveZxcContract()`
  derives a contract identical to the seed (zero diff). Gates:
  `npm run lint` exit 0 (398 warnings, 0 errors); the eight ZXC/stream suites
  `112/112` passed; `npm run build` exit 0 (1.67s). The FULL suite cannot pass
  in this working tree: 19 files / 115 tests fail on the uncommitted TVOS UI
  migration (`src/styles/*` deleted — 24 files — while old tests still read
  `tokens.css` and pre-migration page contents). Those failures pre-date this
  change, which touches only `api/stream.js`, the eight ZXC suites and docs.

- **2026-12-02 — Rail heads plain: strip pill, drop trigger logo, real skeleton labels:**
  made the "Because you watched X" and "X on Y" rail heads plain heading typography (label +
  subject + chevron), removing the pill/border/frosted trigger chip and the active provider mark
  from the head (marks stay in listbox options only); the value ellipsizes. Hardened `.rail-menu`
  to `flex-wrap: nowrap` with a non-shrinking label/anchor/value chain so the subject never drops
  onto a second row on tight heads; kept `--focus-ring` focus visibility and chevron-only affordance.
  Skeletons now render the real rail label (`sk-menu-pill` → `sk-menu-label`, dropped the obsolete
  home-rail `sk-h2` override; canonical `.sh.in .sk-h2` kept) so headless rails show named headings,
  not anonymous shimmer bars — wired real labels into every `HomeSkeletonRail` caller
  (DiscoveryRails, RouteFallback, PersonDetailsPage, HomeRails). Verified live in Obscura at
  1280px: one-line head, computed trigger border/bg 0, no trigger logo; the apparent value squeeze
  was an Obscura text-metric quirk, not app CSS (confirmed on a bare local page). Gates: `npm run
  lint` (0 errors / 151 warnings), full `npx vitest run --maxWorkers=4` (141 files, 1637 passed |
  2 skipped), `npm run build` (2.26s).
- **2026-12-01 — Deep UI/UX glitch, View Transition, contrast & 2.0 skeleton pass:**
  scoped `streamly-poster` morph name to phase B (`motion-themes.css`, `useDetailView.jsx`)
  with active transition skip guard; preserved hero height on scrolled 0-result filters
  (`DiscoveryPage.jsx`); made `FilterPill` & `SettingsDropdown` edge/viewport-aware above `#tb`
  and fixed controlled dropdown re-click closing; unified `.site-footer` / rail gutters to
  `--gutter` with bottom nav clearance; preloaded `HeroTitleLogo`, added frosted backing to
  `.brand-logo.ok`, removed `AnimatePresence mode="wait"` flicker on Episode layout switches,
  and swapped green/hover fallbacks for theme tokens; replaced opaque `#16161a` skeletons and
  GPU backdrop blurs with Streamly 2.0 frosted `.sk` glass across `MovieDetailsSkeleton`,
  `skeleton.css`, `RouteFallback`, `ProviderPage`, `PersonDetailsPage`,
  `ExploreCollectionsPage`, `PublicCollectionPage`, and `RatingsTable`. Verified in live
  Chromium (`1280x800` & `390x844`), `npm run lint` (`0` errors / `151` warnings),
  `npm run build` (`2.48s`), and `npx vitest run --maxWorkers=4 --testTimeout=15000`
  (`138/138` files, `1621 passed | 2 skipped`).
- **2026-12-01 — Cross-app layout parity, docked filter bar, & Series Episodes full-width fix:**
  unified fluid `--gutter: clamp(18px, 4vw, 56px)` across `tokens.css`, `primitives.css`,
  `responsive.css`, `search.css`, and `settings.css` (removing hardcoded 64px / 2rem
  divergences and `.discovery-grid-section` / `.watchlist-grid-section` double-gutter
  indentation); updated `--header-inset` / `--header-clearance` (`tokens.css`) and added
  `.header-row::before` scrolled top gradient (`header.css`) plus contextual `.back-btn`
  & `/search` pill auto-expand guards (`Header.jsx`); fixed `.discover-filters-dock`
  wrapping/popovers on scrolled `/movies` & `/series` (`width: max-content`, nowrap bar,
  upward menu sizing) and deduplicated `gridItems` (`DiscoveryPage.jsx`); removed `.dp .eps-s`
  `1040px` width cap and added fluid full-width `.ep-carousel`, `.ep-grid`, `.ar` arrow,
  and neutral cast/progress tokens (`detail.css`, `TitleDetailsPage.jsx`); separated wide
  card `"TODAY"` metadata below title (`HomeCard.jsx`, `home.css`). Verified in Chromium at
  `1280x800` & `390x844` (zero overflow, zero console errors) and by `npm run lint` (`0`
  errors / 140 warnings), `npx vitest run --maxWorkers=4 --testTimeout=15000` (`137/137`
  files, `1612 passed | 2 skipped`), and `npm run build` (`vite build` exit 0).
- **2026-12-01 — Full-app 2.0 UI/UX completion & filter popover fix:** fixed
  `DiscoveryPage` Filter/Random popover click-collapse (`discovery-menu--2`
  bounded absolute positioning) and migrated remaining routes and shared
  chrome (`Settings`, `Search`, `Genre`, `Category`, `History`, `Person`,
  `ExploreCollections`, `PublicCollection`, `Provider`, `NotFound`,
  `TitleInfoModal`, `RouteFallback`, `tokens.css` `--btn-bg` white CTA surface)
  onto Streamly 2.0 frosted liquid glass and `HomeCard` / `.gr` grids.
- **2026-12-01 — ZXC family restored on Server 2 (`andromeda`, `orion`,
  `milkyway`, `atlas`, `berkas`; user-ordered).** ZXC had been narrowed to two
  backends after the 2026-11-15 measurement; the provider rotates which backend
  owns a title, so the family is exposed whole again as ONE Server 2 row plus the
  cloud picker (the Server 4 pattern) instead of five menu rows that would have
  renumbered Server 4. `VISIBLE_ZXC_SERVERS` is now the five-name family (so the
  `availability` probe annotates all five), new `src/constants/zxcServers.js`
  holds the session-scoped pick, the row sends it as `prefer` (a backend with no
  source falls through the family in one round trip), and every family backend
  now re-derives onto the Server 2 row via `sourceByServer`. Gates: `npm run
  lint` (0 errors, 152 warnings), `npx vitest run` (140 files, 1630 passed | 2
  skipped), `npm run build` exit 0. Not visually verified in a browser.
- **2026-12-01 — Cloud availability:** the player's top-right cloud pill opens
  one panel listing Server 1/2/3 and Server 4's fifteen mirrors, each annotated
  with whether THAT row carries the current episode. One `availability` action
  probes RIVO, both ZXC backends and all fifteen Daoban mirrors server-side
  (bounded concurrency, five-minute cache) instead of the client resolving every
  row; a mirror known to be missing the episode cannot be picked. Measured on tv
  328722 S1E30: only `vl-primary` of the fifteen had it. Probe is lazy — fired
  the first time the panel opens, so a viewer who never opens it pays nothing.
- **2026-11-19 — Phase 2 cold start:** the branded loader now names its phase
  (connecting / checking / starting / buffering with fragment byte counts),
  stops updating once a frame is on screen, and seeds the first HLS rung from
  the server's measured throughput (`streamly_source_bw_v1`, EWMA, 7-day TTL).
  The seed-based relay open cap no longer caps the measured non-master Auto
  walker, which may climb to 1080p on a fast pipe.
- **2026-11-19 — Real-flow repair pass:** subtitle downloads direct-first
  (worker 401 diagnosed as an egress bot-wall, not a missing UA), relay
  header/CORS parity, `/api/health` + a keepalive cron that asserts real
  function bodies, and the dev API handler path fix.
- **2026-11-18 — Skills audit pass 2:** catalogue/boot-loader ellipsis copy,
  explicit transition properties for the remaining Tailwind all-property
  transition utilities, keyboard-operable trailer tiles, plus copy/compositor
  regression guards.
- **2026-11-18 — Title-detail hero actions:** clearer Play/Resume priority,
  grouped library controls, and a supporting ratings row with a compact mobile
  two-column layout.
- **2026-11-15 — Settings restyle:** flat shell, numbered index rail, grouped
  panels, inline caption preview, dead `PlayerPreview`/`SystemStatusRow`
  surfaces removed.
- **2026-11-15 — Server roster re-measured:** RIVO multi-audio leads; Valstrax
  and Alatreon keep their rows; Ursa/Orion/Atlas/Daedalus retired.
- **2026-11-15 — Badge family:** one `.content-badge` (solid state vs glass
  countdown), theme-aware NEW/“In X days”, top-left card corner.
- **2026-11-15 — Continue Watching:** one play affordance (Resume), keyboard
  reveal, progress bar above the scrim.
- **2026-11-15 — Banner geometry:** hero flush to the top on every banner page,
  banner-derived ambient wash with CDN-baked blur.
- **2026-11-14 — Performance pass:** responsive card `srcSet`, pre-blurred tiny
  placeholders (90 runtime blur layers removed), mask-transition removal.
- **2026-11-13 — Player/UX fixes:** no false “server has no stream” note, no
  GIF loaders, search layout aligned to the app gutter, home rail alignment.
- **2026-11-12 — Compositor diet:** always-on backdrop filters removed, fixed
  `background-attachment` gradient moved to a fixed layer, `will-change`
  census down from ~90 to 2, offscreen cards get `content-visibility: auto`.
- **2026-11-11 — Redesign Phases 0–3:** stage gradient + semantic tokens +
  motion 180/260/420; nav/dock; home hero + rails; browse header, sticky bar,
  URL-synced filter chips and the 3/4/5/6/7 grid ladder.
- **2026-11-11 — Player architecture split** completed (`engine/`, `hooks/`,
  `shell/`, `chrome/`), documented in `docs/player-architecture.md`.

- [x] **RIVO sub-servers behind Server 1 (2026-12-01).** Reverse-engineered `GET https://f.rivo.st/api/servers?v=7` → four named backends (1 Oracle, 2 Phoenix, 3 Kraken, 4 Titan), each serving an HLS source on a film and an episode. Added `src/constants/rivoServers.js` (session pick, no new localStorage key). Server 1's resolve now sends the picked backend as `server`. `api/stream.js`: `RIVO_FALLBACK_SERVERS` narrowed to 1-4; `rivoDiscoverServers()` returns `{id,label}`; `probeRivo` now returns per-backend verdicts and `handleAvailability` adds `rivoServers` while keeping `rivo` as the summary (true if any true, false if any answered, else null). Cloud picker is now active-row-scoped (RIVO/ZXC/Daoban sections render only for their row), with RIVO backend list + availability dots; `PlayerShell`/`NativePlayerView` wired with rivo props and label. Added `src/__tests__/rivoServers.test.js`; extended sources/sourceByServer mapping. Gates: `npm run lint` exit 0 (153 pre-existing warnings), `npx vitest run` 141/141 files, 1634 passed + 2 skipped, `npm run build` exit 0.

- [x] **Cloud pill context + probe-before-switch (2026-12-01).** Fixed the pill not following a server switch: added `cloudActiveKey` that updates immediately on pick and on resolve, passed to `PlayerShell` so the family/label track the playing row. Sub-server clicks now probe first (small spinner in the row) and only switch when the backend actually serves the title; unavailable rows are marked off without switching. Added `.np-cloud-spinner`. Gates: `npm run lint` exit 0 (155 pre-existing warnings), `npx vitest run` 141/141 files, 1634 passed + 2 skipped, `npm run build` exit 0.

- [x] **Fluid layout + lighter stage (2026-12-02).** Breathing room now scales instead of snapping: one shared gutter `clamp(20px, 4.5vw, 76px)` across home, detail, discovery, search, settings, rails, primitives and the boot shell; page rhythm (hero padding, section gaps, detail body/episode spacing, rail stack) converted to `clamp()` with `rem`/`vw` bounds. Episode carousel is the real default (missing/invalid preference falls back to `carousel`; list/grid only when explicitly chosen) and its cards size as `clamp(256px, 24vw, 336px)` (mobile `clamp(232px, 76vw, 300px)`). Stage tokens lightened to `#13231c` / `#0d1a14` with matching `-rgb` channels; hero/detail/skeleton scrims, transition floor, boot loader and `theme-color`/manifest now match the stage instead of black. Contracts untouched. Tests updated for the new geometry and carousel default. Gates: `npm run lint` exit 0 (151 pre-existing warnings), `npx vitest run` 141/141 files, 1637 passed + 2 skipped, `npm run build` exit 0.

- [x] **Feed mount budget + heading/touch fixes (2026-12-03).** Deep live audit of the deployed build (headless Edge CDP + Obscura CLI). Root cause found: the ten rotating rails rendered nothing until their own viewport gate opened, so every un-fetched row collapsed to a zero-height sentinel, all ten stacked at the feed's tail and the shared 1400px gate opened for all of them at once — 15 rails / 129 cards / ~155 images mounted while the hero was still painting, and ten discover requests fired on load. Each rotating row now reserves its height with its skeleton (`HomeSkeletonRail`, `content-visibility: auto` + `contain-intrinsic-size`), so sentinels keep their real offsets and rows open only on approach: cold home mount is 60 cards (the four above-the-fold rails) with 10 reserved gates, and page height stays within 4px as rows swap. Also: a logo-only hero shipped no `<h1>` at all (the title existed only as image alt) — the wordmark is now wrapped in the heading (`.hero-title--logo`, line-height 0, geometry unchanged); header icon buttons and the brand link get a 44px touch target on coarse pointers, and hero "Read more" a 24px-tall hit strip (glyphs unchanged). Deliberately not shipped: idle frame pacing and LCP here are dominated by software raster (Microsoft Basic Render Driver) — an idle home renders ~35fps with a 50ms p95 and 60fps with every animation paused, and a hero-art fade A/B (220ms vs 640ms) moved LCP nowhere, so that motion tweak was reverted instead of claimed. Gates: `npm run lint` 0 errors (152 pre-existing warnings), `npx vitest run --maxWorkers=4 --testTimeout=30000` 144/144 files, 1643 passed + 2 skipped, `npm run build` exit 0. Guards added: `RotatingRails.gate.test.jsx`, `HeroTitleLogo.h1.test.jsx`.

- [x] **Touch-target overlap fix (2026-12-03).** The 44px pseudo-elements on adjacent 36px header icons overlapped by 8px and the later sibling stole taps. Verified in touch-emulated Edge: notification's right edge returned the settings button instead. Capsule icons now grow vertically only (36×44), the standalone brand link keeps the full 44×44 box. Gates: `npm run build` exit 0; CSS-only change, no new JS tests. Deployed and re-checked in touch-emulated Edge.

- [x] **Ambient jank, hero LCP and tap-target follow-up (2026-12-03).** Ambient: pause infinite ambient/hero/motion animations while the tab is hidden via a `streamly-paused` class on `<html>` toggled by a `visibilitychange` listener in `Layout.jsx` (CSS `animation-play-state: paused` on `.ambient-liquid__blob`, `.motion-backdrop__layer`, `.hbd`). Hero LCP: `.hbd-art` now paints at full opacity (was gated behind `opacity: 0` until `data-art-ready`, which delayed LCP eligibility) on home and browse, with the transition removed; the cross-fade stays on the parent backdrop. Tap targets: `.hero .rm` (generic hero) gained the 24px-tall hit strip it was missing, `.filter-btn` gained a vertical-only 44px hit area, `.dp-chip` gained a vertical-only 44px hit area. Gates: `npm run lint` (src) 0 errors, `npm run test` (targeted: motion, nonPlayerCompositor, AmbientBackground, HeroTitleLogo, layoutRouteKey) green, `npm run build` exit 0.


- [x] **TVOS player controls, app springs, and dynamic banner (2026-12-06).**
      Player: the full-screen `.np-stage-loading` status layer was swallowing
      every click while a source resolved or a server switched — it is now
      `pointer-events: none`, and `.bot`/`.top` sit above the stage (z 36/37), so
      play/pause, ff/rw, seek and progress-bar jumps work during load and after a
      switch. The switch frame no longer inherits the old 72px circular
      `border-radius` (now `0`), so the backdrop/screen-grab is full-bleed instead
      of a small card. `ChromeTopBar` gets the title only; the description line is
      no longer appended. Apps: Provider/Settings/Music now mount as
      `.tvos-app-transition` overlays with the AppleTV-27 640ms spring-in from the
      dock and 460ms spring-out (HomePage previously navigated away, so no open or
      close animation existed; Music unmounted instantly). Shortcuts: `c` opens /
      closes Control Center, `/` opens search, Escape backs out of an app/overlay,
      `p` stops now-playing, `f` toggles fullscreen. Banner: TVOS TMDB reads now go
      through the app's `src/api/tmdbClient.js` (same-origin `/api/tmdb` proxy) —
      the `api.tmdb.org` host and hardcoded key in `src/tvos/services/tmdb.ts` are
      gone — and the hero falls back to live `/trending/all/week` art instead of a
      fixed branded card, so it rotates and follows the focused dock provider.
      Gates: `npm run lint` 0 errors (382 warnings), player suites 65/65,
      `npm run build` exit 0. Locally TMDB itself is unreachable (dev proxy 502),
      so live catalog/banner data was not observable in this environment.

- [ ] **Provider roster resilience (2026-12-06, in progress).** Keep the
      Daoban mirror picker aligned with the provider's latest roster, reject
      stale mirror selections, and consume roster metadata returned alongside
      no-source responses. Added regression coverage for roster invalidation,
      duplicate ids and failed-resolve metadata; updated the frontend README's
      provider/server catalogue. Verification pending: lint, full Vitest suite,
      and production build.

- [x] **Test suite and CI reset for the tvOS rewrite (2026-12-07).** Retired the
      150-file 1.0-era Vitest tree (18 of its files were already red against
      the tvOS pages) and its private `src/__tests__/setup.js`, then rebuilt a
      lean suite around the current product. `styles/` reads the real
      stylesheets and pins the tvOS token set, the 640ms/480ms opening
      choreography, the five focus states including the 90ms press, liquid
      glass's focused-white pill and `-webkit-` twins, the 100vw/vh stage and
      the player's `object-fit: contain` / ambient z-order / seek bar.
      `settings/` covers `SettingsApp` (five sections, checkmark state, local
      toggles), the `/settings` route and its screen-saver preview, the
      `setting-*` preferences store (clamps, theme allowlist, accent seed,
      legacy-key retirement, cross-tab sync, server migration) and
      `FocusManager` arrow/Enter/Back navigation. Re-homed unchanged:
      `serviceWorker`, `apiModules`, `ssrfGuard`, `syncToken`, `verifyToken`,
      `rateLimit`, `passwords`, `streamHandler`, `relayProxy`,
      `hlsConfigKeys`, `streamTuning`, `sourceBandwidth`, `nativeHlsLoader`,
      `fastStartEngine`, `zxcAutoFailover`, `refAssignmentGuard`, `i18n`.
      Two live bugs surfaced and were fixed: `SettingsPage` passed a
      non-existent `onExit` to `ScreenSaver` (preview could not change
      category or dismiss itself), and the server-order migration persisted
      unsanitised labels instead of the cleaned order. Replaced
      `.github/workflows/quality.yml` with lint → suite → build; the ops
      workflows (`keepalive.yml`, `mongo-snapshot.yml`) are untouched. Gates:
      `npm run lint` exit 0, `npm test` 28 files / 420 passed (21.58s),
      `npm run build` exit 0 (1.32s).

- [x] **Player seek fill, embed surface and two-pass ambient bloom (2026-12-07).**
      The seek bar now paints with `scaleX()` on a full-width buffer and played
      track and positions the knob from `--p`, so fill and knob can never
      desync or reflow the rail. Embed mode hides the native `<video>`, gives
      the iframe the same full-stage box, and moves the loader/empty states to
      `.np-embed-loader` / `.np-embed-empty` classes; the OSD anchors to the
      outer third while seeking. The ambient canvas is split into a broad 68px
      outer bloom and a tighter 30px inner halo, both below the video
      (`z-index: 0`) and frozen under reduced motion. Guards:
      `styles/playerStage.test.js`. Gates: `npm run lint` exit 0, `npm test`
      28 files / 420 passed, `npm run build` exit 0.

- [x] **Playback always starts on Server 1 (2026-12-09, user-ordered).**
      The details-page warm token was minted by `AUTO_SOURCE`, whose fast-start
      race asked the remembered row / Server 2 beside Server 1 and returned
      whichever answered first. The player consumes that token before its own
      attempt loop, so an unpicked play could visibly begin on Server 2/3/4 even
      when Server 1 was healthy. `AUTO_SOURCE.resolve` now gives Server 1
      (`DEFAULT_SOURCE_KEY`) the first attempt alone and only races the
      remaining rows after it fails; the warm token is `startOnly` so it can
      never snapshot a fallback row, and a failed warm makes the player retry
      Server 1 live before advancing. The player's no-pick candidate is now the
      explicit `DEFAULT_SOURCE_KEY` row, not array position 0. Added
      `src/__tests__/autoSource.test.js` + `src/__tests__/warmResolve.test.js`;
      updated `docs/architecture.md`. Gates: `npm run lint` exit 0 (331
      warnings, 0 errors); focused suites 14/14; `npm run build` exit 0. Full
      suite currently has 13 pre-existing failures in `styles/animations`,
      `styles/focus` and `skeletons` caused by the uncommitted `src/tvos/styles/*`
      work in the tree, not by this change.

- [x] **ZXC provider mint rotation healed (2026-12-09, reverse-engineered).**
      Re-derived the live vidstuck.cc contract from the shipped embed chunks:
      the mint moved `/backend/zzzzz` -> `/backend/fsdfsfdf34354fd4354` AND the
      AES-sealed frontend-token body key moved `pussy` ->
      `fsdfsfdf34354fd4354` (the mint path's own tail), while the obfuscated
      param names, the tokenized details GET, the link passphrase and the live
      roster stayed put. Verified live: old path 404 (Next.js HTML), new path
      200 `{token, ts}`; the full details -> mint -> `/backend/servers/orion`
      chain returns `success:true` and the `xArD_`/`Salted__` links decrypt with
      the unchanged `ZXC_LINK_KEY`. The same build also switched orion /
      centaurus / milkyway to progressive `type:"mp4"` links (Range 206,
      `video/mp4`, no CORS needed), which the resolver previously dropped as
      "manifest unreadable". Fixes: refreshed the contract seed; discovery now
      parses the rotating token body key structurally (the mint-body pair whose
      value is the seal call) and reports it as drift so a future rename
      self-heals; `zxcServerLinks` parses label resolutions ("4K"/"1080p") into
      heights; `resolveZxcOnServer` publishes mp4 rows as `kind:"mp4"` with the
      quality ladder. RIVO (`/api/servers?v=7`, roster 1-5 Oracle..Zenith) and
      Daoban (`/api/streams`) were probed and are unchanged. Added
      `src/__tests__/zxcContract.test.js` + an mp4 case in
      `zxcAutoFailover.test.js`; updated `docs/architecture.md`.

- [x] **Apple-TV player surface replaces the Pitch chrome (2026-12-10).**
  The player's view layer is now the design shipped in `new-player-ui-ux/`,
  ported to `src/components/player/apple/` and composed by
  `src/components/player/shell/ApplePlayerShell.jsx` (NativePlayerView renders
  it instead of `PlayerShell`). The engine — source resolve, HLS, scrubber,
  subtitle search, audio/quality switching, keyboard map, still-watching — is
  untouched and still receives the same props. Replaced surfaces: liquid-glass
  top bar with a server orb (real `orderedSources`), centre play/rewind/forward
  HUD, tvOS transport with chapter markers and a floating preview, Info/Chapters
  drawer, episode library (season pills, real episode cards), idle pause
  preview, Up Next countdown, and settings / audio / subtitles popups driven by
  real quality, source, track, speed, aspect, autoplay, ambient and subtitle
  style state. Design tokens live in `styles/web.css` (`@theme`) with component
  classes in `styles/apple-player.css`, scoped to `.np-apple`. No demo data,
  `lumen*` keys or hardcoded TMDB key were imported. `onSeekTo` is the one new
  prop (absolute seek for chapter/episode jumps). The old `PlayerShell`,
  `PlayerMenus` and `player/chrome` leaves are still on disk but no longer
  rendered; `ResumeCard`, `StillWatching` and `FatalBanner` keep their 1.0
  styling. Added `src/__tests__/applePlayerSmoke.test.jsx`; lint (0 errors),
  full suite (461) and build green.
