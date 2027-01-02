import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Compass, Film, Search, Tv, X } from "lucide-react";
import { APPS } from "../tvos/data/apps";
import { searchTmdbMulti } from "../tvos/services/tmdb";
import { buildTitlePath } from "../tvos/streamlyBridge";
import { ROUTES, buildProviderHref, buildSearchHref } from "../constants/routes";
import { EASE_EDITORIAL } from "../design-system/motion";
import { ProviderIcon } from "../ui";
import { logDebug } from "../utils/debugLogger";

const QUICK_ROUTES = [
  { label: "Home", subtitle: "Featured studio feed", to: ROUTES.HOME, icon: Compass },
  { label: "Movies", subtitle: "Browse feature films", to: ROUTES.MOVIES, icon: Film },
  { label: "Series", subtitle: "Browse TV shows", to: ROUTES.SERIES, icon: Tv },
  { label: "Discover", subtitle: "Explore catalog", to: ROUTES.DISCOVER, icon: Compass },
  { label: "Watchlist", subtitle: "Your saved titles", to: ROUTES.WATCHLIST, icon: Film },
  { label: "History", subtitle: "Continue watching", to: ROUTES.HISTORY, icon: Tv },
];

export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const providers = useMemo(
    () => APPS.filter((app) => app.tmdbProviderId != null),
    [],
  );

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const trimmed = query.trim();
    if (!trimmed) return undefined;
    let cancelled = false;
    const debounce = setTimeout(async () => {
      setLoading(true);
      try {
        const items = await searchTmdbMulti(trimmed);
        if (!cancelled) setResults(items.slice(0, 8));
      } catch (err) {
        logDebug("command-palette", "Search failed", { message: err?.message });
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(debounce);
    };
  }, [open, query]);

  const handleClose = () => {
    setQuery("");
    setResults([]);
    setLoading(false);
    onClose();
  };

  const go = (path, state) => {
    handleClose();
    navigate(path, state ? { state } : undefined);
  };

  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return providers.slice(0, 6);
    return providers.filter((p) => p.name.toLowerCase().includes(q));
  }, [providers, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="st-palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            className="st-palette"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="st-palette-input-row">
              <Search size={17} className="st-palette-search-icon" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && query.trim()) {
                    go(buildSearchHref(query.trim()));
                  }
                }}
                placeholder="Search movies, series, or jump to a provider..."
                className="st-palette-input"
              />
              {loading && (
                <span className="st-palette-pulse" aria-label="Searching" />
              )}
              <span className="st-palette-esc" aria-hidden="true">ESC</span>
              <button
                type="button"
                className="st-icon-btn"
                onClick={handleClose}
                aria-label="Close search"
              >
                <X size={16} />
              </button>
              <span className="st-palette-focus-bar" aria-hidden="true" />
            </div>

            <div className="st-palette-results st-no-scrollbar">
              {query.trim() && (
                <div>
                  <div className="st-palette-group-label">
                    {loading ? "Searching..." : "Titles"}
                  </div>
                  {results.map((item) => {
                    const { path, state } = buildTitlePath(item);
                    return (
                      <button
                        key={`${item.mediaType}-${item.id}`}
                        type="button"
                        className="st-palette-item"
                        onClick={() => go(path, state)}
                      >
                        {item.posterUrl ? (
                          <img src={item.posterUrl} alt="" className="st-palette-thumb" />
                        ) : (
                          <div className="st-palette-thumb" />
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {item.title}
                          </div>
                          <div className="st-mono" style={{ fontSize: 11, color: "var(--st-ink-muted)" }}>
                            {item.mediaType === "tv" ? "Series" : "Film"}
                            {item.releaseYear ? ` · ${item.releaseYear}` : ""}
                            {item.voteAverage > 0 ? ` · ${item.voteAverage.toFixed(1)}` : ""}
                          </div>
                        </div>
                        <ArrowRight size={14} style={{ color: "var(--st-ink-muted)" }} />
                      </button>
                    );
                  })}
                  {!loading && results.length === 0 && (
                    <button
                      type="button"
                      className="st-palette-item"
                      onClick={() => go(buildSearchHref(query.trim()))}
                    >
                      <Search size={15} style={{ color: "var(--st-accent)" }} />
                      <span>Search full catalog for &ldquo;{query.trim()}&rdquo;</span>
                    </button>
                  )}
                </div>
              )}

              {filteredProviders.length > 0 && (
                <div>
                  <div className="st-palette-group-label">Providers</div>
                  {filteredProviders.map((provider) => (
                    <button
                      key={provider.id}
                      type="button"
                      className="st-palette-item"
                      onClick={() => go(buildProviderHref(provider))}
                    >
                      <span className="st-palette-provider-icon" aria-hidden="true">
                        <ProviderIcon id={provider.id} size={16} />
                      </span>
                      <span style={{ flex: 1, fontSize: 13.5, fontWeight: 500 }}>{provider.name}</span>
                      <ArrowRight size={14} style={{ color: "var(--st-ink-muted)" }} />
                    </button>
                  ))}
                </div>
              )}

              {!query.trim() && (
                <div>
                  <div className="st-palette-group-label">Navigate</div>
                  {QUICK_ROUTES.map((route) => {
                    const Icon = route.icon;
                    return (
                      <button
                        key={route.to}
                        type="button"
                        className="st-palette-item"
                        onClick={() => go(route.to)}
                      >
                        <Icon size={15} style={{ color: "var(--st-ink-muted)" }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{route.label}</div>
                          <div style={{ fontSize: 11.5, color: "var(--st-ink-muted)" }}>{route.subtitle}</div>
                        </div>
                        <ArrowRight size={14} style={{ color: "var(--st-ink-muted)" }} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
