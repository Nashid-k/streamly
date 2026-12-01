// Player v4 ChromeTopBar
// Mirrors player v4 top bar:
// - .top container with top gradient
// - #back: .btn with .ic.lg (#i-back)
// - #ttl: .title.swap
// - #cloud-pick: the Daoban sub-server pill (cloud + active mirror name).
//   It only exists when the surface passes `onOpenCloud`, i.e. while a row that
//   has sub-servers is playing — RIVO/ZXC rows are single backends and get no
//   pill, so the corner never advertises a picker that would do nothing.

export default function ChromeTopBar({
  visible,
  title,
  subtitle,
  onBack,
  onOpenCloud,
  cloudLabel = "",
  cloudOpen = false,
  cloudAvailable = 0,
}) {
  const label = subtitle ? `${title} · ${subtitle}` : title;
  return (
    <div
      className={["top", !visible ? "np-chrome-hidden" : ""].filter(Boolean).join(" ")}
      inert={!visible}
    >
      <button
        type="button"
        className="btn"
        id="back"
        aria-label="Back"
        onClick={onBack}
      >
        <svg className="ic lg"><use href="#i-back" /></svg>
      </button>
      <span key={label} className="title swap" id="ttl" title={label}>
        {title}
        {subtitle ? (
          <span style={{ fontWeight: 500, color: "rgba(255, 255, 255, 0.82)" }}>
            {" "}· {subtitle}
          </span>
        ) : null}
      </span>
      {onOpenCloud ? (
        <button
          type="button"
          className={["btn", "np-cloud-btn", cloudOpen ? "is-open" : ""].filter(Boolean).join(" ")}
          id="cloud-pick"
          aria-label={`Sub-server: ${cloudLabel || "Auto"}`}
          aria-haspopup="listbox"
          aria-expanded={cloudOpen}
          title={
            cloudAvailable > 1
              ? `${cloudAvailable} mirrors — pick one`
              : "Cloud mirrors"
          }
          onClick={onOpenCloud}
        >
          <svg className="ic"><use href="#i-cloud" /></svg>
          <span className="np-cloud-btn-label">{cloudLabel || "Auto"}</span>
        </button>
      ) : null}
    </div>
  );
}
