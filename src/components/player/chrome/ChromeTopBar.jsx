// Apple TV 27 chrome top bar.
// Two floating glass clusters instead of a full-width strip:
// - left:  back circle + title card (title / S1:E2 subtitle)
// - right: quality badge + "Player source" pill (opens the cloud picker)
// The cluster backgrounds carry readability; the bar itself is transparent so
// the picture keeps the full frame.
export default function ChromeTopBar({
  visible,
  title,
  subtitle,
  onBack,
  onOpenCloud,
  cloudLabel = "",
  cloudOpen = false,
  cloudAvailable = 0,
  qualityLabel = "",
}) {
  return (
    <div
      className={["top", !visible ? "np-chrome-hidden" : ""].filter(Boolean).join(" ")}
      inert={!visible}
    >
      <div className="np-top-left">
        <button
          type="button"
          className="btn np-back-btn"
          id="back"
          aria-label="Back"
          onClick={onBack}
        >
          <svg className="ic lg"><use href="#i-back" /></svg>
        </button>
        <div className="np-top-title">
          <span key={title} className="title swap" id="ttl" title={title}>
            {title}
          </span>
          {subtitle ? <span className="np-top-sub">{subtitle}</span> : null}
        </div>
      </div>
      <div className="np-top-right">
        {qualityLabel ? (
          <span className="np-quality-badge">{qualityLabel}</span>
        ) : null}
        {onOpenCloud ? (
          <button
            type="button"
            className={["np-source-pill", cloudOpen ? "is-open" : ""].filter(Boolean).join(" ")}
            id="cloud-pick"
            aria-label={`Player source: ${cloudLabel || "Auto"}`}
            aria-haspopup="listbox"
            aria-expanded={cloudOpen}
            title={
              cloudAvailable > 1
                ? `${cloudAvailable} mirrors — pick one`
                : "Player source and mirrors"
            }
            onClick={onOpenCloud}
          >
            <span className="np-source-dot" aria-hidden="true" />
            <span className="np-source-kicker">Player source</span>
            <span className="np-source-name">{cloudLabel || "Auto"}</span>
            <svg className="np-source-chev" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 5 7 7-7 7" />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}
