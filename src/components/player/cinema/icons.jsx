/* Streamly Cinema Player v4 — Bespoke Architectural Icon Set
 * Crafted on a unified 24×24 optical grid. Zero generic icon-library reuse.
 */

export function IconPlay({ size = 20, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M7.2 4.65C7.2 3.82 8.11 3.31 8.82 3.74L19.9 10.48C20.58 10.89 20.58 11.88 19.9 12.29L8.82 19.03C8.11 19.46 7.2 18.95 7.2 18.12V4.65Z"
        fill="currentColor"
        transform="translate(0 0.6)"
      />
    </svg>
  );
}

export function IconPause({ size = 20, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="5.5" y="4" width="4.4" height="16" rx="1.4" fill="currentColor" />
      <rect x="14.1" y="4" width="4.4" height="16" rx="1.4" fill="currentColor" />
    </svg>
  );
}

export function IconSkipBack({ size = 20, label = "", className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4.5C16.14 4.5 19.5 7.86 19.5 12C19.5 16.14 16.14 19.5 12 19.5C8.32 19.5 5.26 16.85 4.62 13.35"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M7.6 3.2L4.2 6.8L8.8 7.8"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="rotate(-12 6.5 5.5) translate(-0.8 1.2)"
      />
      {label ? (
        <text
          x="12"
          y="14.6"
          textAnchor="middle"
          fill="currentColor"
          fontSize="7.4"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          letterSpacing="-0.04em"
        >
          {label}
        </text>
      ) : null}
    </svg>
  );
}

export function IconSkipForward({ size = 20, label = "", className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4.5C7.86 4.5 4.5 7.86 4.5 12C4.5 16.14 7.86 19.5 12 19.5C15.68 19.5 18.74 16.85 19.38 13.35"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M16.4 3.2L19.8 6.8L15.2 7.8"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="rotate(12 17.5 5.5) translate(0.8 1.2)"
      />
      {label ? (
        <text
          x="12"
          y="14.6"
          textAnchor="middle"
          fill="currentColor"
          fontSize="7.4"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          letterSpacing="-0.04em"
        >
          {label}
        </text>
      ) : null}
    </svg>
  );
}

export function IconPrevEp({ size = 18, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="5.5" width="2.4" height="13" rx="1" fill="currentColor" />
      <path
        d="M18.6 5.9C18.6 5.14 17.76 4.68 17.12 5.1L8.95 10.55C8.36 10.94 8.36 11.81 8.95 12.2L17.12 17.65C17.76 18.07 18.6 17.61 18.6 16.85V5.9Z"
        fill="currentColor"
        transform="translate(0 0.6)"
      />
    </svg>
  );
}

export function IconNextEp({ size = 18, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="17.1" y="5.5" width="2.4" height="13" rx="1" fill="currentColor" />
      <path
        d="M5.4 5.9C5.4 5.14 6.24 4.68 6.88 5.1L15.05 10.55C15.64 10.94 15.64 11.81 15.05 12.2L6.88 17.65C6.24 18.07 5.4 17.61 5.4 16.85V5.9Z"
        fill="currentColor"
        transform="translate(0 0.6)"
      />
    </svg>
  );
}

export function IconVolumeHigh({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 9.5H7.6L12.5 5.4V18.6L7.6 14.5H4V9.5Z" fill="currentColor" />
      <path d="M15.8 8.9C16.8 9.8 17.3 10.9 17.3 12C17.3 13.1 16.8 14.2 15.8 15.1" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M18.6 6.2C20.2 7.8 21 9.8 21 12C21 14.2 20.2 16.2 18.6 17.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function IconVolumeLow({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 9.5H7.6L12.5 5.4V18.6L7.6 14.5H4V9.5Z" fill="currentColor" />
      <path d="M15.9 9.1C16.8 9.9 17.3 10.9 17.3 12C17.3 13.1 16.8 14.1 15.9 14.9" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function IconVolumeMute({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 9.5H7.6L12.5 5.4V18.6L7.6 14.5H4V9.5Z" fill="currentColor" opacity="0.65" />
      <path d="M16 9.5L21 14.5M21 9.5L16 14.5" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" />
    </svg>
  );
}

export function IconCaptions({ size = 19, active = false, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.6"
        y="5"
        width="18.8"
        height="14"
        rx="2.6"
        stroke="currentColor"
        strokeWidth="1.75"
        fill={active ? "currentColor" : "none"}
        fillOpacity={active ? "0.18" : "0"}
      />
      <rect x="5.8" y="10.2" width="6.2" height="1.8" rx="0.9" fill="currentColor" />
      <rect x="13.4" y="10.2" width="4.8" height="1.8" rx="0.9" fill="currentColor" />
      <rect x="5.8" y="13.7" width="4.2" height="1.8" rx="0.9" fill="currentColor" />
      <rect x="11.4" y="13.7" width="6.8" height="1.8" rx="0.9" fill="currentColor" />
    </svg>
  );
}

export function IconAudio({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="10" width="2.2" height="4" rx="1.1" fill="currentColor" />
      <rect x="7.4" y="6.8" width="2.2" height="10.4" rx="1.1" fill="currentColor" />
      <rect x="11.2" y="4.2" width="2.2" height="15.6" rx="1.1" fill="currentColor" />
      <rect x="15" y="7.6" width="2.2" height="8.8" rx="1.1" fill="currentColor" />
      <rect x="18.8" y="10" width="2.2" height="4" rx="1.1" fill="currentColor" />
    </svg>
  );
}

export function IconSettings({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 6.8H11.2M15.8 6.8H20" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      <circle cx="13.5" cy="6.8" r="2.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4 12H7.2M11.8 12H20" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      <circle cx="9.5" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4 17.2H13.2M17.8 17.2H20" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      <circle cx="15.5" cy="17.2" r="2.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function IconServer({ size = 17, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.2" y="4.2" width="17.6" height="6.2" rx="1.8" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3.2" y="13.6" width="17.6" height="6.2" rx="1.8" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="7.4" cy="7.3" r="1.2" fill="currentColor" />
      <circle cx="7.4" cy="16.7" r="1.2" fill="currentColor" />
      <path d="M11.5 7.3H17.2M11.5 16.7H17.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconEpisodes({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.4" y="4" width="7.4" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.75" />
      <rect x="13.2" y="4" width="7.4" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3.4" y="13" width="7.4" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.75" />
      <rect x="13.2" y="13" width="7.4" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function IconPip({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.8" y="4.5" width="18.4" height="15" rx="2.2" stroke="currentColor" strokeWidth="1.75" />
      <rect x="11.2" y="11.2" width="7.4" height="5.6" rx="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconFullscreenEnter({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 9.2V5.2C4 4.54 4.54 4 5.2 4H9.2" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.8 4H18.8C19.46 4 20 4.54 20 5.2V9.2" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 14.8V18.8C20 19.46 19.46 20 18.8 20H14.8" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.2 20H5.2C4.54 20 4 19.46 4 18.8V14.8" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFullscreenExit({ size = 19, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 8.6H8.6V4" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 8.6H15.4V4" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.4 20V15.4H20" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.6 20V15.4H4" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBack({ size = 18, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M19.5 12H5.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M10.8 6.4L5 12L10.8 17.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconKeyboard({ size = 17, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.6" y="6" width="18.8" height="12" rx="2.4" stroke="currentColor" strokeWidth="1.75" />
      <path d="M6.4 9.8H7.8M10.2 9.8H11.6M14 9.8H15.4M17.2 9.8H17.8M6.4 13.6H8.6M10.6 13.6H17.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function IconCheck({ size = 15, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4.8 12.6L9.6 17.2L19.4 7" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconChevronLeft({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M14.8 5.8L8.6 12L14.8 18.2" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconChevronRight({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M9.2 5.8L15.4 12L9.2 18.2" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconClose({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6.2 6.2L17.8 17.8M17.8 6.2L6.2 17.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
