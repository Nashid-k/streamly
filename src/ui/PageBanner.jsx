import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE_EDITORIAL } from "../design-system/motion";

/**
 * Editorial Studio PageBanner — gives every non-Home browse page an
 * atmospheric cinema header with an optional TMDB backdrop, layered matte
 * obsidian scrims, eyebrow, title, subtitle, and right-aligned actions/meta.
 */
export function PageBanner({
  eyebrow,
  title,
  subtitle,
  backdropUrl,
  accentColor,
  backLink,
  meta,
  children,
  compact = false,
  className = "",
}) {
  const style = accentColor
    ? { "--st-banner-accent": accentColor }
    : undefined;

  return (
    <section
      className={`st-page-banner${compact ? " st-page-banner--compact" : ""}${backdropUrl ? " has-backdrop" : ""} ${className}`.trim()}
      style={style}
      aria-label={typeof title === "string" ? title : "Page header"}
    >
      <div className="st-page-banner-media" aria-hidden="true">
        <AnimatePresence mode="sync">
          {backdropUrl ? (
            <motion.img
              key={backdropUrl}
              src={backdropUrl}
              alt=""
              className="st-page-banner-img"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 0.42, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.72, ease: EASE_EDITORIAL }}
            />
          ) : null}
        </AnimatePresence>
        <div className="st-page-banner-grid" />
        <div className="st-page-banner-glow" />
        <div className="st-page-banner-scrim" />
      </div>

      <motion.div
        className="st-page-banner-inner"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
      >
        <div className="st-page-banner-row">
          <div className="st-page-banner-copy">
            {backLink && <div className="st-page-banner-back">{backLink}</div>}
            {eyebrow && <span className="st-eyebrow st-page-banner-eyebrow">{eyebrow}</span>}
            <h1 className="st-page-banner-title">{title}</h1>
            {subtitle && <p className="st-page-banner-subtitle">{subtitle}</p>}
          </div>
          {meta && <div className="st-page-banner-meta">{meta}</div>}
        </div>
        {children && <div className="st-page-banner-extra">{children}</div>}
      </motion.div>
    </section>
  );
}
