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
      onMouseMove={pokeChrome}
      onPointerDown={pokeChrome}

    >
      {url ? (
        <iframe
          key={`${url}#${embedNonce}`}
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
        <div

        >
          This title has no identifiable source to play.
        </div>
      )}

      {url && !loaded && !timedOut && (
        <div
          className="sk"
          aria-hidden="true"

        />
      )}

      {url && timedOut && (
        <div

        >
          <div>
            The Atlantic player didn’t load.
          </div>
          <div>
            Check your connection, then try again.
          </div>
          <div>
            <button
              type="button"
              onClick={retryEmbed}

            >
              Try again
            </button>
            <button
              type="button"
              onClick={close}

            >
              Back
            </button>
          </div>
        </div>
      )}

      <div

      >
        <button
          type="button"
          onClick={close}
          aria-label="Close player"
          title="Back"

        >
          <ArrowLeft size={22} />
        </button>
        <div>
          <div

          >
            {title || "Now playing"}
          </div>
          {subtitle ? (
            <div>{subtitle}</div>
          ) : null}
        </div>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open stream in a new tab"
            title="Open in new tab"

          >
            <ExternalLink size={18} />
          </a>
        )}
      </div>
    </div>
  );
}
