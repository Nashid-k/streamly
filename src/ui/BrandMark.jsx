import React from "react";

/**
 * Custom Streamly geometric brand mark.
 * An interlocking ribbon "S" whose negative-space cut forms a forward play aperture.
 * Crisp at 16px, 24px, 32px, and large hero/splash sizes.
 */
export function BrandMark({ size = 26, className = "", style, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`st-brand-svg${className ? ` ${className}` : ""}`}
      style={{ flexShrink: 0, display: "block", ...style }}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <linearGradient id="st-mark-bg" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff6845" />
          <stop offset="100%" stopColor="#e6371a" />
        </linearGradient>
        <linearGradient id="st-mark-sheen" x1="0" y1="0" x2="0" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Matte rounded studio tile */}
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="url(#st-mark-bg)" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="url(#st-mark-sheen)" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" stroke="#ffffff" strokeOpacity="0.18" />

      {/* Upper ribbon stroke forming top half of "S" + leading edge */}
      <path
        d="M9.5 10.2C9.5 8.98 10.48 8 11.7 8H21.2C22.02 8 22.52 8.91 22.08 9.6L19.9 13H12.9C12.35 13 11.9 13.45 11.9 14V14.2L9.5 16.4V10.2Z"
        fill="#ffffff"
      />

      {/* Lower ribbon stroke forming bottom half of "S" + forward play tail */}
      <path
        d="M22.5 21.8C22.5 23.02 21.52 24 20.3 24H10.8C9.98 24 9.48 23.09 9.92 22.4L12.1 19H19.1C19.65 19 20.1 18.55 20.1 18V17.8L22.5 15.6V21.8Z"
        fill="#ffffff"
        fillOpacity="0.92"
      />

      {/* Central kinetic play-chevron beam linking the two ribbons */}
      <path
        d="M12.2 13.3L21.4 16L12.2 18.7C11.55 18.89 10.9 18.4 10.9 17.73V14.27C10.9 13.6 11.55 13.11 12.2 13.3Z"
        fill="#09090b"
        fillOpacity="0.88"
      />
      <path
        d="M13.6 14.75L18.2 16L13.6 17.25V14.75Z"
        fill="#ffffff"
      />
    </svg>
  );
}
