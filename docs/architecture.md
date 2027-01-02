# Streamly — Architecture

> Read with `prd.md`, `vibecoder.md`, `task.md`. Facts below were verified
> against `package.json`, `src/`, `.env*`, `vercel.json`, `index.html`.

## 1. Stack + versions (exact, from `package.json`)

| Layer | Package | Version |
|---|---|---|
| UI | `react`, `react-dom` | `19.2.8` |
| Build | `vite`, `@vitejs/plugin-react` | `8.2.0`, `6.0.4` |
| Routing | `react-router-dom` | `7.18.2` |
| Data | `@tanstack/react-query` | `5.102.1` |
| Motion | `framer-motion` | `13.1.0` |
| Player | `ApplePlayerShell.jsx` + `NativePlayerView.jsx` | in-repo, mounted on `/watch` & `/title` (native HLS via `hls.js` + `AtlanticEmbedPlayer` iframe fallback) |
| Icons | `lucide-react` | `1.31.0` |
| SEO | `react-helmet-async` | `3.0.0` |
| Slugs | `slugify` | `1.6.9` |
| CSS | `tailwindcss`, `@tailwindcss/vite` | `4.3.3` |
| Tests | `vitest` 5, `jsdom` 30, `@testing-library/react` 16.3.3 | dev |
| Lint | `oxlint` | `1.75.0` (`npm run lint`) |

Data flow: **same-origin `/api/tmdb` proxy → TMDB REST, direct TMDB as
fallback** (`src/api/tmdbClient.js`). The proxy is the Vercel function in
`api/tmdb.js` (production) and the Vite dev proxy in
`vite.config.js` (local `npm run dev`) — requests leave from the host's
network, so visitors on ISPs that block `api.themoviedb.org` still get data.
Fallback triggers only when no proxy is deployed (plain static hosting:
proxy answers HTML/404/501) or outside browsers (node scripts/tests).
`normalizeResult` shapes every response into the domain contract consumed by
**React Query cache (`src/queryClient.js`) → pages/rails.** No axios, no
Firebase SDK in the bundle.

## 2. User → Route → Data ("user-route-db")

| User action | Route | Loader (React Query key → service) | DB / store |
|---|---|---|---|
| Open app | `/` | `featuredMovies` → `getFeaturedMovies` (`/trending/all/week` only — the hero paints from list data, and each wordmark is resolved lazily and cached through `titleLogo:<id>` → `getTitleLogo` (`/{movie\|tv}/<id>/images`), with the styled text title as the fallback); `categories` → `getCategories` (`/trending/movie|tv/week`) — its two feeds are ALSO the home feed's first two rails (Trending Movies / Trending Series), so they cost no extra request; `home-provider-rail:<movie\|tv>:<providerId>` → `getDiscover` with `providerId` (the "Movies on X" / "TV Series on X" dropdown rows); `home-rail:<day>:<recipe>` → `getDiscoverRail` (the ten rotating domain rows, date-seeded); regional Indian feeds feed the hero pool (`upcoming-regional` → `getRegionalUpcoming`, `/discover/movie` for `with_original_language=ta|hi|ml|te`, future window) and (`airing-regional` → `getRegionalAiring`, `/discover/tv` air-date window + per-title `next_episode_to_air`) | network only |
| Discover / Movies / Shows | `/discover`, `/movies`, `/series` (`/shows` redirects) | `DiscoveryPage` (`mode: all|movies|series` → `ProviderApp` initial tab `home|movies|tv`) | network only |
| Providers | `/providers/:providerId?` (slugs e.g. `/providers/netflix`, `/provider/:id` redirects) | `fetchProviderCatalog` for the resolved provider | network only |
| Music | `/music` | `MusicPage` → `MusicApp` (`fetchMusicCharts`, `fetchNewMusicTracks`, `fetchRadioStations`) | network only |
| Search | `/search?q=&type=` | `SearchPage` synced with `?q=` / `?type=` → `SearchInterface` | + `aios_search_history` (local) |
| Genre | `/genre/:genre` (`/genres/:genre` redirects) | `genre-search:<genre>` → `searchMovies` + `selectGenreResults` | network only |
| Collection | `/category/:name` (`/categories/:name` redirects) | `categories` (exact→fuzzy→token match) or `location.state.movies` | network / nav state |
| Title Details / Watch | `/title/:id/:slug?` (details) & `/watch/:id/:slug?` (direct playback, `/movie/*` & `/tv/*` redirect) | `movie:<id>` → `getMovieDetails` (credits+videos+images, external_ids best-effort); `similar:<id>`; `episodes:<id>:<season>` → `getSeasonEpisodes` | + `aios_continue_watching` (resume) |
| Person | `/person/:id/:slug?` | `person:<id>` → `getPersonDetails` (`/person`, `/combined_credits`, sorted cast+crew combined) | network only |
| My List | `/watchlist` (`/mylist`, `/up-next` redirect) | local only | `aios_my_list`, `aios_my_collections` (local) |
| Public Collections | `/collections`, `/collections/:publicId` (`/explore`, `/explore/collections`, `/collection/:id` redirect) | `/api/publicCollections` | `aios_my_collections` (local) + remote |
| History | `/history` (`/continue-watching` redirects) | local only | `aios_continue_watching` (local) |
| Settings | `/settings` (+ optional `?tab=<section>`, `/preferences` redirects) | local only | `setting-*` keys (local) |

The `?tab=` query param on `/settings` is a navigation affordance only: it
selects the section filter (`section-all|playback|subtitles|servers|account|
notifications|data|appearance`; the tab list lives in `TABS`,
`src/constants/settings.js`), initialises from and stays in sync with the URL
(`replace: true`), and has no effect on any persisted key or data contract.
The page renders as a split shell: a sticky grouped rail (Watching / Your
space / Personalize) from 1024px up, the same nav as one horizontal pill row
below it; "All" stays the default so the global search filter spans every
section. The **Data & privacy** card owns the device-data tools (export /
import / clear), the capacity row, and the factory-reset block; Account keeps
identity, cloud sync and library links only.

Persistence keys (all localStorage, no remote DB): `aios_my_list`,
`aios_continue_watching` (each item stamped `updatedAt` — see merge policy
below), `aios_my_collections` (named folders referencing saved title ids),
`aios_search_history`, `streamly:realRatings:<id>`
(24h), `setting-autoplay|muteTrailers|hdThumbs|reduceMotion|notifications|hoverPreviews|notificationsListAdds|notificationsMilestones|stillWatching|ambientBackground`,
`streamly_volume|muted|aspectRatio`, `streamly_source_bw_v1` (per-server
measured throughput EWMA, 7-day TTL, used only to seed the first HLS rung),
`streamly_user`
(current profile), `streamly_sync_token` (per-account HMAC token for
`/api/sync`, issued only to a verified email identity by `/api/verifyEmail` or
`/api/login`), `_sv`, `vite_reload`, `chunk_reload_time`. Cross-tab sync via
`storage` + `aios_sync_*` events. (`streamly_autoSkip` was a write-only orphan —
removed; the real pref is `setting-autoSkipIntro`.)

Cloud sync: **anonymous visitors are local-only** — they can browse and play,
but never write to the cloud. Only a verified email account (`accountId`, the
Mongo `_id`) syncs, and `/api/sync` additionally requires
`Authorization: Bearer <syncToken>` (HMAC over `SYNC_SECRET`, 30-day expiry
enforced at verification — `/api/login` and `/api/verifyEmail` re-issue on every
sign-in); without a configured secret the endpoint refuses with 503. Payloads
are capped AND sanitized server-side (watchlist ≤ 500, history ≤ 500,
collections ≤ 100 with ≤ 300 itemIds each and whitelisted string/number
fields only, preferences JSON-primitive map, ≤ 512 KB body); emails are no
longer accepted as an identity. `DELETE /api/sync` wipes the caller's cloud
document (Settings → Account → Delete cloud data). Cloud pulls merge with
**timestamp-aware set union** (`src/utils/mergeRemote.js`, `mergeListsById`):
remote-only ids are appended; conflicting ids keep whichever side has the
higher `updatedAt` (legacy items with no stamp lose to newer remote data);
continue-watching is capped to 20; user collections merge the same way.
**Deletions propagate via tombstones**: a deleted collection is kept as
`{ deletedAt }` for 30 days (hidden from the UI immediately) so stale copies
on other devices can't resurrect it, then GC'd on merge. Uploaded collections
are always the morphed v2 shape (`visibility`/`publicId` normalized,
`src/hooks/collectionMorph.js`). Cloud preferences sync both ways: the upload
carries every locally-set `setting-*` value; pulls apply remote values ONLY
for keys the device has never touched (`src/utils/preferencesSnapshot.js`).
All endpoints are rate-limited per IP (`server/rateLimit.js`, fixed window:
register 5/10min per IP + 3/hour per address, verify 20/15min, login 20/15min
per IP + 10/15min per address, sync 60/min, public collections 60/min, tmdb
120/min, groq
 20/min per IP + a 240/min global budget + 1MB payload cap (413 over), stream
 600/min — a movie is hundreds of three-megabyte chunk fetches).

CORS is **origin-scoped** (`server/cors.js`, `applyCors`): every browser caller
of these endpoints is same-origin (the SPA and the functions share one Vercel
deployment) and auth is a bearer token in the body/header, never a cookie, so a
blanket `Access-Control-Allow-Origin: *` bought nothing and would let any page
use `/api/stream` as an open proxy. `applyCors` emits `ACAO` (with `Vary:
Origin`) only when the request `Origin` matches `SITE_URL`/`VITE_SITE_URL`;
same-origin callers send no `Origin` and need no header. `api/tmdb.js` emits
none at all.

Auth trust path — **email + password, verified by link** (the Google ID-token
path, `api/auth.js` + `server/googleVerify.js`, was removed outright):

- `POST /api/register` writes **nothing**. It validates the address and the
  password, checks that the address is unused, and emails a signed token
  (`server/verifyToken.js`: HMAC-SHA256, domain-separated, 24h expiry) whose
  payload carries `{ email, name, passwordHash }`. Passwords are scrypt-hashed
  (`server/passwords.js`, `N=16384, r=8, p=1`, per-password 16-byte salt, plus
  a peppered HMAC so a leaked database alone cannot be checked offline).
- `GET/POST /api/verifyEmail` — **POST-only**: a mail client or corporate link
  scanner that merely prefetches the URL must not consume the single-use token.
  It is also why `/verify-email` is a page with a Confirm button rather than a
  bare redirect. On success it inserts the user (unique index on normalized
  `email` ⇒ a token is single-use and the loser of a race gets 409), creates the
  empty `userData` shell, and sends a welcome mail fire-and-forget.
- `POST /api/login` returns the same session shape. Both failures (unknown
  address, wrong password) answer 401 with one identical message, and a miss
  still burns a password comparison so timing does not leak account existence.
- `accountId` is the identity for `/api/sync`: it is the Mongo `_id`, not an
  email address. There is no provider field any more.

**Start-clean rule** (`adoptSession` in `src/context/AuthContext.jsx`): the
library lives in one set of localStorage keys shared by everyone on the device,
so adopting a session compares the account that was signed in a moment ago with
the incoming one. Same account ⇒ keep local and merge the cloud library.
Different account, or none (a first-time signup, or after sign-out) ⇒ discard
`aios_my_list`, `aios_continue_watching` and `aios_my_collections` before the
cloud library is applied. Without this the sync scheduled right after `setUser`
would upload a stranger's watchlist under the new `accountId`, and from the UI
that leak is indistinguishable from a normal sync. Search history is kept (it
never leaves the device) and so are device preferences.

**The login gate.** `requireAuth(reason)` and a `GATED_MUTATIONS` map in
`AuthContext` stop deliberate library writes at the door and open
`SignInDialog` instead. Gated: my-list toggle/removal, all collection
mutations, history removal/clear, and the explicit "mark as watched" controls.
Not gated, on purpose: `updateProgress` from the player's `onProgressChange`
(gating it would cost an anonymous viewer their place in a film every time they
closed the tab) and `addSearch`. Because a progress tick and a "mark as watched"
click both arrive at `updateProgress`, the two explicit controls
(`handleMarkWatched`, `setEpisodeWatched`, `markSeasonWatched` in
`TitleDetailsPage`) call `requireAuth` themselves. A refused gated mutator
returns `false` so callers can avoid announcing a save that never happened.

Anonymous public collections: `/api/publicCollections` is a **read-only,
no-auth** endpoint (GET list → `{ name, publicId, itemCount }[]`, capped 250;
GET `?publicId=X` → `{ name, publicId, itemIds }` (≤ 300 items) or
`collection: null`) that flattens the PUBLIC subsets of every synced
`userData` document — queried with a `collections.visibility: 'public'`
`$elemMatch` filter (plus a best-effort index) instead of scanning the whole
collection, and tombstoned (deleted) collections are skipped so un-publishing
propagates. Frozen contract: it never emits an accountId, email, or username —
the Explore surface is anonymous by design (`server/publicCollections.js`
pure helpers: PUBLIC + stable `publicId` only, deduped, newest-updated
first). Client-side the Explore page shows a real error + retry state when
the backend fails (`ExploreError`) instead of a lying empty list, and the
shared-collection page resolves items through the React Query cache with
capped concurrency (≤ 300 items, 6 parallel).

External services: `api.themoviedb.org/3` (catalog, 10s timeout in
`tmdbClient.js`), `image.tmdb.org` (artwork, `cdnImageAdapter` sizes
w92→w1280), `omdbapi.com` (IMDb/RT, env-key `VITE_OMDB_API_KEY`, 24h cache),
`youtube iframe API` (hover trailers), and Atlantic's public player route
(`atlantic.bz`, legacy embedded fallback via `AtlanticEmbedPlayer.jsx`). The
same-origin Vercel function `api/stream.js` resolves and relays the native
streams below. Email: SMTP over `server/mailer.js` (Nodemailer transport),
driven by `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS` + `SITE_URL` for the
link.

### Native playback providers — three rows, frozen roster

`src/constants/sources.js` is the single ordered catalogue. As of the
2027-01-02 reorder it contains exactly three rows (Server 1 WolfTV, Server 2
RIVO, Server 3 Koddo); `DEFAULT_SOURCE_KEY` is `wolftv-1`. ZXC/VIDSTUCK (old
Server 2/3) and Daoban (old Server 4) — including all their sub-servers,
resolvers, client constants, `skipProviderSource.js`, `server/dashToHls.js` and
the Apps Script relay — are removed. Their retired actions (`resolvezxc`,
`zxcintro`, `resolvedaoban`, `capabilities`) answer the handler's clean 400
bad-action; `streamHandler` tests pin that fence.

| Row | Provider key | Resolver | Notes |
| --- | --- | --- | --- |
| Server 1 | `wolftv-1` | `resolveWolfTV` | WolfTV (`wolftv.st` → VidBolt embed at `vidbolt.st`); multi-audio main HLS master (in-manifest `#EXT-X-MEDIA:TYPE=AUDIO` group handled by hls.js) plus an optional separate 4K master exposed through `sourceVariants` (Source Stream picker re-resolves with `sourceHeight: 2160`); no sub-server picker; `.xyz` API mirror fallback. Tag: "Up to 4K · Multi-audio". |
| Server 2 | `rivo-1` | `resolveRivo` | RIVO (`rivo.st` / `f.rivo.st`); full HLS master per language, `variants` ladder, `audioTracks`; four backend nodes behind the Cloud picker (`src/constants/rivoServers.js`, session-only state). Tag: "Up to 4K · Multi-audio · 4 backends". |
| Server 3 | `koddo-1` | `resolveKoddo` | Koddo (`koddo.to` → vidnest embed API); relay-only HLS master from `primesrc` then `primesrc-prem`, source `audioTracks` extracted from `#EXT-X-MEDIA:TYPE=AUDIO`; no sub-server picker. Tag: "HLS · Original audio". |

**RIVO (`resolveRivo`).** `api/stream.js` follows the provider player's own
order: ask the requested backend first (Server 2 defaults to `server=1`, or the
viewer's session pick), discover the live roster via `/api/servers?v=7` when it
misses and walk the advertised ids, then fall back to the aggregate
`/api/source/{movie|tv}/{tmdbId}`. The winning source becomes `source` with
`multiLevelMaster: true`; its real ladder is fetched and returned as
`variants`; language-tagged sibling entries become sibling-manifest
`audioTracks` (row 0 is the entry's original language, reported as
`audioOriginalLang`). `lookmovie`/`movy` rows are dropped. Availability is a
separate `action:"availability"` call returning
`{ ok, title, rivo, rivoServers, checkedAt }`; only RIVO's backends have an
availability/sub-server picker, and the selection is React/session state (no
new localStorage key). The client caches RIVO resolves in
`src/api/streamResolve.js`'s own key space.

**Koddo (`resolveKoddo`).** Koddo's native player is Turnstile-gated
(`/api/player-gate/verify`), so the server-side source is the external embed
Koddo's own client builds from a TMDB id. `handleResolveKoddo` tries the
`primesrc` then `primesrc-prem` vidnest backends, decrypts the provider's
sealed payload server-side, verifies the returned master is a real `#EXTM3U`,
issues its hosts, extracts verified `#EXT-X-MEDIA:TYPE=AUDIO` renditions as
`audioTracks`, and returns the standard `{ source, variants, audioTracks,
subtitles }` envelope with `server: "koddo"`, `provider: "Koddo"` and the
serving `backend`. `refUrl` is `https://vidnest.fun/`. The client caches Koddo
under its own key space in `streamResolve.js`. (Upstream vidnest backends can
still answer 502 for a title; that surfaces as a clean no-source, not a client
failure. Aakasamlo Oka Tara `1322273` was one such upstream 502.)

**WolfTV (`resolveWolfTV`).** WolfTV's play page embeds VidBolt as its sole
playback server (`https://vidbolt.st/{movie/<tmdb>|tv/<tmdb>/<season>/<episode>}?theme=E2B65C&autoPlay=true`).
`handleResolveWolfTV` fetches that embed page with iframe navigation headers and
a `https://wolftv.st/` referer to read the short-lived `window.__vbTok`, then
calls VidBolt's `/api/resolve?type=…&id=…&hevc=0` (TV adds season/episode) with
the token, `https://vidbolt.st/` referer/origin and browser-shaped fetch
metadata. A failed primary resolve retries the live `https://vidbolt.xyz` API
mirror (embed pages on `.xyz` are 404; the token minted by `.st` works there).
The response's `sources[0]` is the main HLS source with its master playlist
inline (multi-language AUDIO group + subtitle groups), while `sources[1]` may
be a separate 4K master (`quality: "4K"`, `separate: true`, muxed audio) that
must be fetched with the VidBolt referer. The handler parses the chosen
master's ladder, issues its hosts, and returns the standard envelope with
`refUrl: "https://vidbolt.st/"`, `audioTracks: []` (in-manifest audio is
handled by hls.js), `subtitles: []`, and — when a 4K source exists —
`sourceVariants` listing the main provider quality (e.g. 720p movie / 1080p TV,
label "Multi-audio") and 2160p ("Muxed audio") consistently on every resolve so
the player's Source Stream picker stays populated. The stream CDN hosts
(`api.vidbolt.cymru` manifests, `img.vidbolt.cymru` segments/init) answer only
with `Referer: https://vidbolt.st/` (without it they 404), so `vidbolt.cymru`
is in `nativeHlsLoader`'s `REFERER_GATED_HOST_SUFFIXES` and always relays with
the source `refUrl`. The client caches WolfTV under its own key space in
`streamResolve.js` (60s TTL, key includes `sourceHeight`).

**Handler contract (`api/stream.js`).** Active actions are `resolveRivo`,
`resolveKoddo`, `resolveWolfTV`, `availability`, `playlist` and `segment`;
everything else is rejected with 400. `playlist`/`segment` are not an open proxy: the issued-host
registry admits only registrable domains/exact hosts minted by a provider
resolve (plus the trusted `b-cdn.net` root), refreshed by successful relays for
a bounded TTL, with `MULTI_LABEL_PUBLIC_SUFFIXES` so shared platforms such as
`workers.dev` stay tenant-isolated. Every upstream hop — redirects included — is
DNS-resolved and checked against private/link-local addresses by
`server/ssrf.js`. `segment` fetches one URL at a time in bounded Range chunks
(≤ ~3.5 MB, Vercel body cap) and signals continuation via `x-streamly-more`;
playlist/body sizes are capped. Shared helpers (`issueHost`, registrable-domain
logic, `handlePlaylist`, `handleSegment`) are retained and covered by
`streamHandler.test.js`.

**Auto path and resolution caches.** No-pick playback uses `AUTO_SOURCE` from
`src/constants/sources.js`: Server 1 WolfTV always starts alone; only after
Server 1 fails does `raceSources` (`src/api/fastStartEngine.js`) race the
remaining rows (RIVO with the session backend, and Koddo, with the viewer's
saved order steering the fallback). Details-page
warm prefetch (`warmResolve.js`) is
`startOnly`: it warms only Server 1, so a fallback can never become the start
of a later play. Opening the Servers sheet runs `prefetchSources`, skipping
already-fresh keys and capping concurrency; `streamResolve` caches promise
payloads per resolver (`hasFreshResolve`), so tab/click joins an in-flight
resolve. A server switch re-resolves the picked row, arms a reload carry to
preserve position, and a new title/episode resets the per-video server/audio
state.

**Native transport.** `src/api/nativeHlsLoader.js` parses manifests with
`hls.js`'s loader, probes playability with a real media byte, and relays
browser-blocked manifests/segments through the Cloudflare Worker relay
(`src/api/relayProxy.js`, default bundled worker URL; optional
`VITE_STREAMLY_RELAY_URL` override, or an explicit empty value to use only
`/api/stream`). A relay failure cascades to the same-origin Vercel
`playlist`/`segment` actions. The active `source.refUrl` travels as the
Referer/Origin for provider fetches. Fatal errors fail over to the next source
row; per-source FPS/error state is logged via `[Streamly][scope]` helpers.

**Quality engine (bandwidth-first, up to 4K).** `src/utils/streamTuning.js`
holds pure helpers:
- `pickInitialBandwidthBits(connection, fallback, rememberedBits)` derives the
  ABR seed from Network Information API (`downlink` × 0.75, class-capped for
  slow `effectiveType`, respecting `saveData`), then a remembered provider
  throughput × 0.8, then `INITIAL_BW_BITS` (10 Mbps). Bounds:
  `MIN_SEED_BITS = 2 Mbps`, `MAX_SEED_BITS = 120 Mbps` (raised from 40 Mbps so
  fast fibre/5G links are no longer treated as mid-tier).
- `variantBitrateBits(variant)` reads advertised `BANDWIDTH` or falls back by
  height (`VARIANT_FALLBACK_BITS`, incl. 1080p=9 Mbps, 1440p=18 Mbps,
  2160p=32 Mbps).
- `pickVariantForBandwidth(variants, bits, { headroom, maxHeight })` picks the
  tallest rung whose bitrate × headroom fits the budget, including 2160p. It
  returns the lowest rung when even that exceeds the budget, and supports an
  explicit `maxHeight` when a caller wants a cap.

`useSourceResolve.js` no longer caps opening ladders at ≤1080p or relay seeds
at ≤720p: startup uses `pickVariantForBandwidth` with
`START_VARIANT_HEADROOM = 1.1`; non-master Auto upgrades step up when measured
`hls.bandwidthEstimate` clears the next rung by
`AUTO_UPGRADE_HEADROOM = 1.5` with **no height ceiling** (4K allowed when
measured bandwidth sustains it), remembering the accepted rung in
`autoUriRef`/`autoUriHeightRef`. hls.js is configured with
`abrEwmaDefaultEstimate: streamSeedBits`, `abrMaxWithRealBitrate: true`,
`capLevelToPlayerSize: false` (CSS window size no longer pins quality low) and
`abrBandWidthUpFactor: 0.85`; the low-buffer step-down remains as the safety
valve and keeps Auto mode so ABR can climb back. Manual master picks use
`hls.nextLevel` (in-manifest realtime switch without flushing the buffer) and
Auto restores `hls.nextLevel = -1`; non-master auto upgrades ride
`pickQuality`'s probe/rollback path. `hlsConfigKeys.test.js` guards that every
config key is a real hls.js option; `streamTuning.test.js` covers the
bandwidth picker.

**Audio and subtitles.** WolfTV's in-manifest HLS AUDIO group, RIVO language
siblings, and Koddo `#EXT-X-MEDIA` audio renditions surface in the Audio menu. A sibling dub is its own manifest; a
quality pick while a multi-rung dub is active uses that manifest's ladder
(`useQualitySwitch.js`), while a single-rung dub refuses with a visible note.
Audio switches probe the target, auto-resume inside the activation window, and
keep position. Subtitle size indices remain `0..3` (`S/M/L/XL`,
`SIZE_TO_NAME` in `ApplePlayerShell.jsx`); the rendered CSS in
`src/styles/apple-player.css` was remapped on 2027-01-01 so **M uses the former
XL size** (`clamp(24px, 2.2vw, 30px)`, line-height 1.28, weight 600), with
S ≈ `clamp(19px, 1.76vw, 24px)`, L ≈ `clamp(30px, 2.75vw, 38px)` and XL ≈
`clamp(36px, 3.3vw, 46px)`; `SubtitleBanner.jsx` emits
`ap-subtitle-pill--<size>` for per-size pill padding/max-width.

## 3. Folders — where things go

Streamly supports clean `@/` root path aliasing mapped to `src/` (configured in `vite.config.js`, `vitest.config.js`, and `jsconfig.json`). Each layer exposes a clean `index.js` barrel export while maintaining full backwards compatibility with direct imports:

- `src/app/` — app shell + routing (`@/app`). `routes.jsx` (default `AppRoutes`,
  lazy pages, route-keyed `ErrorBoundary` + `Suspense`), `Layout.jsx`, `Header.jsx`,
  `MobileBottomNav.jsx`, `AccountMenu.jsx`. `App.jsx` is a thin composition root.
  **Route transitions are keyed on `location.pathname` only.** A query-string
  change (`/search?q=…`, `/movies?genre=…`, `/settings?tab=…`) is in-page state:
  it must never remount the page, steal focus, or reset the scroll position
  (`useScrollRestoration` only resets on a pathname change; POP restores as
  before). The search box distinguishes its own debounce echo (URL it pushed)
  from an outside arrival (Back/Forward, chip, shared link, Ctrl+K) and only
  restores caret focus for the latter.
- `src/api/` — network boundary (`@/api`). `index.js` barrel. `tmdbClient.js` (proxy-first fetch+timeout+
  `[Streamly][tmdb]` logs, direct fallback), `movieService/` (directory facade —
  `{core,normalize,search,featured,detail,discover,editorial,person,index}.js`;
  exposes `movieService`, `EDITORIAL_RAILS`, `classifyTrailer`,
  `certificationFromDetail`, `normalizeResult`, `isBrowsableTitle`), `omdbClient.js`,
  `ratingService.js`, `videoSourceAdapter.js`, `subtitleFetcher.js`,
  `streamResolve.js` (native-player resolve driver — one method per server;
  renamed from downloadService.js when the download flow was removed),
  `prefetchAdapter.js`, `cdnImageAdapter.js`, `virtualRenderAdapter.js` (re-export of hook),
  `publicCollections.js` (same-origin anonymous public-collection fetch; throws
  typed errors on failure so the Explore page can render a retry state — never
  silently `[]`).
- `src/pages/` — one file per route (`HomePage`, `DiscoveryPage`, `ProviderPage`,
  `MusicPage`, `TitleDetailsPage`, `PersonDetailsPage`, `SearchPage`, `CategoryPage`,
  `GenrePage`, `WatchlistPage`, `ExploreCollectionsPage`, `PublicCollectionPage`,
  `HistoryPage`, `SettingsPage`, `VerifyEmailPage`, `NotFoundPage`). Pages own
  query keys and log every `error` + empty-data state via `reportQueryError`/`logEmptyData`.
- `src/components/` — reusable UI and player modules:
  - **Apple-TV Player:** `NativePlayerView.jsx` (native HLS engine, failover,
    subtitles, audio tracks, resume) driving `player/shell/ApplePlayerShell.jsx`
    + `player/apple/` (`TopBar`, `TransportBar`, `PlayerPopups`, `ContentDrawer`,
    `EpisodeLibraryOverlay`, `PausePreviewOverlay`, `SubtitleBanner`, `UpNextCard`,
    `CenterActionOverlay`, `CinemaImage`, `motion.js`), minimal chrome dialogs
    (`player/chrome/FatalBanner.jsx`, `ResumeCard.jsx`), `player/engine/`
    (`loadingStage.js`, `useAudioSwitch.js`, `useQualitySwitch.js`,
    `useSourceResolve.js`), `player/hooks/`, and `AtlanticEmbedPlayer.jsx`.
  - **Shared UI & browse/settings:** `home/HomeCard.jsx`, `home/HomeRail.jsx`,
    `DiscoveryRails.jsx`, `TitleInfoModal.jsx`, `StillWatching.jsx`, `Toast.jsx`,
    `ConfirmDialog.jsx`, `Popover.jsx`, `GlobalShortcuts.jsx`, `EmptyState.jsx`,
    `RouteFallback.jsx`, `ErrorBoundary.jsx`, `SEO.jsx`, `settings/` (`Toggle`,
    `SegmentControl`, `SettingRow`, `SettingsDropdown`, `ServerOrderList`),
    and `browse/` (`SearchField`, `PillAction`).
- `src/hooks/` — custom React hooks: `useUserData.js`, `useDetailView.jsx`,
  `useRailArrows.js`, `useScrollRestoration.js`, `useVirtualRenderAdapter.js`,
  `useFeedSentinel.js`, `useTitleLogo.js`, `useDialogA11y.js`, `useContainerSize.js`,
  `collectionMorph.js`.
- `src/context/` — React contexts: `AuthContext.jsx` + `auth.js`,
  `PreferencesContext.jsx` + `preferences.js`, `NotificationsContext.jsx` + `notifications.js`.
- `src/constants/` — canonical single sources: `routes.js` (`ROUTES` + semantic
  path builders/matchers), `navigation.js` (`NAV_ITEMS`), `settings.js`,
  `playerUi.js` (`PLAYER_SPEEDS`, `ASPECT_RATIOS`, `hudMetrics`), `sources.js`,
  `rivoServers.js`, `motion.js`, `theme.js`.
- `src/tvos/` — primary tvOS 27 surface components (`HomeScreen`, `MoreInfoPage`,
  `ProviderApp`, `MusicApp`, `SearchInterface`, `SettingsApp`, `ControlCenter`,
  `MediaPlayer`, `ScreenSaver`, `FocusManager`), services (`tmdb`, `music`,
  `ambient`, `weather`), `streamlyBridge.js`, and `src/tvos/styles/*`.
- `src/styles/` — `web.css` (web shell / collection / error / verify-email styling)
  and `apple-player.css` (Liquid Glass player layout + animation styles).
- `src/utils/` — shared utilities (`debugLogger.js`, `index.js`, `artwork.js`,
  `audioLabels.js`, `chunkRecovery.js`, `color.js`, `contentTags.js`,
  `genreResults.js`, `highlightMatch.js`, `hlsCueTags.js`, `hlsPlaylist.js`,
  `mergeRemote.js`, `metaFacts.js`, `notificationEngine.js`, `platforms.js`,
  `posterCache.js`, `preferencesSnapshot.js`, `ratings.js`, `resumeProgress.js`,
  `safeJson.js`, `searchRanking.js`, `skipMarkers.js`, `sourceBandwidth.js`,
  `storedNumber.js`, `streamTuning.js`, `subtitleEngine.js`, `titleDetails.js`).
- `src/__tests__/` — vitest suites covering routes, person details, Apple-TV
  player, tvOS details & settings, style contracts, HLS loader, API functions,
  and security guards (`src/test/setup.js` holds shared jsdom shims).
  `src/queryClient.js` — QueryClient + global `QueryCache.onError` logger. `src/main.jsx` — boot
  diagnostics + global error hooks.
- `api/` — Vercel serverless functions (not bundled to the client). **Every `.js`
  file under `api/` becomes its own deployed function**, so this directory holds
  endpoints and nothing else — shared modules live in `server/`. The Hobby plan
  caps a deployment at 12 functions, and the 6 helpers that once sat in `api/lib/`
  were silently consuming half that budget as six publicly-invokable no-op routes.
  `src/__tests__/apiModules.test.js` enforces both halves of that rule (count ≤ 12,
  no nested modules), so a stray helper fails CI instead of failing the build.
  `api/health.js` is the shallow liveness probe for the keepalive cron. The cron
  warms `/api/health`, `POST /api/stream {"action":"capabilities"}`,
  `/api/tmdb/configuration` and the worker `/health` with body assertions:
  every function has its own cold start, and the old `/health` ping resolved
  to `index.html` through the SPA rewrite, so it warmed nothing.
- `server/` — shared server-side modules, outside `api/` so Vercel bundles them
into each function through the import graph instead of deploying them as
   endpoints: `db` (Mongo pool), `logger` (`withLog`), `rateLimit`, `syncToken`,
   `passwords`, `verifyToken`, `mailer`, `users`, `publicCollections`, `ssrf`,
   `net`.
  `api/tmdb.js` is the TMDB passthrough proxy — the reason
  visitors on ISPs that block `api.themoviedb.org` still get data. Its edge
  cache is `s-maxage=1800, stale-while-revalidate=86400`: rails are identical
  for every visitor of a region for far longer than 5 minutes, so the CDN (not
  the function) absorbs the repeated catalogue sweeps. That TTL is the
  region-independent lever and the one that matters most — the CDN caches per
  POP whatever region the function runs in. The function is additionally pinned
  to `bom1` (Mumbai) via `functions."api/tmdb.js".regions` in `vercel.json`, so
  on a plan without Fluid Compute it starts near the audience that needs the
  proxy. If Fluid Compute is enabled for the project (it is the default for new
  projects) Vercel places the function near the incoming request instead and the
  pin is inert — which is acceptable, because the edge cache is doing the work.
  `api/stream.js` resolves the native servers' HLS ladders and proxies
  media segments for playback (single-URL Range chunks under Vercel's 4.5MB
  cap; allowlisted embed hosts + DNS-resolved SSRF guard + an issued-host
   registry that refuses to relay a host this instance never saw; stateless,
   nothing persisted). The registry groups hosts by a public-suffix-aware
   registrable domain, so admitting one `*.workers.dev` tenant cannot open the
   relay to a sibling tenant. It owns only routing and the provider walks;
  the two cross-cutting concerns it used to inline now live beside it:
  - `server/ssrf.js` — the only sanctioned way to name an outbound host.
    `assertPublicDestination` is called for the first hop *and* every redirect
    hop, and refuses a URL unless the scheme is http(s) and **every** resolved
    address is public (loopback, RFC1918, CGNAT 100.64/10, link-local incl.
    `169.254.169.254`, IPv6 ULA/`fe80::/10`, multicast, and IPv4-mapped /
    IPv4-compatible IPv6 in BOTH encodings — the dotted `::ffff:127.0.0.1` and
    the hex `::ffff:7f00:1`/`::ffff:a9fe:a9fe` all decode to the v4 rules, since
    the hex metadata address previously slipped through). The literal blocklist
    is only the cheap first pass; the resolved-address check is what actually
    stops a public name pointing inward.
  - `server/net.js` — the single outbound HTTP path: browser-shaped headers,
    the manual redirect walk, the response-size ceiling and the Range-chunk
    reader the byte relay depends on.
  Both are pure and unit-tested (`src/__tests__/ssrfGuard.test.js`), which the
  inline versions never were. `src/__tests__/apiModules.test.js` imports every
  `api/` endpoint and every `server/` module so a broken import graph fails CI
  instead of production, and
  `src/__tests__/streamHandler.test.js` drives the handler itself (preflight,
  method rejection, unknown action, malformed body, and every action without a URL
  answering a structured `{ok:false}` envelope) so a function that fails to load
  can never again present as a per-title "no stream".
  Root: `index.html` (fonts/CDN preconnect, SW cache-buster), `vite.config.js`
  (vendor chunk split + a dedicated lazy `hls-vendor` chunk so the player is not
  on the critical path, `@/` path alias, `/api/tmdb` dev proxy), `vercel.json`
  (`/api/tmdb/(.*)` proxy rewrite + SPA rewrite + cache headers), `.env` / `.env.example`.
- `public/sw.js` — the service worker (untranspiled, registered from `public/boot.js`).
  Its fetch handler's first rule is that **a non-GET request is never intercepted**:
  `Cache.put()` accepts GET only, so letting a POST reach any caching branch throws
  `Request method 'POST' is unsupported` as an unhandled rejection (this actually
  happened for every `/api/stream` POST). Ordering after that: cross-origin
  passes through, `/api/` passes through (the client owns its failover and timeouts),
  navigations are network-first with a cached shell, content-hashed `/assets/*` are
  cache-first (immutable, so a hit can never be stale), and everything else
  same-origin is cache-first. Background cache writes are best-effort and never
  reject: a full quota must not cost the visitor the response. `wsrv.nl` posters are
  the one cross-origin exception (stale-while-revalidate, for offline viewing).
  `src/__tests__/serviceWorker.test.js` imports the real file with stubbed
   `self`/`caches` and pins that routing, so the invariant is enforced, not assumed.

**Home feed order (frozen product contract, 2026-11-12):** Continue Watching →
Movies on `<provider>` → TV Series on `<provider>` → Because you watched →
My List → Trending Movies → Trending Series → ten rotating domain rails →
"Explore all" (the viewer's own rows lead; the catalogue rails follow). There is no Top 10 row anywhere in the app, no genre showcase and
no static Top Rated row. The provider lists live in
`src/data/homeRailDomains.js` (`STREAMING_PROVIDERS`, TMDB watch-provider ids for
the US catalogue) and the rotating recipes live in the same module: a
`mulberry32` PRNG seeded by the local date (`homeRailDayKey`) shuffles them and
picks ten, alternating film/series, so the tail of the page is stable for a whole
day and different the next one — it never re-orders mid-session. Each recipe is
declarative (`genreIds`, `minVotes`, `decade`/`recentYears`, `language`,
`runtimeGte`, `sortBy`) and is resolved by `movieService.getDiscoverRail`, which
keeps the browse filter contract of `getDiscover` untouched. Rail rows fetch only
when they come near the viewport and hide themselves below six titles.

## 4. Six architecture decisions + why

1. **Same-origin TMDB through a thin Vercel proxy, direct fallback** — removes
   the old NestJS/Render hop (latency, cold starts, proxy stalls). `/api/tmdb`
   injects the server-side key and stays off the quota path via edge caching;
   `tmdbClient` falls back to `api.themoviedb.org` directly if the proxy 404s
   or gateway-errors. The same tiny serverless surface hosts email auth`r
   (`api/register.js` + `api/verifyEmail.js` + `api/login.js`), cloud sync (`api/sync.js`, HMAC +
   MongoDB), public collections (`api/publicCollections.js`) and native stream
   resolution + relay (`api/stream.js`, allowlisted hosts + SSRF guard). Everything
   else stays client-side.
2. **React Query as the data cache with per-key logging** — `staleTime` 5–10
   min, 1 retry (0 for quota-sensitive OMDb/ratings), `QueryCache.onError`
   global log. Every failed/empty query is console-traceable to its key.
3. **localStorage instead of Firebase for personal state** — no backend to
   operate; anonymous-first; syncs across tabs. Trade-off: per-device only until
   an email account exists.
4. **`normalizeResult` as the single domain contract** (`id: movie-<n>/tv-<n>`,
   `posterUrl/backdropUrl`, `imdbRating`, `isSeries/type/mediaType`) — every
   page/rail assumes this shape; `asArray`/`EMPTY_ARRAY` guards the rest.
5. **Central `debugLogger` (`[Streamly][scope]`) + silent-failure ban** — no
   bare `catch {}` on data paths; fallbacks (text title, monogram tile, TMDB
   score alone, stills instead of frames) are logged at warn/debug so "empty
   screen" always has a console trail.
6. **Fluid motion is compositor-only + reduced-motion first** — UI animation
   rule: `transform`/`opacity` only in motion (no `width`/`height`/`left`/
   `top`/`filter`/`box-shadow` in continuous loops), explicit CSS transition
   property lists (never `transition: all`), and `will-change` only on elements
   an animation actually runs. `MotionConfig` is reducedMotion-aware app-wide
   (`App.jsx`), and key controls (`Button`, `Chip`, `DiscoveryPage`, player
   overlays) branch cleanly on reduced motion.
7. **The visual/motion contract is `streamly_2.0.html`** — root file is the
   target UI, not a reference (user order 2026-11-25). Exact values:
   `220/300/400/640ms` state/tap/reveal/content, `620ms` root View Transition,
   `780ms` shared poster, `520ms` nav, `55ms` stagger,
   `cubic-bezier(.4,0,.2,1)` View Transition ease,
   `cubic-bezier(.22,1,.36,1)` ordinary ease,
   `cubic-bezier(.34,1.25,.64,1)` spring; shimmer `1.8s`, hero rotation `9s`,
   detail dwell `1090ms` (`640 + 55*6 + 120`). `vt(f)` owns route changes,
   nav/search snapshots are hidden, the shared token is
   `${scope}:${index}:${id}` (React: `data-detail-token`), and reverse restores
   page/rail scroll, source rail, hero index, and focus before the final
   snapshot. The full-width 1.0 details hero is the correct shared target.
   Only visual/motion behaviour transfers — `normalizeResult`, query keys,
   Streamly localStorage keys, routes, and the desktop-only web target stay
   frozen. See `vibecoder.md` §6 for the enforced checklist.

