import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, SlidersHorizontal, Tv } from "lucide-react";
import { APPS } from "../../tvos/data/apps";
import { ROUTES, buildProviderHref } from "../../constants/routes";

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

  return (
    <div className="st-page-container">
      <header className="st-page-header">
        <div>
          <span className="st-eyebrow">Streaming Directory</span>
          <h1 className="st-page-title">Providers</h1>
          <p className="st-page-subtitle">
            Browse curated catalogs organized by every major streaming service, each styled with its own signature accent.
          </p>
        </div>
        <div className="st-page-header-meta">
          <span className="st-badge">{streamingApps.length} Services</span>
        </div>
      </header>

      <section className="st-providers-grid" aria-label="Streaming providers">
        {streamingApps.map((app) => {
          const meta = getProviderMeta(app);
          return (
            <Link
              key={app.id}
              to={buildProviderHref(app)}
              className="st-provider-tile"
              style={{ "--st-tile-accent": app.brandColor }}
            >
              <div className="st-provider-tile-bar" />
              <div className="st-provider-tile-top">
                <span className="st-provider-tile-icon" aria-hidden="true">
                  <Tv size={16} />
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
          );
        })}
      </section>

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
  );
}
