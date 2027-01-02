import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import {
  buildCatalogRail,
  buildHomeRailBlueprints,
  fetchTrendingAll,
} from "../../tvos/services/tmdb";
import { ROUTES, buildProviderHref } from "../../constants/routes";
import {
  BentoSpotlight,
  Button,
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

export function HomeView({
  continueWatchingItems = [],
  onSelectTitle,
  onPlayTitle,
}) {
  const blueprints = useMemo(() => {
    const base = buildHomeRailBlueprints();
    const providerRails = APPS.filter((a) => a.tmdbProviderId != null).map((app) => ({
      id: `home-provider-${app.id}`,
      title: `Popular on ${app.name}`,
      subtitle: `Trending titles streaming on ${app.name}`,
      query: {
        kind: "discover",
        mediaType: "movie",
        providerId: app.tmdbProviderId,
        providerName: app.name,
        sortBy: "popularity.desc",
      },
    }));

    const out = [];
    let gi = 0;
    let pi = 0;
    while (gi < base.length || pi < providerRails.length) {
      for (let i = 0; i < 3 && gi < base.length; i++) out.push(base[gi++]);
      if (pi < providerRails.length) out.push(providerRails[pi++]);
    }
    return out;
  }, []);

  const streamingProviders = useMemo(
    () => APPS.filter((a) => a.tmdbProviderId != null || a.id === "settings"),
    [],
  );

  const [heroItems, setHeroItems] = useState([]);
  const [heroLoading, setHeroLoading] = useState(true);
  const [rails, setRails] = useState([]);
  const [visibleCount, setVisibleCount] = useState(INITIAL_RAILS);
  const [railsLoading, setRailsLoading] = useState(true);
  const loadedIdsRef = useRef(new Set());
  const sentinelRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetchTrendingAll()
      .then((items) => {
        if (!cancelled) {
          setHeroItems(items.filter((i) => i.backdropUrl || i.posterUrl).slice(0, 10));
        }
      })
      .catch((err) => {
        logWarn("home-v3", "Failed to load hero showcase", { message: err?.message });
      })
      .finally(() => {
        if (!cancelled) setHeroLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const batch = blueprints
      .slice(0, visibleCount)
      .filter((bp) => !loadedIdsRef.current.has(bp.id));
    if (batch.length === 0) return undefined;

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
          const existing = new Set(prev.map((r) => r.id));
          const merged = [...prev];
          for (const rail of valid) {
            if (!existing.has(rail.id)) merged.push(rail);
          }
          // Keep original blueprint order
          const order = new Map(blueprints.map((bp, idx) => [bp.id, idx]));
          merged.sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
          return merged;
        });
      })
      .catch((err) => {
        logWarn("home-v3", "Failed to load home rails batch", { message: err?.message });
      })
      .finally(() => {
        if (!cancelled) setRailsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [blueprints, visibleCount]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || visibleCount >= blueprints.length || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(blueprints.length, prev + RAIL_STEP));
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [blueprints.length, visibleCount]);

  const bentoItems = useMemo(() => heroItems.slice(5, 8), [heroItems]);

  return (
    <div style={{ paddingBottom: 24 }}>
      {heroLoading ? (
        <SkeletonHero />
      ) : (
        <HeroStage
          items={heroItems.slice(0, 5)}
          onPlay={onPlayTitle}
          onDetails={onSelectTitle}
        />
      )}

      {/* Compact Provider Ribbon */}
      <section className="st-shelf" style={{ paddingTop: 12, paddingBottom: 18 }} aria-label="Streaming providers">
        <div className="st-container">
          <div className="st-provider-ribbon st-no-scrollbar">
            {streamingProviders.map((provider) => (
              <Link
                key={provider.id}
                to={buildProviderHref(provider)}
                className="st-provider-chip"
                style={{ "--chip-color": provider.brandColor || "var(--st-accent)" }}
              >
                <span className="st-provider-chip-icon" aria-hidden="true">
                  <ProviderIcon id={provider.id} size={15} />
                </span>
                <span>{provider.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Continue Watching */}
      {continueWatchingItems.length > 0 && (
        <Shelf
          title="Continue Watching"
          subtitle="Pick up where you left off"
          action={
            <Link to={ROUTES.HISTORY} style={{ textDecoration: "none" }}>
              <Button variant="quiet" size="sm">
                View all
                <ArrowUpRight size={14} />
              </Button>
            </Link>
          }
        >
          {continueWatchingItems.map((item) => (
            <MediaCard
              key={`cw-${item.mediaType}-${item.id}`}
              item={item}
              variant="landscape"
              progress={item.progressValue}
              onSelect={onSelectTitle}
              onPlay={onPlayTitle}
            />
          ))}
        </Shelf>
      )}

      {/* Editorial Bento Spotlight */}
      {bentoItems.length === 3 && (
        <BentoSpotlight
          title="Editor's Selection"
          items={bentoItems}
          onSelect={onSelectTitle}
          onPlay={onPlayTitle}
        />
      )}

      {/* Dynamic TMDB Shelves */}
      {railsLoading && rails.length === 0 ? (
        <>
          <SkeletonShelf />
          <SkeletonShelf />
        </>
      ) : (
        rails.map((rail) => (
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
        ))
      )}

      <div ref={sentinelRef} aria-hidden="true" style={{ height: 1 }} />
      {visibleCount < blueprints.length && rails.length > 0 && <SkeletonShelf count={6} />}
    </div>
  );
}
