/* ── Server catalogue — ONE ordered list for the whole app ────────────────
   These are the rows the player's Servers menu shows.

   Why the display name is generic ("Server 1"…) and not the provider's own
   name: a viewer's choice here is a *capability* decision (4K? multi-audio?),
   not a brand decision. Naming the backends invited comparing hosts instead of
   comparing what you actually get, and it was also a poor way to talk about
   them out loud. `provider` is kept for logs/debugging only and is never
   rendered.

   This list is deliberately the single source of truth for BOTH the number and
   the capability line. It used to be inline in NativePlayerView, and a second
   sheet once labelled the same provider with a different number from an older
   scraper rotation — the same provider was two different numbers in two
   surfaces. Add or remove a server HERE and every surface renumbers itself.

   `tag` is the small grey capability line under each row (12px, 50% white):
   what the viewer actually gets from this server — the quality ceiling and the
   audio situation. It states audio as "original" or "multi"; it deliberately
   does not use the word "dubs", because what matters when picking a server is
   whether other audio exists, not what to call it. */

/* Imported as a NAMED binding, without the `.js` extension, because that is
   how every consumer imports it — and vitest keys its `vi.mock` registry off the
   specifier AND the binding shape. A default import here resolves differently
   and silently bypasses tests that mock the download service (it did, and the
   real resolver went to the network mid-test). */
import { streamResolve } from "../api/streamResolve";
import { raceSources, preferredSourceKey } from "../api/fastStartEngine";
import { getDaobanServer } from "./daobanServers";
import { ZXC_SUBSERVERS, getZxcServer } from "./zxcServers";
import { getRivoServer, RIVO_SUBSERVERS } from "./rivoServers";
import { logDebug } from "../utils/debugLogger";

/* Order matters twice over: it is the display number AND the auto-rotation
   order, so a row that is unreliable belongs late.

   MEASURED STATUS 2026-10-03 — every row driven through the REAL handler against
   the REAL provider, for movie 27205 AND tv 1399 S1E1, then walked the way the
   player walks it (`action:"playlist"` -> `action:"segment"`, a real byte sip),
   so a row is only called working if it actually serves bytes:

     zxc centaurus  OK  3 variants TOP 1080p, 3 audio tracks, 1480 movie /
                         739 episode segments, segments 200 with 40000 real
                         ISO-BMFF bytes (`styp`)
     zxc andromeda  OK  3 variants TOP 1080p, 1480 segments, real fMP4 bytes
     zxc meow/Ursa  OK  1 variant at 800p, 1778 segments, real bytes
     zxc atlas      OK  manifest 200, 741 segments, real bytes — but its
                         single variant declares NO resolution, so no ceiling
                         is claimed for it
     zxc milkyway   DEAD dropped — retired upstream, manifest 403s
     vidrack agg    OK  measured row-by-row before publishing — every row in
                         the menu now proven to serve real media bytes, because
                         a listed row that cannot deliver its AES key plays a
                         running timer and no picture
     vidsrc         GONE removed 2026-10-03 — re-verified DEAD first
                         (movie 27205 and tv 1399 s1e1 both answer
                         HTTP 200 {ok:false, code:"no-source"})
     nhd            GONE removed 2026-10-03 — re-verified DEAD first
                         (same two titles, same honest no-source verdict)

   Every ZXC row was dead for ONE reason: the token mint had been RENAMED
   upstream from `POST /backend/meow` to `POST /backend/fuckyou` ("meow" is now a
   SERVER name — "Ursa" — not an endpoint), so the old path 404'd. That single
   path is fixed in api/stream.js; the rows below were re-verified after. The
   mint has been renamed twice since (latest: 2026-10-06) — the current string
   is `ZXC_MINT_PATH` in `api/stream.js`, re-discovered from the shipped embed
   chunk by the procedure recorded next to it.

   ROSTER 2026-11-15 (re-measured) — three rows, each driven through production
   (`/api/stream`, strict single-server pins on movie 1101383 and 1339713, plus
   client-exact auto+prefer payloads on tv 1399 S1E1):

     Server 1 RIVO       served 3/3 titles, 1080p, and the ONLY row that
                         returned alternate audio (3–5 tracks incl. the original
                         on 1101383). Every one of its bytes rides the relay
                         (its segment CDN sends no ACAO) — a throughput fact,
                         not a fault.
     Server 2 Valstrax   served 3/3, 1080p, no alternate audio.
     Server 3 Alatreon   served 3/3, TS bytes with no height metadata, no
                         alternate audio.

   RIVO RE-MEASURED 2026-11-19 — the provider still advertises ids 1–9 on
   `/api/servers?v=7`, but the live source rows moved again: library/server 1
   was empty on movie 27205, movie 1339713, movie 1149791 and tv 1399 S1E1;
   server 3 served 3/4 (one `auto` HLS row, direct), server 5 served 4/4
   (10–17 HLS rows, 1080p/4K, untagged), and server 6 served 1/4
   (1080p/720p/480p). Servers 2/4/7/8/9 were empty on all four. The handler
   therefore discovers the roster on every Server 1 miss, tries the measured
   fast ids (3/5/6) first, then every other advertised id, and finally the
   provider's aggregate source. No hardcoded sibling list is authoritative.

    ZXC Ursa was REMOVED here (2026-11-15) after re-measuring 0/3: every title
    answered "HLS links unreadable" or a 502 from its segment host. ZXC Orion
    (briefly a fifth row the same day) went the same way at 0/3, and the ZXC
    family returned no dubbed tracks on any measured title — so neither row
    could keep the "Multi audio" promise it advertised. Atlas and Daedalus had
    already been retired on the same evidence. Server 1 (RIVO) is therefore the
    only multi-audio row in the catalogue.

    ZXC Orion and ZXC Atlas were RETIRED here because both strict pins failed
   on both titles ("ZXC <server> manifest unreadable"). Keeping them in the
   menu made every "pick Server 2/3" wait 5-10s only to fall through to
   Valstrax, and their "Multi audio" tag described a feature no probe could
   reproduce: the ZXC family returned 0 dubbed tracks on every title measured.
   The numbers below are contiguous again (the same precedent as the VidRack
   retirement further down). The provider still rotates its own roster
   (api/stream.js `parseZxcRoster`); a backend that returns stays reachable
   through the rotation even when it has no menu row.

   Server 1 is NOT ZXC (2026-11-02): RIVO's multi-audio backend took the slot —
   one master PER LANGUAGE (`audioTracks`), each a real 1080p HLS ladder.

   Server 5 (VidRack) was removed on 2026-10-04 after being measured dead: every
   ladder it published was AES-128 and the key host (`api.dlproxy.com`) answers
   403 to us, so the honesty gate dropped every row and the source could only
   ever report "no playable source". It also cost a 13-25s aggregate resolve and a
   28s full-ladder budget on every failover, which is the stall this cut removes.
   Its 4K claim came from `vidcore.io`, a DIFFERENT host that refuses Vercel
   outright with a 403 from both iad1 and bom1 — unreachable server-side, so it
   was never deliverable through this row either.

   The ONLY 4K in this catalogue was vidcore.io's own ladder, and vidcore.io
   refuses Vercel outright with a 403 from both iad1 and bom1, so that ladder is
   unreachable server-side. CineSrc went with its Chrome mint service — no
   serverless function can mint fingerprint-bound tokens. */
export const PLAYER_SOURCES = [
  /* Server 1 is RIVO's umbrella row (rivo.st / f.rivo.st). Its library can
     serve one master PER LANGUAGE for the Audio menu, while some live siblings
     serve independent 1080p/4K rows with no language tags at all. It leads the
     menu because it is the only row measured to return alternate tracks
     (2026-11-15) and the provider's own roster is the widest live net. */
  {
    key: "rivo-1",
    label: "Server 1",
    // The library is not always the row that answers: on 2026-11-19 it was
    // empty while server 3/5/6 served. Both capabilities are therefore
    // conditional, and the row is still RIVO either way.
    tag: "Up to 4K · Multi-audio · 4 backends",
    provider: "RIVO",
    server: "1",
    /* Server 1 means RIVO, full stop. This row used to catch every RIVO miss
       and replay the request on ZXC Valstrax, so an explicit Server 1 pick
       silently became Server 2. The RIVO handler now discovers
       `/api/servers?v=7` and tries the provider's own live ids before the
       aggregate source; a real RIVO outage must surface as a no-source on
       Server 1, not as a different provider. The no-pick AUTO_SOURCE path
       keeps its own documented RIVO → Server 2 fallback. */
    // Which of RIVO's four backends (Oracle/Phoenix/Kraken/Titan) answers is
    // chosen in the cloud picker (`constants/rivoServers.js`) — the same pattern
    // Server 2 uses for ZXC and Server 4 for Daoban. Sent as `server`, so the
    // named backend is tried first and the provider's own live roster follows.
    resolve: (a, o) =>
      streamResolve.resolveRivo({ ...a, server: getRivoServer() || "1" }, o),
  },

  /* The ZXC backends, each kept as its OWN row so the Servers menu
     can target one directly instead of auto-rotation racing to a winner. Some
     rows ship DASH, which the server transcodes to an HLS fMP4 master (no remux,
     no per-byte work) so hls.js can ABR and mux just like native HLS.

     Every ZXC row resolves with `prefer:"<backend>"` (not `server`): the picked
     backend is tried FIRST and, when it has no source, the SAME request walks
     the health-ordered rotation — the fast fallback that replaces the old dead
     end. The response echoes whichever backend actually served it, and the player
     re-derives that row via `sourceByServer`. */
  /* Server 2 is the whole ZXC family: five backends (`andromeda`, `orion`,
     `milkyway`, `atlas`, `berkas`) behind ONE menu row. Which backend answers is
     chosen in the player's cloud picker (see `constants/zxcServers.js`), the
     same pattern Server 4 uses for Daoban's mirrors — the backends differ in
     capacity, not capability, so numbering them 2-6 would bury the real rows.
     The pick is sent as `prefer`, so an empty backend falls through the family
     instead of dead-ending. */
  {
    key: "zxc-andromeda",
    label: "Server 2",
    tag: "Up to 1080p · Original audio · 5 backends",
    provider: "ZXC",
    server: "andromeda",
    resolve: (a, o) =>
      streamResolve.resolveZxc({ ...a, prefer: getZxcServer() || "andromeda" }, o),
  },
  {
    key: "zxc-orion",
    label: "Server 3",
    tag: "Up to 1080p · Fast mirror · Original audio",
    provider: "ZXC Orion",
    server: "orion",
    resolve: (a, o) => streamResolve.resolveZxc({ ...a, prefer: "orion" }, o),
  },
  /* Daoban: ONE row over FIFTEEN backends. Which one to ask is chosen from the
     player's cloud picker (top corner), not from the Servers menu — the menu is
     for capability differences, and these are mirrors of one catalogue. An
     empty selection means "let the provider pick", which is its own default. */
  {
    key: "daoban-1",
    label: "Server 4",
    tag: "Up to 1080p · Cloud fleet · Direct MP4",
    provider: "Daoban",
    server: "daoban",
    resolve: (a, o) => streamResolve.resolveDaoban({ ...a, server: getDaobanServer() }, o),
  },
  /* Koddo: one row over the vidnest embed Koddo's own client builds from a
     TMDB id. The native Koddo player is Turnstile-gated, so the handler tries
     the two vidnest backends that answer server-side without a gate
     (`primesrc`, then `primesrc-prem`) and returns a relay-only HLS master.
     The two backends are tried inside one request, so this row has no
     cloud picker. */
  {
    key: "koddo-1",
    label: "Server 5",
    tag: "HLS · Original audio",
    provider: "Koddo",
    server: "koddo",
    resolve: (a, o) => streamResolve.resolveKoddo(a, o),
  },
];


export const DEFAULT_SOURCE_KEY = "rivo-1";   /* The automatic rotation's mount. When the viewer has NOT picked a row, the
   player resolves through THIS instead of walking the rows above. A real pick
   (a server row in PLAYER_SOURCES) always wins over this sentinel — the player
   only falls back to AUTO_SOURCE when no server was chosen, which is the same end
   state as picking "Server 1" when Server 1 is the DEFAULT_SOURCE_KEY, so the no-pick
   start and the explicit Server 1 start land on the same real row. (Before this the
   no-pick path walked every ZXC backend internally and resumed on whichever one answered
   first, which could surface a later row and make the Servers menu sit on, e.g.,
   "Server 7" with no pick at all.) `key` is a sentinel (never in PLAYER_SOURCES, so it
   never shows in the menu) and after a resolve the player re-derives the REAL row from
   the server the backend chose (`sourceByServer`), so the Servers menu still reflects
   truth. */
export const AUTO_SOURCE = {
  key: "__auto__",
  label: "Auto",
  tag: "Best available",
  provider: "RIVO → ZXC auto",
  fallbackSources: PLAYER_SOURCES,
  /* Playback always OPENS on Server 1. The old fast-start race asked a
     remembered row and Server 2 beside Server 1 and let whichever answered
     first start, so an unpicked play could visibly begin on a later server
     (the measured Server 2 film wins). Server 1 is the product's default and
     the multi-audio row, so it now gets the first attempt alone. Only after
     Server 1 actually fails do the remaining rows race as the fallback; the
     remembered row still leads that fallback, but it can never pre-empt
     Server 1. See `src/api/fastStartEngine.js`.

     `startOnly` is the WARM contract (details-page prefetch): mint Server 1
     and nothing else. A warm token outlives the click by minutes, so a
     fallback row captured in it would become the START of a later play even
     though Server 1 was never retried. A failed start-only warm simply clears
     and the player's own attempt loop retries Server 1, then falls back. */
  resolve: async (a, o) => {
    const primary = sourceByKey(DEFAULT_SOURCE_KEY);
    try {
      // A single-row race keeps the engine's AbortError/winner-memory contract
      // (and the caller's timeout) intact while guaranteeing the first attempt.
      const { def, result } = await raceSources([primary], a, o);
      return { ...result, server: result.server || def.server };
    } catch (error) {
      // AbortError = resolve was cancelled (route change or manual server pick
      // mid-flight). A stale run must never fall through and start a stream.
      if (error?.name === "AbortError") throw error;
      // Never let a prefetched FALLBACK row become the start of a play.
      if (o?.startOnly) throw error;
      // Server 1 had no source or failed: race the remaining rows. The row that
      // served this title last time leads them, then the fixed menu order.
      const remembered = preferredSourceKey(a);
      const racers = [remembered, ...PLAYER_SOURCES.map((row) => row.key)]
        .map((key) => (key ? sourceByKey(key) : null))
        .filter(Boolean)
        .filter((row) => row.key !== DEFAULT_SOURCE_KEY)
        .filter((row, i, all) => all.findIndex((r) => r.key === row.key) === i);
      if (!racers.length) throw error;
      const { def, result } = await raceSources(racers, a, o);
      logDebug("stream", "Server 1 failed — fell back to another row", {
        won: def.key,
        error: error?.message,
      });
      // Name the row that actually served, so the Servers menu can re-derive it.
      return { ...result, server: result.server || def.server };
    }
  },
};


/* Every live server label, in menu order. A saved `serverOrder` from before a
   retirement can still name a row that no longer exists (Server 6/7 = VidSrc,
   NHD), so the preferences sanitizer validates against THIS list instead of a
   hardcoded 1..8: a retired row is dropped on boot rather than lingering in the
   Settings drag list as something the player will never resolve. */
export const PLAYER_SOURCE_LABELS = Object.freeze(PLAYER_SOURCES.map((s) => s.label));

/* Look a server up by key. Returns null for an unknown key so callers can
   decide their own fallback instead of silently resolving to Server 1. */
export function sourceByKey(key) {
  if (!key) return null;
  return PLAYER_SOURCES.find((s) => s.key === key) || null;
}

/* Look a source up by the PROVIDER's own server name (the value the resolver
   echoes back after an automatic resolve). Lets the player map "the backend
   chose andromeda" back onto the Server 2 row so the Servers menu highlights
   the row that is actually playing. Null for an unknown/absent name. */
const ZXC_BACKEND_SERVERS = new Set(ZXC_SUBSERVERS.map((s) => s.server));
const RIVO_BACKEND_SERVERS = new Set(RIVO_SUBSERVERS.map((s) => s.server));

export function sourceByServer(server) {
  if (!server) return null;
  const exact = PLAYER_SOURCES.find((s) => s.server === server);
  if (exact) return exact;
  /* Every other ZXC backend (milkyway/atlas/berkas) plays through the Server 2
     row, because that is the row it was resolved from — the backend itself is
     named by the cloud picker, not by a menu row. */
  if (ZXC_BACKEND_SERVERS.has(server)) return sourceByKey("zxc-andromeda");
  /* RIVO's four backends (Oracle/Phoenix/Kraken/Titan) all play through the
     Server 1 row; the backend itself is chosen in the cloud picker. */
  if (RIVO_BACKEND_SERVERS.has(server)) return sourceByKey("rivo-1");
  return null;
}

/* Display label for a key, with an explicit fallback. Never throws and never
   returns undefined, because these strings land in status text. */
export function sourceLabel(key, fallback = "That server") {
  return sourceByKey(key)?.label || fallback;
}
