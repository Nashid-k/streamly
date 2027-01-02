import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Film, Sparkles, Tv } from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import {
  buildCatalogRail,
  buildProviderRailBlueprints,
  fetchProviderCatalog,
} from "../../tvos/services/tmdb";
import { ROUTES, buildProviderHref } from "../../constants/routes";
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
    setHeroLoading(true);
  }, [app?.id]);

  // Load featured hero showcase for this provider
  useEffect(() => {
    if (!app?.tmdbProviderId) return undefined;
    let cancelled = false;
    setHeroLoading(true);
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
          pool.filter((i) => i.backdropUrl || i.posterUrl).slice(0, 5),
        );
      })
      .catch((err) => {
        logWarn("provider-v3", "Failed to load provider hero showcase", {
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

  // Load rails incrementally (mirrors HomeView)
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

  // Infinite rail reveal sentinel
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || visibleCount >= blueprints.length || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) =>
            Math.min(prev + RAIL_STEP, blueprints.length),
          );
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCount, blueprints.length]);

  const visibleRails = useMemo(() => {
    const order = new Map(blueprints.map((bp, idx) => [bp.id, idx]));
    return rails
      .filter((r) => order.has(r.id))
      .sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }, [rails, blueprints]);

  const accentStyle = useMemo(
    () => getAccentVars(app?.brandColor),
    [app?.brandColor],
  );

  return (
    <div style={{ ...accentStyle, paddingBottom: 24 }}>
      {/* Full-bleed Home-matched Hero Stage tinted with Provider brand accent */}
      {heroLoading && heroItems.length === 0 ? (
        <SkeletonHero />
      ) : (
        <HeroStage
          items={heroItems}
          spotlightLabel={`${app?.name || "Provider"} Spotlight`}
          onPlay={onPlayTitle}
          onDetails={onSelectTitle}
        />
      )}

      {/* Home-matched Ribbon: Provider identity + Section Tabs + Switcher */}
      <section className="st-shelf" style={{ paddingTop: 12, paddingBottom: 18 }} aria-label={`${app?.name} navigation`}>
        <div className="st-container st-home-filter-bar">
          <div className="st-home-mode-tabs">
            <Link to={ROUTES.PROVIDERS} className="st-provider-chip st-home-mode-chip" aria-label="All Providers">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Providers</span>
            </Link>

            <span className="st-provider-chip st-home-prov-badge" aria-current="page">
              <ProviderIcon id={app?.id} size={15} />
              <span>{app?.name}</span>
            </span>

            <div className="st-home-filter-divider" aria-hidden="true" />

            <div className="st-home-mode-tabs" role="tablist" aria-label={`${app?.name} sections`}>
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
                    className={`st-provider-chip st-home-mode-chip${isActive ? " is-active" : ""}`}
                    onClick={() => handleTab(tab.id)}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="st-home-filter-divider" aria-hidden="true" />

          <nav className="st-provider-ribbon st-no-scrollbar" aria-label="Switch provider" style={{ flex: 1, minWidth: 0 }}>
            {allProviders.map((prov) => {
              const isCurrent = prov.id === app?.id;
              return (
                <Link
                  key={prov.id}
                  to={buildProviderHref(prov)}
                  className={`st-provider-chip${isCurrent ? " is-active" : ""}`}
                  style={{ "--chip-color": prov.brandColor || "var(--st-accent)" }}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  <span className="st-provider-chip-icon" aria-hidden="true">
                    <ProviderIcon id={prov.id} size={15} />
                  </span>
                  <span>{prov.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Home-matched Multi-Rail Shelves (NO Editor's Choice) */}
      {railsLoading && visibleRails.length === 0 ? (
        <>
          <SkeletonShelf />
          <SkeletonShelf />
        </>
      ) : visibleRails.length > 0 ? (
        <>
          {visibleRails.map((rail) => (
            <Shelf key={rail.id} title={rail.title} subtitle={rail.subtitle}>
              {rail.ranked
                ? rail.items.map((item, idx) => (
                    <TopTenCard
                      key={`${rail.id}-${item.mediaType}-${item.id}`}
                      rank={idx + 1}
                      item={item}
                      onSelect={onSelectTitle}
                      onPlay={onPlayTitle}
                    />
                  ))
                : rail.items.map((item) => (
                    <MediaCard
                      key={`${rail.id}-${item.mediaType}-${item.id}`}
                      item={item}
                      variant="poster"
                      onSelect={onSelectTitle}
                      onPlay={onPlayTitle}
                    />
                  ))}
            </Shelf>
          ))}

          <div ref={sentinelRef} aria-hidden="true" style={{ height: 1 }} />
          {visibleCount < blueprints.length && <SkeletonShelf count={6} />}
        </>
      ) : (
        <section className="st-shelf">
          <div className="st-container">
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
          </div>
        </section>
      )}
    </div>
  );
}
