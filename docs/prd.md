# Streamly — PRD (Product Requirements Document)

> Single source of product truth for every agent (opencode, Claude, Codex,
> Antigravity, Cursor, freebuff, anything). Read this + `architecture.md` +
> `vibecoder.md` + `task.md` before touching code.

## 1. What this is

**Streamly** is a browse-and-watch streaming hub: the **web SPA**
(React + Vite, deployed to Vercel).

- **Catalog:** TMDB (same-origin `/api/tmdb` proxy, direct fallback),
  ratings enriched via OMDb, images via TMDB CDN, playback through the
  native player over third-party stream sources.
- **Personal state** (My List, Continue Watching, history, preferences)
  lives in **localStorage**, and is mirrored to MongoDB for accounts that exist.
- **Accounts:** email + password, created only after a verified link
  (`api/register.js` → `api/verifyEmail.js`). No third-party identity provider.

The web build reads from the deployed serverless functions under the shared
`normalizeResult` domain contract. It owns no database of its own: the only
persistence is MongoDB (Atlas) reached exclusively from those functions.

## 2. For whom

- **Viewers** browsing movies / TV on desktop + mobile who want one fast,
  dark, cinematic catalog with hero rotation, rails, search, and resume.
- **Maintainers/agents** who must keep every data failure visible in the
  browser console (see `src/utils/debugLogger.js` — every empty rail, failed
  query, broken image, and storage error is logged with a `[Streamly][scope]`
  prefix).

## 3. Top 5 features (ranked — build/protect in this order)

1. **Home discovery (tvOS home + top shelf + dock)** — `src/pages/HomePage.jsx`
   + `src/tvos/components/HomeScreen.tsx`. Top-shelf hero rotation, Continue
   Watching resume rail, Up Next watchlist, tvOS app dock/grid (`Apple TV+`,
   `Netflix`, `Disney+`, `Prime Video`, `Max`, `Hulu`, `Music`, `Settings`), and
   provider catalog rows.
2. **Title details + Apple-TV playback** — `src/pages/TitleDetailsPage.jsx`
   (`/title/:id/:slug?` details + `/watch/:id/:slug?` direct playback),
   `src/tvos/components/MoreInfoPage.tsx`, and
   `src/components/NativePlayerView.jsx` -> `ApplePlayerShell.jsx` +
   `src/components/player/apple/`. Includes cast/crew, seasons/episodes,
   trailer curation, native HLS / multi-server switching
   (`Server 1` WolfTV over its VidBolt embed with an optional 4K Source Stream;
   `Server 2` RIVO with Cloud sub-server picker; `Server 3` Koddo over the
   vidnest backends tried inside one request), PiP, subtitles (S/M/L/XL +
   color/bg; the former XL size is now Medium and the rest are rescaled around
   it), chapters,
   skip intro/outro, and resume prompts.
3. **Discover, Providers, Music, Search & Genre/Category browsing** —
   `DiscoveryPage` (`/discover`, `/movies`, `/series`), `ProviderPage`
   (`/providers/:providerId`), `MusicPage` (`/music`), `SearchPage` (`/search`),
   `GenrePage` (`/genre/:genre`), `CategoryPage` (`/category/:name`).
4. **My List + Continue Watching** — `src/hooks/useUserData.js`,
   `AuthContext`. Local-first, instant, offline-capable, cross-tab synced. This
   is the retention loop. Anonymous visitors read and play freely and their
   playback progress is saved on the device; **saving to My List, creating
   collections, editing history and marking things as watched require an email
   account** and open the shared sign-in dialog when attempted. With an account,
   the same state syncs to MongoDB via `/api/sync`.
5. **Real ratings (TMDB + IMDb + RT)** — `ratingService` + `omdbClient` +
   `RatingsCluster`, cached 24h in localStorage (OMDb quota: 1,000 req/day).

## 4. ~~Mobile app (`mobile/` — Flutter)~~ REMOVED 2026-10-01

The Flutter app was deleted outright at the user's decision. This repo is
**desktop-only**: no Dart, no APK, no mobile target. Do not recreate it or
report a Dart gate as passed. The player gaps it had (no subtitle picker, no
audio picker) are superseded by PLAYER V2, which is web-only.

## 5. Explicitly NOT building

- ❌ **Google sign-in.** Removed 2026-10-05 along with its ID-token verify path
  (`api/auth.js`, `server/googleVerify.js`) and every UI affordance for it.
  Sign-up, sign-in and account identity are **email + password only**, with a
  verified-link step. Existing Google cloud-sync documents are not migrated; a
  leftover `googleId` profile is deliberately treated as *no account* so the
  gate still applies.
- ❌ Uploads, social, comments, or payments. (Watch Party, which included room
   chat, was removed 2026-10.)
- ❌ Password reset, email change, or account deletion-from-the-client. Only
  cloud-data deletion exists (Settings → Account).
- ❌ New stream extraction / proxy infrastructure (`src/api/env.js` is a stub;
  stream-service calls intentionally resolve to `''`). The app reuses the
  existing Cloudflare worker and the deployed resolver — it adds no new
  provider or extraction path.
- ❌ Design-system rewrite **for its own sake**. The UI/UX *target* is now
  root `streamly_2.0.html` (user order 2026-11-25, see §7): it is the actual
  Streamly UI, not a reference. This is a visual/motion migration only; the
  capability set, TMDB data contract, React/Vite/Tailwind v4 stack, and frozen
  React Query/localStorage/route contracts do not change.
- ❌ Features that break Vercel static deploy (`npm run build` → `dist/`).
- ❌ Shipping the stream resolver inside a mobile binary, or any bundled secret
  that isn't already a public read token.
- ❌ **Any mobile target** (user decision, 2026-10-01). The Flutter app was
  deleted; responsive *web* layout is in scope, a native app is not.

## 6. Apple-TV player surface (shipped)

The player is split cleanly into engine/hooks (`src/components/NativePlayerView.jsx`,
`src/components/player/engine/*`, `src/components/player/hooks/*`) and the
Liquid Glass Apple-TV view layer (`src/components/player/shell/ApplePlayerShell.jsx`,
`src/components/player/apple/*`, `src/styles/apple-player.css`):

- **Controls & chrome:** fade/idle HUD, Liquid Glass TopBar (`Server 2` RIVO
  Cloud backend picker + `More` menu), scrim scrubber with chapter ticks & thumbnail
  preview, `Info` & gated `Chapters` bottom drawer, `Episodes` grid overlay,
  floating `Subtitles` / `Audio` / `Settings` (`Quality`, `Source`, `Playback
  Control`, `Player Appearance`) popups, `PausePreview` settle overlay, and
  `ResumeCard` / `StillWatching` / `FatalBanner` dialogs.
- **Capabilities:** Server 1 WolfTV → Server 2 RIVO → Server 3 Koddo failover +
  RIVO backend sub-server picker, WolfTV Source Stream 4K choice,
  bandwidth-aware quality engine (seeded ABR up to 120 Mbps,
  high-quality/4K rungs preferred when the connection allows, realtime
  `nextLevel` switches and Auto climb-back), `Up Next` countdown, PiP,
  `Hold 2x` forward speed gesture, keyboard shortcuts (`Space`/`K`/`M`/`F`/
  arrows/`Escape`), `S/M/L/XL` subtitle sizing (former XL is now M) +
  colors/backgrounds, and embedded playback fallback (`AtlanticEmbedPlayer.jsx`).

## 7. Canonical UI/UX target — `streamly_2.0.html`

Root `streamly_2.0.html` is the **actual desired Streamly UI**, not design
inspiration. Every agent must treat it as the executable specification for
layout, visual language, interaction choreography, and animation timing.
`docs/vibecoder.md` §6 is the enforced agent checklist; `AGENTS.md` carries the
same rule so every harness follows one contract.

Scope of the migration:

- **In scope:** the iOS-like glass surfaces, Inter/SF stack, bottom pill nav,
  expanding search, hero/backdrop/dots, `2/3` card grid and rails with 3D tilt
  + quick-action overlays, scene-coloured skeletons, detail grid/facts/cast/
  seasons, and fade/idle player HUD. Timings and easing are exact, never
  approximated (see `vibecoder.md` §6.1).
- **Out of scope:** the demo's Lumen branding/data, its `lumen*` localStorage
  keys, its hardcoded TMDB key, and any capability change. The React app keeps
  TMDB via `normalizeResult`, the frozen query keys, Streamly localStorage
  keys, routes, email accounts, and desktop-only web target.
- **Adaptation already locked in:** the HTML's portrait shared detail poster
  becomes 1.0's full-width `.details-hero__art img.hero-bg`; the source card is
  stable as `<rail>:<index>:<movie.id>`; reverse restores page scroll, every
  rail scroll, source rail, hero index, and focus. Do not regress this to the
  HTML's portrait geometry.
- **Conflict rule:** for appearance or motion, `streamly_2.0.html` wins over any
  older 1.0-era design note. For data, routes, storage, and capability
  contracts, the frozen contracts in `architecture.md` win.
