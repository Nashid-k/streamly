import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import { fetchTrendingAll } from "../../tvos/services/tmdb";
import { ROUTES, buildProviderHref } from "../../constants/routes";
import { EASE_EDITORIAL, fadeUpItem, staggerFast } from "../../design-system/motion";
import { PageBanner, ProviderIcon } from "../../ui";
import { logWarn } from "../../utils/debugLogger";

const CATEGORY_FILTERS = [
  { id: "all", label: "All Services" },
  { id: "originals", label: "Originals" },
  { id: "studio", label: "Studios & Film" },
  { id: "specialty", label: "Anime & Auteur" },
];

function getProviderMeta(app) {
  const map = {
    "apple-tv": {
      tag: "Originals & Cinema",
      label: "4K Dolby Vision",
      desc: "Prestige sci-fi, auteur features, and minimalist studio series.",
      category: "originals",
      code: "ATV+",
    },
    netflix: {
      tag: "Global Originals",
      label: "Series & Film",
      desc: "Worldwide premieres, limited series, and flagship cinema.",
      category: "originals",
      code: "NFLX",
    },
    "disney-plus": {
      tag: "Studios & Worlds",
      label: "Family & Sci-Fi",
      desc: "Franchise universes, animation vaults, and big-screen epics.",
      category: "studio",
      code: "DSNY",
    },
    "prime-video": {
      tag: "Studio Catalog",
      label: "Movies & Shows",
      desc: "Deep theatrical library paired with genre-defining originals.",
      category: "studio",
      code: "AMZN",
    },
    max: {
      tag: "Prestige Drama",
      label: "HBO & Cinema",
      desc: "Acclaimed television, Warner Bros. films, and documentaries.",
      category: "originals",
      code: "MAX",
    },
    hulu: {
      tag: "Next-Day TV",
      label: "Series & Docs",
      desc: "Current-season broadcast hits, comedies, and FX originals.",
      category: "studio",
      code: "HULU",
    },
    "paramount-plus": {
      tag: "Blockbusters",
      label: "Film & Live",
      desc: "Classic Paramount cinema, action franchises, and originals.",
      category: "studio",
      code: "PMNT",
    },
    peacock: {
      tag: "Network & Film",
      label: "Comedy & Drama",
      desc: "Universal pictures, iconic sitcoms, and true-crime docs.",
      category: "studio",
      code: "PCK",
    },
    crunchyroll: {
      tag: "Anime Simulcasts",
      label: "Sub & Dub",
      desc: "Day-and-date Japanese broadcasts and classic anime series.",
      category: "specialty",
      code: "CRNC",
    },
    mubi: {
      tag: "Curated Auteur",
      label: "World Cinema",
      desc: "Hand-picked festival winners, arthouse, and restored classics.",
      category: "specialty",
      code: "MUBI",
    },
    "youtube-premium": {
      tag: "Creator & Film",
      label: "Originals",
      desc: "Documentaries, indie premieres, and ad-free creator films.",
      category: "specialty",
      code: "YTP",
    },
  };
  return (
    map[app.id] || {
      tag: "Streaming Hub",
      label: "Catalog",
      desc: "Curated movies and series from this provider.",
      category: "studio",
      code: String(app.id || "HUB").slice(0, 4).toUpperCase(),
    }
  );
}

export function ProvidersIndexView() {
  const streamingApps = useMemo(
    () => APPS.filter((a) => a.tmdbProviderId != null),
    [],
  );
  const [bannerBackdrop, setBannerBackdrop] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchTrendingAll()
      .then((items) => {
        if (cancelled) return;
        const hero = items.find((i) => i.backdropUrl);
        if (hero?.backdropUrl) setBannerBackdrop(hero.backdropUrl);
      })
      .catch((err) => {
        logWarn("providers-v3", "Failed to load providers banner backdrop", {
          message: err?.message,
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return streamingApps.filter((app) => {
      const meta = getProviderMeta(app);
      if (activeCategory !== "all" && meta.category !== activeCategory) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        meta.tag.toLowerCase().includes(q) ||
        meta.label.toLowerCase().includes(q) ||
        meta.desc.toLowerCase().includes(q)
      );
    });
  }, [streamingApps, activeCategory, query]);

  return (
    <div className="st-page-with-banner">
      <PageBanner
        eyebrow="Streaming Directory"
        title="Providers"
        subtitle="Explore dedicated catalogs styled around every streaming house—complete with signature accents, monochrome marks, and quick-switch shelves."
        backdropUrl={bannerBackdrop}
        meta={
          <span className="st-badge">
            {filteredApps.length} / {streamingApps.length} Services
          </span>
        }
      >
        <div className="st-banner-provider-strip" aria-label="Quick jump to provider">
          {streamingApps.map((app) => (
            <Link
              key={app.id}
              to={buildProviderHref(app)}
              className="st-banner-provider-glyph"
              style={{ "--st-glyph-accent": app.brandColor || "#ff4d2e" }}
              title={`Open ${app.name}`}
              aria-label={`Open ${app.name}`}
            >
              <ProviderIcon id={app.id} size={17} />
            </Link>
          ))}
        </div>
      </PageBanner>

      <div className="st-page-body">
        {/* Category & Search Toolbar */}
        <div className="st-prov-index-toolbar">
          <div className="st-prov-cat-tabs" role="tablist" aria-label="Filter providers by category">
            {CATEGORY_FILTERS.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`st-prov-cat-tab${isActive ? " is-active" : ""}`}
                  onClick={() => setActiveCategory(cat.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="st-prov-cat-pill"
                      className="st-prov-cat-pill"
                      transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                    />
                  )}
                  <span className="st-prov-cat-label">{cat.label}</span>
                </button>
              );
            })}
          </div>

          <label className="st-prov-search">
            <Search size={14} aria-hidden="true" className="st-prov-search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter providers…"
              aria-label="Filter providers"
            />
            {query && (
              <button
                type="button"
                className="st-prov-search-clear"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
              >
                <X size={13} />
              </button>
            )}
          </label>
        </div>

        {/* Provider Tiles Grid */}
        <AnimatePresence mode="wait">
          {filteredApps.length > 0 ? (
            <motion.section
              key={`${activeCategory}-${query}`}
              className="st-providers-grid"
              aria-label="Streaming providers"
              variants={staggerFast}
              initial="hidden"
              animate="show"
            >
              {filteredApps.map((app) => {
                const meta = getProviderMeta(app);
                return (
                  <motion.div key={app.id} variants={fadeUpItem} layout>
                    <Link
                      to={buildProviderHref(app)}
                      className="st-provider-tile st-provider-tile--v3"
                      style={{ "--st-tile-accent": app.brandColor || "#ff4d2e" }}
                    >
                      <div className="st-provider-tile-bar" />
                      <div className="st-provider-tile-glow" aria-hidden="true" />
                      <span className="st-provider-tile-watermark" aria-hidden="true">
                        <ProviderIcon id={app.id} size={96} />
                      </span>

                      <div className="st-provider-tile-top">
                        <span
                          className="st-provider-tile-icon st-provider-tile-icon--mono"
                          aria-hidden="true"
                        >
                          <ProviderIcon id={app.id} size={20} />
                        </span>
                        <div className="st-provider-tile-top-right">
                          <span className="st-provider-tile-code">{meta.code}</span>
                          <ArrowUpRight
                            size={16}
                            className="st-provider-tile-arrow"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <div className="st-provider-tile-body">
                        <span className="st-provider-tile-tag">{meta.tag}</span>
                        <h2 className="st-provider-tile-name">{app.name}</h2>
                        <p className="st-provider-tile-desc">{meta.desc}</p>
                      </div>

                      <div className="st-provider-tile-foot">
                        <span className="st-provider-tile-label">{meta.label}</span>
                        <span className="st-provider-tile-cta">
                          <span>Open</span>
                          <span className="st-provider-tile-dot" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.section>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="st-empty-state"
            >
              <h2>No matching providers</h2>
              <p>No streaming service matched &ldquo;{query}&rdquo; in this category.</p>
              <button
                type="button"
                className="st-btn st-btn-ghost st-btn-md"
                onClick={() => {
                  setQuery("");
                  setActiveCategory("all");
                }}
              >
                Show all providers
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <section className="st-providers-utility-row" aria-label="Other hubs">
          <Link to={ROUTES.SETTINGS} className="st-utility-card">
            <span
              className="st-utility-card-icon"
              style={{ color: "var(--st-ink-secondary)" }}
            >
              <SlidersHorizontal size={18} />
            </span>
            <div>
              <h3>Settings</h3>
              <p>Playback engine, subtitles, audio boost, and display preferences</p>
            </div>
            <ArrowUpRight size={16} className="st-utility-card-arrow" />
          </Link>
        </section>
      </div>
    </div>
  );
}
