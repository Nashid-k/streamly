// Low-level chrome primitives lifted out of NativePlayerView.jsx.
//
// These are the shared building blocks the higher-level chrome regions compose
// (the cold "stage", the warm stall ring, the rotating status line). They are
// presentation-only; the stage's data comes in as props so the engine keeps
// owning the resolve state.
import { useEffect, useState } from "react";
import { TEXT, TEXT_FAINT } from "./theme";
import { CdnImageAdapter } from "../../../api/cdnImageAdapter";

/* The stage a viewer stares at while a stream resolves: the title's own art,
   blurred and dimmed as a backdrop, with the name and a spinner over it.
   Reused for the first load AND for every server / quality / dub switch, because
   those are the same wait wearing different clothes — the artwork is what tells
   the viewer the player did not lose their place, and a bare black rectangle
   with a dot in it does not. */
export function LoadingStage({ title, backdropUrl, posterUrl, message, frame }) {
  // A logo URL that fails to decode (a stale TMDB path, a blocked CDN) must not
  // leave an empty frame where the title should be: the failed art steps aside
  // and the styled text title takes its place, exactly as when no logo exists.
  const [artFailed, setArtFailed] = useState(false);
  useEffect(() => {
    setArtFailed(false);
  }, [posterUrl]);
  const showArt = !!posterUrl && !frame && !artFailed;
  /* The stage's art leaves as optimized WebP renditions: the blurred backdrop
     reads as colour, so a CDN-preblurred w92 rendition avoids a live 28px GPU
     blur pass on every player open, and the centred logo gets w500.
     Non-TMDB or already-optimized URLs pass through the adapter unchanged. */
  const backdropSrc = backdropUrl ? CdnImageAdapter.getTinyUrl(backdropUrl, { blur: 28 }) : null;
  const posterSrc = posterUrl ? CdnImageAdapter.getUrl(posterUrl, "w500") : null;
  return (
    <div className="np-stage-loading">
      {/* A pre-switch frame was captured (server/source pick): the viewer's own
          picture stays on screen — dimmed, not blurred — so the switch reads as
          continuous instead of a hard cut to title art. */}
      {frame ? (
        <img
          src={frame}
          alt=""
          aria-hidden="true"
          className="np-loading-frame"

        />
      ) : backdropSrc ? (
        <img
          src={backdropSrc}
          alt=""
          aria-hidden="true"
          className="np-loading-art"

        />
      ) : null}
      <div className="np-loading-scrim" />
      {/* The title art itself, big and centred. The blurred backdrop behind is
          only ambient colour; without this the stage looks like a black screen
          someone slapped a label on. Contained rather than cover: cropping the
          poster's top and bottom during a load makes an unrecognisable
          fragment, which defeats the entire point of showing it. */}
      {title ? (
        <div className="np-loading-center">
          {/* The title ART is the centrepiece: the logo-style still TMDB
              serves, contained so nothing crops it. */}
          {/* With a captured frame up, the frame IS the picture: the title
              art would cover it, so it steps aside (the status line below
              still names what is happening). */}
          {showArt ? (
            <img
              src={posterSrc}
              alt=""
              aria-hidden="true"
              className="np-loading-poster"
              onError={() => setArtFailed(true)}

            />
          ) : null}
          {/* Title text removed when the logo exists (user order): the image
              IS the title. Without a logo the text name is the only honest
              identifier left, so it falls back in. */}
          {!showArt && title && !frame ? (
            <div className="np-loading-title">
              {title}
            </div>
          ) : null}
          {/* The title art/backdrop is the loader cue; no extra spinner on top. */}
        </div>
      ) : null}
      {message ? (
        <div className="np-loading-msg">
          {message}
        </div>
      ) : null}
    </div>
  );
}

/* A ring with a gap that travels around it. Purely decorative, so it is
   aria-hidden and the real state is carried by the visible status line instead.
   The reduced-motion block in player.css stops it entirely for viewers who asked
   for that — an endlessly spinning ring is the textbook case of motion that
   causes discomfort, and it is exactly what that media query exists for.
   The conic-gradient comet-tail sweep reads lighter than a border-arc spinner
   at the same size; rendered in the signal accent over video. */
export function RingSpinner({ size = 44 }) {
  return (
    <div
      className="ld np-v4-loader"
      aria-hidden="true"

    >
      <svg viewBox="0 0 100 100">
        <defs>
          <linearGradient id="lg-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
        </defs>
        <circle className="lt" cx="50" cy="50" r="40" />
        <circle className="arc a1" cx="50" cy="50" r="40" pathLength="100" />
        <circle className="arc a2" cx="50" cy="50" r="28" pathLength="100" />
      </svg>
    </div>
  );
}


