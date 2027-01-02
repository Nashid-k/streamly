import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Star,
} from "lucide-react";
import { EASE_EDITORIAL } from "../design-system/motion";

const ROTATION_MS = 7500;
const MAX_SLIDES = 6;

function getSlideYear(item) {
  if (item?.releaseYear) return String(item.releaseYear);
  const raw = item?.year || item?.releaseDate || item?.firstAirDate || "";
  const m = String(raw).match(/\d{4}/);
  return m ? m[0] : "";
}

function getSlideScore(item) {
  const n = Number(item?.voteAverage ?? item?.rating ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const slideKey = (item) =>
  `${item?.mediaType || "movie"}-${item?.id ?? item?.tmdbId ?? "x"}`;

export function DynamicCatalogBanner({
  items = [],
  accentBanner = false,
  contextLabel = "Now Featuring",
  loading = false,
  ariaLabel,
  breadcrumbs = null,
  eyebrow = "Catalog Explorer",
  title,
  subtitle,
  brandMark = null,
  tabs = null,
  metaText = null,
  footer = null,
  onPlayTitle,
  onSelectTitle,
  showRank = false,
}) {
  const prefersReduced = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const slides = useMemo(() => {
    const withBackdrop = items.filter((i) => i && i.backdropUrl);
    const pool =
      withBackdrop.length > 0
        ? withBackdrop
        : items.filter((i) => i && i.posterUrl);
    return pool.slice(0, MAX_SLIDES);
  }, [items]);

  const poolSignature = useMemo(
    () => slides.map(slideKey).join("|"),
    [slides],
  );

  // Reset slide index when the underlying catalog/filter/provider changes
  useEffect(() => {
    setActiveIndex(0);
  }, [poolSignature]);

  // Auto-rotate slides while visible and not paused
  useEffect(() => {
    if (slides.length <= 1 || paused || prefersReduced) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ROTATION_MS);
    return () => clearInterval(timer);
  }, [slides.length, paused, prefersReduced, poolSignature]);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const active = slides[safeIndex] || null;
  const activeBackdrop = active?.backdropUrl || active?.posterUrl || "";
  const activePoster = active?.posterUrl || active?.backdropUrl || "";
  const activeTitle = active?.title || active?.name || "";
  const activeYear = getSlideYear(active);
  const activeScore = getSlideScore(active);
  const activeType = active?.mediaType === "tv" ? "Series" : "Film";

  const stepSlide = (delta) => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + delta + slides.length) % slides.length);
  };

  return (
    <header
      className={`st-dbanner${footer ? " st-dbanner--with-footer" : ""}`}
      aria-label={ariaLabel || title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Full-bleed crossfading backdrop with subtle Ken Burns drift */}
      <div className="st-dbanner-media" aria-hidden="true">
        <AnimatePresence mode="sync">
          {activeBackdrop && (
            <motion.img
              key={`${slideKey(active)}-${activeBackdrop}`}
              src={activeBackdrop}
              alt=""
              className="st-dbanner-img"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.06 }}
              animate={prefersReduced ? { opacity: 0.46 } : { opacity: 0.46, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReduced ? 0.25 : 0.85, ease: EASE_EDITORIAL }}
            />
          )}
        </AnimatePresence>
        <div
          className={`st-dbanner-scrim${accentBanner ? " st-dbanner-scrim--accent" : ""}`}
        />
        <div className="st-dbanner-grain" />
      </div>

      {/* Main Banner Content */}
      <div className="st-dbanner-inner">
        {/* Left: Page Identity, Mode Tabs, and Meta */}
        <div className="st-dbanner-left">
          {breadcrumbs && (
            <div className="st-dbanner-crumbs">{breadcrumbs}</div>
          )}

          {!breadcrumbs && eyebrow && (
            <span className="st-cat-eyebrow st-mono">
              <span className="st-cat-eyebrow-dot" />
              {eyebrow}
            </span>
          )}

          <div className="st-dbanner-heading-row">
            {brandMark && <span className="st-prov-mark" aria-hidden="true">{brandMark}</span>}
            <div className="st-dbanner-heading-copy">
              <h1 className="st-dbanner-title">{title}</h1>
              {subtitle && <p className="st-dbanner-subtitle">{subtitle}</p>}
            </div>
          </div>

          <div className="st-dbanner-controls">
            {tabs}
            {metaText && (
              <div className="st-cat-meta-strip st-mono">{metaText}</div>
            )}
          </div>
        </div>

        {/* Right: Dynamic Featured Spotlight Plate */}
        <div className="st-dbanner-spotlight-col">
          {active ? (
            <div className="st-dbanner-card">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideKey(active)}
                  className="st-dbanner-card-body"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: prefersReduced ? 0.15 : 0.28, ease: EASE_EDITORIAL }}
                >
                  <button
                    type="button"
                    className="st-dbanner-poster-btn"
                    aria-label={`View details for ${activeTitle}`}
                    onClick={() => onSelectTitle?.(active)}
                  >
                    {activePoster ? (
                      <img src={activePoster} alt="" />
                    ) : (
                      <span className="st-mono">{activeTitle.slice(0, 2)}</span>
                    )}
                    {showRank && (
                      <span className="st-dbanner-rank st-mono">#{safeIndex + 1}</span>
                    )}
                  </button>

                  <div className="st-dbanner-card-info">
                    <div className="st-dbanner-card-kicker st-mono">
                      <span className="st-dbanner-kicker-label">{contextLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeType}</span>
                      {activeYear && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeYear}</span>
                        </>
                      )}
                      {activeScore > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="st-dbanner-score">
                            <Star size={10} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                            {activeScore.toFixed(1)}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      className="st-dbanner-card-title"
                      onClick={() => onSelectTitle?.(active)}
                    >
                      {activeTitle}
                    </button>

                    {active.overview && (
                      <p className="st-dbanner-card-overview">{active.overview}</p>
                    )}

                    <div className="st-dbanner-card-actions">
                      <button
                        type="button"
                        className="st-dbanner-btn st-dbanner-btn--primary"
                        onClick={() => onPlayTitle?.(active)}
                      >
                        <Play size={12} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                        <span>Watch</span>
                      </button>
                      <button
                        type="button"
                        className="st-dbanner-btn st-dbanner-btn--ghost"
                        onClick={() => onSelectTitle?.(active)}
                      >
                        <Info size={12} aria-hidden="true" />
                        <span>Details</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Progress Indicators & Prev/Next */}
              {slides.length > 1 && (
                <div className="st-dbanner-nav">
                  <div
                    className="st-dbanner-segs"
                    role="tablist"
                    aria-label="Featured banner titles"
                  >
                    {slides.map((slide, idx) => {
                      const isActive = idx === safeIndex;
                      return (
                        <button
                          key={slideKey(slide)}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-label={`Feature ${idx + 1}: ${slide.title || slide.name}`}
                          className={`st-dbanner-seg${isActive ? " is-active" : ""}`}
                          onClick={() => setActiveIndex(idx)}
                        >
                          {isActive && (
                            <motion.span
                              key={`seg-${poolSignature}-${safeIndex}-${paused ? "p" : "r"}`}
                              className="st-dbanner-seg-fill"
                              initial={{ scaleX: prefersReduced || paused ? 1 : 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                duration:
                                  prefersReduced || paused ? 0 : ROTATION_MS / 1000,
                                ease: "linear",
                              }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="st-dbanner-arrows">
                    <span className="st-dbanner-counter st-mono">
                      {String(safeIndex + 1).padStart(2, "0")}/
                      {String(slides.length).padStart(2, "0")}
                    </span>
                    <button
                      type="button"
                      className="st-dbanner-arrow"
                      aria-label="Previous featured title"
                      onClick={() => stepSlide(-1)}
                    >
                      <ChevronLeft size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="st-dbanner-arrow"
                      aria-label="Next featured title"
                      onClick={() => stepSlide(1)}
                    >
                      <ChevronRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : loading ? (
            <div className="st-dbanner-card st-dbanner-card--skeleton" aria-hidden="true">
              <div className="st-dbanner-skel-poster" />
              <div className="st-dbanner-skel-lines">
                <span className="st-dbanner-skel-line is-short" />
                <span className="st-dbanner-skel-line is-title" />
                <span className="st-dbanner-skel-line is-full" />
                <span className="st-dbanner-skel-btns" />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {footer && <div className="st-dbanner-footer">{footer}</div>}
    </header>
  );
}
