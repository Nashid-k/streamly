# Streamly — Task list

> **Agent protocol:** work this list **top-down, in order**. Check a box only
> when its work is done *and verified* (`npm run lint`, `npm run test`,
> `npm run build`, and record gate numbers).
>
> **Desktop-only repository.** No Flutter/mobile target — see `AGENTS.md`.
> Responsive *web* layout stays in scope.
>
> **Archived history:** earlier pre-tvOS 1.0/player logs live in git history
> (`git log -- docs/task.md`).

## Current state (2027-01-02)

- **UI Surface:** tvOS 27 Glass shell under `src/tvos/` (`HomeScreen`,
  `MoreInfoPage`, `ProviderApp`, `MusicApp`, `SearchInterface`, `SettingsApp`,
  `ControlCenter`, `MediaPlayer`, `ScreenSaver`, `FocusManager`) paired with
  dedicated routes under `src/pages/` and `src/app/`.
- **Routing:** single canonical registry in `src/constants/routes.js` (`ROUTES` +
  semantic path builders) with `/title/:id/:slug?` for details, `/watch/:id/:slug?`
  for playback, `/discover`, `/movies`, `/series`, `/music`, `/providers/:providerId`,
  `/collections`, and legacy redirect aliases (`/mylist`, `/up-next`, `/shows`,
  `/continue-watching`, `/explore/collections`, `/provider/:id`, `/movie/:id`,
  `/tv/:id`, `/preferences`).
- **Player:** native HLS pipeline (`NativePlayerView.jsx`, `player/engine/`,
  `player/hooks/`) + Liquid Glass Apple-TV chrome (`ApplePlayerShell.jsx` +
  `src/components/player/apple/*` + `src/styles/apple-player.css`).
- **Server roster (`src/constants/sources.js`):** Server 1 (WolfTV — one row
  over the VidBolt embed `wolftv.st` uses, multi-audio main HLS master plus
  optional 4K master through the Source Stream picker; no cloud picker;
  default no-pick start), Server 2 (RIVO, four backends in TopBar Cloud menu,
  availability probe), and Server 3 (Koddo — one row over the vidnest
  `primesrc`/`primesrc-prem` backends tried inside one request; no cloud
  picker). ZXC/VIDSTUCK and Daoban rows, sub-servers, resolvers and relay were
  removed 2027-01-01.
- **Quality & subtitles:** bandwidth-aware ABR seed (2–120 Mbps),
  `pickVariantForBandwidth` opens/upgrades up to 4K, `capLevelToPlayerSize:
  false`, `abrBandWidthUpFactor: 0.85`, realtime `nextLevel` switches; subtitle
  S/M/L/XL remapped so the former XL renders as M.

## Open work queue (top-down)

- [x] **Media relay header fix + quality rung selection (2027-01-02).**
      `server/net.js` now exports `MEDIA_RELAY_EXTRA_HEADERS` (media-shaped
      fetch metadata: `sec-fetch-dest: empty`, `sec-fetch-mode: cors`,
      `sec-fetch-site: cross-site`, no `sec-ch-ua*`/navigation
      `sec-fetch-user`) and `api/stream.js` applies them in the `playlist`
      and `segment` relay actions. Previously the relay reused
      `baseHeaders()`, whose document-navigation fingerprint made
      VidBolt's CDN (`api.vidbolt.cymru` / `img.vidbolt.cymru`) answer 404
      for every WolfTV master, variant and audio playlist/segment, which
      broke playback, the in-manifest Audio menu and any quality switching
      on the master. Regression test in
      `src/__tests__/streamHandler.test.js` asserts the relayed upstream
      fetch carries the media metadata. `ApplePlayerShell` quality rows now
      key their selected row off `manualHeight ?? currentHeight` (a manual
      pick is the optimistic highlight), and the manual quality summary
      (`qualityLabel`) reads the picked rung over a stale `currentHeight`.
      Tests in `src/__tests__/applePlayerSmoke.test.jsx` (rung click wires
      `pickQuality(uri, height)`; clicked row selected while
      `manualHeight=528`/`currentHeight=400`).

- [x] **WolfTV promoted to Server 1; RIVO → Server 2, Koddo → Server 3 (2027-01-02).**
      Reordered `PLAYER_SOURCES` in `src/constants/sources.js` to WolfTV
      (`wolftv-1`, "Server 1"), RIVO (`rivo-1`, "Server 2"), Koddo
      (`koddo-1`, "Server 3"), and moved `DEFAULT_SOURCE_KEY` to `wolftv-1`
      so no-pick playback and the `startOnly` warm prefetch open on WolfTV
      before falling back to RIVO then Koddo. Generalized
      `NativePlayerView.preferredAutoSource`: it starts the catalogue default
      row through that row's own resolver and keeps `AUTO_SOURCE` identity
      (so the details-page warm token stays consumable) when the saved
      fallback order starts with RIVO; otherwise it races the ordered
      non-default rows. Updated the TopBar Cloud backend picker to label
      RIVO's backends with its live row label ("Server 2 · Backends") instead
      of hardcoded "Server 1", plus `en.js` live note (Server 1 & 2
      multi-audio, Server 3 original mix) and comments/docs. Tests:
      `autoSource.test.js` (roster map, WolfTV default start, RIVO then Koddo
      failover, start-only warm), `warmResolve.test.js` (WolfTV warm),
      `applePlayerSmoke.test.jsx` (three-row fixture, "Server 2 · Backends"),
      `preferences.test.jsx` comment. Gates: `npm run lint` 0 errors (129
      warnings), `npm run test` 38/38 files / 564 passed, `npm run build`
      exit 0 (4.92s).

- [x] **WolfTV (Server 3): `resolveWolfTV` action + `wolftv-1` row over the VidBolt embed (2027-01-02).**
      WolfTV's play page embeds VidBolt as its sole playback server
      (`https://vidbolt.st/{movie|tv}/…?theme=E2B65C&autoPlay=true`).
      `api/stream.js` (`handleResolveWolfTV`) fetches that embed with iframe
      navigation headers and `https://wolftv.st/` referer, extracts the
      short-lived `window.__vbTok`, calls VidBolt `/api/resolve` with the token,
      `https://vidbolt.st/` referer/origin and browser fetch metadata, and
      retries the live `https://vidbolt.xyz` API mirror if the primary fails.
      Parses the inline multi-audio main master (or fetches the separate 4K
      master when `sourceHeight >= 2000`), issues `vidbolt.cymru` hosts, and
      returns `{ source, variants, audioTracks: [], subtitles: [],
      sourceVariants, server: "wolftv", provider: "WolfTV", backend }` with
      `sourceVariants` listing the main provider rung ("Multi-audio") and
      `2160p` ("Muxed audio") whenever a 4K source exists. Client:
      `streamResolve.resolveWolfTV` (own 60s cache keyed with `sourceHeight`,
      `hasFreshResolve` support) + `wolftv-1` / "Server 3" row
      (`Tag: Up to 4K · Multi-audio`) in `src/constants/sources.js`; AUTO
      fallback now races Koddo and WolfTV after Server 1 fails, and a saved
      order that puts WolfTV ahead of Koddo races every ordered non-default
      row in `NativePlayerView.preferredAutoSource`. Added
      `vidbolt.cymru` to `REFERER_GATED_HOST_SUFFIXES` in
      `nativeHlsLoader.js` (stream hosts require `Referer: https://vidbolt.st/`,
      otherwise 404); fixed Source Stream "Auto" highlight for `sourceHeight=0`
      in `PlayerPopups.jsx`; updated `en.js` server live note. Tests added to
      `streamHandler.test.js` (bad id 400, embed/API headers, inline master,
      4K selection, TV path, `.xyz` mirror fallback, failure/no-source paths,
      host issuance + playlist/segment relay), `nativeHlsLoader.test.js` and
      `preferences.test.jsx` (legacy `"Server 3 (HD)"` now maps to live Server
      3), plus `autoSource.test.js` (Server 3 fallback after Server 1 and 2
      fail). Live verification
      movie 911430 (auto main + 4K) and TV 1399 S1E1: resolve ~0.8–1.6s,
      backend `orion`, main/4K masters parsed and hosts issued. Gates:
      `npm run lint` 0 errors (129 warnings), `npm run test` 38/38 files /
      563 passed, `npm run build` exit 0 (1.87s).

- [x] **Two-server roster, subtitle size remap & bandwidth-first quality engine (2027-01-01).**
      Removed ZXC/VIDSTUCK (old Server 2/3) and Daoban (old Server 4) everywhere:
      `src/constants/sources.js` now has exactly Server 1 RIVO (`rivo-1`) and
      Server 2 Koddo (`koddo-1`); deleted `zxcServers.js`, `daobanServers.js`,
      `skipProviderSource.js`, `server/dashToHls.js`, `relays/apps-script/zxc-relay.gs`,
      ZXC/Daoban tests, and their resolvers/actions from `api/stream.js`,
      `streamResolve.js`, `NativePlayerView.jsx`, `nativeHlsLoader.js`,
      `fastStartEngine.js`, `relayProxy.js`, `AtlanticEmbedPlayer.jsx`,
      `GlobalShortcuts.jsx`, docs/config/env/CSP. RIVO's own backend picker
      (`rivoServers.js`) and availability probe remain (session-only);
      `availability` returns `{ ok, title, rivo, rivoServers, checkedAt }`.
      Tests pin the retired-action fence for `resolvezxc`, `zxcintro`,
      `resolvedaoban` and `capabilities`. Subtitle CSS remapped in
      `src/styles/apple-player.css`: old XL declaration now lives on M
      (`clamp(24px, 2.2vw, 30px)`, 1.28, 600); S/L/XL rescaled around it
      (`19–24px`, `30–38px`, `36–46px`), `SubtitleBanner.jsx` emits per-size
      `ap-subtitle-pill--<size>` and pills widen for M/L/XL. Quality engine:
      `MAX_SEED_BITS` 40→120 Mbps, added `VARIANT_FALLBACK_BITS`,
      `variantBitrateBits`, `pickVariantForBandwidth` in `streamTuning.js`;
      `useSourceResolve.js` removes the ≤1080p open cap and relay ≤720p cap,
      uses `pickVariantForBandwidth` (headroom 1.1) for startup, `AUTO_UPGRADE_HEADROOM`
      2.2→1.5 with no 1080p ceiling for non-master Auto, sets
      `capLevelToPlayerSize: false` and `abrBandWidthUpFactor: 0.85`, remembers
      successful auto upgrades; `useQualitySwitch.js` uses `hls.nextLevel` for
      realtime master rung/Auto switches; low-buffer step-down stays Auto.
      Added `streamTuning.test.js` picker cases and updated stream/prefs/smoke
      tests. Docs updated (`README.md`, `docs/prd.md`, `docs/architecture.md`).
      Gates: `npm run lint` 0 errors (129 warnings), `npm run test` 38/38 files
      / 554 passed, `npm run build` exit 0 (2.35s). Live upstream note:
      vidnest still 502s Aakasamlo Oka Tara (`1322273`); Harry Potter (`224377`)
      exposes one audio rendition.

- [x] **Search page complete UI/UX redesign (2027-01-01).**
      Replaced the flat inline-styled Search modal and its `!important` rules
      in `src/tvos/styles/global.css` with a dedicated Liquid Glass stylesheet
      (`src/tvos/styles/search.css`), rebuilt `SearchInterface.tsx` with a
      dynamic ambient backdrop derived from the lead title, a unified sticky
      glass command header (`/` shortcut focus, Escape-clears-before-close,
      inline spinner, category result-count badges, and Relevance / Top Rated /
      Newest sort controls using `rankSearchResults`), a cinematic non-duplicate
      Top Result hero card with `Play Now` + `More Info`, unobstructed `2:3`
      poster cards with metadata cleanly below the artwork (plus rank badges,
      rating pills, hover play orbs, and missing-poster fallbacks), a People
      (actors & directors) section powered by a new `searchTmdbPeople` helper
      that reuses the cached `/search/multi` response with zero extra network
      requests, square `1:1` Apple Music cards, branded `5:3` streaming app
      cards, empty-query discovery (Recent Searches backed by existing
      `aios_search_history` via `useAppAuth()`, deduplicated Try Searching
      chips, Browse by Genre cards linking to `/genre/:slug`, and ranked
      Trending Now), and upgraded empty/error recovery cards. Updated
      `SearchPage.jsx`, `RouteFallback.jsx`, and `skeletons.css` to match.
      Added `src/__tests__/searchInterface.test.jsx` (5 tests) and updated the
      `skeletons.test.jsx` mock for `searchTmdbPeople`.
      Gates: `npm run lint` 0 errors (129 warnings), targeted Vitest suite
      4/4 files / 75 passed (`searchInterface`, `skeletons`, `routeFallback`,
      `routing`), full suite prior to deduplicating `Severance` chip 37/38
      files / 548 passed (1 fixed), `npm run build` exit 0 (975ms).

- [x] **Koddo (Server 5): `resolveKoddo` action + `koddo-1` row over the vidnest embed (2027-01-01).**
      Koddo's native player is Turnstile-gated (`/api/player-gate/verify`), so
      the server-side source is the external embed Koddo's own client builds
      from a TMDB id: the vidnest embed API (`https://promox.vidnest.fun`),
      which answers plain HTTPS JSON, AES-256-GCM-seals the payload
      (`{v:2,n,d}`, key = SHA-256(`${n}|K3p8vQ2mX9rL5wZ0fN7bG1sH4tJ6dC9_y8S3wM1nQ5pL2`)`),
      and returns a Cloudflare Worker HLS master (`*.workers.dev/hls/<token>/…`,
      relay-only under the `nativeHlsLoader` fence). `api/stream.js`
      (`handleResolveKoddo`) tries `primesrc` then `primesrc-prem`,
      verifies each master is a real `#EXTM3U`, issues the master/variant/
      subtitle hosts, extracts any `#EXT-X-MEDIA:TYPE=AUDIO` rendition
      (verified as a real playlist, surfaced as an audioTrack), and returns
      the standard `{source, variants, audioTracks, subtitles}` envelope
      with `server:"koddo"`, `provider:"Koddo"` and the
      serving `backend`. Client: `streamResolve.resolveKoddo` (own cache key
      space) + a `koddo-1` / "Server 5" row in `src/constants/sources.js`
      (no sub-server picker: the two vidnest backends are tried inside one
      request). Tests added to `src/__tests__/streamHandler.test.js` (malformed
      id 400, nonce+decrypt round trip, movie/TV path+season/episode,
      primesrc→primesrc-prem fallback, dead-master fallthrough, no-source,
      tampered ciphertext, host issuance + playlist/segment relay). Live
      verification (movie 27205, tv 1399 S1E1): resolve ~0.6s per title,
      master 200, variant (fMP4, `#EXT-X-MAP` init + 741/309 segments)
      playlist 200, segment relay 200 with real ISO-BMFF bytes. Known
      upstream flakiness (provider-side, not wiring): the init segment is
      intermittently `403 upstream_segment` from the vidnest worker proxy,
      and rapid bursts hit the worker `429 rate_limited`; the wiring itself
      (hosts issued, referer `https://vidnest.fun/`, relay path) is verified.
      Gates: `npm run lint` 0 errors (128 warnings), `npm run test`
      39/39 files / 566 passed, `npm run build` exit 0.

- [x] **Whole-project cleanup audit: dead code, unused dep, Inter fonts & fallback chrome (2026-12-28).**
      Ran a full multiline reachability audit from `src/main.jsx`, `api/*.js`,
      `scripts/*`, and `vite.config.js` (confirming 0 orphaned source files
      across `src/` and `server/`, only ambient `src/vite-env.d.ts`). Audited
      `package.json` deps, `public/` assets, raw `console.*` (0 violations),
      bare catches (all 95 documented best-effort storage/DOM/teardown guards),
      and all `oxlint` diagnostics. Removed unused dependency
      `@tanstack/query-sync-storage-persister` (`src/queryCachePersister.js` is
      self-contained). Restored the 7 verbatim self-hosted Inter `@font-face`
      declarations from `e8c5921e~1:src/styles/tokens.css` into
      `src/styles/web.css` so `index.html`'s preload and the 232 KB
      `public/fonts/inter-var-*.woff2` assets are actually used. Added missing
      styles and wired props for `StreamlyLoader` (`--loader-size`),
      `RatingsCluster` (explicit `height` on IMDb/RT SVGs), `Button` (`style`),
      `MovieCardSkeleton` (`style` / `posterStyle`), and `AtlanticEmbedPlayer`
      (full embed shell, loader, timeout state, and fade/idle top bar).
      Eliminated every `eslint(no-unused-vars)` warning (35 → 0) across
      `CategoryPage`, `GenrePage`, `DiscoveryPage`, `HomeCard`, `HomeRail`,
      `HomeSkeletonRail`, `Button`, `StreamlyLoader`, `RatingsCluster`,
      `MovieCardSkeleton`, `AtlanticEmbedPlayer`, `TopBar`, `ApplePlayerShell`,
      `NativePlayerView`, and `src/__tests__/nativeHlsLoader.test.js`.
      Gates: `npm run lint` 0 errors (128 warnings, down from 163),
      `npm run test` 39/39 files / 557 passed, `npm run build` exit 0 (2.67s).

- [x] **Shared glass UI surfaces, overlay/modal restoration & shell polish (2026-12-28).**
      Restored styling and clean markup for 16 previously unstyled shared
      surfaces across `src/styles/web.css` (Liquid Glass materials, specular
      rims, `-webkit-backdrop-filter` twins, `:focus-visible`, and
      `prefers-reduced-motion` collapse): `.toast-container`/`.toast-item`,
      `.modal-overlay`/`.confirm-dialog-panel`, `.shortcuts-panel`/`.kbd-chip`,
      `.auth-dialog*`, `.glass-popover`/`.head-menu*`, `.notif-*`, `.chip*`,
      `.title-info-*` quick-info modal (desktop centered card + ≤640px bottom
      sheet), `#tb`/`#pill` sliding bottom pill nav, `.skip-link`,
      `.offline-banner`, `.brand-wordmark`/`.logo-legible`/`.footer-brand`,
      `.browse-pill--accent`, `.browse-search:focus-within`, and
      `html.streamly-paused` animation pausing. Fixed swapped left/right
      safe-area padding on `.header-row`, double-escaped `sm\\:grid-cols-2` in
      `src/tvos/styles/global.css` (eliminating the lightningcss build warning),
      and `.app-container` scroll listeners in `Header`, `MobileBottomNav`, and
      `BackToTop`. Removed stripped `layout` props on raw `<div>`s, unused
      `new MotionLeaf()` calls, low-contrast `#52525b` icons (`EmptyState`,
      `HistoryPage`, `NotFoundPage`), and blank JSX gaps across shared
      components (`Toast`, `ConfirmDialog`, `GlobalShortcuts`, `SignInDialog`,
      `Popover`, `NotificationCenter`, `AccountMenu`, `MotionLeaf`, `Chip`,
      `PillAction`, `TitleInfoModal`, `ServerOrderList`, `SettingsDropdown`,
      `FatalBanner`, `VerifyEmailPage`, `HistoryPage`, `NotFoundPage`).
      Note: `streamly_2.0.html` is not present in this checkout, so work built
      on the live tvOS 27 Glass shell and existing `src/__tests__/styles/*`
      contracts without modifying `api/stream.js`.
      Gates: `npm run lint` 0 errors (163 warnings, down from 207),
      `npm run test` 39/39 files / 557 passed, `npm run build` exit 0 (2.60s,
      0 lightningcss warnings).

- [x] **Player: real episode list, drawer subtitle lift, volume boost (2026-12-10).**
      The Episodes tab only ever had data after an in-player season switch, so a
      normal watch link still showed Cold Open / Opening Credits chapter cues;
      `TitleDetailsPage` now loads the open season's episodes when playback
      starts and the drawer renders them as a horizontal snap rail (unaired
      episodes disabled). Subtitles lift above an open Info/Episodes drawer via
      the layer's `data-raised` state and settle back when it closes. The
      separate Episodes orb next to the volume control is removed — the tab is
      the single entry point. Volume gained a persisted 1× / 1.5× / 2× boost
      (Web Audio `MediaElementSource` + `GainNode`, lazily attached, resets to 1×
      if the graph is refused) exposed in the volume popover, Settings →
      Playback and the volume HUD.
      Gates: `npm run lint` 0 errors (224 warnings on 281 files),
      `npm run test` 38/38 files / 545 passed, `npm run build` exit 0.

- [x] **Player: subtitle placement/customisation, no skip nudge, Episodes tab, credit ticks (2026-12-10).**
      The subtitle line was the first flex child of the bottom stack, so it sat
      above the title/scrubber; it is now an absolutely anchored
      `.ap-subtitle-layer` (base `clamp(184px,24vh,232px)`, idle
      `clamp(48px,9vh,90px)`) with a persisted Low/Mid/High position control
      (`streamly-native-sub-pos`, wired through `useSubtitles`, the Subtitles
      popup and Player Appearance) alongside the existing size/colour/background
      options. Rewind/forward no longer translate the video stage — the ambient
      light wave and centre orbs carry the feedback. For series the second drawer
      tab is now **Episodes** and lists the season's episodes (selecting one
      switches playback) instead of chapter cues; the scrubber keeps its tick
      marks, and opening/closing-credits cuts render as brighter accent lines.
      Smoke test updated for the series tab.
      Gates: `npm run lint` 0 errors (225 warnings on 281 files),
      `npm run test` 38/38 files / 545 passed, `npm run build` exit 0.

- [x] **Navigation bug sweep: login link, watchlist Back, dangling collection URL (2026-12-10).**
      The account menu's "Log In" item navigated to `/settings` (opening the
      Screen Saver tab) instead of the sign-in modal — it now calls `openSignIn`,
      the profile row deep-links to `/settings?tab=account`, and the Settings item
      uses `ROUTES.SETTINGS` instead of a literal path. `WatchlistPage`'s Back pill
      always jumped Home; it now honours history the way every other tvOS page
      does. `/public-collection/:publicId` was promised by `isCollectionsRoute`,
      the route fallback and the warm-up map but had no route, so shared links
      404'd; it now redirects to `/collections/:publicId`.
      Gates: `npm run lint` 0 errors (225 warnings on 281 files),
      `npm run test` 38/38 files / 545 passed, `npm run build` exit 0.

- [x] **Home dock/grid opens real routes; unknown provider slugs 404 (2026-12-10).**
      `HomePage` used to mount `ProviderApp`, `MusicApp` and `SettingsApp` as
      in-page state, so clicking Netflix/Music/Settings changed the screen while
      the address bar stayed on `/` — refreshing or sharing that screen landed on
      Home. Those tiles now navigate to `/providers/:providerId`, `/music` and
      `/settings`, and the duplicated inline overlay (plus its dead state,
      timers and back/play-pause branches) is gone. `ProviderPage` now renders the
      404 for an explicit unknown slug instead of silently showing Apple TV+'s
      catalogue; `/providers` without a slug still leads the hub. Added routing
      tests for the three tiles and the unknown-provider case.
      Gates: `npm run lint` 0 errors (225 warnings on 281 files),
      `npm run test` 38/38 files / 544 passed, `npm run build` exit 0.

- [x] **Route-level Suspense fallbacks shaped like every live page (2026-12-10).**
      Rewrote `src/components/RouteFallback.jsx` so every lazy route paints its
      own current surface instead of the retired 2.0 web shells: Home (top-right
      glass controls + Top Shelf + dock/icon grid + rails), Provider/Discover/
      Movies/Series (sticky glass toolbar, 460px hero, two 12-card headed grids
      on the narrower card track), Search, Music (sidebar + search + horizontal
      audio-engine card), Settings, Watchlist, History, Collections, Public
      Collection (folder tile + title/subtitle), Category, Genre (header fitter
      chips + three 8-card discovery rails), Person (`PersonSkeleton`) and 404.
      Added `src/__tests__/skeletons/routeFallback.test.jsx` (shape + selector
      contract for every route and legacy alias), `cardAspect` support in
      `TvSkeletonPosterGrid`, the `--tvos-icon-aspect: 5 / 3` token (fixes the
      undefined-token assertion), the 5/3 `.tvos-skel-app-tile` ratio, and the
      scoped `.sk`/`.gr`/rail compatibility rules the surviving content pages
      need. Back-navigation now keys off `location.key` on every tvOS page and
      provider tabs are URL-backed (`/discover` `/movies` `/series`).
      Gates: `npm run lint` 0 errors (226 warnings on 281 files),
      `npm run test` 38/38 files / 540 passed, `npm run build` exit 0.

- [x] **Master legacy cleanup across code, docs, tests, and packages (2026-12-10).**
      Removed 72 unreachable legacy 1.0/v4 source files and 4 dead folders
      (`src/components/detail/`, `src/components/overlays/`, `src/components/rails/`,
      and unused legacy components/chrome/utils/hooks/constants), decoupled
      `FatalBanner` and `ResumeCard` from the retired chrome barrel/SVG sprite,
      removed obsolete `docs/player-architecture.md`, `docs/superpowers/`, and root
      debug PNG `player-video-quality-is-like-minecraft-pixels.png`, uninstalled
      unused `falling-leaves` & `falling-snow` packages, compacted `docs/task.md`,
      and updated `README.md`, `docs/prd.md`, `docs/architecture.md`, and
      `docs/vibecoder.md`.
      Gates: `rtk bypass npm run lint` 0 errors (231 warnings on 279 files),
      `rtk bypass npx vitest run --maxWorkers=4 --testTimeout=15000` 37/37 files / 494 passed,
      `npm run build` exit 0.

- [x] **App-wide routing consolidation, semantic URLs, and navigation/page bug fixes (2026-12-10).**
      Created `src/constants/routes.js`, separated `/title/:id/:slug?` vs
      `/watch/:id/:slug?`, added `/discover`, `/music` (`MusicPage.jsx`),
      slugged `/providers/:providerId`, `/collections`, legacy param/plural
      redirects, `ScreenSaver` `onDismiss` fix in `HomePage`, `DiscoveryPage`
      `mode` tab wiring, `?q=` / `?tab=` URL sync in Search/Settings, container
      scroll fixes for category/genre/web-shell routes, and `routing.test.jsx`
      (14 tests).
      Gates: `rtk bypass npm run lint` 0 errors, `rtk bypass npx vitest run`
      37/37 files / 494 passed, `npm run build` exit 0.

- [x] **Player fluid mechanics / motion audit & Person Details credits + scrolling fix (2026-12-10).**
      Fixed Framer Motion horizontal centering on `.ap-volume-hud-anchor`,
      `.ap-scrubber-preview`, and `.ap-volume-popover`; added `.ap-video-stage`
      for skip nudges + PausePreview zoom; added `hoveringControls`, center
      double-click fullscreen guard, `PopupShell` `layout="size"`, active popup
      option scroll-into-view, and static `.ap-library-backdrop` blur; fixed
      `getPersonDetails` cast+crew combination & popularity sorting + `.pp-root`
      `100dvh` scrolling in `person.css` and `PersonDetailsPage.jsx`.

- [x] **Apple-TV player interaction, contrast, Cloud/Source, Info, Chapters & XL subtitles (2026-12-10).**
      Fixed button/row hover & active contrast, PausePreview Space/play
      dismissal, Server 1 Cloud menu scope, Settings → Source stacked layout,
      movie Info metadata & Chapters gating, and XL (`SIZE_TO_NAME`) subtitle size.

- [x] **tvOS UI consolidation, Settings migration & 2.0 shell repair (2026-12-09).**
      Consolidated tvOS screens (`HomePage`, `DiscoveryPage`, `ProviderPage`,
      `TitleDetailsPage`, `PersonDetailsPage`, `SearchPage`, `SettingsPage`,
      `WatchlistPage`) onto `src/tvos/` + `src/styles/apple-player.css`.
