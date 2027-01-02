import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Info, Play } from "lucide-react";
import { EASE_EDITORIAL } from "../design-system/motion";
import { Badge, RatingBadge } from "./Badge";
import { Button } from "./Button";

const ROTATION_MS = 8500;

export function HeroStage({
  items = [],
  spotlightLabel = "Spotlight",
  onPlay,
  onDetails,
}) {
  const slides = items.slice(0, 5);
  const [activeIndex, setActiveIndex] = useState(0);
  const firstSlideKey = slides[0] ? `${slides[0].mediaType}-${slides[0].id}` : "";

  useEffect(() => {
    setActiveIndex(0);
  }, [firstSlideKey]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ROTATION_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  const current = slides[activeIndex] || slides[0];
  if (!current) return null;

  const title = current.title || current.name || "Untitled";
  const backdrop = current.backdropUrl || current.posterUrl;
  const mediaLabel = current.mediaType === "tv" ? "Series" : "Feature Film";

  return (
    <section className="st-hero" aria-label="Featured showcase">
      <div className="st-hero-media">
        <AnimatePresence mode="sync">
          {backdrop && (
            <motion.img
              key={`${current.mediaType}-${current.id}`}
              src={backdrop}
              alt=""
              aria-hidden="true"
              className="st-hero-img"
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75, ease: EASE_EDITORIAL }}
            />
          )}
        </AnimatePresence>
        <div className="st-hero-scrim-left" aria-hidden="true" />
        <div className="st-hero-scrim-bottom" aria-hidden="true" />
      </div>

      <div className="st-hero-content">
        <motion.div
          key={`copy-${current.mediaType}-${current.id}`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
          className="st-hero-copy"
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Badge accent>{spotlightLabel}</Badge>
            <Badge>{mediaLabel}</Badge>
            {current.providerName && <Badge>{current.providerName}</Badge>}
          </div>

          <h1 className="st-hero-title">{title}</h1>

          <div className="st-hero-meta">
            <RatingBadge value={current.voteAverage} />
            {current.releaseYear && (
              <span className="st-mono" style={{ fontSize: 12.5, color: "var(--st-ink-secondary)" }}>
                {current.releaseYear}
              </span>
            )}
          </div>

          {current.overview && <p className="st-hero-overview">{current.overview}</p>}

          <div className="st-hero-actions">
            <Button variant="primary" size="lg" onClick={() => onPlay?.(current)}>
              <Play size={16} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              Watch Now
            </Button>
            <Button variant="ghost" size="lg" onClick={() => onDetails?.(current)}>
              <Info size={16} aria-hidden="true" />
              More Info
            </Button>
          </div>
        </motion.div>

        {slides.length > 1 && (
          <div className="st-hero-indicators" role="tablist" aria-label="Featured slides">
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`${slide.mediaType}-${slide.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Show slide ${idx + 1}: ${slide.title || slide.name}`}
                  className="st-hero-seg"
                  onClick={() => setActiveIndex(idx)}
                >
                  {isActive && (
                    <motion.span
                      key={`fill-${activeIndex}`}
                      className="st-hero-seg-fill"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: ROTATION_MS / 1000, ease: "linear" }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
