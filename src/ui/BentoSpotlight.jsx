import React from "react";
import { Play } from "lucide-react";
import { Badge, RatingBadge } from "./Badge";
import { Button } from "./Button";

export function BentoSpotlight({ title = "Editor's Selection", items = [], onSelect, onPlay }) {
  if (items.length < 3) return null;
  const [primary, secondaryA, secondaryB] = items;

  return (
    <section className="st-shelf" aria-label={title}>
      <div className="st-container">
        <div className="st-shelf-header">
          <div>
            <span className="st-eyebrow">Curated</span>
            <h2 className="st-shelf-title" style={{ marginTop: 4 }}>
              {title}
            </h2>
          </div>
        </div>

        <div className="st-bento">
          <article
            role="button"
            tabIndex={0}
            className="st-bento-main"
            onClick={() => onSelect?.(primary)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect?.(primary);
              }
            }}
          >
            {(primary.backdropUrl || primary.posterUrl) && (
              <img src={primary.backdropUrl || primary.posterUrl} alt="" loading="lazy" />
            )}
            <div className="st-bento-scrim" aria-hidden="true" />
            <div className="st-bento-copy">
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <Badge accent>Pick #1</Badge>
                <RatingBadge value={primary.voteAverage} />
              </div>
              <h3 className="st-display" style={{ margin: "0 0 8px", fontSize: "clamp(24px, 2.6vw, 34px)", fontWeight: 700, color: "var(--st-ink)" }}>
                {primary.title}
              </h3>
              {primary.overview && (
                <p
                  style={{
                    margin: "0 0 16px",
                    fontSize: 13.5,
                    color: "var(--st-ink-secondary)",
                    maxWidth: 480,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }}
                >
                  {primary.overview}
                </p>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlay?.(primary);
                }}
              >
                <Play size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                Play
              </Button>
            </div>
          </article>

          <div className="st-bento-side">
            {[secondaryA, secondaryB].map((item, index) => (
              <article
                key={`${item.mediaType}-${item.id}`}
                role="button"
                tabIndex={0}
                className="st-bento-tile"
                onClick={() => onSelect?.(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect?.(item);
                  }
                }}
              >
                {(item.backdropUrl || item.posterUrl) && (
                  <img src={item.backdropUrl || item.posterUrl} alt="" loading="lazy" />
                )}
                <div className="st-bento-scrim" aria-hidden="true" />
                <div className="st-bento-copy">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <Badge>{`Pick #${index + 2}`}</Badge>
                    <RatingBadge value={item.voteAverage} />
                  </div>
                  <h3 className="st-display" style={{ margin: 0, fontSize: 19, fontWeight: 700, color: "var(--st-ink)" }}>
                    {item.title}
                  </h3>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
