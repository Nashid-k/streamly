import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Film, Sparkles, Tv } from "lucide-react";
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

function LivingProviderDropdown({ currentApp, providers, onSelect }) {
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);

  const currentIndex = useMemo(
    () => Math.max(0, providers.findIndex((p) => p.id === currentApp?.id)),
    [providers, currentApp?.id],
  );

  // Sync highlighted option when opening
  useEffect(() => {
    if (open) {
      setFocusedIndex(currentIndex);
      const id = window.requestAnimationFrame(() => {
        optionRefs.current[currentIndex]?.focus?.();
      });
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [open, currentIndex]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus?.();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleMenuKeyDown = useCallback(
    (e) => {
      if (!providers.length) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = (focusedIndex + 1) % providers.length;
        setFocusedIndex(next);
        optionRefs.current[next]?.focus?.();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const next = (focusedIndex - 1 + providers.length) % providers.length;
        setFocusedIndex(next);
        optionRefs.current[next]?.focus?.();
      } else if (e.key === "Home") {
        e.preventDefault();
        setFocusedIndex(0);
        optionRefs.current[0]?.focus?.();
      } else if (e.key === "End") {
        e.preventDefault();
        const last = providers.length - 1;
        setFocusedIndex(last);
        optionRefs.current[last]?.focus?.();
      }
    },
    [focusedIndex, providers.length],
  );

  const handlePick = useCallback(
    (prov) => {
      setOpen(false);
      if (prov.id !== currentApp?.id) {
        onSelect(prov);
      }
      triggerRef.current?.focus?.();
    },
    [currentApp?.id, onSelect],
  );

  return (
    <div ref={wrapRef} className={`st-prov-dd${open ? " is-open" : ""}`}>
      <motion.button
        ref={triggerRef}
        type="button"
        className="st-prov-dd-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Switch provider (current: ${currentApp?.name || "Provider"})`}
        onClick={() => setOpen((v) => !v)}
        whileHover={{ y: -1.5, scale: 1.02 }}
        whileTap={{ scale: 0.96, y: 0 }}
        transition={{ type: "spring", stiffness: 440, damping: 22 }}
      >
        <span className="st-prov-dd-orb" aria-hidden="true">
          <span className="st-prov-dd-halo" />
          <motion.span
            className="st-prov-dd-orb-icon"
            key={currentApp?.id}
            initial={{ rotate: -14, scale: 0.72, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 520, damping: 18 }}
          >
            <ProviderIcon id={currentApp?.id} size={15} />
          </motion.span>
        </span>

        <span className="st-prov-dd-label-wrap">
          <motion.span
            key={currentApp?.id}
            className="st-prov-dd-label"
            initial={{ y: 6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
          >
            {currentApp?.name}
          </motion.span>
        </span>

        <span className="st-prov-dd-live-dot" aria-hidden="true" />

        <motion.span
          className="st-prov-dd-chevron"
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ type: "spring", stiffness: 480, damping: 24 }}
          aria-hidden="true"
        >
          <ChevronDown size={15} />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="st-prov-dd-menu"
            role="listbox"
            aria-label="Choose streaming provider"
            onKeyDown={handleMenuKeyDown}
            initial={{ opacity: 0, y: -10, scale: 0.93 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 460, damping: 28, mass: 0.75 }}
          >
            <div className="st-prov-dd-menu-head">
              <span className="st-prov-dd-menu-title">Switch Platform</span>
              <span className="st-prov-dd-menu-count">{providers.length}</span>
            </div>

            <div className="st-prov-dd-list st-no-scrollbar">
              {providers.map((prov, idx) => {
                const isCurrent = prov.id === currentApp?.id;
                const rowColor = prov.brandColor || "#ff4d2e";
                return (
                  <motion.button
                    key={prov.id}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    className={`st-prov-dd-item${isCurrent ? " is-active" : ""}`}
                    style={{ "--row-color": rowColor }}
                    initial={{ opacity: 0, x: -8, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={{
                      type: "spring",
                      stiffness: 480,
                      damping: 26,
                      delay: Math.min(idx * 0.022, 0.22),
                    }}
                    whileHover={{ x: 4 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handlePick(prov)}
                  >
                    <span className="st-prov-dd-item-orb" aria-hidden="true">
                      <ProviderIcon id={prov.id} size={15} />
                    </span>
                    <span className="st-prov-dd-item-name">{prov.name}</span>
                    {isCurrent && (
                      <motion.span
                        layoutId="st-prov-dd-active-badge"
                        className="st-prov-dd-item-check"
                        transition={{ type: "spring", stiffness: 520, damping: 28 }}
                        aria-hidden="true"
                      >
                        <Check size={13} strokeWidth={2.6} />
                      </motion.span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ProviderCatalogView({
  app,
  initialTab = "home",
  onTabChange,
  onSelectTitle,
  onPlayTitle,
}) {
  const navigate = useNavigate();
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

  const handleSwitchProvider = useCallback(
    (prov) => {
      navigate(buildProviderHref(prov));
    },
    [navigate],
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

      {/* Home-matched Bar: Living Provider Switcher Dropdown + Section Tabs */}
      <section className="st-shelf" style={{ paddingTop: 12, paddingBottom: 18 }} aria-label={`${app?.name} navigation`}>
        <div className="st-container st-home-filter-bar st-prov-toolbar">
          <LivingProviderDropdown
            currentApp={app}
            providers={allProviders}
            onSelect={handleSwitchProvider}
          />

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
              <Link to={ROUTES.HOME} className="st-btn st-btn-ghost st-btn-md">
                Back to Home
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
