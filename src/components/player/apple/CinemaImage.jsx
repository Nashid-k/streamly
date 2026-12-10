import { useState } from "react";
import { Film } from "lucide-react";

/* Image with the design's graceful fallback. Local sources only — the app's
   CSP does not allow remote fonts, and artwork always comes from TMDB. */
export function CinemaImage({ src, alt, className = "", fallbackTitle }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-gradient-to-br from-[#131926] via-[#181B24] to-[#0E0E10] text-dark-on-surface-variant ${className}`}
      >
        <div className="flex flex-col items-center gap-1.5 px-4 text-center">
          <Film size={24} className="opacity-60" aria-hidden="true" />
          {fallbackTitle ? (
            <span className="font-label text-label-sm opacity-75">{fallbackTitle}</span>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default CinemaImage;
