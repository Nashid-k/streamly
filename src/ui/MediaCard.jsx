import React, { useCallback } from "react";
import { Play, Star } from "lucide-react";

/**
 * Editorial Studio MediaCard.
 * Supports `poster` (2:3) and `landscape` (16:9) ratios with cursor-tracking
 * spotlight border illumination (21st.dev pattern) and zero Apple glass blur.
 */
export function MediaCard({
  item,
  variant = "poster",
  progress,
  onSelect,
  onPlay,
  className = "",
}) {
  const handleMouseMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty("--mx", `${x}px`);
    e.currentTarget.style.setProperty("--my", `${y}px`);
  }, []);

  const title = item?.title || item?.name || "Untitled";
  const imageUrl =
    variant === "landscape"
      ? item?.backdropUrl || item?.posterUrl
      : item?.posterUrl || item?.backdropUrl;
  const year = item?.releaseYear || "";
  const rating = Number(item?.voteAverage || 0);
  const typeLabel = item?.mediaType === "tv" ? "Series" : item?.mediaType === "movie" ? "Film" : "";
  const clampedProgress =
    typeof progress === "number" && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, progress))
      : null;

  return (
    <article
      role="button"
      tabIndex={0}
      className={`st-card st-card-${variant} ${className}`.trim()}
      onClick={() => onSelect?.(item)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(item);
        }
      }}
      onMouseMove={handleMouseMove}
      aria-label={title}
    >
      <div className="st-card-frame">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            loading="lazy"
            decoding="async"
            className="st-card-img"
          />
        ) : (
          <div className="st-card-fallback">{title}</div>
        )}

        <div className="st-card-spotlight" aria-hidden="true" />

        <div className="st-card-overlay">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            {rating > 0 ? (
              <span
                className="st-rating-badge"
                style={{ background: "rgba(9,9,11,0.84)", borderColor: "rgba(255,255,255,0.14)" }}
              >
                <Star size={10} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                {rating.toFixed(1)}
              </span>
            ) : (
              <span />
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            {onPlay && (
              <button
                type="button"
                aria-label={`Play ${title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onPlay(item);
                }}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  border: "none",
                  background: "var(--st-accent)",
                  color: "#fff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {clampedProgress !== null && clampedProgress > 0 && (
          <div className="st-card-progress" aria-label={`${Math.round(clampedProgress)}% watched`}>
            <span style={{ width: `${clampedProgress}%` }} />
          </div>
        )}
      </div>

      <div className="st-card-info">
        <h3 className="st-card-title">{title}</h3>
        {(year || typeLabel || clampedProgress !== null) && (
          <p className="st-card-meta">
            {year && <span>{year}</span>}
            {typeLabel && <span>{typeLabel}</span>}
            {clampedProgress !== null && clampedProgress > 0 && (
              <span style={{ color: "var(--st-accent)" }}>{Math.round(clampedProgress)}%</span>
            )}
          </p>
        )}
      </div>
    </article>
  );
}
