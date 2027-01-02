import React from "react";

/**
 * Monochrome brand marks for Streamly streaming providers.
 * Always renders in `currentColor` so cards, chips, headers, and command
 * palettes inherit the matte obsidian Studio v3 monochrome ink (with optional
 * hover animations driven by CSS classes).
 */
const PROVIDER_MARKS = {
  "apple-tv": (
    <>
      <rect x="2.5" y="4.5" width="19" height="13" rx="3" stroke="currentColor" strokeWidth="1.75" fill="none" />
      <path d="M8.5 20.5h7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10.2 8.2v5.6l4.6-2.8-4.6-2.8z" fill="currentColor" />
    </>
  ),
  netflix: (
    <>
      <path d="M6.5 3.5h3.2v17H6.5z" fill="currentColor" opacity="0.62" />
      <path d="M14.3 3.5h3.2v17h-3.2z" fill="currentColor" opacity="0.62" />
      <path d="M6.5 3.5h3.3l7.7 17h-3.3z" fill="currentColor" />
    </>
  ),
  "disney-plus": (
    <>
      <path
        d="M4.5 14.5C6.2 8.8 11.4 6.2 16.2 7.8c2 .7 3.3 2.1 3.6 3.7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M5.5 17.2c3.2-1.8 7.6-1.8 11 0"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
        opacity="0.72"
      />
      <path d="M19.2 13.5v5M16.7 16h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  "prime-video": (
    <>
      <path
        d="M4.5 14.2c4.1 3.6 10.6 3.7 14.8.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M17.2 13.5l2.6.8-.9 2.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M8.2 7.2h7.6M10.2 10.4h3.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity="0.72"
      />
    </>
  ),
  max: (
    <>
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.75" fill="none" />
      <circle cx="12" cy="12" r="3.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="var(--st-bg, #09090b)" />
    </>
  ),
  hulu: (
    <>
      <path
        d="M7 4.5v15M7 11.2c0-2 1.6-3.4 3.6-3.4h2.2c2.3 0 4.2 1.8 4.2 4.2v7.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </>
  ),
  "paramount-plus": (
    <>
      <path
        d="M12 4.8L5.2 18.2h13.6L12 4.8z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M9.6 18.2l2.4-4.8 2.4 4.8"
        fill="currentColor"
        opacity="0.65"
      />
      <circle cx="12" cy="2.6" r="1" fill="currentColor" />
      <circle cx="7.4" cy="4.2" r="0.85" fill="currentColor" opacity="0.8" />
      <circle cx="16.6" cy="4.2" r="0.85" fill="currentColor" opacity="0.8" />
      <circle cx="4.1" cy="7.8" r="0.75" fill="currentColor" opacity="0.65" />
      <circle cx="19.9" cy="7.8" r="0.75" fill="currentColor" opacity="0.65" />
    </>
  ),
  peacock: (
    <>
      <circle cx="17.2" cy="6.6" r="1.65" fill="currentColor" />
      <circle cx="17.2" cy="10.2" r="1.65" fill="currentColor" opacity="0.86" />
      <circle cx="17.2" cy="13.8" r="1.65" fill="currentColor" opacity="0.72" />
      <circle cx="17.2" cy="17.4" r="1.65" fill="currentColor" opacity="0.58" />
      <path
        d="M6.2 7.5v9M6.2 7.5h3.2a3.1 3.1 0 0 1 0 6.2H6.2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </>
  ),
  crunchyroll: (
    <>
      <path
        d="M19.2 14.5A7.6 7.6 0 1 1 11.5 4.6a8.2 8.2 0 0 1 6.7 3.5 5.4 5.4 0 1 0 1 6.4z"
        fill="currentColor"
      />
      <circle cx="14.6" cy="12.6" r="2.1" fill="currentColor" opacity="0.55" />
    </>
  ),
  mubi: (
    <>
      <circle cx="6.2" cy="7" r="1.95" fill="currentColor" />
      <circle cx="12" cy="7" r="1.95" fill="currentColor" />
      <circle cx="17.8" cy="7" r="1.95" fill="currentColor" opacity="0.7" />
      <circle cx="6.2" cy="12" r="1.95" fill="currentColor" />
      <circle cx="12" cy="12" r="1.95" fill="currentColor" />
      <circle cx="6.2" cy="17" r="1.95" fill="currentColor" opacity="0.7" />
      <circle cx="12" cy="17" r="1.95" fill="currentColor" />
    </>
  ),
  "youtube-premium": (
    <>
      <rect x="2.8" y="5.8" width="18.4" height="12.4" rx="3.4" stroke="currentColor" strokeWidth="1.75" fill="none" />
      <path d="M10.2 9.1v5.8l5-2.9-5-2.9z" fill="currentColor" />
    </>
  ),
};

export function ProviderIcon({ id, size = 18, className = "" }) {
  const key = String(id || "").toLowerCase();
  const mark = PROVIDER_MARKS[key];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`st-provider-mark ${className}`.trim()}
      data-provider={key || "generic"}
    >
      {mark || (
        <>
          <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M10 9.5v5l4.2-2.5L10 9.5z" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
