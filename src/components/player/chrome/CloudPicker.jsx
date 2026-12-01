// The Daoban sub-server picker: one provider, fifteen mirrors — plus the three
// single-backend rows above it, because "which server has THIS episode" is one
// question and the viewer should not have to open two menus to answer it.
//
// Why a separate dropdown and not a Servers-menu row each: the Servers menu is
// a CAPABILITY menu (4K? multi audio? different library?), while every Daoban
// mirror serves the same catalogue from a different region. Numbering them 5-19
// would bury the three real rows; instead "Server 4" owns them and this pill in
// the top corner names/chooses the mirror.
//
// AVAILABILITY is the point of the panel. The 15 mirrors are NOT interchangeable
// per title — measured on tv 328722 S1E30, only `vl-primary` carried it — so the
// list is annotated from the `availability` probe and a mirror known to be
// missing the episode cannot be picked. Unknown (probe still running, or the
// provider never answered) stays pickable: an unknown is not a "no".
//
// It renders inside the top chrome, so it is only reachable while the controls
// are visible, and any pick dismisses it — the resolve it triggers tears the
// stream down, and a panel left open over the loading stage would look stuck.

import { PLAYER_SOURCES } from "../../../constants/sources";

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

/* "has it" / "missing" / "checking". Only `false` disables a row. */
function availabilityClass(value) {
  if (value === true) return "is-on";
  if (value === false) return "is-off";
  return "is-unknown";
}

function availabilityText(value) {
  if (value === true) return "Has this episode";
  if (value === false) return "Not available";
  return "Checking…";
}

/* The three single-backend rows, in menu order, so the panel mirrors the
   Servers menu the viewer already knows. Server 4 is this panel's own body. */
const MAIN_ROWS = PLAYER_SOURCES.filter((source) => source.key !== "daoban-1");

export default function CloudPicker({
  open,
  servers = [],
  selected = "",
  busy = false,
  availability = null,
  onPick,
  onPickServer,
  onClose,
}) {
  if (!open) return null;

  const mirrors = Array.isArray(availability?.mirrors) ? availability.mirrors : [];
  const mirrorState = (id) => {
    const found = mirrors.find((m) => m.id === id);
    return found ? found.available : null;
  };
  const rowState = (source) => {
    if (!availability) return null;
    if (source.key === "rivo-1") return availability.rivo ?? null;
    if (source.server) return availability.zxc?.[source.server] ?? null;
    return null;
  };
  const availableMirrors = mirrors.filter((m) => m.available).length;
  const hasMirrorVerdicts = mirrors.length > 0;

  return (
    <div className="np-cloud" role="listbox" aria-label="Servers and mirrors">
      <div className="np-cloud-head">
        <span>Servers</span>
        <button type="button" className="np-cloud-close" aria-label="Close" onClick={onClose}>
          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="np-cloud-list">
        {MAIN_ROWS.map((source) => {
          const state = rowState(source);
          const disabled = busy || state === false;
          return (
            <button
              key={source.key}
              type="button"
              role="option"
              aria-selected={false}
              disabled={disabled}
              title={availabilityText(state)}
              className="np-cloud-row"
              onClick={() => onPickServer?.(source.key)}
            >
              <span className="np-cloud-name">{source.label}</span>
              <span className="np-cloud-meta">
                <span className="np-cloud-lang">{source.provider}</span>
                <span className={`np-cloud-dot ${availabilityClass(state)}`} aria-hidden="true" />
              </span>
            </button>
          );
        })}

        <div className="np-cloud-section">
          <span>Server 4 · 15 mirrors</span>
          {hasMirrorVerdicts ? (
            <span className="np-cloud-count">
              {availableMirrors} of {mirrors.length} have it
            </span>
          ) : null}
        </div>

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
        {servers.map((server) => {
          const state = mirrorState(server.id);
          const disabled = busy || state === false;
          return (
            <button
              key={server.id}
              type="button"
              role="option"
              aria-selected={selected === server.id}
              disabled={disabled}
              title={availabilityText(state)}
              className={["np-cloud-row", selected === server.id ? "is-on" : ""]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onPick(server.id)}
            >
              <span className="np-cloud-name">{server.name}</span>
              <span className="np-cloud-meta">
                <span className="np-cloud-lang">{languageLabel(server.language)}</span>
                <span className={`np-cloud-dot ${availabilityClass(state)}`} aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
