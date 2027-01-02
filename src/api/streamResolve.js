// src/api/streamResolve.js — client half of the native playback resolvers.
//
// The native player resolves each server's stream through the same-origin
// Vercel function api/stream.js (media bytes ride that function and the
// optional Cloudflare relay, wired in nativeHlsLoader.js). This module owns
// the RESOLVE contract: one method per server, every one normalizing to
// `{ source, variants, audioTracks }` so the player treats providers uniformly.
//
// The live roster is three rows: Server 1 (WolfTV over VidBolt), Server 2
// (RIVO) and Server 3 (Koddo).
//
// Renamed from downloadService.js (2026-10-07): the browser download
// (save-to-disk) flow it once also served was removed — buildManifest /
// saveStream / pickSaveTarget / the pause gate are gone — and the old name
// advertised a feature that no longer exists. The resolve methods and
// normalizeResolved stay because playback depends on them.

import { estimateBytes, variantLabel } from "../utils/hlsPlaylist.js";
import { logError, logInfo } from "../utils/debugLogger.js";

const ENDPOINT = "/api/stream";

class StreamUnavailableError extends Error {
  constructor(message, code, payload = null) {
    super(message);
    this.name = "StreamUnavailableError";
    this.code = code || "unavailable";
    // Keep structured provider metadata on failed resolves too.
    this.payload = payload;
  }
}

/* Resolve-envelope POST (JSON in, JSON out). Media byte transport lives in
   the player's own loader, not here. */
async function post(body, { signal } = {}) {
  let response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    logError("stream", "stream request failed (is the function deployed?)", error, {
      action: body?.action,
    });
    throw new StreamUnavailableError(
      "Stream resolver unreachable. Playback needs the deployed app (Vercel).",
      "offline",
    );
  }

  // On plain static hosting the SPA catch-all answers with index.html.
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new StreamUnavailableError(
      "Stream resolver returned a non-JSON response — the serverless function isn't running.",
      "offline",
    );
  }

  const json = await response.json().catch(() => ({}));
  if (!json.ok) {
    throw new StreamUnavailableError(
      json.error || `Request failed (${response.status}).`,
      json.code,
      json,
    );
  }
  return json;
}

/* Availability answers are cached SEPARATELY from resolves. They describe the
   provider's catalogue (which RIVO backends have this episode), not a playback
   payload, and the cloud picker asks for them without playing anything. */
const AVAILABILITY_TTL_MS = 5 * 60 * 1000;
const AVAILABILITY_CACHE_MAX = 40;
const availabilityCache = new Map();

function availabilityKey({ type, id, season, episode }) {
  return type === "tv"
    ? `tv|${id}|${season || 1}|${episode || 1}`
    : `movie|${id}`;
}

/* RIVO (rivo.st / f.rivo.st) resolve cache — promise-coalescing shape. */
const RESOLVE_TTL_MS = 5 * 60 * 1000;
const RIVO_RESOLVE_TTL_MS = 60_000;
const RIVO_RESOLVE_CACHE_MAX = 40;
const resolveRivoCache = new Map(); // key -> { at, promise }

/* Koddo resolve cache — separate key space from RIVO. */
const KODDO_RESOLVE_CACHE_MAX = 40;
const resolveKoddoCache = new Map(); // key -> { at, promise }

function koddoResolveKey({ type, id, season, episode }) {
  return ["koddo", type === "tv" ? "tv" : "movie", String(id || ""), season || "", episode || ""].join("|");
}

/* WolfTV/VidBolt resolve cache — sourceHeight is part of the key because the
   4K master is a different source URL (the provider's token, freshUntil, is
   short, so this cache stays at the same 60s TTL as RIVO). */
const WOLFTV_RESOLVE_TTL_MS = 60_000;
const WOLFTV_RESOLVE_CACHE_MAX = 40;
const resolveWolfTVCache = new Map(); // key -> { at, promise }

function wolfTvResolveKey({ type, id, season, episode, sourceHeight }) {
  const height = Number(sourceHeight) > 0 ? Number(sourceHeight) : 0;
  return [
    "wolftv",
    type === "tv" ? "tv" : "movie",
    String(id || ""),
    season || "",
    episode || "",
    height ? `source:${height}` : "",
  ].join("|");
}

function rivoResolveKey({ type, id, season, episode, server, sourceHeight, originalLanguage }) {
  return [
    type === "tv" ? "tv" : "movie",
    String(id || ""),
    season || "",
    episode || "",
    `server:${server || ""}`,
    sourceHeight ? `:src${sourceHeight}` : "",
    // RIVO picks WHICH language master is the entry from this, so two
    // requests that differ only here are not the same stream.
    originalLanguage ? `:lang${String(originalLanguage).toLowerCase()}` : "",
  ].join("|");
}

/* Does a FRESH cached payload exist for this row? Lets the Servers-menu
   prefetch skip rows that are already warm instead of re-asking (dedupe is
   otherwise implicit: a second resolve just returns the cached promise). */
export function hasFreshResolve(args = {}, rowKey) {
  const kind = args.type === "tv" ? "tv" : "movie";
  const now = Date.now();
  if (rowKey === "koddo-1") {
    const hit = resolveKoddoCache.get(koddoResolveKey({ ...args, type: kind }));
    return Boolean(hit && now - hit.at < RESOLVE_TTL_MS);
  }
  if (rowKey === "wolftv-1") {
    const prefix = `wolftv|${kind}|${String(args.id || "")}|${args.season || ""}|${args.episode || ""}|`;
    for (const [key, entry] of resolveWolfTVCache) {
      if (key.startsWith(prefix) && now - entry.at < WOLFTV_RESOLVE_TTL_MS) return true;
    }
    return false;
  }
  // RIVO: any fresh entry for this title/episode (the key embeds the chosen
  // backend, source-height pin and original-language tag).
  const prefix = `${kind}|${String(args.id || "")}|${args.season || ""}|${args.episode || ""}|`;
  for (const [key, entry] of resolveRivoCache) {
    if (key.startsWith(prefix) && now - entry.at < RIVO_RESOLVE_TTL_MS) return true;
  }
  return false;
}

export const streamResolve = {
  /** Normalize a resolver `{ ok, source, variants }` payload into the shape
      the player consumes (labeled variants, per-variant index). Alternate
      audio entries (`audioTracks`) ride through untouched — the native
      player's Audio menu consumes them. */
  normalizeResolved(data) {
    const variants = (data.variants || [])
      .filter((v) => !!v.uri)
      .map((v, index) => ({
        ...v,
        index,
        label: variantLabel(v),
        estimatedBytes: estimateBytes(v.bandwidth, 0),
      }));
    const audioTracks = Array.isArray(data.audioTracks)
      ? data.audioTracks.filter((t) => t?.uri && t?.label).map((t) => ({ label: String(t.label), uri: String(t.uri) }))
      : [];
    // The provider's original-track language code (may be ""), used to label the
    // Audio menu's "Original" row. It can differ from TMDB's original_language —
    // the provider's default mix is not always the film's native language.
    const audioOriginalLang =
      typeof data.audioOriginalLang === "string" ? data.audioOriginalLang : "";
    // Distinct raw source resolutions (>1 only) that the HLS servers expose —
    // the "Source quality" ladder the player shows as its own selector.
    const sourceVariants = Array.isArray(data.sourceVariants)
      ? data.sourceVariants
          .filter((v) => v && Number(v.height) > 0)
          .map((v) => ({ height: Number(v.height), label: String(v.label || `${v.height}p`) }))
      : [];
    return { source: data.source, variants, audioTracks, audioOriginalLang, sourceVariants };
  },

  /** Resolve a RIVO (rivo.st / f.rivo.st) source row — action "resolveRivo".
      The payload normalizes to `{ source, variants, audioTracks, … }`. RIVO's
      Server 2 row lists one master PER LANGUAGE, so those sibling masters
      surface as `audioTracks` (the same full-alternate-stream dub model the
      player already switches). */
  resolveRivo(
    { type, id, season, episode, server, sourceHeight, originalLanguage },
    { signal, bypass } = {},
  ) {
    const kind = type === "tv" ? "tv" : "movie";
    const key = rivoResolveKey({ type: kind, id, season, episode, server, sourceHeight, originalLanguage });
    if (!bypass) {
      const hit = resolveRivoCache.get(key);
      if (hit && Date.now() - hit.at < RIVO_RESOLVE_TTL_MS) return hit.promise;
      if (hit) resolveRivoCache.delete(key);
    }
    const run = (async () => {
      const body = { action: "resolveRivo", type: kind, id: String(id || "") };
      if (server) body.server = String(server);
      // TMDB's original_language: the handler needs it to pick the entry master
      // when every RIVO row is language-tagged (Hindi can sit first).
      if (originalLanguage) body.originalLanguage = String(originalLanguage);
      if (kind === "tv") {
        if (season != null) body.season = String(season);
        if (episode != null) body.episode = String(episode);
      }
      const data = await post(body, { signal });
      const resolved = this.normalizeResolved(data);
      resolved.server = data.server;
      logInfo(
        "stream",
        `Resolved ${resolved.variants.length} RIVO variant(s) via server ${data.server || server || "library"}`,
        {
          type: kind,
          id,
          server: server || null,
          resolvedServer: data.server ?? null,
          variants: resolved.variants.map((v) => v.label),
          audioTracks: resolved.audioTracks.map((t) => t.label),
        },
      );
      return resolved;
    })();
    run.catch(() => {
      const current = resolveRivoCache.get(key);
      if (current && current.promise === run) resolveRivoCache.delete(key);
    });
    resolveRivoCache.set(key, { at: Date.now(), promise: run });
    while (resolveRivoCache.size > RIVO_RESOLVE_CACHE_MAX) {
      resolveRivoCache.delete(resolveRivoCache.keys().next().value);
    }
    return run;
  },

  /** Resolve the Koddo row (action "resolveKoddo"). Koddo's own player is
      Turnstile-gated client-side, so the handler plays the vidnest embed its
      client builds from a TMDB id: a relay-only Cloudflare Worker HLS master
      (`multiLevelMaster` with a separate audio rendition), with `primesrc`
      and `primesrc-prem` tried server-side in one round trip. The selection
      is not user-configurable (there is no picker for this row); the handler
      falls through between the two backends, and the answer names the
      `backend` that actually served for logs. */
  resolveKoddo({ type, id, season, episode }, { signal, bypass } = {}) {
    const kind = type === "tv" ? "tv" : "movie";
    const key = koddoResolveKey({ type: kind, id, season, episode });
    if (!bypass) {
      const hit = resolveKoddoCache.get(key);
      if (hit && Date.now() - hit.at < RESOLVE_TTL_MS) return hit.promise;
      if (hit) resolveKoddoCache.delete(key);
    }

    const run = (async () => {
      const body = { action: "resolveKoddo", type: kind, id: String(id || "") };
      if (kind === "tv") {
        if (season != null) body.season = String(season);
        if (episode != null) body.episode = String(episode);
      }
      const data = await post(body, { signal });
      const resolved = this.normalizeResolved(data);
      resolved.server = data.server;
      resolved.backend = data.backend || "";
      resolved.subtitles = Array.isArray(data.subtitles) ? data.subtitles : [];
      logInfo(
        "stream",
        `Resolved ${resolved.variants.length} Koddo variant(s) via ${data.backend || "vidnest"}`,
        {
          type: kind,
          id,
          backend: data.backend || null,
          variants: resolved.variants.map((v) => v.label),
          subtitles: resolved.subtitles.length,
        },
      );
      return resolved;
    })();

    run.catch(() => {
      const current = resolveKoddoCache.get(key);
      if (current && current.promise === run) resolveKoddoCache.delete(key);
    });
    resolveKoddoCache.set(key, { at: Date.now(), promise: run });
    while (resolveKoddoCache.size > KODDO_RESOLVE_CACHE_MAX) {
      resolveKoddoCache.delete(resolveKoddoCache.keys().next().value);
    }
    return run;
  },

  /** Resolve the WolfTV row (action "resolveWolfTV"). WolfTV's play page embeds
      VidBolt as its only playback server. The handler reads the embed page's
      short-lived `window.__vbTok`, calls VidBolt's `/api/resolve` with it, and
      returns the main multi-audio HLS master (in-manifest AUDIO group, handled
      by hls.js) plus a `sourceVariants` entry for the separate 4K master when
      the provider lists one. A `sourceHeight` of 2160 selects that 4K source;
      any other value (or 0) selects the main multi-audio master. `backend` is
      VidBolt's serving node (orion/atlas/…). */
  resolveWolfTV({ type, id, season, episode, sourceHeight }, { signal, bypass } = {}) {
    const kind = type === "tv" ? "tv" : "movie";
    const key = wolfTvResolveKey({ type: kind, id, season, episode, sourceHeight });
    if (!bypass) {
      const hit = resolveWolfTVCache.get(key);
      if (hit && Date.now() - hit.at < WOLFTV_RESOLVE_TTL_MS) return hit.promise;
      if (hit) resolveWolfTVCache.delete(key);
    }

    const run = (async () => {
      const body = { action: "resolveWolfTV", type: kind, id: String(id || "") };
      if (kind === "tv") {
        if (season != null) body.season = String(season);
        if (episode != null) body.episode = String(episode);
      }
      if (Number(sourceHeight) > 0) body.sourceHeight = Number(sourceHeight);
      const data = await post(body, { signal });
      const resolved = this.normalizeResolved(data);
      resolved.server = data.server;
      resolved.backend = data.backend || "";
      resolved.subtitles = Array.isArray(data.subtitles) ? data.subtitles : [];
      logInfo(
        "stream",
        `Resolved ${resolved.variants.length} WolfTV variant(s) via ${data.backend || "VidBolt"}`,
        {
          type: kind,
          id,
          backend: data.backend || null,
          sourceHeight: Number(sourceHeight) || 0,
          variants: resolved.variants.map((v) => v.label),
          sourceVariants: resolved.sourceVariants.map((v) => v.label),
        },
      );
      return resolved;
    })();

    run.catch(() => {
      const current = resolveWolfTVCache.get(key);
      if (current && current.promise === run) resolveWolfTVCache.delete(key);
    });
    resolveWolfTVCache.set(key, { at: Date.now(), promise: run });
    while (resolveWolfTVCache.size > WOLFTV_RESOLVE_CACHE_MAX) {
      resolveWolfTVCache.delete(resolveWolfTVCache.keys().next().value);
    }
    return run;
  },

  /** Which RIVO backends can actually play THIS episode (action "availability").

      One POST answers the whole cloud picker: the RIVO row's (Server 2)
      backends are probed server-side in parallel. The player calls it once per
      title/episode; results are cached for five minutes because a catalogue's
      coverage does not change between two opens of the same menu. */
  resolveAvailability({ type, id, season, episode }, { signal } = {}) {
    const kind = type === "tv" ? "tv" : "movie";
    const key = availabilityKey({ type: kind, id, season, episode });
    const hit = availabilityCache.get(key);
    if (hit && Date.now() - hit.at < AVAILABILITY_TTL_MS) return hit.promise;
    if (hit) availabilityCache.delete(key);

    const body = { action: "availability", type: kind, id: String(id || "") };
    if (kind === "tv") {
      if (season != null) body.season = String(season);
      if (episode != null) body.episode = String(episode);
    }
    const run = post(body, { signal });
    run.catch(() => {
      const current = availabilityCache.get(key);
      if (current && current.promise === run) availabilityCache.delete(key);
    });
    availabilityCache.set(key, { at: Date.now(), promise: run });
    while (availabilityCache.size > AVAILABILITY_CACHE_MAX) {
      availabilityCache.delete(availabilityCache.keys().next().value);
    }
    return run;
  },
};

export default streamResolve;
