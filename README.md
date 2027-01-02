<div align="center">

# 🎨 Streamly — Frontend

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![TanStack Query](https://img.shields.io/badge/TanStack_Query-v5-FF4154?logo=reactquery&logoColor=white)](https://tanstack.com/query)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-13-0055FF?logo=framer&logoColor=white)](https://www.framer.com/motion)
[![TMDB](https://img.shields.io/badge/Data-TMDB-01B4E4?logo=themoviedatabase&logoColor=white)](https://www.themoviedb.org)
[![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000?logo=vercel)](https://vercel.com)

**React 19 SPA — TMDB streaming UI with a thin same-origin backend**
(same-origin `/api/*` Vercel functions, local-first state, email accounts
with optional cloud sync)

</div>

---

## 📋 Table of Contents

- [Setup](#-setup)
- [Environment Variables](#-environment-variables)
- [How Data Flows](#-how-data-flows)
- [Project Structure](#-project-structure)
- [Pages & Routes](#-pages--routes)
- [Components](#-components)
- [Hooks & Context](#-hooks--context)
- [Keyboard Shortcuts](#-keyboard-shortcuts)
- [Deployment](#-deployment)

---

## ⚡ Setup

```bash
# Install dependencies
npm install

# Copy env template and fill in your values
cp .env.example .env

# Start dev server → http://localhost:5173
npm run dev

# Build for production
npm run build

# Preview production build locally
npm run preview

# Lint
npm run lint

# Tests
npm run test
```

---

## 🔑 Environment Variables

```bash
# ─── TMDB API (required) ────────────────────────────────────────────────
# Get from: https://www.themoviedb.org/settings/api
VITE_TMDB_API_KEY=your_tmdb_api_key_here

# ─── OMDb API (optional) ────────────────────────────────────────────────
# Extra IMDb/RT ratings over TMDB. If unset, app degrades to TMDB ratings.
VITE_OMDB_API_KEY=your_omdb_api_key_here

# ─── MongoDB (required for accounts — users + userData) ──────────────────
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster0.xxxxx.mongodb.net/streamly?retryWrites=true&w=majority

# ─── Email sign-in / sign-up (required for cloud sync) ───────────────────
# Gmail: an App Password (not your account password), 16 chars, no spaces.
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your_app_password_here
# Where the emailed /verify-email link points. Must be the deployed origin.
SITE_URL=https://your-project.vercel.app

# ─── Token signing (required; generate with `openssl rand -hex 32`) ───────
# Signs 24h verification links and 30-day sync tokens. Keep VERIFY_SECRET
# stable or every outstanding verification link dies.
VERIFY_SECRET=replace_with_64_random_hex_chars
SYNC_SECRET=replace_with_64_random_hex_chars

# ─── App / URLs ──────────────────────────────────────────────────────────
# Canonical site origin used for SEO/OpenGraph links
VITE_SITE_URL=https://your-project.vercel.app
```

> ℹ️ **Catalog = TMDB; personal state = this device, unless you create an
> account.** All catalog data comes straight from the TMDB REST API; all
> personal state (My List, Continue Watching, search history, Settings) lives
> in `localStorage` on the viewer's device. An email account additionally
> syncs that state to the app's MongoDB backend (`api/sync.js`), powers the
> public-collections Explore page, and enables cloud-data deletion in
> Settings → Account.
>
> **Anonymous visitors are local-only by design** — they never call the sync
> backend. They can browse, search and watch (playback progress is saved on
> the device and never uploaded), but saving to My List, creating collections,
> editing history and marking things as watched all require an account, and
> the shared sign-in dialog opens when one of those is attempted. Signing up
> **starts clean**: the local library is discarded rather than uploaded under
> the new account.
>
> ⚠️ The API key is never hard-coded in the bundle. Deploys set
> `VITE_TMDB_API_KEY`; the same-origin `/api/tmdb` proxy injects its own
> server-side key (`api/tmdb.js`, Vercel env `TMDB_API_KEY`/`VITE_TMDB_API_KEY`).
> Cloud features require `MONGODB_URI`, `SMTP_*`, `SITE_URL` and
> `VERIFY_SECRET`/`SYNC_SECRET` in the deployment env.

---

## 🌐 How Data Flows

1. **Same-origin first:** the app calls `/api/tmdb/...`. In production that is
   the Vercel serverless function in `api/tmdb.js`; in dev it is the Vite proxy.
   Requests leave from the host's network, so visitors on ISPs that block
   `api.themoviedb.org` still get data.
2. **Direct fallback:** if the proxy is missing or misbehaving (HTML 404,
   gateway 502/503/504), `src/api/tmdbClient.js` retries directly against
   `https://api.themoviedb.org/3`.
3. **Single domain contract:** every response passes through `normalizeResult`
   (`id: movie-<n>/tv-<n>`, `posterUrl/backdropUrl`, `imdbRating`,
   `isSeries`), then lives in the **React Query** cache
   (`src/queryClient.js`).
4. **Playback:** titles play through the native player and the same-origin
   `/api/stream` resolver. The server catalogue has **three** selectable rows:
   **Server 1 (WolfTV)** for the VidBolt HLS embed behind WolfTV's play page
   (multi-audio master with an in-manifest audio group, plus a separate 4K
   master exposed as a Source Stream choice; no sub-server picker),
   **Server 2 (RIVO)** for HLS with source-provided alternate audio and its
   four-backend Cloud sub-server picker, and **Server 3 (Koddo)** for the
   vidnest HLS that Koddo's own client builds from a TMDB id (its native
   player is Turnstile-gated, so the server uses the public vidnest backends
   that answer without a browser gate; it has no sub-server picker). The old
   ZXC/VIDSTUCK and Daoban rows, their sub-servers and their resolvers were
   removed on 2027-01-01. Auto playback always opens Server 1 WolfTV and falls
   back through the remaining rows (Server 2 RIVO, Server 3 Koddo) when
   Server 1 fails. Availability and
   capabilities are title/episode dependent; quality and audio labels are
   descriptive rather than guarantees. Viewers can re-order the three rows in
   Settings → Server Order. The quality engine seeds ABR from the connection
   and remembered provider throughput (up to 120 Mbps) and can open/upgrade to
   4K when bandwidth allows; subtitle sizes are S/M/L/XL with the former XL
   rendered as M.
5. **Personal state:** `localStorage` first — `aios_my_list`,
   `aios_my_collections` (named folders), `aios_continue_watching`,
   `aios_search_history`, `setting-*` preference
   keys. Cross-tab sync via `storage` events.
6. **Cloud sync (email account only):** the same state (plus preferences)
   syncs through `/api/sync` (MongoDB) behind per-account expiring HMAC
   tokens; deletes propagate via 30-day tombstones. Deleted collections are
   hidden locally immediately and purged from storage on later merges.
7. **Account creation:** `/api/register` sends a signed 24-hour link and writes
   nothing; the account is created only when `/api/verifyEmail` is POSTed from
   the `/verify-email` page (so email link scanners cannot consume it).

---

## 🗂️ Project Structure

```
api/
├── tmdb.js              ← Vercel serverless: same-origin /api/tmdb TMDB proxy
│                           (CORS, OPTIONS, server-side key injection)
├── register.js          ← POST: validate + send the verification link (writes nothing)
├── verifyEmail.js       ← POST: create the account from a valid token
├── login.js             ← POST: email + password → session + sync token
├── sync.js              ← cloud sync (HMAC-signed, MongoDB, merge policy)
├── stream.js       ← native-stream resolver + relay (WolfTV, RIVO and Koddo
│                           provider adapters, Range-aware media transport,
│                           SSRF guard, issued-host fence)
├── publicCollections.js ← publish / read public collections
├── groq.js              ← optional AI helper endpoint
└── lib/                 ← db.js, passwords.js, verifyToken.js, mailer.js, users.js,
                            syncToken.js (HMAC)
server/
├── net.js               ← guarded outbound fetch (redirect re-validation, retries,
│                           optional POST method/body for provider token mints)
├── providerDns.js       ← DNS resolution with authoritative-nameserver fallback
└── ssrf.js              ← public-IP destination guard (every redirect hop)
public/
└── sw.js               ← Service worker (offline shell, caches streamly-v19.5)

src/
├── main.jsx                         ← React root: QueryClient, PreferencesProvider, ToastProvider
├── App.jsx                          ← Thin composition root (routes, layout, providers)
├── queryClient.js                   ← TanStack Query client config
├── app/                             ← App shell: routes (lazy pages), routeWarmup, Layout,
│                                       Header, MobileBottomNav, AccountMenu
├── tvos/                            ← tvOS 27 Glass surface (HomeScreen, MoreInfoPage,
│                                       ProviderApp, MusicApp, SearchInterface, SettingsApp,
│                                       ControlCenter, ScreenSaver, FocusManager, styles/*)
├── styles/                          ← `web.css` (web-shell routes) + `apple-player.css`
│                                       (Liquid Glass Apple-TV player layout & motion)
├── utils/                           ← debugLogger ([Streamly][scope] logging), subtitleEngine,
│                                       ratings, searchRanking, genreResults, skipMarkers,
│                                       hlsPlaylist, metaFacts, chunkRecovery, mergeRemote
├── api/
│   ├── tmdbClient.js                ← proxy-first fetch + 10s timeout + direct fallback
│   ├── movieService/                ← TMDB domain facade split by concern
│   ├── omdbClient.js / ratingService.js / subtitleFetcher.js / cdnImageAdapter.js
│   ├── streamResolve.js / nativeHlsLoader.js / previewThumbs.js
│   └── publicCollections.js / prefetchAdapter.js / warmResolve.js
├── constants/                       ← Single sources: routes.js (ROUTES & URL builders),
│                                       navigation, settings, playerUi, sources, rivoServers
├── context/
│   ├── AuthContext.jsx              ← AppProvider + useAppAuth() (myList + continueWatching + auth)
│   ├── PreferencesContext.jsx       ← settings engine (localStorage `setting-*`)
│   └── NotificationsContext.jsx     ← Notification feed state
├── hooks/                           ← useUserData, useDetailView, useRailArrows,
│                                       useScrollRestoration, useVirtualRenderAdapter,
│                                       useFeedSentinel, collectionMorph, useTitleLogo,
│                                       useDialogA11y, useContainerSize
├── components/
│   ├── NativePlayerView.jsx         ← HLS playback engine + multi-server resolution
│   ├── player/apple/ & shell/       ← ApplePlayerShell + Liquid Glass overlays/popups
│   ├── player/engine/ & hooks/      ← source/quality/audio switch, scrubber, subs, HUD
│   ├── AtlanticEmbedPlayer.jsx      ← Embed fallback player
│   ├── home/ (HomeCard, HomeRail)   ← Catalog cards & rails + DiscoveryRails
│   ├── browse/ (SearchField, PillAction) & settings/ (Toggle, SegmentControl, ServerOrderList)
│   └── TitleInfoModal, Toast, ConfirmDialog, GlobalShortcuts, ErrorBoundary, RouteFallback, SEO
└── pages/
    ├── HomePage.jsx                 ← tvOS Home shell (Top Shelf, dock, personal rails)
    ├── DiscoveryPage.jsx            ← `/discover`, `/movies`, `/series`
    ├── ProviderPage.jsx             ← `/providers/:providerId` streaming service catalogs
    ├── MusicPage.jsx                ← `/music` charts, radio & Spatial Audio search
    ├── TitleDetailsPage.jsx         ← `/title/:id/:slug?` metadata & `/watch/:id/:slug?` playback
    ├── SearchPage.jsx               ← `/search?q=&type=` live unified search
    ├── GenrePage.jsx                ← `/genre/:genre` genre-filtered catalog
    ├── CategoryPage.jsx             ← `/category/:name` single category drill-down
    ├── ExploreCollectionsPage.jsx   ← `/collections` public collections browser
    ├── PublicCollectionPage.jsx     ← `/collections/:publicId` published collection
    ├── PersonDetailsPage.jsx        ← `/person/:id/:slug?` actor / director filmography
    ├── WatchlistPage.jsx            ← `/watchlist` saved Up Next / watchlist
    ├── HistoryPage.jsx              ← `/history` Continue Watching / watch history
    ├── SettingsPage.jsx             ← `/settings?tab=` themes, playback, servers, subs, account
    ├── VerifyEmailPage.jsx          ← `/verify-email` single-use verification confirmation
    └── NotFoundPage.jsx             ← `*` 404 fallback
```

---

## 📄 Pages & Routes

| Route | Page | Description |
|---|---|---|
| `/` | HomePage | tvOS Home shell, top shelf, app dock, personal rails |
| `/discover`, `/movies`, `/series` | DiscoveryPage | Combined discover, movies (`mode="movies"`), TV shows (`mode="series"`; `/shows` redirects) |
| `/providers/:providerId?` | ProviderPage | Branded provider catalog (`/provider/*` redirects cleanly) |
| `/music` | MusicPage | Charts, new releases, radio, and audio search |
| `/search?q=&type=` | SearchPage | Unified search synced with URL query params |
| `/genre/:genre` | GenrePage | Genre-filtered catalog (`/genres/:genre` redirects) |
| `/category/:name` | CategoryPage | Category drill-down (`/categories/:name` redirects) |
| `/title/:id/:slug?` | TitleDetailsPage | Title metadata, cast/crew, seasons, trailers |
| `/watch/:id/:slug?` | TitleDetailsPage | Direct native/embed playback (`/movie/*` & `/tv/*` redirect) |
| `/person/:id/:slug?` | PersonDetailsPage | Actor / director filmography & biography |
| `/watchlist` | WatchlistPage | Saved titles (`/mylist`, `/up-next` redirect) |
| `/history` | HistoryPage | Watch history (`/continue-watching` redirects) |
| `/collections` | ExploreCollectionsPage | Public collections directory (`/explore`, `/explore/collections` redirect) |
| `/collections/:publicId` | PublicCollectionPage | Published collection (`/collection/:publicId` redirects) |
| `/settings?tab=` | SettingsPage | Preferences, server priority, subtitles, sync, account (`/preferences` redirects) |
| `/verify-email` | VerifyEmailPage | Email verification confirmation |

---

## 🧩 Components

### `NativePlayerView` & `ApplePlayerShell`
- Liquid Glass Apple-TV chrome (`src/components/player/apple/`, `src/styles/apple-player.css`);
  play/pause, volume popover, Server 2 RIVO Cloud backends, Source Stream picker for WolfTV's 4K master, `Subtitles` (`S/M/L/XL` + color/bg, former XL = M),
  `Audio`, `Settings` (`Quality`, `Source`, `Playback Control`, `Player Appearance`), `Episodes`
- HLS streaming through hls.js with the manifest relay + warm sibling servers + embed fallback
- Touch gestures, hold-to-2×, skip intro/outro pills, resume card, Up Next countdown, Still Watching
- Keyboard: Space/K play-pause, arrows seek/volume, M mute, F fullscreen, N/Shift+P episode nav

### `HomeCard` & `TitleInfoModal`
- 2:3 poster cards with 3D tilt, quick-play/add overlays, View Transitions, and quick-info modal (`Full Details` -> `/title/...`, `Play` -> `/watch/...`)

### `Toast`
- Notification system with queue management, auto-dismiss, success/error/info

### `GlobalShortcuts`
- `Ctrl+K` / `Cmd+K` — focus search
- `Shift+?` — open keyboard shortcuts modal
- Arrow keys — navigate search dropdown results

---

## 🎹 Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` / `Cmd+K` | Focus search bar |
| `Shift+?` | Open shortcuts reference modal |
| `↑` / `↓` | Navigate search dropdown |
| `Enter` | Open selected search result |
| `Escape` | Close any open dropdown / modal |

Player shortcuts (when the player has focus): `Space`/`K` play-pause,
`F` fullscreen, `M` mute, `←`/`→` seek, `↑`/`↓` volume, `A` aspect ratio,
`?` shortcuts.

---

## 🪝 Hooks & Context

### `useAppAuth()` — app-wide data hook

```js
import { useAppAuth } from '../context/AuthContext';

const {
  myList,             // movie[] — localStorage
  toggleMyList,       // (movie) => void
  isInList,           // (id) => boolean
  continueWatching,   // item[] — sorted by lastWatched
  updateProgress,     // (movie, season?, episode?) => void
  removeFromContinueWatching, // (movieId) => void
} = useAppAuth();
```

### `usePreferences()` — settings engine

```js
import { usePreferences } from '../context/preferences';

const {
  theme,            // "default" | "emerald" | "amethyst" | "ocean" | "crimson" | "solar"
  serverOrder,      // ordered Server 1 / Server 2 / Server 3 row labels
  subtitleFont, subtitleSize, subtitleColor, subtitleBgBlur,
  setPreference,    // (key, value) => void — persists to localStorage
} = usePreferences();
```

### `movieService` — TMDB client

```js
import { movieService } from '../api/movieService';

await movieService.searchMovies(query);
await movieService.getFeaturedMovies();
await movieService.getCategories();
await movieService.getMovieDetails(id);
await movieService.getSimilarMovies(id);
await movieService.getSeasonEpisodes(id, seasonNumber);
await movieService.getPersonDetails(id);
```

---

## 🚀 Deployment

Deployed on **Vercel** with automatic preview deployments for every pull request.

### Vercel environment variables (add in dashboard)

| Variable | Value |
|---|---|
| `VITE_TMDB_API_KEY` | from [themoviedb.org](https://www.themoviedb.org/settings/api) |
| `TMDB_API_KEY` | same key, read by `api/tmdb.js` (server-side, never bundled) |
| `VITE_OMDB_API_KEY` | optional — extra ratings lookup |
| `VITE_SITE_URL` | `https://your-project.vercel.app` |
| `MONGODB_URI` | accounts + cloud sync backend (MongoDB Atlas) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | email delivery for sign-up verification |
| `SITE_URL` | origin the emailed verification link points at |
| `VERIFY_SECRET` | signs the 24h verification link (HMAC) |
| `SYNC_SECRET` | signs the 30-day `/api/sync` bearer token (HMAC) |

### `vercel.json`

The included `vercel.json` routes `/api/tmdb/(.*)` to the serverless proxy,
keeps SPA routing (all paths fall back to `index.html`), and sets cache
headers for hashed assets.

---
