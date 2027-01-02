import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Film,
  LayoutGrid,
  Rows3,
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
import { EASE_EDITORIAL, fadeUpItem, staggerFast } from "../../design-system/motion";
import {
  HeroStage,
  MediaCard,
  ProviderIcon,
  Shelf,
  SkeletonHero,
  SkeletonShelf,
  TopTenCard,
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
    "--st-accent-border": `color-mix(in srgb, ${safe} 40%, transparent)`,
    "--st-accent-ink": isLight ? "#09090b" : "#ffffff",
  };
}

function getItemYear(item) {
  const raw = item?.year || item?.releaseDate || item?.firstAirDate || "";
  const m = String(raw).match(/\d{4}/);
  return m ? Number(m[0]) : 0;
}

export function ProviderCatalogView({
  app,
  initialTab = "home",
  onTabChange,
  onSelectTitle,
  onPlayTitle,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [viewMode, setViewMode] = useState("rows");
  const [sortBy, setSortBy] = useState("popular");
  const [heroItems, setHeroItems] = useState([]);
  const [heroLoading, setHeroLoading] = useState(true);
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
    setHeroLoading(true);
    setHeroItems([]);
  }, [app?.id]);

  // Load featured hero items for this provider
  useEffect(() => {
    if (!app?.tmdbProviderId) {
      setHeroLoading(false);
      return undefined;
    }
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
          pool.filter((i) => i.backdropUrl || i.posterUrl).slice(0, 8),
        );
      })
      .catch((err) => {
        logWarn("provider-v3", "Failed to load provider hero", {
          provider: app.id,
          message: err?.message,
        });
      })
      .finally(() => {
        if (!cancelled) setHeroLoading(false);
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

  // Flattened unique items for Grid mode
  const gridItems = useMemo(() => {
    const map = new Map();
    for (const rail of visibleRails) {
      for (const item of rail.items || []) {
        const key = `${item.mediaType || "movie"}-${item.id ?? item.tmdbId}`;
        if (!map.has(key)) map.set(key, item);
      }
    }
    const list = Array.from(map.values());
    if (sortBy === "rating") {
      list.sort((a, b) => Number(b.voteAverage ?? b.rating ?? 0) - Number(a.voteAverage ?? a.rating ?? 0));
    } else if (sortBy === "newest") {
      list.sort((a, b) => getItemYear(b) - getItemYear(a));
    }
    return list;
  }, [visibleRails, sortBy]);

  const accentStyle = useMemo(
    () => getAccentVars(app?.brandColor),
    [app?.brandColor],
  );

  const totalLoadedCount = useMemo(() => {
    const keys = new Set();
    for (const rail of visibleRails) {
      for (const item of rail.items || []) {
        keys.add(`${item.mediaType || "movie"}-${item.id ?? item.tmdbId}`);
      }
    }
    return keys.size;
  }, [visibleRails]);

  return (
    <div style={accentStyle} className="st-provider-catalog">
      {/* Branded Hero Stage */}
      <div className="st-prov-hero-wrap">
        <div className="st-prov-hero-tint" aria-hidden="true" />
        {heroLoading ? (
          <SkeletonHero />
        ) : heroItems.length > 0 ? (
          <HeroStage
            items={heroItems}
            onPlay={onPlayTitle}
            onDetails={onSelectTitle}
          />
        ) : (
          <div className="st-prov-hero-fallback">
            <div className="st-prov-hero-fallback-inner">
              <span className="st-prov-hero-fallback-icon">
                <ProviderIcon id={app?.id} size={28} />
              </span>
              <span className="st-prov-hero-fallback-eyebrow">
                Streaming Provider
              </span>
              <h1>{app?.name}</h1>
              <p>Curated movies, series, and ranked picks from {app?.name}.</p>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Architectural Provider Subheader */}
      <div className="st-provider-bar st-provider-bar--v3">
        <div className="st-provider-bar-inner">
          <div className="st-provider-bar-left">
            <Link to={ROUTES.PROVIDERS} className="st-provider-back">
              <ArrowLeft size={15} />
              <span>Providers</span>
            </Link>
            <span className="st-provider-bar-divider" aria-hidden="true" />
            <div className="st-provider-bar-brand">
              <span className="st-provider-bar-icon" aria-hidden="true">
                <ProviderIcon id={app?.id} size={17} />
              </span>
              <div>
                <h1>{app?.name}</h1>
                <span className="st-provider-bar-meta">
                  {totalLoadedCount > 0
                    ? `${totalLoadedCount} titles · ${visibleRails.length} shelves`
                    : `${blueprints.length} curated shelves`}
                </span>
              </div>
            </div>
          </div>

          <div className="st-provider-bar-controls">
            <div
              className="st-mode-tabs st-prov-tabs"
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
                    className={`st-mode-tab st-prov-mode-tab${isActive ? " is-active" : ""}`}
                    onClick={() => handleTab(tab.id)}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="st-prov-mode-indicator"
                        className="st-prov-mode-indicator"
                        transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                      />
                    )}
                    <span className="st-prov-mode-content">
                      <Icon size={13} aria-hidden="true" />
                      <span>{tab.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="st-prov-view-toggle" role="group" aria-label="Layout mode">
              <button
                type="button"
                className={viewMode === "rows" ? "is-active" : ""}
                aria-pressed={viewMode === "rows"}
                onClick={() => setViewMode("rows")}
                title="Shelf view"
              >
                <Rows3 size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={viewMode === "grid" ? "is-active" : ""}
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                title="Grid view"
              >
                <LayoutGrid size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Provider Switcher Strip */}
        <div className="st-prov-switcher-strip" aria-label="Switch provider">
          <div className="st-prov-switcher-inner">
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
        </div>
      </div>

      {/* Content Area: Shelves or Grid */}
      <div className="st-home-shelves st-prov-content">
        {viewMode === "grid" && visibleRails.length > 0 && (
          <div className="st-prov-grid-toolbar">
            <span className="st-prov-grid-count">
              {gridItems.length} titles from {app?.name}
            </span>
            <div className="st-prov-sort-group" role="group" aria-label="Sort titles">
              {SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`st-prov-sort-btn${sortBy === s.id ? " is-active" : ""}`}
                  onClick={() => setSortBy(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {railsLoading && visibleRails.length === 0 ? (
          viewMode === "grid" ? (
            <div className="st-prov-grid">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="st-prov-skel-card" />
              ))}
            </div>
          ) : (
            <>
              <SkeletonShelf count={7} />
              <SkeletonShelf count={7} />
            </>
          )
        ) : visibleRails.length > 0 ? (
          viewMode === "grid" ? (
            <motion.div
              className="st-prov-grid"
              variants={staggerFast}
              initial="hidden"
              animate="show"
            >
              {gridItems.map((item) => (
                <motion.div
                  key={`${item.mediaType}-${item.id ?? item.tmdbId}`}
                  variants={fadeUpItem}
                >
                  <MediaCard
                    item={item}
                    variant="poster"
                    onSelect={onSelectTitle}
                    onPlay={onPlayTitle}
                  />
                </motion.div>
              ))}
            </motion.div>
          ) : (
            visibleRails.map((rail) => (
              <Shelf key={rail.id} title={rail.title} subtitle={rail.subtitle}>
                {rail.ranked
                  ? rail.items.map((item, idx) => (
                      <TopTenCard
                        key={`${rail.id}-${item.mediaType}-${item.id ?? item.tmdbId}`}
                        item={item}
                        rank={idx + 1}
                        onSelect={onSelectTitle}
                      />
                    ))
                  : rail.items.map((item) => (
                      <MediaCard
                        key={`${rail.id}-${item.mediaType}-${item.id ?? item.tmdbId}`}
                        item={item}
                        variant="poster"
                        onSelect={onSelectTitle}
                        onPlay={onPlayTitle}
                      />
                    ))}
              </Shelf>
            ))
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
      </div>
    </div>
  );
}
