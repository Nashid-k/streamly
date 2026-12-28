// src/components/AtlanticEmbedPlayer.jsx — playback through Atlantic's own
// player, embedded via its public watch route.
//
// Atlantic (atlantic.bz / atlantic.st) is a multi-provider aggregator with
// 4K support. Its stream resolution uses encrypted payloads delivered through
// totallyacdn.cc — reverse-engineering that protocol is fragile (keys rotate
// "within hours of discovery" per their own notice) and would break on every
// rotation. Instead we embed Atlantic's own player, the same way we already
// embed the ZXC provider's custom player (ProviderEmbedPlayer): the viewer's
// residential browser mints and plays the stream, no server-side resolve needed.
//
// Atlantic's watch route: /watch/{tmdbId} (movie) or /watch/{tmdbId}?s=&e=
// (TV). The page sets no X-Frame-Options / CSP blocking, so it embeds cleanly.

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { logError } from "../utils/debugLogger";

export const ATLANTIC_EMBED_ORIGIN = "https://atlantic.bz";

const CHROME_IDLE_MS = 3000;
const EMBED_LOAD_TIMEOUT_MS = 20_000;

export function atlanticEmbedUrl({ type = "movie", id, season = 1, episode = 1 } = {}) {
  const media = type === "tv" ? "tv" : "movie";
  const tmdbId = String(id ?? "").trim();
  if (!tmdbId) return "";
  let url = `${ATLANTIC_EMBED_ORIGIN}/watch/${encodeURIComponent(tmdbId)}`;
  if (media === "tv") {
    const s = Math.max(1, Number(season) || 1);
    const e = Math.max(1, Number(episode) || 1);
    url += `?s=${s}&e=${e}`;
  }
  return url;
}

export default function AtlanticEmbedPlayer({
  type,
  id,
  season,
  episode,
  title,
  subtitle,
  onClose,
}) {
  const [loaded, setLoaded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [embedNonce, setEmbedNonce] = useState(0);
  const [chromeVisible, setChromeVisible] = useState(true);
  const idleTimerRef = useRef(null);
  const embedTimerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const url = atlanticEmbedUrl({ type, id, season, episode });

  useEffect(() => {
    if (!url) logError("player", "atlantic embed: no tmdb id for the requested title", { type, id });
  }, [url, type, id]);

  useEffect(() => {
    if (!url) {
      setTimedOut(false);
      return undefined;
    }
    setLoaded(false);
    setTimedOut(false);
    embedTimerRef.current = setTimeout(() => setTimedOut(true), EMBED_LOAD_TIMEOUT_MS);
    return () => {
      if (embedTimerRef.current) clearTimeout(embedTimerRef.current);
      embedTimerRef.current = null;
    };
  }, [url, embedNonce]);

  const retryEmbed = () => {
    setTimedOut(false);
    setLoaded(false);
    setEmbedNonce((n) => n + 1);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onCloseRef.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => () => clearTimeout(idleTimerRef.current), []);

  const pokeChrome = () => {
    setChromeVisible(true);
    clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => setChromeVisible(false), CHROME_IDLE_MS);
  };

  const close = () => {
    if (onCloseRef.current) onCloseRef.current();
    else window.history.back();
  };

  return (
    <div
      className={`atlantic-embed${chromeVisible ? " is-chrome-visible" : ""}`}
      onMouseMove={pokeChrome}
      onPointerDown={pokeChrome}
    >
      {url ? (
        <iframe
          key={`${url}#${embedNonce}`}
          className="atlantic-embed__frame"
          src={url}
          title={title ? `${title}${subtitle ? ` — ${subtitle}` : ""}` : "Atlantic player"}
          onLoad={() => {
            if (embedTimerRef.current) clearTimeout(embedTimerRef.current);
            embedTimerRef.current = null;
            setTimedOut(false);
            setLoaded(true);
          }}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
        />
      ) : (
        <div className="atlantic-embed__state" role="alert">
          <p className="atlantic-embed__state-title">This title has no identifiable source to play.</p>
          <button type="button" className="btn btn-secondary" onClick={close}>
            Back
          </button>
        </div>
      )}

      {url && !loaded && !timedOut && (
        <div className="atlantic-embed__loader sk" aria-hidden="true" />
      )}

      {url && timedOut && (
        <div className="atlantic-embed__state" role="alert">
          <div className="atlantic-embed__state-title">
            The Atlantic player didn’t load.
          </div>
          <div className="atlantic-embed__state-desc">
            Check your connection, then try again.
          </div>
          <div className="atlantic-embed__state-actions">
            <button type="button" className="btn btn-primary" onClick={retryEmbed}>
              Try again
            </button>
            <button type="button" className="btn btn-secondary" onClick={close}>
              Back
            </button>
          </div>
        </div>
      )}

      <div className="atlantic-embed__topbar">
        <button
          type="button"
          className="atlantic-embed__btn"
          onClick={close}
          aria-label="Close player"
          title="Back"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        <div className="atlantic-embed__meta">
          <div className="atlantic-embed__title">{title || "Now playing"}</div>
          {subtitle ? (
            <div className="atlantic-embed__subtitle">{subtitle}</div>
          ) : null}
        </div>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="atlantic-embed__btn"
            aria-label="Open stream in a new tab"
            title="Open in new tab"
          >
            <ExternalLink size={18} strokeWidth={2} />
          </a>
        )}
      </div>
    </div>
  );
}
