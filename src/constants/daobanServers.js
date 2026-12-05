/* The Daoban row's sub-server catalogue.
 *
 * Daoban (daoban.lol) is ONE provider with FIFTEEN named backends behind it.
 * The player shows them as a single "Server 4" row plus a cloud picker in the
 * top corner, because a viewer picking between "Thames" and "Ganges" is picking
 * a mirror of the same catalogue, not a different capability.
 *
 * Measured live 2026-12-01 from `GET /api/streams` (`servers[]`), which is what
 * the resolver echoes back on every answer — so the list refreshes itself the
 * moment a resolve lands (`setDaobanServers`), and this constant is only the
 * cold-start copy.
 *
 * The selection is SESSION state on purpose: the repo freezes its localStorage
 * keys, so a sub-server pick must not invent a new one. It survives navigation
 * within the session and resets on reload, which is the correct weight for a
 * mirror choice.
 */

export const DAOBAN_SUBSERVERS = Object.freeze([
  { id: "vl-primary", name: "Thames", language: "" },
  { id: "cj-light", name: "Ohio", language: "en" },
  { id: "cj-sirius", name: "Hudson", language: "en" },
  { id: "cj-polaris", name: "Trent", language: "en" },
  { id: "cj-paris", name: "Seine", language: "fr" },
  { id: "ss-ganga", name: "Ganga", language: "hi" },
  { id: "ss-yamuna", name: "Yamuna", language: "hi" },
  { id: "ss-godavari", name: "Godavari", language: "hi" },
  { id: "ra-sakura", name: "Tama", language: "ja" },
  { id: "ra-fuji", name: "Kamo", language: "ja" },
  { id: "vb-everest", name: "Pacific", language: "multi" },
  { id: "vb-makalu", name: "Atlantic", language: "multi" },
  { id: "vb-lhotse", name: "Indian Ocean", language: "multi" },
  { id: "vb-annapurna", name: "Arctic", language: "multi" },
  { id: "vb-manaslu", name: "Southern", language: "multi" },
]);

let catalog = DAOBAN_SUBSERVERS.map((s) => ({ ...s }));
let selectedId = "";
const listeners = new Set();

/* Provider ids are opaque; always address a sub-server by id. "" = the
   provider's own default pick, which is what a fresh session should use. */
export function getDaobanServer() {
  return selectedId;
}

export function getDaobanServers() {
  return catalog;
}

export function daobanServerLabel(id) {
  if (!id) return "Auto";
  const found = catalog.find((s) => s.id === id);
  return found ? found.name : id;
}

function notify() {
  for (const fn of listeners) {
    try {
      fn(selectedId);
    } catch {
      /* a listener must never break the selection */
    }
  }
}

export function setDaobanServer(id) {
  const next = String(id || "");
  // A picker can outlive a roster refresh. Never send a mirror id the current
  // provider catalogue no longer advertises; an empty id means provider Auto.
  if (next && !catalog.some((server) => server.id === next)) return;
  if (next === selectedId) return;
  selectedId = next;
  notify();
}

/* Adopt the roster the resolver just echoed. Keeps provider order, drops
   malformed/duplicate ids, and clears a selected mirror that has disappeared.
   An empty/invalid roster is ignored so a transient empty response cannot wipe
   a previously useful picker catalogue. */
export function setDaobanServers(servers) {
  if (!Array.isArray(servers) || servers.length === 0) return;
  const seen = new Set();
  const next = servers
    .filter((s) => s && typeof s.id === "string" && s.id.trim())
    .filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    })
    .map((s) => ({
      id: s.id,
      name: String(s.name || s.id),
      language: String(s.language || ""),
    }));
  if (next.length === 0) return;
  catalog = next;
  if (selectedId && !next.some((server) => server.id === selectedId)) {
    selectedId = "";
  }
  notify();
}

export function subscribeDaobanServer(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function _resetDaobanServersForTests() {
  catalog = DAOBAN_SUBSERVERS.map((s) => ({ ...s }));
  selectedId = "";
  listeners.clear();
}
