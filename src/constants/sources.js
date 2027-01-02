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
import { getRivoServer, RIVO_SUBSERVERS } from "./rivoServers";
import { logDebug } from "../utils/debugLogger";

/* Order matters twice over: it is the display number AND the auto-rotation
   order. The roster is THREE rows:

     Server 1 — RIVO (rivo.st / f.rivo.st): one master PER LANGUAGE for the
                Audio menu, with RIVO's four backends behind the cloud picker.
     Server 2 — Koddo (koddo.to -> vidnest embed): relay-only HLS master with
                its own audio renditions.
     Server 3 — WolfTV (wolftv.st -> VidBolt embed): HLS master with an
                in-manifest multi-audio group and a separate 4K source choice.

   ZXC/VIDSTUCK (old Server 2/3) and Daoban (old Server 4) were removed on
   2027-01-01 together with their sub-servers: the ZXC mint contract kept
   drifting and no measured title exposed alternate audio, and Daoban only ever
   served progressive MP4 with no alternate audio. */
export const PLAYER_SOURCES = [
  /* Server 1 is RIVO's umbrella row (rivo.st / f.rivo.st). Its library can
     serve one master PER LANGUAGE for the Audio menu, while some live siblings
     serve independent 1080p/4K rows with no language tags at all. It leads the
     menu because it is the only row measured to return alternate tracks
     and the provider's own roster is the widest live net. */
  {
    key: "rivo-1",
    label: "Server 1",
    tag: "Up to 4K · Multi-audio · 4 backends",
    provider: "RIVO",
    server: "1",
    /* Server 1 means RIVO, full stop. The RIVO handler discovers
       `/api/servers?v=7` and tries the provider's own live ids before the
       aggregate source; a real RIVO outage must surface as a no-source on
       Server 1, not as a different provider. The no-pick AUTO_SOURCE path
       keeps its own documented fallback through the remaining rows. */
    // Which of RIVO's four backends (Oracle/Phoenix/Kraken/Titan) answers is
    // chosen in the cloud picker (`constants/rivoServers.js`). Sent as `server`,
    // so the named backend is tried first and the provider's own live roster
    // follows.
    resolve: (a, o) =>
      streamResolve.resolveRivo({ ...a, server: getRivoServer() || "1" }, o),
  },

  /* Koddo: one row over the vidnest embed Koddo's own client builds from a
     TMDB id. The native Koddo player is Turnstile-gated, so the handler tries
     the two vidnest backends that answer server-side without a gate
     (`primesrc`, then `primesrc-prem`) and returns a relay-only HLS master.
     The two backends are tried inside one request, so this row has no
     cloud picker. */
  {
    key: "koddo-1",
    label: "Server 2",
    tag: "HLS · Original audio",
    provider: "Koddo",
    server: "koddo",
    resolve: (a, o) => streamResolve.resolveKoddo(a, o),
  },

  /* WolfTV: its play page embeds VidBolt as the only playback server. The
     handler reads the embed's short-lived token, resolves VidBolt's
     `/api/resolve`, and returns the main multi-audio HLS master plus the
     separate 4K master as a Source Stream option when the provider lists one.
     No sub-server picker: the VidBolt node is echoed in `backend` for logs. */
  {
    key: "wolftv-1",
    label: "Server 3",
    tag: "Up to 4K · Multi-audio",
    provider: "WolfTV",
    server: "wolftv",
    resolve: (a, o) => streamResolve.resolveWolfTV(a, o),
  },
];


export const DEFAULT_SOURCE_KEY = "rivo-1";   /* The automatic rotation's mount. When the viewer has NOT picked a row, the
   player resolves through THIS instead of walking the rows above. A real pick
   (a server row in PLAYER_SOURCES) always wins over this sentinel — the player
   only falls back to AUTO_SOURCE when no server was chosen, which is the same end
   state as picking "Server 1" when Server 1 is the DEFAULT_SOURCE_KEY, so the no-pick
   start and the explicit Server 1 start land on the same real row. `key` is a
   sentinel (never in PLAYER_SOURCES, so it never shows in the menu) and after a
   resolve the player re-derives the REAL row from the server the backend chose
   (`sourceByServer`), so the Servers menu still reflects truth. */
export const AUTO_SOURCE = {
  key: "__auto__",
  label: "Auto",
  tag: "Best available",
  provider: "RIVO → Koddo → WolfTV auto",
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
   chose oracle" back onto the Server 1 row so the Servers menu highlights
   the row that is actually playing. Null for an unknown/absent name. */
const RIVO_BACKEND_SERVERS = new Set(RIVO_SUBSERVERS.map((s) => s.server));

export function sourceByServer(server) {
  if (!server) return null;
  const exact = PLAYER_SOURCES.find((s) => s.server === server);
  if (exact) return exact;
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
