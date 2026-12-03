/* Streamly brand lockup — public/brand/streamly-logo.webp, the designed mark
   (clapperboard-play glyph, swoosh ring and the outlined "Streamly" wordmark in
   one transparent image). The header, the language-switch curtain and the footer
   all render through this one component, so the brand swaps in exactly one
   place. Decorative (aria-hidden): the surrounding link/overlay already carries
   the accessible name.

   The source PNG was 961x714 / 278KB for a mark that paints at 40px height;
   the WebP is the same artwork at 323x240 / 26KB. `width`/`height` carry the
   real aspect ratio so the image box is reserved before decode (no header
   reflow when the wordmark lands). */
export default function BrandWordmark({ className = "" }) {
  return (
    <img
      src="/brand/streamly-logo.webp"
      alt=""
      aria-hidden="true"
      draggable="false"
      width={323}
      height={240}
      decoding="async"
      className={`brand-wordmark ${className}`.trim()}
    />
  );
}
