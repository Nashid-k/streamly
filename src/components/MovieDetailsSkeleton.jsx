import { ChevronLeft } from "lucide-react";
import { CdnImageAdapter } from "../api/cdnImageAdapter";
import { usePreferenceValue } from "../context/preferences";
import { pickImageWidth } from "../utils/artwork";

/** tvOS Details skeleton (`.mi-root` / `.mi-hero--skeleton` mirroring `MoreInfoPage.tsx`).
    Used by `RouteFallback` for `/title/*`, `/watch/*`, `/movie/*`, `/tv/*`, and inside
    `.detail-transition-overlay` during A->B->C / C->B->A phase B. Preserves optional
    source poster & backdrop artwork so View Transitions morph crisp art rather than
    collapsing into empty boxes. */
function MovieDetailsSkeleton({
  titleId = null,
  isTv = null,
  session = null,
  hasBackdrop = true,
  posterUrl = null,
  backdropUrl = null,
  title = "",
  onBack = null,
}) {
  const hdThumbs = usePreferenceValue("hdThumbs");
  const resolvedId = session?.movieId ?? session?.sourceId ?? titleId ?? "";
  const idStr = String(resolvedId);
  const showEpisodes =
    typeof isTv === "boolean"
      ? isTv
      : typeof session?.isTv === "boolean"
        ? session.isTv
        : idStr.startsWith("tv-") || idStr.startsWith("tmdb-tv-");

  const resolvedPosterPath = posterUrl || session?.posterUrl || "";
  const resolvedBackdropPath = backdropUrl || session?.backdropUrl || "";
  const posterOptimized = resolvedPosterPath
    ? CdnImageAdapter.getUrl(resolvedPosterPath, pickImageWidth("card", { hdThumbs }))
    : null;
  const backdropOptimized = resolvedBackdropPath
    ? CdnImageAdapter.getBackdropUrl(resolvedBackdropPath)
    : null;
  const resolvedTitle = title || session?.title || "";

  return (
    <div
      className="mi-root no-scrollbar"
      aria-busy="true"
      aria-label={resolvedTitle ? `Loading ${resolvedTitle}` : "Loading title details"}
    >
      <header className="mi-hero mi-hero--skeleton">
        {hasBackdrop && backdropOptimized && (
          <img
            className="mi-hero-backdrop"
            src={backdropOptimized}
            alt=""
            loading="eager"
            decoding="async"
          />
        )}
        <div className="mi-scrim mi-scrim--x" aria-hidden="true" />
        <div className="mi-scrim mi-scrim--y" aria-hidden="true" />

        <div className="mi-topbar">
          {onBack ? (
            <button
              type="button"
              className="tv-focusable liquid-glass-pill"
              style={{ height: "46px", padding: "0 18px", gap: "6px" }}
              onClick={onBack}
            >
              <ChevronLeft size={18} aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : (
            <div className="mi-skel mi-skel-pill" style={{ width: "102px" }} aria-hidden="true" />
          )}
        </div>

        <div className="tvos-details-hero mi-hero-grid" aria-hidden="true">
          <div
            className="mi-skel mi-skel-poster detail-transition-poster"
            data-loaded={posterOptimized ? "true" : undefined}
          >
            {posterOptimized && (
              <img
                className="mi-skel-poster__img"
                src={posterOptimized}
                alt=""
                loading="eager"
                decoding="async"
              />
            )}
          </div>

          <div className="mi-hero-copy">
            <div className="mi-skel mi-skel-line" style={{ width: "32%", height: "14px" }} />
            <div
              className="mi-skel mi-skel-line"
              style={{ width: "64%", height: "clamp(34px, 5vw, 70px)" }}
            />
            <div className="mi-skel mi-skel-line" style={{ width: "84%" }} />
            <div className="mi-skel mi-skel-line" style={{ width: "74%" }} />
            <div className="mi-skel mi-skel-line" style={{ width: "56%" }} />
            <div className="mi-skeleton-actions">
              <div className="mi-skel mi-skel-pill" style={{ width: "148px" }} />
              <div className="mi-skel mi-skel-pill" style={{ width: "120px" }} />
              <div className="mi-skel mi-skel-pill" style={{ width: "168px" }} />
            </div>
          </div>
        </div>
      </header>

      <div className="mi-lower" aria-hidden="true">
        {showEpisodes && (
          <section className="mi-section">
            <div className="mi-skel mi-skel-line" style={{ width: "180px", height: "26px" }} />
            <div className="mi-rail mi-rail--loading mi-rail--wide">
              {Array.from({ length: 4 }, (_, index) => (
                <div className="mi-ep mi-ep--skeleton" key={index}>
                  <div className="mi-skel mi-skel-still" />
                  <div className="mi-skel mi-skel-line" style={{ width: "72%" }} />
                  <div className="mi-skel mi-skel-line" style={{ width: "44%" }} />
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mi-section">
          <div className="mi-skel mi-skel-line" style={{ width: "160px", height: "26px" }} />
          <div className="mi-facts liquid-glass-surface">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="mi-fact" key={index}>
                <div className="mi-skel mi-skel-line" style={{ width: "48%", height: "11px" }} />
                <div className="mi-skel mi-skel-line" style={{ width: "72%" }} />
              </div>
            ))}
          </div>
        </section>

        <section className="mi-section">
          <div className="mi-skel mi-skel-line" style={{ width: "180px", height: "26px" }} />
          <div className="mi-rail mi-rail--loading">
            {Array.from({ length: 5 }, (_, index) => (
              <div className="mi-rail-card mi-rail-card--skeleton" key={index}>
                <div className="mi-skel mi-skel-poster" />
                <div className="mi-skel mi-skel-line" style={{ width: "72%" }} />
                <div className="mi-skel mi-skel-line" style={{ width: "44%" }} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default MovieDetailsSkeleton;
