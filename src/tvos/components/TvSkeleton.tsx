import React from 'react';

/* ── tvOS skeleton primitives ──────────────────────────────────────────────
   Every data-driven surface uses the same shimmer language: a 1.8s sweeping
   highlight over the surface colour, shaped like the content that replaces it.
   These components intentionally carry no focus behaviour — a skeleton is not
   reachable by the remote. */

type SkeletonStyle = React.CSSProperties;

export const TvSkeletonBlock: React.FC<{
  className?: string;
  style?: SkeletonStyle;
}> = ({ className = '', style }) => (
  <span className={`tvos-skel ${className}`.trim()} style={style} aria-hidden="true" />
);

/** Full-bleed hero placeholder. `home` mirrors TopShelf, `provider` mirrors
 *  the provider app's 460px cinematic card. */
export const TvSkeletonHero: React.FC<{
  variant?: 'home' | 'provider';
  label?: string;
}> = ({ variant = 'home', label = 'Loading featured titles' }) => (
  <section
    className={`tvos-skel-hero tvos-skel-hero--${variant}`}
    aria-label={label}
    aria-busy="true"
  >
    <div className="tvos-skel-hero__content" aria-hidden="true">
      <span className="tvos-skel tvos-skel-hero__badge" />
      <span className="tvos-skel tvos-skel-hero__title" />
      <span className="tvos-skel tvos-skel-hero__line" />
      <span className="tvos-skel tvos-skel-hero__line tvos-skel-hero__line--short" />
      <span className="tvos-skel-hero__actions">
        <span className="tvos-skel tvos-skel-hero__pill" />
        <span className="tvos-skel tvos-skel-hero__pill tvos-skel-hero__pill--ghost" />
        <span className="tvos-skel tvos-skel-hero__circle" />
      </span>
    </div>
  </section>
);

/** Horizontal 2:3 poster rail with an optional heading bar. */
export const TvSkeletonPosterRail: React.FC<{
  count?: number;
  label?: string;
  heading?: boolean;
}> = ({ count = 6, label = 'Loading titles', heading = true }) => (
  <section className="tvos-skel-rail" aria-label={label} aria-busy="true">
    {heading && <span className="tvos-skel tvos-skel-rail__head" aria-hidden="true" />}
    <div className="tvos-skel-rail__row" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span className="tvos-skel tvos-skel-card" key={index} />
      ))}
    </div>
  </section>
);

/** Responsive poster or square-album grid with an optional heading bar. */
export const TvSkeletonPosterGrid: React.FC<{
  count?: number;
  label?: string;
  heading?: boolean;
  cardAspect?: 'poster' | 'square';
}> = ({ count = 12, label = 'Loading titles', heading = true, cardAspect = 'poster' }) => {
  const isSquare = cardAspect === 'square';
  return (
    <div className="tvos-skel-grid-wrap" aria-label={label} aria-busy="true">
      {heading && <span className="tvos-skel tvos-skel-grid__head" aria-hidden="true" />}
      <div
        className={`tvos-skel-grid${isSquare ? ' tvos-skel-grid--square' : ''}`}
        aria-hidden="true"
      >
        {Array.from({ length: count }, (_, index) => (
          <span
            className={`tvos-skel tvos-skel-card tvos-skel-card--grid${
              isSquare ? ' tvos-skel-card--square' : ''
            }`}
            key={index}
          />
        ))}
      </div>
    </div>
  );
};
