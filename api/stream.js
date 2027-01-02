// api/stream.js — same-origin media relay for playback (Vercel serverless).
//
// The web app has no backend: native provider playback is relayed through here
// by src/api/nativeHlsLoader.js so CORS/bot-walls don't apply and provider URL
// rotation stays a server concern. Bytes are proxied one request at a time;
// there is no download-assembly path anymore.
//
// Actions (POST JSON):
//   resolveRivo    { type, id, season?, episode?, server? } -> { source, variants, audioTracks } (rivo.st / f.rivo.st)
//   resolveKoddo   { type, id, season?, episode? }           -> { source, variants, audioTracks } (koddo.to -> vidnest HLS)
//   resolveWolfTV  { type, id, season?, episode?, sourceHeight? } -> { source, variants, audioTracks, sourceVariants } (wolftv.st -> VidBolt HLS)
//   availability   { type, id, season?, episode? }           -> { rivo, rivoServers{} } (which RIVO backends HAVE this episode)
//   playlist       { playlistUrl, refUrl? }              -> raw m3u8 text (referer-supplied)
//   segment        { url, refUrl?, range: {start,max} }  -> bytes (octet-stream)
//
// Retired actions (answer a clean 400 bad-action):
//   · `resolve` — the old embed-download resolver. Every embed host it served
//     (CineSrc, VidCore, 2embed, peachify, vidup and friends) was retired with
//     iframe playback.
//   · `resolvevidcore` (Server 5, VidRack) — removed 2026-10-04: every ladder
//     row was AES-128 behind an api.dlproxy.com key host that 403s us, fatal to
//     hls.js.
//   · `resolvezxc`, `zxcintro`, `resolvedaoban` — ZXC/VIDSTUCK and Daoban were
//     retired with their server rows (2027-01-01); RIVO (Server 1), Koddo
//     (Server 2) and WolfTV (Server 3) remain.
//   · `capabilities` — the ZXC-only transport probe; gone with ZXC.
//   · `manifest` — redundant now that hls.js parses playlists itself.
//
// Byte transport notes:
//   · Vercel caps a function's request/response body at ~4.5MB, so `segment`
//     fetches ONE URL AT A TIME in bounded Range chunks (≤ ~3.5MB each); the
//     client loops until the server's `x-streamly-more` header says the file
//     ended.
//
// Security:
//   · EVERY upstream request — redirects included — is DNS-resolved and every
//     resolved address must be public (server/ssrf.js; this closes the
//     decimal/hex-IP literal bypass like "http://2130706433/" that a
//     string-based hostname blocklist never sees).
//   · `playlist`/`segment` are further gated on the issued-host registry below
//     so this public endpoint cannot be used as an open proxy or SSRF tunnel:
//     only hosts a resolveRivo/resolveKoddo/resolveWolfTV actually minted, hosts
//     this instance has already relayed, or the trusted CDN origins are allowed.
//   · Response size caps bound bandwidth (a runaway "playlist" can't pull the
//     whole internet through us).
//   · Nothing is persisted; the function is a stateless pipe.

import crypto from "node:crypto";

import {
  parseMasterPlaylist,
  parseMediaPlaylist,
  parseAudioGroups,
  resolutionLabel,
} from "../src/utils/hlsPlaylist.js";
import { rateLimit, tooManyRequests, clientIp } from "../server/rateLimit.js";
import { countUsage } from "../server/usage.js";
import { assertPublicDestination } from "../server/ssrf.js";
import { applyCors } from "../server/cors.js";
import { logDebug, logInfo, logWarn, logError } from "../src/utils/debugLogger.js";
import {
  json,
  fetchUpstream,
  fetchRangeChunk,
  RANGE_CHUNK_BYTES,
  MEDIA_RELAY_EXTRA_HEADERS,
} from "../server/net.js";

export const config = { maxDuration: 60 };

// Request bodies are tiny (an action + a URL + a range). Anything near this is
// garbage; refusing it before any relaying keeps the function from acting as a
// free proxy pipe for arbitrary payloads.
const MAX_REQUEST_BODY_BYTES = 512 * 1024;


/* Issued-host registry — the fine-grained gate behind the open-relay fix.
   `playlist`/`segment` are public, so without a gate they relay ANY public URL
   (a free open proxy for anonymous callers), and SSRF resolution alone cannot
   see that. Resolution: a host is allowed when
     · its REGISTRABLE DOMAIN (last two labels — which already groups rotating
       sibling subdomains like cdn1.x/cdn2.x into one admission) is in the
       registry, or
      · it is one of the always-trusted origins:
          b-cdn.net      — a dedicated media CDN platform whose subdomains
                           rotate per title
   The registry is populated by:
     · `resolveRivo` / `resolveKoddo` / `resolveWolfTV` issuing EVERY upstream
       host they touch (masters, variants, audio renditions, subtitles),
     · a successful `playlist`/`segment` relay re-issuing the host it just
       served (self-bootstrap), so provider CDN rotation that only shows up
       mid-session is admitted the moment the client actually reaches it.
   Registration holds for a bounded TTL and is purely in-memory: other warm
   instances are cold — a fresh instance admits nothing but the two trusted
   origins until it has served its first resolve, which is exactly the fence we
   want (an open relay is a many-instances problem, so it must right by every
   instance's own memory, not by a global allowlist that can never keep up). */
const ISSUED_HOST_TTL_MS = 30 * 60_000;
// TTL pruning only runs on lookup, so a body that references thousands of URLs
// (issueHostsInText) could bloat the maps between lookups. A hard cap is a cheap
// backstop for that burst case.
const ISSUED_HOST_MAX = 4096;
const ALWAYS_ALLOWED_HOST_ROOTS = new Set(["b-cdn.net"]);
/* Public-suffix entries holding MORE than one label. `labels.slice(-2)` is only
   right for a single-label TLD: for a Cloudflare `*.workers.dev` host (or
   `pages.dev`, `github.io`, …) it folds every tenant onto one shared root, so
   admitting one URL would admit every other tenant's host. These keep the label
   to their left as part of the registrable domain. `b-cdn.net` is intentionally
   absent — it is always-allowed wholesale, so collapsing it there is harmless. */
const MULTI_LABEL_PUBLIC_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "co.jp", "ne.jp", "co.nz", "co.za",
  "com.au", "com.br", "com.mx", "co.in", "com.tr",
  "workers.dev", "pages.dev", "github.io", "gitlab.io", "herokuapp.com",
  "netlify.app", "vercel.app", "web.app", "onrender.com", "fly.dev",
  "cloudfront.net", "fastly.net", "azureedge.net",
]);
const issuedHostRoots = new Map(); // registrable domain -> issuedAt
const issuedHostNames = new Map(); // exact hostname -> issuedAt

function registrableDomain(hostname) {
  const labels = String(hostname || "").toLowerCase().replace(/\.+$/, "").split(".");
  if (labels.length <= 2) return labels.join(".");
  const lastTwo = labels.slice(-2).join(".");
  if (MULTI_LABEL_PUBLIC_SUFFIXES.has(lastTwo)) return labels.slice(-3).join(".");
  return lastTwo;
}

function issueHost(rawUrl) {
  let hostname;
  try {
    hostname = new URL(String(rawUrl || "")).hostname.toLowerCase();
  } catch {
    return;
  }
  const now = Date.now();
  issuedHostNames.set(hostname, now);
  issuedHostRoots.set(registrableDomain(hostname), now);
  if (issuedHostNames.size > ISSUED_HOST_MAX || issuedHostRoots.size > ISSUED_HOST_MAX) {
    pruneIssuedHosts();
    while (issuedHostNames.size > ISSUED_HOST_MAX) {
      issuedHostNames.delete(issuedHostNames.keys().next().value);
    }
    while (issuedHostRoots.size > ISSUED_HOST_MAX) {
      issuedHostRoots.delete(issuedHostRoots.keys().next().value);
    }
  }
}

/* Admit every host a parsed m3u8/MPD body references. */
function issueHostsInText(text) {
  const re = /https?:\/\/[^\s"'<>\\]+/gi;
  let m;
  while ((m = re.exec(String(text || ""))) !== null) issueHost(m[0]);
}

function pruneIssuedHosts() {
  const now = Date.now();
  for (const [host, at] of issuedHostRoots) if (now - at > ISSUED_HOST_TTL_MS) issuedHostRoots.delete(host);
  for (const [host, at] of issuedHostNames) if (now - at > ISSUED_HOST_TTL_MS) issuedHostNames.delete(host);
}

function isHostIssued(rawUrl) {
  let hostname;
  try {
    hostname = new URL(String(rawUrl || "")).hostname.toLowerCase();
  } catch {
    return false;
  }
  const root = registrableDomain(hostname);
  if (ALWAYS_ALLOWED_HOST_ROOTS.has(root)) return true;
  pruneIssuedHosts();
  if (issuedHostRoots.has(root) || issuedHostNames.has(hostname)) return true;
  return false;
}

/* Raw playlist relay for native HLS playback. Returns the playlist TEXT so an
   MSE player (hls.js) can parse levels/audio itself. Same SSRF validation +
   referer supply as `segment`: manifest hosts that gate on the owning player's
   origin 403 a browser fetch, so the server fetches with the source's refUrl
   and hands the text back. Admitted hosts are those this instance issued (see
   the issued-host registry above); unknown hosts are refused before any
   network I/O. Playlists are small; the MAX_TEXT_BYTES cap in fetchUpstream
   still binds. */
async function handlePlaylist(body, res) {
  const playlistUrl = String(body.playlistUrl || "").trim();
  try {
    const u = new URL(playlistUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("bad protocol");
    await assertPublicDestination(u.toString());
  } catch {
    json(res, 400, { ok: false, error: "Invalid playlist URL", code: "bad-url" });
    return;
  }
  // Open-relay fence: a public URL on a host this instance never touched gets
  // no network I/O at all. Anything a resolveRivo/resolveKoddo/resolveWolfTV
  // mints or a successful relay has already served passes.
  if (!isHostIssued(playlistUrl)) {
    json(res, 403, { ok: false, error: "Relay host not authorized this instance", code: "host-not-issued" });
    return;
  }

  try {
    const text = await fetchUpstream(playlistUrl, {
      referer: body.refUrl ? String(body.refUrl) : playlistUrl,
      extraHeaders: MEDIA_RELAY_EXTRA_HEADERS,
    });
    // Self-bootstrap: a playlist the client actually reached admits its own
    // host (and every host its body references) for the rest of the window,
    // so provider CDN rotation that only shows up mid-session keeps playing.
    issueHost(playlistUrl);
    issueHostsInText(text);
    res.status(200);
    res.setHeader("content-type", "application/vnd.apple.mpegurl");
    res.setHeader("cache-control", "no-store");
    res.send(text);
  } catch (error) {
    logWarn("stream", "playlist relay failed", { message: error?.message });
    json(res, 502, {
      ok: false,
      error: "Playlist fetch failed",
      code: "manifest-fetch-failed",
    });
  }
}

async function handleSegment(body, res) {
  const url = String(body.url || "").trim();
  if (!url) {
    json(res, 400, { ok: false, error: "No segment URL", code: "bad-request" });
    return;
  }
  try {
    await assertPublicDestination(url);
  } catch {
    json(res, 400, { ok: false, error: "Invalid segment URL", code: "bad-url" });
    return;
  }
  // Open-relay fence for bytes, same registry as `playlist`. A segment on a
  // host this instance never issued (and that isn't a trusted CDN root) is
  // refused before a single byte leaves the server.
  if (!isHostIssued(url)) {
    json(res, 403, { ok: false, error: "Relay host not authorized this instance", code: "host-not-issued" });
    return;
  }

  const start = Math.max(0, Math.floor(Number(body.range?.start) || 0));
  const max = Math.min(Math.max(1, Math.floor(Number(body.range?.max) || RANGE_CHUNK_BYTES)), RANGE_CHUNK_BYTES);
  const referer = body.refUrl ? String(body.refUrl) : undefined;

  try {
    const { bytes, more } = await fetchRangeChunk(url, {
      start,
      max,
      referer,
      extraHeaders: MEDIA_RELAY_EXTRA_HEADERS,
    });
    // Self-bootstrap (same as `playlist`): a served byte stream is the
    // strongest evidence a host is legit — admit it for the window.
    issueHost(url);
    res.status(200);
    res.setHeader("content-type", "application/octet-stream");
    res.setHeader("cache-control", "no-store");
    res.setHeader("content-length", String(bytes.length));
    res.setHeader("x-streamly-more", more ? "1" : "0");
    res.send(bytes);
  } catch (error) {
    logWarn("stream", "segment relay failed", { message: error?.message });
    json(res, 502, {
      ok: false,
      error: "Segment fetch failed",
      code: "segment-fetch-failed",
    });
  }
}

/* RIVO source resolve — rivo.st's own player backend (f.rivo.st) answers
   `/api/source/{movie|tv}/{tmdbId}?s=&e=&server=` with
   `{ provider, server, sources: [{ url, kind, quality, … }], subtitles }`.
   That is a different upstream contract from Koddo's vidnest embed, so each
   gets its own action instead of being bolted onto one resolver.

   Every RIVO source is itself a MASTER playlist, so the payload is re-shaped to
   the player's contract instead of copied:
     · `source`      = the title's original master (the first row when the roster
                       is fully language-tagged; multiLevelMaster, so hls.js keeps its
                       own ABR and audio groups),
     · `variants`    = that master's real ladder (Quality menu),
     · `audioTracks` = the other language-tagged masters. Server 1 lists one
                       master PER LANGUAGE ("1080p (English)", "1080p (French)"…)
                       which is exactly the sibling-full-manifest dub model the
                       player already switches for alternate audio. The upstream
                       `subtitles` roster rides through untouched. */

const RIVO_SOURCE_BASE = "https://f.rivo.st/api/source";
const RIVO_SERVERS_URL = "https://f.rivo.st/api/servers?v=7";
const RIVO_REFERER = "https://f.rivo.st/";

/* RIVO's server roster is dynamic. Discover it for every library miss
   and only try ids the provider currently advertises. The static list is used
   solely when roster discovery itself fails; it is not evidence that those
   backends are currently healthy.

   The previous "fast" order (3/5/6) came from a November measurement and was
   stale against the December 1 roster (1-4: Oracle, Phoenix, Kraken, Titan).
   Keeping that old priority caused the fallback walk to contradict the
   provider's current ordering and delayed healthy backends. We now preserve the
   live roster order after the requested backend, without a stale fast-id list. */
const RIVO_FALLBACK_SERVERS = ["1", "2", "3", "4"];
const RIVO_ATTEMPT_TIMEOUT_MS = 10_000;
const RIVO_FALLBACK_TIMEOUT_MS = 5_000;
const RIVO_SERVERS_TIMEOUT_MS = 4_000;
const RIVO_TOTAL_BUDGET_MS = 52_000;
const RIVO_BLOCKED_SOURCE_RE = /^(lookmovie|movy)/i;

function rivoHeaders() {
  return {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    accept: "application/json",
    origin: "https://f.rivo.st",
    referer: RIVO_REFERER,
    "sec-fetch-site": "same-origin",
    "sec-fetch-mode": "cors",
    "sec-fetch-dest": "empty",
  };
}

/* "1080p (Brazilian Portuguese)" -> "Brazilian Portuguese". A row with no
   language in parentheses ("Auto", "4K Ultra HD") carries no audio meaning —
   and neither does metadata like "(6.0 Mbps AAC)" or "(HDR)", which some
   provider rows put in the same slot. Only a recognised language is a label;
   otherwise the row is untagged. */
function rivoAudioLabel(quality) {
  const text = String(quality || "");
  for (const group of text.match(/\(([^)]+)\)/g) || []) {
    const label = group.slice(1, -1).trim();
    if (label && rivoLanguageCode(label)) return label;
  }
  if (!/\d/.test(text) && rivoLanguageCode(text)) return text.trim();
  return "";
}

/* RIVO lists subtitle variants in the same roster as the audio masters
   ("1080p (Arabic sub)", "720p (Russian sub)"). They are the SAME audio with a
   different subtitle track, not a dub: treating them as audioTracks put
   "Arabic sub" in the Audio menu, and picking it switched to a subtitle-only
   row that read as "Server 1 has no audio". They stay in the subtitle roster
   the handler already passes through. */
function rivoIsSubtitleVariant(quality) {
  return /\bsub(s|titles?)?\b/i.test(String(quality || ""));
}

/* RIVO names each master's language in its quality label ("1080p (Malayalam)"),
   and its roster is NOT ordered with the film's original first: Premalu
   (tmdb 1149791) lists Hindi first and Malayalam second. Treating sources[0] as
   the original therefore played Hindi under a row the player had labeled
   Malayalam from TMDB (user report: "ours server1 has hindi as malayalam").
   These maps let the handler pick the master the film is actually in and report
   that master's OWN language back in `audioOriginalLang`, so the player labels
   row 0 from the source instead of guessing from TMDB. */
const RIVO_LANG_CODES = {
  english: "en",
  hindi: "hi",
  malayalam: "ml",
  tamil: "ta",
  telugu: "te",
  kannada: "kn",
  bengali: "bn",
  punjabi: "pa",
  marathi: "mr",
  gujarati: "gu",
  urdu: "ur",
  french: "fr",
  german: "de",
  spanish: "es",
  italian: "it",
  portuguese: "pt",
  russian: "ru",
  japanese: "ja",
  korean: "ko",
  chinese: "zh",
  arabic: "ar",
  turkish: "tr",
  vietnamese: "vi",
  thai: "th",
  indonesian: "id",
  malay: "ms",
  polish: "pl",
  dutch: "nl",
  swedish: "sv",
  norwegian: "no",
  danish: "da",
  finnish: "fi",
  czech: "cs",
  hungarian: "hu",
  romanian: "ro",
  greek: "el",
  hebrew: "he",
  ukrainian: "uk",
  persian: "fa",
  yoruba: "yo",
  afrikaans: "af",
  swahili: "sw",
  nepali: "ne",
  sinhala: "si",
  burmese: "my",
  khmer: "km",
  lao: "lo",
  azerbaijani: "az",
  kazakh: "kk",
  uzbek: "uz",
  georgian: "ka",
  armenian: "hy",
  belarusian: "be",
  serbian: "sr",
  croatian: "hr",
  slovak: "sk",
  slovenian: "sl",
  bulgarian: "bg",
  lithuanian: "lt",
  latvian: "lv",
  estonian: "et",
  icelandic: "is",
  irish: "ga",
  welsh: "cy",
  basque: "eu",
  catalan: "ca",
  galician: "gl",
  albanian: "sq",
  macedonian: "mk",
  bosnian: "bs",
};

/* Provider labels do not always use the bare language name. These aliases
   still describe a LANGUAGE; bitrate/codec/HDR metadata never becomes one. */
const RIVO_LANG_ALIASES = {
  brazilian: "pt",
  brazilianportuguese: "pt",
  ptbr: "pt",
  pb: "pt",
  latinamericanspanish: "es",
  latinamerica: "es",
  latamspanish: "es",
  castilianspanish: "es",
  spanishlatino: "es",
  espaol: "es",
  francais: "fr",
  mandarin: "zh",
  cantonese: "zh",
  simplifiedchinese: "zh",
  traditionalchinese: "zh",
  chinesesimplified: "zh",
  chinesetraditional: "zh",
  flemish: "nl",
  norwegianbokmal: "no",
  englishsdh: "en",
  englishus: "en",
  englishuk: "en",
};
const RIVO_LANG_CODE_SET = new Set([
  ...Object.values(RIVO_LANG_CODES),
  ...Object.values(RIVO_LANG_ALIASES),
]);

/* "Malayalam" -> "malayalam" / "TAMIL" -> "tamil" / "pt-BR" -> "ptbr". */
function rivoLangKey(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

/* A language label (or code) to an ISO 639-1 code, "" when unknown. */
function rivoLanguageCode(label) {
  const key = rivoLangKey(label);
  if (!key) return "";
  if (RIVO_LANG_CODES[key]) return RIVO_LANG_CODES[key];
  if (RIVO_LANG_ALIASES[key]) return RIVO_LANG_ALIASES[key];
  if (key.length === 2 && RIVO_LANG_CODE_SET.has(key)) return key;
  return "";
}

function rivoMatchesLanguage(source, wanted) {
  const wantedKey = rivoLangKey(wanted);
  if (!wantedKey) return false;
  const wantedCode = rivoLanguageCode(wanted) || (wantedKey.length === 2 ? wantedKey : "");
  if (!wantedCode) return false;
  const labelCode = rivoLanguageCode(rivoAudioLabel(source?.quality));
  return Boolean(labelCode && labelCode === wantedCode);
}

/* The native player is HLS-only. A missing kind is accepted because older
   RIVO rows omitted it; an explicit mp4/dash row is not playable here. */
function rivoIsHlsSource(source) {
  return Boolean(source && (!source.kind || source.kind === "hls"));
}

/* RIVO's own player drops lookmovie/movy rows; when that is the whole roster
   it keeps the original list instead of turning a served title into no-source. */
function rivoFilterSources(sources) {
  const usable = (Array.isArray(sources) ? sources : []).filter((s) => s && s.url);
  const allowed = usable.filter(
    (s) =>
      !RIVO_BLOCKED_SOURCE_RE.test(String(s.subProvider || "")) &&
      !RIVO_BLOCKED_SOURCE_RE.test(String(s.provider || "")),
  );
  return {
    sources: allowed.length ? allowed : usable,
    filtered: usable.length - allowed.length,
  };
}

/* `/api/servers?v=7` is the provider's own roster endpoint. `ok:false` means
   transport/shape failure, so the caller uses the static id list; `ok:true`
   with no ids is an authoritative empty roster and goes straight to aggregate. */
async function rivoDiscoverServers() {
  try {
    const upstream = await fetch(RIVO_SERVERS_URL, {
      signal: AbortSignal.timeout(RIVO_SERVERS_TIMEOUT_MS),
      headers: rivoHeaders(),
    });
    const raw = await upstream.text();
    if (!upstream.ok) {
      logWarn("rivo", "RIVO server roster returned non-2xx", {
        status: upstream.status,
        body: raw.slice(0, 300),
      });
      return { ok: false, ids: [], servers: [] };
    }
    let data;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      logWarn("rivo", "RIVO server roster was not JSON", { body: raw.slice(0, 300) });
      return { ok: false, ids: [], servers: [] };
    }
    const roster = Array.isArray(data?.servers) ? data.servers : [];
    const ids = [
      ...new Set(
        roster.map((server) => String(server?.id || "").trim()).filter(Boolean),
      ),
    ];
    // The endpoint names each backend (`{id, label}`); the player's cloud picker
    // shows those names, so they ride back with the ids.
    const servers = roster
      .map((server) => ({
        id: String(server?.id || "").trim(),
        label: String(server?.label || "").trim(),
      }))
      .filter((server) => server.id);
    logInfo("rivo", "RIVO server roster discovered", { count: ids.length, ids });
    return { ok: true, ids, servers };
  } catch (error) {
    logWarn("rivo", "RIVO server roster discovery failed", { message: error?.message });
    return { ok: false, ids: [], servers: [] };
  }
}

async function rivoFetchPayload({ kind, tmdbId, season, episode, server, timeoutMs }) {
  const params = new URLSearchParams();
  if (server) params.set("server", server);
  if (kind === "tv" && season && episode) {
    params.set("s", season);
    params.set("e", episode);
  }
  const query = params.toString();
  const url = `${RIVO_SOURCE_BASE}/${kind}/${tmdbId}${query ? `?${query}` : ""}`;
  const upstream = await fetch(url, {
    signal: AbortSignal.timeout(Math.max(1_000, timeoutMs)),
    headers: rivoHeaders(),
  });
  const raw = await upstream.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = null;
  }
  return { url, status: upstream.status, ok: upstream.ok, raw, data };
}

async function handleResolveRivo(body, res) {
  const kind = body.type === "tv" ? "tv" : "movie";
  const tmdbId = String(body.id || "").trim();
  if (!/^\d{1,12}$/.test(tmdbId)) {
    json(res, 400, { ok: false, error: "Invalid TMDB id", code: "bad-id" });
    return;
  }
  const season = String(body.season ?? "").trim();
  const episode = String(body.episode ?? "").trim();
  const requestedServer = String(body.server || "").trim() || "library";

  let sources = [];
  let subtitles;
  let serverName = requestedServer;
  // The menu row the caller asked for. RIVO's sibling fallback must not make a
  // Server 1 miss look like "Server 6 has no source" in the final error.
  let rowServerName = requestedServer;
  let providerName = "rivo";
  let sawOkResponse = false;
  let sawNonHls = false;
  const startedAt = Date.now();

  /* Accept one provider payload. Each row is a full playback attempt, not an
     audio-track group: only a recognised language in the quality label may
     become an Audio-menu sibling. Provider "(6.0 Mbps AAC)" metadata stays
     metadata instead of inventing bogus tracks. */
  const acceptPayload = (data, { candidate, status, raw, elapsedMs, aggregate = false }) => {
    const echoedServer = String(
      data?.server || (aggregate ? requestedServer : candidate) || requestedServer,
    );
    if (candidate === requestedServer) rowServerName = echoedServer;
    sawOkResponse = true;
    const allSources = Array.isArray(data?.sources) ? data.sources : [];
    const kept = rivoFilterSources(allSources);
    const hlsSources = kept.sources.filter(rivoIsHlsSource);
    if (!hlsSources.length) {
      sawNonHls = sawNonHls || kept.sources.length > 0;
      // The roster came back empty — the case that took Server 1 down. Log
      // the provider/server echo and raw body so an upstream outage is not
      // confused with a shape change or an auth failure. Empty body means no
      // URL leak.
      logWarn("rivo", "RIVO returned no usable HLS sources", {
        status,
        provider: String(data?.provider || "rivo"),
        server: echoedServer,
        requestedServer,
        candidate,
        aggregate,
        rawSources: allSources.length,
        filteredSources: kept.filtered,
        elapsedMs,
        body: raw.slice(0, 300),
      });
      return false;
    }
    sources = hlsSources;
    subtitles = Array.isArray(data?.subtitles) ? data.subtitles : undefined;
    serverName = echoedServer;
    providerName = String(data?.provider || "rivo");
    logInfo("rivo", aggregate ? "RIVO aggregate source resolved" : "RIVO source resolved", {
      status,
      provider: providerName,
      server: serverName,
      requestedServer,
      candidate,
      rawSources: allSources.length,
      filteredSources: kept.filtered,
      sources: sources.length,
      subtitles: subtitles?.length || 0,
      elapsedMs,
    });
    return true;
  };

  const tryServer = async (candidate, timeoutMs) => {
    const attemptStarted = Date.now();
    try {
      const payload = await rivoFetchPayload({
        kind,
        tmdbId,
        season,
        episode,
        server: candidate,
        timeoutMs,
      });
      if (!payload.data) {
        // The body is HTML/empty/truncated rather than the JSON contract:
        // surface a bounded preview so a WAF/challenge page is distinguishable
        // from an empty roster. No source URLs can leak here because there are
        // none.
        logWarn("rivo", "RIVO response was not JSON", {
          status: payload.status,
          server: candidate,
          elapsedMs: Date.now() - attemptStarted,
          body: payload.raw.slice(0, 300),
        });
        return false;
      }
      const echoedServer = String(payload.data?.server || candidate);
      if (candidate === requestedServer) rowServerName = echoedServer;
      if (!payload.ok) {
        logWarn("rivo", "RIVO source resolve returned non-2xx", {
          status: payload.status,
          server: candidate,
          requestedServer,
          elapsedMs: Date.now() - attemptStarted,
          body: payload.raw.slice(0, 300),
        });
        return false;
      }
      return acceptPayload(payload.data, {
        candidate,
        status: payload.status,
        raw: payload.raw,
        elapsedMs: Date.now() - startedAt,
      });
    } catch (error) {
      logWarn("rivo", "RIVO source resolve failed", {
        server: candidate,
        requestedServer,
        message: error?.message,
        elapsedMs: Date.now() - attemptStarted,
      });
      return false;
    }
  };

  // The requested row gets the generous timeout; the provider's own siblings
  // share a tighter one so a hanging id cannot starve the rest.
  if (!(await tryServer(requestedServer, RIVO_ATTEMPT_TIMEOUT_MS))) {
    const discovery = await rivoDiscoverServers();
    const rosterIds = discovery.ok ? discovery.ids : RIVO_FALLBACK_SERVERS;
    const candidates = [];
    const addCandidate = (id) => {
      const value = String(id || "").trim();
      if (value && value !== requestedServer && !candidates.includes(value)) {
        candidates.push(value);
      }
    };
    // Preserve the provider's current roster order after the requested
    // backend. Never prepend a stale hand-maintained "fast" list: server ids
    // rotate, and the live roster is the authority for both membership/order.
    for (const id of rosterIds) addCandidate(id);

    for (const candidate of candidates) {
      if (Date.now() - startedAt >= RIVO_TOTAL_BUDGET_MS) break;
      const remaining = RIVO_TOTAL_BUDGET_MS - (Date.now() - startedAt);
      if (await tryServer(candidate, Math.min(RIVO_FALLBACK_TIMEOUT_MS, remaining))) break;
    }
  }

  /* `/api/source/{type}/{id}` without a server is the provider's aggregate
     fallback. Its own player uses it only when `/api/servers` is empty; we use
     it after an exhausted roster too, because a single RIVO menu row must not
     turn an aggregate-served title into a false no-source. */
  if (!sources.length && Date.now() - startedAt < RIVO_TOTAL_BUDGET_MS) {
    const attemptStarted = Date.now();
    try {
      const payload = await rivoFetchPayload({
        kind,
        tmdbId,
        season,
        episode,
        timeoutMs: Math.min(
          RIVO_FALLBACK_TIMEOUT_MS,
          RIVO_TOTAL_BUDGET_MS - (Date.now() - startedAt),
        ),
      });
      if (!payload.data) {
        logWarn("rivo", "RIVO aggregate response was not JSON", {
          status: payload.status,
          elapsedMs: Date.now() - attemptStarted,
          body: payload.raw.slice(0, 300),
        });
      } else if (!payload.ok) {
        logWarn("rivo", "RIVO aggregate resolve returned non-2xx", {
          status: payload.status,
          elapsedMs: Date.now() - attemptStarted,
          body: payload.raw.slice(0, 300),
        });
      } else {
        acceptPayload(payload.data, {
          candidate: "aggregate",
          status: payload.status,
          raw: payload.raw,
          elapsedMs: Date.now() - startedAt,
          aggregate: true,
        });
      }
    } catch (error) {
      logWarn("rivo", "RIVO aggregate resolve failed", {
        message: error?.message,
        elapsedMs: Date.now() - attemptStarted,
      });
    }
  }

  if (!sources.length) {
    if (sawNonHls) {
      json(res, 200, {
        ok: false,
        error: `RIVO ${rowServerName} served only non-HLS sources`,
        code: "unsupported-kind",
      });
      return;
    }
    // A 200 with an empty roster is a title miss. Only when every attempt
    // failed at the transport/status layer is the provider itself unreachable.
    if (!sawOkResponse) {
      json(res, 200, { ok: false, error: "RIVO source host unreachable", code: "upstream" });
      return;
    }
    json(res, 200, { ok: false, error: `No source on RIVO ${rowServerName}`, code: "no-source" });
    return;
  }

  /* The film's language, sent by the player from TMDB. A language-less master
     stays the provider's own "original" row and keeps priority (the old
     behaviour); when EVERY row is language-tagged, the film's language decides.
     `sources[0]` is only the last resort — it is a provider ordering, not a
     language claim, which is exactly how Premalu played Hindi as Malayalam. */
  const requestedLang = rivoLangKey(String(body.originalLanguage || "").slice(0, 40));
  // Only real audio masters are candidates for the entry: a subtitle variant
  // must never become the stream (it would play the video with no dubbed audio).
  const audioMasters = sources.filter(
    (s) => rivoIsHlsSource(s) && !rivoIsSubtitleVariant(s.quality),
  );
  const untaggedMaster = audioMasters.find((s) => !rivoAudioLabel(s.quality));
  const languageMaster = requestedLang
    ? audioMasters.find((s) => rivoMatchesLanguage(s, requestedLang))
    : null;
  const entry = untaggedMaster || languageMaster || audioMasters[0] || sources[0];
  const entryLabel = rivoAudioLabel(entry.quality);
  const entryCode = rivoLanguageCode(entryLabel);
  if (!rivoIsHlsSource(entry)) {
    json(res, 200, { ok: false, error: `RIVO ${serverName} served a non-HLS source`, code: "unsupported-kind" });
    return;
  }

  // The entry master is fetched once here for its real ladder (the Quality menu
  // reads `variants`); hls.js still loads the master itself and drives ABR. A
  // failed fetch is not fatal — one Auto rung keeps the source playable.
  let variants = [];
  try {
    // Variants only feed the Quality menu; hls.js loads the real master itself.
    // A slow/failing direct fetch must not consume the player's 10s resolve
    // budget when one Auto rung is still playable through the relay.
    const text = await fetchUpstream(entry.url, {
      referer: RIVO_REFERER,
      timeoutMs: 6_000,
    });
    variants = parseMasterPlaylist(text, entry.url);
    issueHost(entry.url);
    issueHostsInText(text);
  } catch (error) {
    if (error?.name === "AbortError" || error?.name === "TimeoutError") {
      logDebug("stream", "RIVO master prefetch timed out; falling back to Auto rung", {
        message: error?.message,
      });
    } else {
      logWarn("stream", "RIVO master fetch failed", { message: error?.message });
    }
  }
  if (variants.length === 0) {
    variants = [{ uri: entry.url, height: 0, bandwidth: 0 }];
    issueHost(entry.url);
  }

  // Sibling dubs: every other language-tagged master is a full alternate
  // stream. De-duped on label, and the relay fence is told about each host now
  // so an audio switch does not have to re-resolve. The entry master (the
  // original) is skipped — it is the stream, not a dub.
  const audioTracks = [];
  for (const source of sources) {
    if (source.url === entry.url) continue;
    if (!rivoIsHlsSource(source)) continue;
    // Subtitle variants are not dubs — they belong in the subtitle roster.
    if (rivoIsSubtitleVariant(source.quality)) continue;
    const label = rivoAudioLabel(source.quality);
    const labelCode = rivoLanguageCode(label);
    if (!label || !labelCode) continue;
    // A sibling in the ENTRY's own language (Premalu also lists 480p Malayalam)
    // is the same audio at another rung, not a second track.
    if (entryCode && labelCode === entryCode) continue;
    if (entryLabel && label.toLowerCase() === entryLabel.toLowerCase()) continue;
    if (audioTracks.some((track) => track.label.toLowerCase() === label.toLowerCase())) continue;
    audioTracks.push({ label, uri: source.url });
    issueHost(source.url);
  }

  json(res, 200, {
    ok: true,
    source: { kind: "hls", url: entry.url, refUrl: RIVO_REFERER, multiLevelMaster: true },
    variants,
    audioTracks,
    subtitles,
    // The ENTRY's own language — "" when the provider's original row carries no
    // language tag, which leaves the player's TMDB fallback in charge.
    audioOriginalLang: entryCode,
    sourceVariants: [],
    server: serverName,
    provider: providerName,
  });
}


/* ── Koddo (koddo.to) — Server 2, vidnest embed backend ────────────────────
   Koddo's native player (`glendale`) cannot run server-side: its grant
   requires a Cloudflare Turnstile token posted to `/api/player-gate/verify`,
   and the status/wait endpoints refuse requests without one. Koddo's own
   client builds an external embed iframe from the TMDB id for several
   providers (`vidsrc`, `vidnest`, `vidlux`, …); vidnest is the one that
   resolves server-side without a browser gate.

   vidnest's API contract, read off its shipped client chunk
   `1af2a45b9e990ae1.js`:
     GET /{backend}/{movie/<tmdb>|tv/<tmdb>/<season>/<episode>}?_n=<nonce>
       `_n` is base64url(16 random bytes); missing/invalid -> 403.
     → `{ v:2, n, d }`: `d` is base64url(12-byte IV || AES-256-GCM ciphertext
       || 16-byte tag) with key = SHA-256(`${n}|${KODDO_VIDNEST_KEY}`).
     → decrypted `{ sources:[{language,quality,type:"hls",url}],
                    subtitles:[{lang,url}], title, year, … }`.
   The HLS URL is a Cloudflare Worker master (`*.workers.dev/hls/<token>/…`)
   with a separate audio rendition and fMP4 media. `nativeHlsLoader` treats
   every `*.workers.dev` host as relay-only; the resolve issues the master host
   and every URL the master references into the relay fence below.

   Only `primesrc` and `primesrc-prem` answered live in the 2027-01-01 matrix;
   the other vidnest prefixes either returned Cloudflare 502 HTML or timed out.
   The handler tries `primesrc` first, verifies its master is a real `#EXTM3U`,
   and falls through to `primesrc-prem` on any miss (non-2xx, undecryptable
   JSON, empty `sources`, or a dead master). Re-discover after a contract
   change by fetching a vidnest embed page and reading the API host, backends
   and AES key literal next to its `_n=` builder in the shipped JS. */
const KODDO_API_ORIGIN = "https://promox.vidnest.fun";
const KODDO_VIDNEST_KEY = "K3p8vQ2mX9rL5wZ0fN7bG1sH4tJ6dC9_y8S3wM1nQ5pL2";
const KODDO_BACKENDS = ["primesrc", "primesrc-prem"];
const KODDO_REFERER = "https://vidnest.fun/";
const KODDO_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const KODDO_ATTEMPT_TIMEOUT_MS = 3_000;
const KODDO_MASTER_TIMEOUT_MS = 3_500;
const KODDO_TOTAL_BUDGET_MS = 6_300;

function koddoHeaders() {
  return {
    "user-agent": KODDO_UA,
    accept: "application/json",
    // The provider is called with the exact browser-API header set it expects;
    // the shared default set's Chrome client hints/fetch metadata are dropped
    // so the request cannot contradict its pinned user agent.
    "sec-ch-ua": null,
    "sec-ch-ua-mobile": null,
    "sec-ch-ua-platform": null,
    "sec-fetch-dest": null,
    "sec-fetch-mode": null,
    "sec-fetch-site": null,
    "sec-fetch-user": null,
  };
}

function koddoDecryptPayload(raw) {
  if (!raw || typeof raw !== "object") throw new Error("response was not a JSON object");
  if (raw.v !== 2) return raw;
  if (typeof raw.n !== "string" || typeof raw.d !== "string") {
    throw new Error("encrypted response is missing n/d");
  }
  const key = crypto.createHash("sha256").update(`${raw.n}|${KODDO_VIDNEST_KEY}`).digest();
  const packed = Buffer.from(raw.d.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (packed.length < 12 + 16 + 2) throw new Error("encrypted response is truncated");
  const iv = packed.subarray(0, 12);
  const sealed = packed.subarray(12);
  const tag = sealed.subarray(sealed.length - 16);
  const ciphertext = sealed.subarray(0, sealed.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const clear = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  const parsed = JSON.parse(clear);
  if (!parsed || typeof parsed !== "object") throw new Error("decrypted payload was not an object");
  return parsed;
}

function koddoPickHlsSource(payload) {
  for (const pool of [payload?.sources, payload?.streams]) {
    if (!Array.isArray(pool)) continue;
    for (const entry of pool) {
      if (!entry || typeof entry.url !== "string" || !/^https:\/\//i.test(entry.url)) continue;
      const type = String(entry.type || "hls").toLowerCase();
      if (type !== "hls" && !/\.m3u8(\?|$)/i.test(entry.url)) continue;
      return entry;
    }
  }
  return null;
}

/* One backend attempt. Returns a `{ stage, … }` outcome instead of throwing so
   the caller can tell "this backend has no title" from "this backend is down"
   and try the next backend with the remaining resolve budget. */
async function koddoTryBackend(backend, { kind, tmdbId, season, episode, deadline }) {
  const nonce = crypto.randomBytes(16).toString("base64url");
  const route =
    kind === "tv"
      ? `/${backend}/tv/${tmdbId}/${season}/${episode}`
      : `/${backend}/movie/${tmdbId}`;
  const url = `${KODDO_API_ORIGIN}${route}?_n=${encodeURIComponent(nonce)}`;
  const requestBudget = Math.min(KODDO_ATTEMPT_TIMEOUT_MS, deadline - Date.now());
  if (requestBudget <= 0) return { stage: "budget" };

  let text;
  try {
    text = await fetchUpstream(url, {
      timeoutMs: requestBudget,
      extraHeaders: koddoHeaders(),
    });
  } catch (error) {
    return { stage: "request", error };
  }

  let payload;
  try {
    payload = koddoDecryptPayload(JSON.parse(text));
  } catch (error) {
    return { stage: "decode", error };
  }

  const source = koddoPickHlsSource(payload);
  if (!source) return { stage: "no-source", payload };

  // Verify the master before accepting the backend: a decrypted payload can
  // still carry a dead or non-playlist URL, and only a real #EXTM3U is
  // evidence the next backend's turn is not wasted.
  const masterBudget = Math.min(KODDO_MASTER_TIMEOUT_MS, deadline - Date.now());
  if (masterBudget <= 0) return { stage: "budget", payload, source };
  let masterText;
  try {
    masterText = await fetchUpstream(source.url, {
      timeoutMs: masterBudget,
      extraHeaders: { "user-agent": KODDO_UA },
    });
  } catch (error) {
    return { stage: "master", error, payload, source };
  }
  if (!masterText || !masterText.includes("#EXTM3U")) {
    return {
      stage: "master",
      error: new Error("master did not return an m3u8 playlist"),
      payload,
      source,
    };
  }
  return { stage: "ok", payload, source, masterText };
}

async function handleResolveKoddo(body, res) {
  const kind = body.type === "tv" ? "tv" : "movie";
  const tmdbId = String(body.id || "").trim();
  if (!/^\d{1,12}$/.test(tmdbId)) {
    json(res, 400, { ok: false, error: "Invalid TMDB id", code: "bad-id" });
    return;
  }
  const season = Math.max(1, Math.floor(Number(body.season) || 1));
  const episode = Math.max(1, Math.floor(Number(body.episode) || 1));
  const startedAt = Date.now();
  const deadline = startedAt + KODDO_TOTAL_BUDGET_MS;

  let sawPayload = false;
  let sawSourceUrl = false;
  let sawNotFound = false;
  let accepted = null;

  for (const backend of KODDO_BACKENDS) {
    if (deadline - Date.now() < 400) break;
    const attemptStarted = Date.now();
    let outcome;
    try {
      outcome = await koddoTryBackend(backend, { kind, tmdbId, season, episode, deadline });
    } catch (error) {
      outcome = { stage: "request", error };
    }
    const elapsedMs = Date.now() - attemptStarted;

    if (outcome.stage === "ok") {
      accepted = { backend, ...outcome };
      break;
    }
    if (outcome.payload) sawPayload = true;
    if (outcome.source) sawSourceUrl = true;

    if (outcome.stage === "no-source") {
      logWarn("koddo", "Koddo backend had no HLS source", {
        backend,
        type: kind,
        id: tmdbId,
        elapsedMs,
      });
    } else if (outcome.stage === "master") {
      logWarn("koddo", "Koddo master playlist unusable", {
        backend,
        type: kind,
        id: tmdbId,
        message: outcome.error?.message,
        elapsedMs,
      });
    } else if (outcome.stage === "request") {
      if (outcome.error?.status === 404) sawNotFound = true;
      logWarn("koddo", "Koddo backend request failed", {
        backend,
        type: kind,
        id: tmdbId,
        status: outcome.error?.status,
        message: outcome.error?.message,
        elapsedMs,
      });
    } else if (outcome.stage === "decode") {
      logWarn("koddo", "Koddo backend payload could not be decoded", {
        backend,
        type: kind,
        id: tmdbId,
        message: outcome.error?.message,
        elapsedMs,
      });
    }
  }

  if (!accepted) {
    const noSource = !sawSourceUrl && (sawPayload || sawNotFound);
    json(res, 200, {
      ok: false,
      code: noSource ? "no-source" : "upstream",
      error: noSource
        ? "Koddo has no stream for this title"
        : sawSourceUrl
          ? "Koddo stream host unreachable"
          : "Koddo source host unreachable",
    });
    return;
  }

  const { payload, source, masterText, backend } = accepted;
  const subtitles = (Array.isArray(payload?.subtitles) ? payload.subtitles : [])
    .filter((s) => s && typeof s.url === "string" && /^https:\/\//i.test(s.url))
    .map((s) => ({
      label: String(s.label || s.lang || "Subtitle"),
      lang: String(s.lang || ""),
      uri: s.url,
    }));
  const variants = parseMasterPlaylist(masterText, source.url);
  // The master may ship an AUDIO rendition (`#EXT-X-MEDIA:TYPE=AUDIO,
  // URI=...`), which is a sibling full media playlist (fMP4, its own init
  // segment). Surface it as an audioTrack — the same sibling-full-manifest
  // model the player already switches for alternate dubs.
  const audioTracks = [];
  for (const group of parseAudioGroups(masterText, source.url)) {
    const audioUrl = group?.url;
    if (!audioUrl) continue;
    // Verify the rendition is a real playlist before listing it.
    let audioText = null;
    try {
      const budget = Math.min(KODDO_MASTER_TIMEOUT_MS, deadline - Date.now());
      if (budget <= 0) break;
      audioText = await fetchUpstream(audioUrl, {
        timeoutMs: budget,
        extraHeaders: { "user-agent": KODDO_UA },
      });
    } catch {
      continue;
    }
    if (!audioText || !audioText.includes("#EXTM3U")) continue;
    issueHost(audioUrl);
    issueHostsInText(audioText);
    audioTracks.push({ label: String(group.name || "Audio"), uri: audioUrl });
  }
  issueHost(source.url);
  issueHostsInText(masterText);
  for (const track of subtitles) issueHost(track.uri);

  logInfo("koddo", "Koddo source resolved", {
    backend,
    type: kind,
    id: tmdbId,
    variants: variants.length,
    audioTracks: audioTracks.length,
    subtitles: subtitles.length,
    elapsedMs: Date.now() - startedAt,
  });

  json(res, 200, {
    ok: true,
    source: {
      kind: "hls",
      url: source.url,
      refUrl: KODDO_REFERER,
      multiLevelMaster: true,
    },
    variants,
    audioTracks,
    subtitles,
    sourceVariants: [],
    server: "koddo",
    provider: "Koddo",
    backend,
  });
}

/* ── WolfTV (wolftv.st) — Server 3, VidBolt embed backend ──────────────────
   WolfTV's play page embeds VidBolt as its sole playback server:
     https://vidbolt.st/{movie/<tmdb>|tv/<tmdb>/<season>/<episode>}?theme=E2B65C&autoPlay=true
   The embed HTML carries a short-lived per-page token (`window.__vbTok`), and
   the player resolves through `GET /api/resolve?type=…&id=…&hevc=0` with an
   `X-VB-Token` header and a `https://vidbolt.st/` referer. The response's
   `stream.sources` lists the main HLS master (inline `master` with an AUDIO
   group of language renditions + an in-manifest subtitle group) and, when the
   title has one, a separate 4K master (`quality: "4K"`, `separate: true`,
   muxed audio, subtitles only).

   The stream hosts (`api.vidbolt.cymru`, `img.vidbolt.cymru`) answer only with
   the VidBolt referer — `api/stream.js`'s relay supplies it via `refUrl`. The
   4K master is exposed as the second entry in `sourceVariants`; the player's
   Source Stream picker re-resolves with `sourceHeight: 2160` to select it.
   `sources[0]` ships the main master inline, so the common path needs exactly
   two upstream requests (embed token + resolve). */
const WOLFTV_ORIGIN = "https://vidbolt.st";
/* Verified live API mirror: its embed pages are 404, but `/api/resolve`
   answers the same payload with a token minted by the `.st` embed. Used only
   as a fallback when the primary resolve request fails. */
const WOLFTV_MIRROR_ORIGIN = "https://vidbolt.xyz";
const WOLFTV_REFERER = "https://vidbolt.st/";
const WOLFTV_EMBED_REFERER = "https://wolftv.st/";
const WOLFTV_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const WOLFTV_IFRAME_TIMEOUT_MS = 4_000;
const WOLFTV_RESOLVE_TIMEOUT_MS = 4_000;
const WOLFTV_MASTER_TIMEOUT_MS = 3_000;
const WOLFTV_TOTAL_BUDGET_MS = 6_300;

/* Pin the browser shape the embed/API expect. The shared defaults advertise
   Chrome client hints and top-level document navigation, so delete those and
   set the exact fetch metadata per step (iframe navigation vs same-origin API
   fetch vs plain media fetch). */
function wolftvHeaders(overrides = {}) {
  return {
    "user-agent": WOLFTV_UA,
    "sec-ch-ua": null,
    "sec-ch-ua-mobile": null,
    "sec-ch-ua-platform": null,
    "sec-fetch-dest": null,
    "sec-fetch-mode": null,
    "sec-fetch-site": null,
    "sec-fetch-user": null,
    ...overrides,
  };
}

function wolftvIframeHeaders() {
  return wolftvHeaders({
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "sec-fetch-dest": "iframe",
    "sec-fetch-mode": "navigate",
    "sec-fetch-site": "cross-site",
    "sec-fetch-user": "?1",
  });
}

function wolftvApiHeaders(token, origin = WOLFTV_ORIGIN) {
  return wolftvHeaders({
    accept: "application/json, text/plain, */*",
    origin,
    "sec-fetch-dest": "empty",
    "sec-fetch-mode": "cors",
    "sec-fetch-site": "same-origin",
    "X-VB-Token": token,
  });
}

function wolftvStreamHeaders() {
  return wolftvHeaders({ accept: "*/*" });
}

function wolftvPageUrl({ kind, tmdbId, season, episode }) {
  const path = kind === "tv" ? `/tv/${tmdbId}/${season}/${episode}` : `/movie/${tmdbId}`;
  return `${WOLFTV_ORIGIN}${path}?theme=E2B65C&autoPlay=true`;
}

function wolftvResolveUrl(origin, { kind, tmdbId, season, episode }) {
  const params = new URLSearchParams({ type: kind, id: tmdbId });
  if (kind === "tv") {
    params.set("season", String(season));
    params.set("episode", String(episode));
  }
  params.set("hevc", "0");
  return `${origin}/api/resolve?${params.toString()}`;
}

function wolftvOriginReferer(origin) {
  return origin === WOLFTV_ORIGIN ? WOLFTV_REFERER : `${origin}/`;
}

function wolftvExtractToken(html) {
  const match = /window\.__vbTok\s*=\s*(["'])([^"'\\]+)\1/.exec(String(html || ""));
  return match ? match[2] : "";
}

function wolftvHlsSources(stream) {
  const list = Array.isArray(stream?.sources) ? stream.sources : [];
  return list.filter((source) => {
    if (!source || typeof source.url !== "string" || !/^https:\/\//i.test(source.url)) return false;
    const kind = String(source.kind || "hls").toLowerCase();
    return kind === "hls" || /\.m3u8(?:\?|$)/i.test(source.url);
  });
}

function wolftvIs4kSource(source) {
  return Boolean(source?.separate) || /^4k$/i.test(String(source?.quality || "").trim());
}

function wolftvMaxQualityHeight(source) {
  const heights = (Array.isArray(source?.qualities) ? source.qualities : [])
    .map((quality) => {
      const text = String(quality || "").trim().toLowerCase();
      if (text === "4k") return 2160;
      const match = /^(\d{3,4})p$/.exec(text);
      return match ? Number(match[1]) : 0;
    })
    .filter((height) => Number.isFinite(height) && height > 0);
  return heights.length ? Math.max(...heights) : 0;
}

/* The Source Stream menu labels a rung by its height (e.g. "720p"), so the
   main entry uses the provider's own qualities list first (movie: 720p, TV:
   1080p). Only when that metadata is absent do we rank the inline master's
   real resolutions through the same width-aware rung helper as the player. */
function wolftvMainHeight(source) {
  const providerHeight = wolftvMaxQualityHeight(source);
  if (providerHeight) return providerHeight;
  if (typeof source?.master === "string" && source.master.includes("#EXTM3U")) {
    const heights = parseMasterPlaylist(source.master, source.url)
      .map((variant) => {
        const match = /^(\d{3,4})p$/.exec(resolutionLabel(variant.width, variant.height));
        return match ? Number(match[1]) : 0;
      })
      .filter((height) => height > 0);
    if (heights.length) return Math.max(...heights);
  }
  return 1080;
}

async function wolftvMasterFor(source, deadline) {
  if (typeof source?.master === "string" && source.master.includes("#EXTM3U")) {
    return source.master;
  }
  const budget = Math.min(WOLFTV_MASTER_TIMEOUT_MS, deadline - Date.now());
  if (budget <= 0) throw new Error("resolve budget exhausted");
  const text = await fetchUpstream(source.url, {
    timeoutMs: budget,
    referer: WOLFTV_REFERER,
    extraHeaders: wolftvStreamHeaders(),
  });
  if (!text || !text.includes("#EXTM3U")) {
    throw new Error("master did not return an m3u8 playlist");
  }
  return text;
}

async function handleResolveWolfTV(body, res) {
  const kind = body.type === "tv" ? "tv" : "movie";
  const tmdbId = String(body.id || "").trim();
  if (!/^\d{1,12}$/.test(tmdbId)) {
    json(res, 400, { ok: false, error: "Invalid TMDB id", code: "bad-id" });
    return;
  }
  const season = Math.max(1, Math.floor(Number(body.season) || 1));
  const episode = Math.max(1, Math.floor(Number(body.episode) || 1));
  const requestedHeight = Math.max(0, Math.floor(Number(body.sourceHeight) || 0));
  const startedAt = Date.now();
  const deadline = startedAt + WOLFTV_TOTAL_BUDGET_MS;

  let html;
  try {
    html = await fetchUpstream(wolftvPageUrl({ kind, tmdbId, season, episode }), {
      timeoutMs: Math.max(1, Math.min(WOLFTV_IFRAME_TIMEOUT_MS, deadline - Date.now())),
      referer: WOLFTV_EMBED_REFERER,
      extraHeaders: wolftvIframeHeaders(),
    });
  } catch (error) {
    if (error?.status === 404) {
      logWarn("wolftv", "WolfTV embed page was not found", {
        type: kind,
        id: tmdbId,
        status: 404,
      });
      json(res, 200, { ok: false, code: "no-source", error: "WolfTV has no stream for this title" });
      return;
    }
    logWarn("wolftv", "WolfTV embed page request failed", {
      type: kind,
      id: tmdbId,
      status: error?.status,
      message: error?.message,
    });
    json(res, 200, { ok: false, code: "upstream", error: "WolfTV source host unreachable" });
    return;
  }

  const token = wolftvExtractToken(html);
  if (!token) {
    logWarn("wolftv", "WolfTV embed page carried no token", {
      type: kind,
      id: tmdbId,
      elapsedMs: Date.now() - startedAt,
      body: String(html || "").slice(0, 200),
    });
    json(res, 200, { ok: false, code: "upstream", error: "WolfTV source host unreachable" });
    return;
  }

  let payload = null;
  let resolveError = null;
  let notFound = false;
  for (const origin of [WOLFTV_ORIGIN, WOLFTV_MIRROR_ORIGIN]) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const text = await fetchUpstream(
        wolftvResolveUrl(origin, { kind, tmdbId, season, episode }),
        {
          timeoutMs: Math.max(1, Math.min(WOLFTV_RESOLVE_TIMEOUT_MS, remaining)),
          referer: wolftvOriginReferer(origin),
          extraHeaders: wolftvApiHeaders(token, origin),
        },
      );
      payload = JSON.parse(text);
      resolveError = null;
      break;
    } catch (error) {
      resolveError = error;
      if (error?.status === 404) {
        notFound = true;
        break;
      }
      logWarn("wolftv", "WolfTV resolve request failed", {
        type: kind,
        id: tmdbId,
        host: origin,
        status: error?.status,
        message: error?.message,
      });
    }
  }
  if (!payload) {
    logWarn("wolftv", "WolfTV resolve unavailable", {
      type: kind,
      id: tmdbId,
      status: resolveError?.status,
      message: resolveError?.message,
    });
    json(res, 200, {
      ok: false,
      code: notFound ? "no-source" : "upstream",
      error: notFound ? "WolfTV has no stream for this title" : "WolfTV source host unreachable",
    });
    return;
  }

  const stream = payload && typeof payload === "object" ? payload.stream : null;
  if (!stream || typeof stream !== "object") {
    logWarn("wolftv", "WolfTV resolve returned no stream", {
      type: kind,
      id: tmdbId,
      elapsedMs: Date.now() - startedAt,
    });
    json(res, 200, { ok: false, code: "no-source", error: "WolfTV has no stream for this title" });
    return;
  }

  const hlsSources = wolftvHlsSources(stream);
  if (!hlsSources.length) {
    logWarn("wolftv", "WolfTV resolve returned no HLS sources", {
      type: kind,
      id: tmdbId,
      sources: Array.isArray(stream.sources) ? stream.sources.length : 0,
    });
    json(res, 200, { ok: false, code: "no-source", error: "WolfTV has no stream for this title" });
    return;
  }

  const mainSource =
    hlsSources.find(
      (source) =>
        !wolftvIs4kSource(source) && String(source.quality || "").toLowerCase() === "auto",
    ) ||
    hlsSources.find((source) => !wolftvIs4kSource(source)) ||
    hlsSources[0];
  const uhdSource = hlsSources.find((source) => wolftvIs4kSource(source) && source !== mainSource) || null;
  const wants4k = requestedHeight >= 2000 && Boolean(uhdSource);
  const entry = wants4k ? uhdSource : mainSource;

  // The main source carries the multi-language AUDIO group; the separate 4K
  // source is muxed audio. Expose both only when a 4K source actually exists
  // (the player shows the Source Stream picker once there are >1 choices).
  const mainHeight = wolftvMainHeight(mainSource);
  const sourceVariants = uhdSource
    ? [
        { height: mainHeight, label: "Multi-audio" },
        { height: 2160, label: "Muxed audio" },
      ]
    : [];

  let masterText;
  try {
    masterText = await wolftvMasterFor(entry, deadline);
  } catch (error) {
    logWarn("wolftv", "WolfTV master playlist unusable", {
      type: kind,
      id: tmdbId,
      quality: entry.quality || "",
      message: error?.message,
    });
    json(res, 200, { ok: false, code: "upstream", error: "WolfTV stream host unreachable" });
    return;
  }

  const variants = parseMasterPlaylist(masterText, entry.url);
  for (const source of hlsSources) issueHost(source.url);
  issueHost(entry.url);
  issueHostsInText(masterText);

  logInfo("wolftv", "WolfTV source resolved", {
    type: kind,
    id: tmdbId,
    backend: String(stream.server || ""),
    sourceQuality: String(entry.quality || ""),
    variants: variants.length,
    sourceVariants: sourceVariants.length,
    elapsedMs: Date.now() - startedAt,
  });

  json(res, 200, {
    ok: true,
    source: {
      kind: "hls",
      url: entry.url,
      refUrl: WOLFTV_REFERER,
      multiLevelMaster: true,
    },
    variants,
    audioTracks: [],
    subtitles: [],
    sourceVariants,
    server: "wolftv",
    provider: "WolfTV",
    backend: String(stream.server || ""),
  });
}

/* ── RIVO backend availability ─────────────────────────────────────────
   "Which RIVO backend can actually play THIS episode?" The cloud picker needs
   that answer for ONE title, not a resolve per backend on the client: Server 1
   fronts RIVO's own backend roster (Oracle/Phoenix/Kraken/Titan today).

   So the probe runs HERE, once, in parallel, and answers only the question the
   UI asks — does this backend have a stream for this episode. It deliberately
   does NOT build variants/manifests (that is a resolve's job), which is why it
   is a separate action and not a flag on the resolvers: a picker that resolved
   everything would double provider traffic for a menu nobody plays.

   Cached per title/episode for a few minutes. The answer is a property of the
   provider's catalogue, not of the viewer, and a menu opened twice must not
   re-probe every backend. */
const AVAILABILITY_TTL_MS = 5 * 60_000;
const AVAILABILITY_CACHE_MAX = 40;
const availabilityCache = new Map();

function availabilityKey({ type, tmdbId, season, episode }) {
  const ep = type === "tv" ? `${Number(season) || 1}x${Number(episode) || 1}` : "movie";
  return `${type}:${tmdbId}:${ep}`;
}

function takeAvailability(key) {
  const hit = availabilityCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at >= AVAILABILITY_TTL_MS) {
    availabilityCache.delete(key);
    return null;
  }
  return hit.value;
}

function setAvailability(key, value) {
  if (availabilityCache.size >= AVAILABILITY_CACHE_MAX) {
    const oldest = availabilityCache.keys().next().value;
    if (oldest !== undefined) availabilityCache.delete(oldest);
  }
  availabilityCache.set(key, { at: Date.now(), value });
}

/* RIVO: one verdict per backend in the provider's own roster (Oracle/Phoenix/
   Kraken/Titan today). Each backend is asked the same shape handleResolveRivo
   uses for a named server, so "has this episode" is a real per-backend answer
   rather than a single boolean for the whole family. Discovery supplies the
   ids (+ labels); the fallback roster covers the case where it fails. A backend
   that never answered reads as null ("unknown"), never as a false "no". */
async function probeRivo({ type: kind, id: tmdbId, season, episode }) {
  const hasSources = (payload) =>
    Boolean(payload?.ok && payload.data && Array.isArray(payload.data.sources) && payload.data.sources.length > 0);
  const discovery = await rivoDiscoverServers().catch(() => ({ ok: false, ids: [], servers: [] }));
  const rosterIds =
    discovery.ok && Array.isArray(discovery.ids) && discovery.ids.length
      ? discovery.ids
      : RIVO_FALLBACK_SERVERS;
  const entries = await Promise.all(
    rosterIds.map(async (serverId) => {
      const id = String(serverId || "").trim();
      if (!id) return null;
      let sawResponse = false;
      try {
        const payload = await rivoFetchPayload({
          kind,
          tmdbId,
          season,
          episode,
          server: id,
          timeoutMs: 9000,
        });
        if (payload?.data) sawResponse = true;
        return [id, hasSources(payload) ? true : sawResponse ? false : null];
      } catch (error) {
        logWarn("rivo", "availability probe failed", {
          server: id,
          message: error?.message,
        });
        return [id, null];
      }
    }),
  );
  return Object.fromEntries(entries.filter(Boolean));
}

async function handleAvailability(body, res) {
  const type = body.type === "tv" ? "tv" : "movie";
  const tmdbId = String(body.id || "").trim();
  if (!/^\d{1,12}$/.test(tmdbId)) {
    json(res, 400, { ok: false, error: "Invalid TMDB id", code: "bad-id" });
    return;
  }
  const season = Number(body.season) || 1;
  const episode = Number(body.episode) || 1;
  const key = availabilityKey({ type, tmdbId, season, episode });
  const cached = takeAvailability(key);
  if (cached) {
    json(res, 200, cached);
    return;
  }

  const rivoServers = await probeRivo({ type, id: tmdbId, season, episode }).catch(() => ({}));
  const rivoVerdicts =
    rivoServers && typeof rivoServers === "object" && !Array.isArray(rivoServers)
      ? rivoServers
      : {};
  // `rivo` stays the one-line summary the Servers menu / pill headline needs:
  // true if any backend has it, false if any backend answered "no", null when
  // nothing answered at all. Per-backend verdicts live in `rivoServers`.
  const rivo = Object.values(rivoVerdicts).some((v) => v === true)
    ? true
    : Object.values(rivoVerdicts).some((v) => v === false)
      ? false
      : null;

  const payload = {
    ok: true,
    title: {
      type,
      id: tmdbId,
      season: type === "tv" ? season : null,
      episode: type === "tv" ? episode : null,
    },
    // true / false / null (unknown — the provider never answered).
    rivo,
    // Per-backend verdicts for RIVO's family (Oracle/Phoenix/Kraken/Titan).
    rivoServers: rivoVerdicts,
    checkedAt: Date.now(),
  };
  setAvailability(key, payload);
  logInfo("stream", "availability probed", {
    type,
    id: tmdbId,
    rivo,
    rivoServers: rivoVerdicts,
  });
  json(res, 200, payload);
}

/* Test seam: drop every cached availability answer. */
export function clearAvailabilityCache() {
  availabilityCache.clear();
}

export default async function handler(req, res) {
  applyCors(req, res);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  // The relay contract reads x-streamly-more ("does a slice continue past what
  // we just got?") and content-range (slice derivation when the header is
  // absent). Default CORS exposes neither, so every JS read was null — that
  // mattered for any cross-origin caller slicing over simple requests.
  res.setHeader(
    "Access-Control-Expose-Headers",
    "x-streamly-more, content-range, content-length",
  );

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    json(res, 405, { ok: false, error: "Method not allowed", code: "method" });
    return;
  }

  // Segment downloads are bandwidth-heavy. The client now fetches up to 4
  // segments concurrently and each segment costs 1-3 Range requests, so a
  // legit title needs hundreds of requests fast — but 1800/min (30/s) still
  // caps a runaway loop while letting the parallel client finish one title.
  const limit = rateLimit({ key: () => `dl:${clientIp(req)}`, limit: 1800, windowMs: 60_000 });
  // Capacity ledger (PLAN.md P0.3): one in-memory increment per relay call;
  // batched Mongo flush — never a DB write in the request path.
  countUsage("dl");
  if (!limit.ok) {
    tooManyRequests(res, limit.retryAfterSec);
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  if (!body || typeof body !== "object") body = {};

  // Byte-exact cap for both transport shapes (raw string and the parsed object
  // the dev middleware already hands us). The rule is about bytes on the wire,
  // so it measures the serialized payload, not the string length.
  const bodyBytes = typeof req.body === "string" ? Buffer.byteLength(req.body) : Buffer.byteLength(JSON.stringify(body));
  if (bodyBytes > MAX_REQUEST_BODY_BYTES) {
    json(res, 413, { ok: false, error: "Request body too large", code: "too-large" });
    return;
  }

  try {
    // Retired actions (`resolve`, `resolvevidcore`, `resolvezxc`, `zxcintro`,
    // `resolvedaoban`, `capabilities`, `manifest`) fall through to the 400
    // bad-action default below — the header comment documents why.
    switch (body.action) {
      case "resolveRivo":
        await handleResolveRivo(body, res);
        return;
      case "resolveKoddo":
        await handleResolveKoddo(body, res);
        return;
      case "resolveWolfTV":
        await handleResolveWolfTV(body, res);
        return;
      case "availability":
        await handleAvailability(body, res);
        return;
      case "playlist":
        await handlePlaylist(body, res);
        return;
      case "segment":
        await handleSegment(body, res);
        return;
      default:
        json(res, 400, { ok: false, error: "Unknown action", code: "bad-action" });
    }
  } catch (error) {
    // Never echo internals to the caller — log them server-side instead.
    logError("stream", "handler failed", { message: error?.message });
    json(res, 500, {
      ok: false,
      error: "Internal server error",
      code: "internal",
    });
  }
}
