import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, Search, Trash2, Tv, User, X } from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import {
  fetchTrendingAll,
  searchTmdbMulti,
  searchTmdbPeople,
} from "../../tvos/services/tmdb";
import { buildPersonHref, buildProviderHref } from "../../constants/routes";
import { MediaCard, SkeletonGrid } from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV Shows" },
  { id: "people", label: "People" },
  { id: "apps", label: "Providers" },
];

export function SearchView({
  initialQuery = "",
  initialCategory = "all",
  onQueryStateChange,
  onSelectTitle,
  onPlayTitle,
  onOpenPerson,
  searchHistory = [],
  onAddSearch,
  onRemoveSearch,
  onClearSearchHistory,
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [mediaResults, setMediaResults] = useState([]);
  const [peopleResults, setPeopleResults] = useState([]);
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  // Sync URL params
  useEffect(() => {
    const trimmed = query.trim();
    onQueryStateChange?.(trimmed, category);
  }, [query, category, onQueryStateChange]);

  // Load trending fallback when idle
  useEffect(() => {
    let cancelled = false;
    fetchTrendingAll()
      .then((items) => {
        if (!cancelled) setTrending(items.slice(0, 18));
      })
      .catch((err) => {
        logWarn("search-v3", "Failed to load trending fallback", { message: err?.message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced live search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setMediaResults([]);
      setPeopleResults([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      Promise.all([
        searchTmdbMulti(trimmed).catch(() => []),
        searchTmdbPeople(trimmed).catch(() => []),
      ])
        .then(([media, people]) => {
          if (cancelled) return;
          setMediaResults(media || []);
          setPeopleResults(people || []);
          onAddSearch?.(trimmed);
        })
        .catch((err) => {
          logWarn("search-v3", "Search failed", { message: err?.message });
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, onAddSearch]);

  const trimmed = query.trim();
  const filteredMedia = useMemo(() => {
    if (category === "movie") return mediaResults.filter((i) => i.mediaType === "movie");
    if (category === "tv") return mediaResults.filter((i) => i.mediaType === "tv");
    return mediaResults;
  }, [mediaResults, category]);

  const matchingApps = useMemo(() => {
    const q = trimmed.toLowerCase();
    const list = APPS.filter((a) => a.tmdbProviderId != null);
    if (!q) return list;
    return list.filter((a) => a.name.toLowerCase().includes(q));
  }, [trimmed]);

  const showMedia = category === "all" || category === "movie" || category === "tv";
  const showPeople = (category === "all" || category === "people") && peopleResults.length > 0;
  const showApps = category === "apps" || (category === "all" && trimmed && matchingApps.length > 0);
  const hasAnyResult =
    (showMedia && filteredMedia.length > 0) ||
    showPeople ||
    (showApps && matchingApps.length > 0);

  return (
    <div className="st-page-container">
      <header className="st-search-hero">
        <span className="st-eyebrow">Search Catalog</span>
        <h1 className="st-page-title" style={{ marginBottom: 20 }}>
          Find anything to watch
        </h1>

        <form
          className="st-search-form"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed) onAddSearch?.(trimmed);
          }}
        >
          <Search size={18} style={{ color: "var(--st-ink-muted)", flexShrink: 0 }} aria-hidden="true" />
          <input
            type="search"
            role="searchbox"
            aria-label="Search movies, TV shows, people, or providers"
            className="st-search-input"
            placeholder="Search movies, TV shows, cast, or providers..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {query && (
            <button
              type="button"
              className="st-icon-btn"
              aria-label="Clear search"
              onClick={() => setQuery("")}
            >
              <X size={16} />
            </button>
          )}
        </form>

        <div className="st-chip-row" style={{ marginTop: 16 }} role="tablist" aria-label="Search categories">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`st-chip${active ? " is-active" : ""}`}
                onClick={() => setCategory(cat.id)}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Search History */}
      {!trimmed && searchHistory.length > 0 && (
        <section style={{ marginBottom: 40 }} aria-label="Recent searches">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <span className="st-eyebrow" style={{ margin: 0 }}>Recent Searches</span>
            <button
              type="button"
              className="st-btn st-btn-quiet st-btn-sm"
              onClick={() => onClearSearchHistory?.()}
            >
              <Trash2 size={13} />
              Clear all
            </button>
          </div>
          <div className="st-chip-row">
            {searchHistory.slice(0, 10).map((term) => (
              <span
                key={term}
                className="st-chip"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, paddingRight: 6 }}
              >
                <button
                  type="button"
                  onClick={() => setQuery(term)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "inherit",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    cursor: "pointer",
                    fontSize: "inherit",
                    padding: 0,
                  }}
                >
                  <Clock size={12} />
                  {term}
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${term}`}
                  onClick={() => onRemoveSearch?.(term)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--st-ink-muted)",
                    display: "inline-flex",
                    cursor: "pointer",
                    padding: 2,
                  }}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Results */}
      {trimmed ? (
        loading ? (
          <SkeletonGrid count={10} />
        ) : hasAnyResult ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 44 }}>
            {showApps && matchingApps.length > 0 && (
              <section aria-label="Matching providers">
                <h2 className="st-shelf-title" style={{ marginBottom: 16 }}>Providers</h2>
                <div className="st-providers-grid">
                  {matchingApps.map((app) => (
                    <Link
                      key={app.id}
                      to={buildProviderHref(app)}
                      className="st-provider-tile"
                      style={{ "--st-tile-accent": app.brandColor, minHeight: 112 }}
                    >
                      <div className="st-provider-tile-bar" />
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span className="st-provider-tile-icon">
                          <Tv size={15} />
                        </span>
                        <span className="st-provider-tile-name" style={{ fontSize: 18 }}>
                          {app.name}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {showMedia && filteredMedia.length > 0 && (
              <section aria-label="Title results">
                <h2 className="st-shelf-title" style={{ marginBottom: 16 }}>
                  {category === "movie" ? "Movies" : category === "tv" ? "TV Shows" : "Titles"}
                </h2>
                <div className="st-media-grid">
                  {filteredMedia.map((item) => (
                    <MediaCard
                      key={`${item.mediaType}-${item.tmdbId}`}
                      item={item}
                      variant="poster"
                      onSelect={onSelectTitle}
                      onPlay={onPlayTitle}
                    />
                  ))}
                </div>
              </section>
            )}

            {showPeople && (
              <section aria-label="People results">
                <h2 className="st-shelf-title" style={{ marginBottom: 16 }}>People</h2>
                <div className="st-people-grid">
                  {peopleResults.map((person) => (
                    <Link
                      key={person.id}
                      to={buildPersonHref(person)}
                      className="st-person-card"
                      onClick={(e) => {
                        if (onOpenPerson) {
                          e.preventDefault();
                          onOpenPerson(person);
                        }
                      }}
                    >
                      <div className="st-person-avatar">
                        {person.profileUrl ? (
                          <img src={person.profileUrl} alt={person.name} loading="lazy" />
                        ) : (
                          <User size={28} />
                        )}
                      </div>
                      <span className="st-person-name">{person.name}</span>
                      {person.knownForDepartment && (
                        <span className="st-person-role">{person.knownForDepartment}</span>
                      )}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="st-empty-state">
            <h2>No results for &ldquo;{trimmed}&rdquo;</h2>
            <p>Check the spelling or try searching for another movie, show, or actor.</p>
          </div>
        )
      ) : (
        <section aria-label="Trending now">
          <h2 className="st-shelf-title" style={{ marginBottom: 16 }}>Trending Now</h2>
          {trending.length > 0 ? (
            <div className="st-media-grid">
              {trending.map((item) => (
                <MediaCard
                  key={`${item.mediaType}-${item.tmdbId}`}
                  item={item}
                  variant="poster"
                  onSelect={onSelectTitle}
                  onPlay={onPlayTitle}
                />
              ))}
            </div>
          ) : (
            <SkeletonGrid count={12} />
          )}
        </section>
      )}
    </div>
  );
}
