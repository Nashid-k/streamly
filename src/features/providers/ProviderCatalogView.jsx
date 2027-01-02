import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  Film,
  LayoutGrid,
  List,
  Play,
  Sparkles,
  Tv,
} from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import {
  buildCatalogRail,
  buildProviderRailBlueprints,
  fetchProviderCatalog,
} from "../../tvos/services/tmdb";
import { ROUTES, buildProviderHref } from "../../constants/routes";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  fadeUpItem,
  staggerFast,
} from "../../design-system/motion";
import {
  ProviderIcon,
  SkeletonIndexList,
  SkeletonWallGrid,
} from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const INITIAL_RAILS = 4;
const RAIL_STEP = 4;

const TABS = [
  { id: "home", label: "Featured", Icon: Sparkles },
  { id: "movies", label: "Movies", Icon: Film },
  { id: "tv", label: "TV Shows", Icon: Tv },
];

const SORTS = [
  { id: "popular", label: "Popular" },
  { id: "rating", label: "Top Rated" },
  { id: "newest", label: "Newest" },
];

const VIEW_MODES = [
  { id: "wall", label: "Wall", Icon: LayoutGrid },
  { id: "index", label: "Index", Icon: List },
];

function getAccentVars(brandColor) {
  const safe = brandColor || "#ff4d2e";
  const normalized = safe.toLowerCase();
  const isLight =
    normalized === "#ffffff" ||
    normalized === "#ffca00" ||
    normalized === "#1ce783";
  return {
    "--st-accent": safe,
    "--st-accent-hover": safe,
    "--st-accent-soft": `color-mix(in srgb, ${safe} 16%, transparent)`,
    "--st-accent-border": `color-mix(in srgb, ${safe} 42%, transparent)`,
    "--st-accent-ink": isLight ? "#09090b" : "#ffffff",
  };
}

function getItemYear(item) {
  if (item?.releaseYear) return Number(item.releaseYear);
  const raw = item?.year || item?.releaseDate || item?.firstAirDate || "";
  const m = String(raw).match(/\d{4}/);
  return m ? Number(m[0]) : 0;
}

function getItemScore(item) {
  const n = Number(item?.voteAverage ?? item?.rating ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const itemKey = (item) => `${item?.mediaType || "movie"}-${item?.id ?? item?.tmdbId}`;

export function ProviderCatalogView({
  app,
  initialTab = "home",
  onTabChange,
  onSelectTitle,
  onPlayTitle,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [viewMode, setViewMode] = useState("wall");
  const [sortBy, setSortBy] = useState("popular");
  const [heroItems, setHeroItems] = useState([]);
  const [rails, setRails] = useState([]);
  const [visibleCount, setVisibleCount] = useState(INITIAL_RAILS);
  const [railsLoading, setRailsLoading] = useState(true);
  const loadedIdsRef = useRef(new Set());
  const sentinelRef = useRef(null);

  const allProviders = useMemo(
    () => APPS.filter((a) => a.tmdbProviderId != null),
    [],
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleTab = (id) => {
    setActiveTab(id);
    onTabChange?.(id);
  };

  const blueprints = useMemo(() => {
    if (!app?.tmdbProviderId) return [];
    const all = buildProviderRailBlueprints(app.tmdbProviderId, app.name);
    if (activeTab === "movies")
      return all.filter((bp) => bp.query.mediaType === "movie");
    if (activeTab === "tv")
      return all.filter((bp) => bp.query.mediaType === "tv");
    return all;
  }, [app?.tmdbProviderId, app?.name, activeTab]);

  // Reset loaded rails when provider changes
  useEffect(() => {
    loadedIdsRef.current = new Set();
    setRails([]);
    setVisibleCount(INITIAL_RAILS);
    setRailsLoading(true);
    setHeroItems([]);
  }, [app?.id]);

  // Load featured ambient backdrop for this provider
  useEffect(() => {
    if (!app?.tmdbProviderId) return undefined;
    let cancelled = false;
    fetchProviderCatalog(app.tmdbProviderId, app.name)
      .then((res) => {
        if (cancelled) return;
        const pool =
          activeTab === "movies"
            ? res.movies
            : activeTab === "tv"
              ? res.tv
              : res.featured;
        setHeroItems(
          pool.filter((i) => i.backdropUrl || i.posterUrl).slice(0, 6),
        );
      })
      .catch((err) => {
        logWarn("provider-v3", "Failed to load provider ambient items", {
          provider: app.id,
          message: err?.message,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [app?.id, app?.tmdbProviderId, app?.name, activeTab]);

  // Load rails incrementally
  useEffect(() => {
    const batch = blueprints
      .slice(0, visibleCount)
      .filter((bp) => !loadedIdsRef.current.has(bp.id));
    if (batch.length === 0) {
      setRailsLoading(false);
      return undefined;
    }

    batch.forEach((bp) => loadedIdsRef.current.add(bp.id));
    let cancelled = false;

    Promise.all(
      batch.map((bp) =>
        buildCatalogRail(bp.id, bp.title, bp.query, bp.subtitle, {
          ranked: bp.ranked,
          limit: bp.limit,
        }),
      ),
    )
      .then((built) => {
        if (cancelled) return;
        const valid = built.filter(Boolean);
        setRails((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          const merged = [...prev];
          for (const rail of valid) {
            if (!seen.has(rail.id)) merged.push(rail);
          }
          return merged;
        });
      })
      .catch((err) => {
        logWarn("provider-v3", "Failed to load provider rails", {
          provider: app?.id,
          message: err?.message,
        });
      })
      .finally(() => {
        if (!cancelled) setRailsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [blueprints, visibleCount, app?.id]);

  // Infinite rail reveal
  useEffect(() => {
    if (visibleCount >= blueprints.length) return undefined;
    if (typeof IntersectionObserver === "undefined") return undefined;
    const node = sentinelRef.current;
    if (!node) return undefined;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) =>
            Math.min(prev + RAIL_STEP, blueprints.length),
          );
        }
      },
      { rootMargin: "480px 0px" },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [visibleCount, blueprints.length]);

  const visibleRails = useMemo(() => {
    const order = new Map(blueprints.map((bp, idx) => [bp.id, idx]));
    return rails
      .filter((r) => order.has(r.id))
      .sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }, [rails, blueprints]);

  const catalogItems = useMemo(() => {
    const map = new Map();
    for (const rail of visibleRails) {
      for (const item of rail.items || []) {
        const key = itemKey(item);
        if (!map.has(key)) map.set(key, item);
      }
    }
    const list = Array.from(map.values());
    if (sortBy === "rating") {
      list.sort((a, b) => getItemScore(b) - getItemScore(a));
    } else if (sortBy === "newest") {
      list.sort((a, b) => getItemYear(b) - getItemYear(a));
    }
    return list;
  }, [visibleRails, sortBy]);

  const accentStyle = useMemo(
    () => getAccentVars(app?.brandColor),
    [app?.brandColor],
  );

  const ambientBackdrop =
    heroItems.find((i) => i?.backdropUrl)?.backdropUrl ||
    catalogItems.find((i) => i?.backdropUrl)?.backdropUrl ||
    "";

  return (
    <div style={accentStyle} className="st-cat-page st-prov-v4">
      {/* ── Compact Branded Provider Masthead ──────────────────────────── */}
      <header className="st-cat-masthead st-cat-masthead--provider" aria-label={app?.name}>
        <div className="st-cat-masthead-media" aria-hidden="true">
          <AnimatePresence mode="sync">
            {ambientBackdrop && (
              <motion.img
                key={ambientBackdrop}
                src={ambientBackdrop}
                alt=""
                className="st-cat-masthead-img"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.24 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
              />
            )}
          </AnimatePresence>
          <div className="st-cat-masthead-scrim st-cat-masthead-scrim--accent" />
        </div>

        <div className="st-cat-masthead-inner">
          <div className="st-cat-masthead-left">
            <div className="st-prov-top-crumbs">
              <Link to={ROUTES.PROVIDERS} className="st-cat-back-link st-mono">
                <ArrowLeft size={13} aria-hidden="true" />
                <span>All Providers</span>
              </Link>
              <span className="st-cat-crumb-sep" aria-hidden="true">/</span>
              <span className="st-cat-eyebrow st-mono">
                <span className="st-cat-eyebrow-dot" />
                Provider Catalog
              </span>
            </div>

            <div className="st-prov-identity">
              <span className="st-prov-mark" aria-hidden="true">
                <ProviderIcon id={app?.id} size={22} />
              </span>
              <div>
                <h1 className="st-cat-title">{app?.name}</h1>
                <p className="st-cat-subtitle">
                  Curated movies and series streaming on {app?.name}.
                </p>
              </div>
            </div>
          </div>

          <div className="st-cat-masthead-right">
            <div
              className="st-cat-mode-tabs"
              role="tablist"
              aria-label={`${app?.name} sections`}
            >
              {TABS.map((tab) => {
                const isActive = tab.id === activeTab;
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-selected={isActive ? "true" : undefined}
                    aria-selected={isActive}
                    className={`st-cat-mode-tab${isActive ? " is-active" : ""}`}
                    onClick={() => handleTab(tab.id)}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="st-prov-mode-indicator"
                        transition={SPRING_SNAPPY}
                        className="st-cat-mode-pill"
                      />
                    )}
                    <span className="st-cat-mode-label">
                      <Icon size={13} aria-hidden="true" />
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="st-cat-meta-strip st-mono">
              {catalogItems.length > 0 ? (
                <>
                  <span>{catalogItems.length} titles</span>
                  <span aria-hidden="true">·</span>
                  <span>{visibleRails.length}/{blueprints.length} shelves</span>
                </>
              ) : (
                <span>{blueprints.length} shelves</span>
              )}
            </div>
          </div>
        </div>

        {/* Inline Provider Switcher Strip */}
        <nav className="st-prov-switcher-strip" aria-label="Switch provider">
          <div className="st-prov-switcher-inner st-no-scrollbar">
            {allProviders.map((prov) => {
              const isCurrent = prov.id === app?.id;
              return (
                <Link
                  key={prov.id}
                  to={buildProviderHref(prov)}
                  className={`st-prov-switch-pill${isCurrent ? " is-current" : ""}`}
                  style={{ "--st-switch-accent": prov.brandColor || "#ff4d2e" }}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  <ProviderIcon id={prov.id} size={13} />
                  <span>{prov.name}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* ── Sticky Compact Sort & View Toolbar ─────────────────────────── */}
      <div className="st-cat-toolbar-wrap">
        <div className="st-cat-toolbar">
          <div className="st-cat-chips st-no-scrollbar" role="group" aria-label="Sort titles">
            {SORTS.map((s) => {
              const isActive = sortBy === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`st-cat-chip${isActive ? " is-active" : ""}`}
                  onClick={() => setSortBy(s.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="st-prov-sort-bg"
                      transition={SPRING_SNAPPY}
                      className="st-cat-chip-bg"
                    />
                  )}
                  <span className="st-cat-chip-label">{s.label}</span>
                </button>
              );
            })}
          </div>

          <div className="st-cat-toolbar-right">
            {catalogItems.length > 0 && (
              <span className="st-cat-count st-mono">{catalogItems.length} shown</span>
            )}
            <div className="st-cat-view-toggle" role="group" aria-label="View layout">
              {VIEW_MODES.map((vm) => {
                const Icon = vm.Icon;
                const active = viewMode === vm.id;
                return (
                  <button
                    key={vm.id}
                    type="button"
                    aria-pressed={active}
                    className={`st-cat-view-btn${active ? " is-active" : ""}`}
                    title={`${vm.label} view`}
                    onClick={() => setViewMode(vm.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="st-prov-view-pill"
                        transition={SPRING_SNAPPY}
                        className="st-cat-view-pill"
                      />
                    )}
                    <span className="st-cat-view-label">
                      <Icon size={13} aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── Dense Catalog Content (Wall or Index) ──────────────────────── */}
      <main className="st-cat-body">
        {railsLoading && catalogItems.length === 0 ? (
          viewMode === "index" ? (
            <SkeletonIndexList count={12} />
          ) : (
            <SkeletonWallGrid count={18} />
          )
        ) : catalogItems.length > 0 ? (
          viewMode === "wall" ? (
            <motion.div
              key={`pwall-${app?.id}-${activeTab}-${sortBy}`}
              className="st-wall-grid"
              variants={staggerFast}
              initial="hidden"
              animate="show"
            >
              {catalogItems.map((item, idx) => {
                const art = item.posterUrl || item.backdropUrl || "";
                const title = item.title || item.name || "Untitled";
                const year = getItemYear(item);
                const score = getItemScore(item);
                const typeLabel = item.mediaType === "tv" ? "Series" : "Film";
                return (
                  <motion.article
                    key={itemKey(item)}
                    variants={fadeUpItem}
                    className="st-wall-tile"
                    role="button"
                    tabIndex={0}
                    aria-label={`${title}${year ? ` (${year})` : ""}`}
                    onClick={() => onSelectTitle?.(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectTitle?.(item);
                      }
                    }}
                  >
                    <div className="st-wall-art">
                      {art ? (
                        <img src={art} alt="" loading="lazy" />
                      ) : (
                        <div className="st-wall-fallback st-mono">{title.slice(0, 2)}</div>
                      )}
                      <div className="st-wall-scrim" aria-hidden="true" />
                      {idx < 10 && sortBy === "popular" && (
                        <span className="st-wall-rank st-mono">#{idx + 1}</span>
                      )}
                      {score > 0 && (
                        <span className="st-wall-rating st-mono">
                          {score.toFixed(1)}
                        </span>
                      )}
                      <button
                        type="button"
                        className="st-wall-play"
                        aria-label={`Play ${title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayTitle?.(item);
                        }}
                      >
                        <Play size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="st-wall-meta">
                      <h3 className="st-wall-title">{title}</h3>
                      <span className="st-wall-sub st-mono">
                        {year ? `${year} · ` : ""}
                        {typeLabel}
                      </span>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          ) : (
            <div className="st-index-wrap">
              <div className="st-index-head st-mono" aria-hidden="true">
                <span>#</span>
                <span />
                <span>Title</span>
                <span className="st-index-col-hide-sm">Type</span>
                <span className="st-index-col-hide-sm">Year</span>
                <span className="st-index-col-hide-md">Rating</span>
                <span />
              </div>
              <motion.div
                key={`pidx-${app?.id}-${activeTab}-${sortBy}`}
                className="st-index-list"
                variants={staggerFast}
                initial="hidden"
                animate="show"
              >
                {catalogItems.map((item, idx) => {
                  const thumb = item.posterUrl || item.backdropUrl || "";
                  const title = item.title || item.name || "Untitled";
                  const year = getItemYear(item);
                  const score = getItemScore(item);
                  const pct = Math.min(100, Math.max(0, Math.round(score * 10)));
                  const typeLabel = item.mediaType === "tv" ? "Series" : "Film";
                  return (
                    <motion.div
                      key={itemKey(item)}
                      variants={fadeUpItem}
                      className="st-index-row"
                      role="button"
                      tabIndex={0}
                      aria-label={`${title}${year ? ` (${year})` : ""}`}
                      onClick={() => onSelectTitle?.(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectTitle?.(item);
                        }
                      }}
                    >
                      <span className="st-index-num st-mono">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="st-index-thumb">
                        {thumb ? (
                          <img src={thumb} alt="" loading="lazy" />
                        ) : (
                          <span className="st-mono">{title.slice(0, 1)}</span>
                        )}
                      </div>
                      <div className="st-index-main">
                        <span className="st-index-title">{title}</span>
                        {item.overview && (
                          <span className="st-index-overview">{item.overview}</span>
                        )}
                      </div>
                      <span className="st-index-type st-mono st-index-col-hide-sm">
                        {typeLabel}
                      </span>
                      <span className="st-index-year st-mono st-index-col-hide-sm">
                        {year || "—"}
                      </span>
                      <div className="st-index-rating st-index-col-hide-md">
                        {score > 0 ? (
                          <>
                            <span className="st-index-bar" aria-hidden="true">
                              <span
                                className="st-index-bar-fill"
                                style={{ width: `${pct}%` }}
                              />
                            </span>
                            <span className="st-mono st-index-score">{score.toFixed(1)}</span>
                          </>
                        ) : (
                          <span className="st-mono st-index-score-empty">—</span>
                        )}
                      </div>
                      <div className="st-index-actions">
                        <button
                          type="button"
                          className="st-index-play"
                          aria-label={`Play ${title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlayTitle?.(item);
                          }}
                        >
                          <Play size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                        </button>
                        <ChevronRight size={15} className="st-index-chevron" aria-hidden="true" />
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>
          )
        ) : (
          <div className="st-empty-state">
            <h2>No titles found</h2>
            <p>
              We couldn&apos;t load the {app?.name} catalog right now. Check
              your connection or switch to another provider.
            </p>
            <Link to={ROUTES.PROVIDERS} className="st-btn st-btn-ghost st-btn-md">
              Browse all providers
            </Link>
          </div>
        )}

        {visibleCount < blueprints.length && (
          <div ref={sentinelRef} className="st-sentinel" aria-hidden="true" />
        )}
      </main>
    </div>
  );
}
