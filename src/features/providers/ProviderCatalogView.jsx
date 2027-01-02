import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Film, Tv } from "lucide-react";
import {
  buildCatalogRail,
  buildProviderRailBlueprints,
  fetchProviderCatalog,
} from "../../tvos/services/tmdb";
import { ROUTES } from "../../constants/routes";
import {
  HeroStage,
  MediaCard,
  Shelf,
  SkeletonHero,
  SkeletonShelf,
  TopTenCard,
} from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const INITIAL_RAILS = 4;
const RAIL_STEP = 4;

const TABS = [
  { id: "home", label: "Featured" },
  { id: "movies", label: "Movies" },
  { id: "tv", label: "TV Shows" },
];

function getAccentVars(brandColor) {
  const safe = brandColor || "#ff4d2e";
  const normalized = safe.toLowerCase();
  const isLight = normalized === "#ffffff" || normalized === "#ffca00" || normalized === "#1ce783";
  return {
    "--st-accent": safe,
    "--st-accent-hover": safe,
    "--st-accent-soft": `color-mix(in srgb, ${safe} 16%, transparent)`,
    "--st-accent-border": `color-mix(in srgb, ${safe} 36%, transparent)`,
    "--st-accent-ink": isLight ? "#09090b" : "#ffffff",
  };
}

export function ProviderCatalogView({
  app,
  initialTab = "home",
  onTabChange,
  onSelectTitle,
  onPlayTitle,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [heroItems, setHeroItems] = useState([]);
  const [heroLoading, setHeroLoading] = useState(true);
  const [rails, setRails] = useState([]);
  const [visibleCount, setVisibleCount] = useState(INITIAL_RAILS);
  const [railsLoading, setRailsLoading] = useState(true);
  const loadedIdsRef = useRef(new Set());
  const sentinelRef = useRef(null);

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
    if (activeTab === "movies") return all.filter((bp) => bp.query.mediaType === "movie");
    if (activeTab === "tv") return all.filter((bp) => bp.query.mediaType === "tv");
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
        setHeroItems(pool.filter((i) => i.backdropUrl || i.posterUrl).slice(0, 8));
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
          setVisibleCount((prev) => Math.min(prev + RAIL_STEP, blueprints.length));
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

  const accentStyle = useMemo(() => getAccentVars(app?.brandColor), [app?.brandColor]);

  return (
    <div style={accentStyle} className="st-provider-catalog">
      {/* Branded Hero Stage */}
      {heroLoading ? (
        <SkeletonHero />
      ) : heroItems.length > 0 ? (
        <HeroStage
          items={heroItems}
          onPlay={onPlayTitle}
          onDetails={onSelectTitle}
        />
      ) : null}

      {/* Provider Subheader */}
      <div className="st-provider-bar">
        <div className="st-provider-bar-inner">
          <div className="st-provider-bar-left">
            <Link to={ROUTES.PROVIDERS} className="st-provider-back">
              <ArrowLeft size={15} />
              <span>Providers</span>
            </Link>
            <span className="st-provider-bar-divider" aria-hidden="true" />
            <div className="st-provider-bar-brand">
              <span
                className="st-provider-bar-swatch"
                style={{ background: app?.brandColor || "var(--st-accent)" }}
                aria-hidden="true"
              />
              <h1>{app?.name}</h1>
            </div>
          </div>

          <div className="st-mode-tabs" role="tablist" aria-label={`${app?.name} sections`}>
            {TABS.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-selected={isActive ? "true" : undefined}
                  aria-pressed={isActive}
                  className={`st-mode-tab${isActive ? " is-active" : ""}`}
                  onClick={() => handleTab(tab.id)}
                >
                  {tab.id === "movies" && <Film size={13} />}
                  {tab.id === "tv" && <Tv size={13} />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Shelves */}
      <div className="st-home-shelves">
        {railsLoading && visibleRails.length === 0 ? (
          <>
            <SkeletonShelf count={7} />
            <SkeletonShelf count={7} />
          </>
        ) : visibleRails.length > 0 ? (
          visibleRails.map((rail) => (
            <Shelf key={rail.id} title={rail.title} subtitle={rail.subtitle}>
              {rail.ranked
                ? rail.items.map((item, idx) => (
                    <TopTenCard
                      key={`${rail.id}-${item.mediaType}-${item.tmdbId}`}
                      item={item}
                      rank={idx + 1}
                      onSelect={onSelectTitle}
                    />
                  ))
                : rail.items.map((item) => (
                    <MediaCard
                      key={`${rail.id}-${item.mediaType}-${item.tmdbId}`}
                      item={item}
                      variant="poster"
                      onSelect={onSelectTitle}
                      onPlay={onPlayTitle}
                    />
                  ))}
            </Shelf>
          ))
        ) : (
          <div className="st-empty-state">
            <h2>No titles found</h2>
            <p>
              We couldn&apos;t load the {app?.name} catalog right now. Check your connection or try another provider.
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
