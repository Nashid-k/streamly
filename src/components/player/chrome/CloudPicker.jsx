// The cloud picker: which backend of a multi-backend provider serves THIS
// episode — plus the single-backend rows above it, because "which server has
// this episode" is one question and the viewer should not have to open two
// menus to answer it.
//
// Two families live here:
//   · Server 2 — ZXC's five backends (andromeda / orion / milkyway / atlas /
//     berkas). The provider rotates which backend owns a title, so the family is
//     exposed whole and the viewer can see at a glance which ones actually
//     carry the current episode.
//   · Server 4 — Daoban's fifteen mirrors.
//
// Why a separate dropdown and not a Servers-menu row each: the Servers menu is
// a CAPABILITY menu (4K? multi audio? different library?), while these are
// mirror/capacity choices inside one provider. Numbering them 2-19 would bury
// the real rows; instead each provider owns one row and this pill names/chooses
// the backend.
//
// AVAILABILITY is the point of the panel. The backends are NOT interchangeable
// per title — measured on tv 328722 S1E30, only one Daoban mirror carried it —
// so rows are annotated from the `availability` probe and a backend known to be
// missing the episode cannot be picked. Unknown (probe still running, or the
// provider never answered) stays pickable: an unknown is not a "no".
//
// It renders inside the top chrome, so it is only reachable while the controls
// are visible, and any pick dismisses it — the resolve it triggers tears the
// stream down, and a panel left open over the loading stage would look stuck.

import { useState, useEffect } from "react";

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



export default function CloudPicker({
  open,
  activeSourceKey = null,
  servers = [],
  selected = "",
  zxcServers = [],
  zxcSelected = "",
  rivoServers = [],
  rivoSelected = "",
  probingSubServer = null,
  busy = false,
  availability = null,
  onPick,
  onPickServer,
  onPickZxcServer,
  onPickRivoServer,
  onPickDaobanServer,
  onClose,
}) {
  const [localUnavailable, setLocalUnavailable] = useState(() => new Set());
  useEffect(() => {
    setLocalUnavailable(new Set());
  }, [availability]);

  if (!open) return null;

  const mirrors = Array.isArray(availability?.mirrors) ? availability.mirrors : [];
  const mirrorState = (id) => {
    const found = mirrors.find((m) => m.id === id);
    return found ? found.available : null;
  };
  const zxcState = (server) => availability?.zxc?.[server] ?? null;
  const rivoState = (server) => availability?.rivoServers?.[server] ?? null;

  // Which provider family the active row belongs to. The pill is scoped to that
  // family only — its own sub-servers, never the other rows'. A null/unknown
  // active key defaults to RIVO, matching the default playing row.
  const family =
    activeSourceKey === "daoban-1"
      ? "daoban"
      : activeSourceKey === "zxc-andromeda"
        ? "zxc"
        : activeSourceKey === "rivo-1" || !activeSourceKey
          ? "rivo"
          : activeSourceKey === "zxc-orion"
            ? "zxc-orion"
            : null;
  const rowState = (source) => {
    if (!availability) return null;
    if (source.key === "rivo-1") return availability.rivo ?? null;
    if (source.server) return availability.zxc?.[source.server] ?? null;
    return null;
  };
  const availableMirrors = mirrors.filter((m) => m.available).length;
  const hasMirrorVerdicts = mirrors.length > 0;
  const zxcKnown = zxcServers.filter((s) => zxcState(s.server) !== null);
  const zxcAvailable = zxcKnown.filter((s) => zxcState(s.server)).length;

  const renderRow = (source) => {
    if (!source) return null;
    const state = rowState(source);
    return (
      <button
        key={source.key}
        type="button"
        role="option"
        aria-selected={false}
        disabled={busy || state === false}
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
  };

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
        {family === "rivo" ? (
          <>
            <div className="np-cloud-section">
              <span>Server 1 · {rivoServers.length} backends</span>
              {rivoServers.some((s) => rivoState(s.server) !== null) ? (
                <span className="np-cloud-count">
                  {rivoServers.filter((s) => rivoState(s.server)).length} of {rivoServers.length} have it
                </span>
              ) : null}
            </div>
            {rivoServers.map((backend) => {
              const state = rivoState(backend.server);
              const effective =
                state === false || localUnavailable.has(backend.server) ? false : state;
              const isProbing = probingSubServer === `rivo:${backend.server}`;
              const isOn = rivoSelected === backend.server;
              return (
                <button
                  key={backend.server}
                  type="button"
                  role="option"
                  aria-selected={isOn}
                  disabled={busy || effective === false || isProbing}
                  title={isProbing ? "Checking…" : availabilityText(effective)}
                  className={["np-cloud-row", isOn ? "is-on" : ""].filter(Boolean).join(" ")}
                  onClick={async () => {
                    if (busy || effective === false || isProbing) return;
                    // Keep the dropdown open during the switch so the spinner
                    // stays in this row; it closes once the new stream commits.
                    const ok = await onPickRivoServer?.(backend.server);
                    setLocalUnavailable((prev) => {
                      if (ok) {
                        if (!prev.has(backend.server)) return prev;
                        const next = new Set(prev);
                        next.delete(backend.server);
                        return next;
                      }
                      const next = new Set(prev);
                      next.add(backend.server);
                      return next;
                    });
                  }}
                >
                  <span className="np-cloud-name">{backend.name}</span>
                  <span className="np-cloud-meta">
                    <span className="np-cloud-lang">{backend.tag}</span>
                    {isProbing ? (
                      <span className="np-cloud-spinner" aria-hidden="true" />
                    ) : (
                      <span className={`np-cloud-dot ${availabilityClass(effective)}`} aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}
          </>
        ) : null}

        {family === "zxc" ? (
          <>
            <div className="np-cloud-section">
              <span>Server 2 · {zxcServers.length} backends</span>
              {zxcKnown.length ? (
                <span className="np-cloud-count">
                  {zxcAvailable} of {zxcServers.length} have it
                </span>
              ) : null}
            </div>
            {zxcServers.map((backend) => {
              const state = zxcState(backend.server);
              const effective =
                state === false || localUnavailable.has(backend.server) ? false : state;
              const isProbing = probingSubServer === `zxc:${backend.server}`;
              const isOn = zxcSelected === backend.server;
              return (
                <button
                  key={backend.server}
                  type="button"
                  role="option"
                  aria-selected={isOn}
                  disabled={busy || effective === false || isProbing}
                  title={isProbing ? "Checking…" : availabilityText(effective)}
                  className={["np-cloud-row", isOn ? "is-on" : ""].filter(Boolean).join(" ")}
                  onClick={async () => {
                    if (busy || effective === false || isProbing) return;
                    const ok = await onPickZxcServer?.(backend.server);
                    setLocalUnavailable((prev) => {
                      if (ok) {
                        if (!prev.has(backend.server)) return prev;
                        const next = new Set(prev);
                        next.delete(backend.server);
                        return next;
                      }
                      const next = new Set(prev);
                      next.add(backend.server);
                      return next;
                    });
                  }}
                >
                  <span className="np-cloud-name">{backend.name}</span>
                  <span className="np-cloud-meta">
                    <span className="np-cloud-lang">{backend.tag}</span>
                    {isProbing ? (
                      <span className="np-cloud-spinner" aria-hidden="true" />
                    ) : (
                      <span className={`np-cloud-dot ${availabilityClass(effective)}`} aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}
          </>
        ) : null}

        {family === "daoban" ? (
          <>
            <div className="np-cloud-section">
              <span>Server 4 · {mirrors.length || servers.length} mirrors</span>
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
              const effective =
                state === false || localUnavailable.has(server.id) ? false : state;
              const isProbing = probingSubServer === `daoban:${server.id}`;
              const disabled = busy || effective === false || isProbing;
              return (
                <button
                  key={server.id}
                  type="button"
                  role="option"
                  aria-selected={selected === server.id}
                  disabled={disabled}
                  title={isProbing ? "Checking…" : availabilityText(effective)}
                  className={["np-cloud-row", selected === server.id ? "is-on" : ""]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={async () => {
                    if (busy || effective === false || isProbing) return;
                    const ok = await onPickDaobanServer?.(server.id);
                    setLocalUnavailable((prev) => {
                      if (ok) {
                        if (!prev.has(server.id)) return prev;
                        const next = new Set(prev);
                        next.delete(server.id);
                        return next;
                      }
                      const next = new Set(prev);
                      next.add(server.id);
                      return next;
                    });
                  }}
                >
                  <span className="np-cloud-name">{server.name}</span>
                  <span className="np-cloud-meta">
                    <span className="np-cloud-lang">{languageLabel(server.language)}</span>
                    {isProbing ? (
                      <span className="np-cloud-spinner" aria-hidden="true" />
                    ) : (
                      <span className={`np-cloud-dot ${availabilityClass(effective)}`} aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}
          </>
        ) : null}

        {family === "zxc-orion" || family === null ? (
          <span className="np-cloud-empty">No sub-servers for this server.</span>
        ) : null}
      </div>
    </div>
  );
}
