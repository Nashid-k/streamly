// The Daoban sub-server picker: one provider, fifteen mirrors.
//
// Why a separate dropdown and not a Servers-menu row each: the Servers menu is
// a CAPABILITY menu (4K? multi audio? different library?), while every Daoban
// mirror serves the same catalogue from a different region. Numbering them 5-19
// would bury the three real rows; instead "Server 4" owns them and this pill in
// the top corner names/choose the mirror.
//
// It renders inside the top chrome, so it is only reachable while the controls
// are visible, and any pick dismisses it — the resolve it triggers tears the
// stream down, and a panel left open over the loading stage would look stuck.

const LANG_LABEL = {
  en: "English",
  fr: "French",
  hi: "Hindi",
  ja: "Japanese",
  ur: "Urdu",
  multi: "Multi",
};

function languageLabel(code) {
  if (!code) return "Original";
  return LANG_LABEL[code] || code.toUpperCase();
}

export default function CloudPicker({
  open,
  servers = [],
  selected = "",
  busy = false,
  onPick,
  onClose,
}) {
  if (!open) return null;
  return (
    <div className="np-cloud" role="listbox" aria-label="Cloud mirrors">
      <div className="np-cloud-head">
        <span>Cloud mirrors</span>
        <button type="button" className="np-cloud-close" aria-label="Close" onClick={onClose}>
          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="np-cloud-list">
        <button
          type="button"
          role="option"
          aria-selected={selected === ""}
          disabled={busy}
          className={["np-cloud-row", selected === "" ? "is-on" : ""].filter(Boolean).join(" ")}
          onClick={() => onPick("")}
        >
          <span className="np-cloud-name">Auto</span>
          <span className="np-cloud-lang">provider's pick</span>
        </button>
        {servers.map((server) => (
          <button
            key={server.id}
            type="button"
            role="option"
            aria-selected={selected === server.id}
            disabled={busy}
            className={["np-cloud-row", selected === server.id ? "is-on" : ""]
              .filter(Boolean)
              .join(" ")}
            onClick={() => onPick(server.id)}
          >
            <span className="np-cloud-name">{server.name}</span>
            <span className="np-cloud-lang">{languageLabel(server.language)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
