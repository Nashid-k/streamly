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

## Current state (2026-12-10)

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
- **Server roster (`src/constants/sources.js`):** Server 1 (RIVO, backends in
  TopBar Cloud menu), Server 2 (ZXC), Server 3 (ZXC Orion), Server 4 (Daoban).

## Open work queue (top-down)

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
