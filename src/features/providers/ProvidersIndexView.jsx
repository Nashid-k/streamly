import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, SlidersHorizontal } from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import { fetchTrendingAll } from "../../tvos/services/tmdb";
import { ROUTES, buildProviderHref } from "../../constants/routes";
import { fadeUpItem, staggerFast } from "../../design-system/motion";
import { PageBanner, ProviderIcon } from "../../ui";
import { logWarn } from "../../utils/debugLogger";

function getProviderMeta(app) {
  const map = {
    "apple-tv": { tag: "Originals & Cinema", label: "4K Dolby Vision" },
    netflix: { tag: "Global Originals", label: "Series & Film" },
    "disney-plus": { tag: "Studios & Worlds", label: "Family & Sci-Fi" },
    "prime-video": { tag: "Studio Catalog", label: "Movies & Shows" },
    max: { tag: "Prestige Drama", label: "HBO & Cinema" },
    hulu: { tag: "Next-Day TV", label: "Series & Docs" },
    "paramount-plus": { tag: "Blockbusters", label: "Film & Live" },
    peacock: { tag: "Network & Film", label: "Comedy & Drama" },
    crunchyroll: { tag: "Anime Simulcasts", label: "Sub & Dub" },
    mubi: { tag: "Curated Auteur", label: "World Cinema" },
    "youtube-premium": { tag: "Creator & Film", label: "Originals" },
  };
  return map[app.id] || { tag: "Streaming Hub", label: "Catalog" };
}

export function ProvidersIndexView() {
  const streamingApps = useMemo(
    () => APPS.filter((a) => a.tmdbProviderId != null),
    [],
  );
  const [bannerBackdrop, setBannerBackdrop] = useState("");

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

  return (
    <div className="st-page-with-banner">
      <PageBanner
        eyebrow="Streaming Directory"
        title="Providers"
        subtitle="Browse curated catalogs organized by every major streaming service, each styled with its own signature accent and monochrome mark."
        backdropUrl={bannerBackdrop}
        meta={<span className="st-badge">{streamingApps.length} Services</span>}
      >
        <div className="st-banner-provider-strip" aria-hidden="true">
          {streamingApps.map((app) => (
            <span key={app.id} className="st-banner-provider-glyph" title={app.name}>
              <ProviderIcon id={app.id} size={17} />
            </span>
          ))}
        </div>
      </PageBanner>

      <div className="st-page-body">
        <motion.section
          className="st-providers-grid"
          aria-label="Streaming providers"
          variants={staggerFast}
          initial="hidden"
          animate="show"
        >
          {streamingApps.map((app) => {
            const meta = getProviderMeta(app);
            return (
              <motion.div key={app.id} variants={fadeUpItem}>
                <Link
                  to={buildProviderHref(app)}
                  className="st-provider-tile"
                  style={{ "--st-tile-accent": app.brandColor }}
                >
                  <div className="st-provider-tile-bar" />
                  <div className="st-provider-tile-top">
                    <span className="st-provider-tile-icon st-provider-tile-icon--mono" aria-hidden="true">
                      <ProviderIcon id={app.id} size={20} />
                    </span>
                    <ArrowUpRight size={16} className="st-provider-tile-arrow" aria-hidden="true" />
                  </div>
                  <div className="st-provider-tile-body">
                    <span className="st-provider-tile-tag">{meta.tag}</span>
                    <h2 className="st-provider-tile-name">{app.name}</h2>
                  </div>
                  <div className="st-provider-tile-foot">
                    <span className="st-provider-tile-label">{meta.label}</span>
                    <span className="st-provider-tile-dot" aria-hidden="true" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </motion.section>

        <section className="st-providers-utility-row" aria-label="Other hubs">
          <Link to={ROUTES.SETTINGS} className="st-utility-card">
            <span className="st-utility-card-icon" style={{ color: "var(--st-ink-secondary)" }}>
              <SlidersHorizontal size={18} />
            </span>
            <div>
              <h3>Settings</h3>
              <p>Playback, subtitles, and display preferences</p>
            </div>
            <ArrowUpRight size={16} className="st-utility-card-arrow" />
          </Link>
        </section>
      </div>
    </div>
  );
}
