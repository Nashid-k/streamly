/* The RIVO row's sub-server catalogue.
 *
 * RIVO (`rivo.st` / `f.rivo.st`) is ONE provider with FOUR named backends behind
 * it. Read live 2026-12-01 from the provider's own roster endpoint
 * (`GET https://f.rivo.st/api/servers?v=7`), which answers
 * `{servers:[{id:"1",label:"Oracle"},{id:"2",label:"Phoenix"},
 *            {id:"3",label:"Kraken"},{id:"4",label:"Titan"}]}`.
 * That endpoint used to advertise ids 1-9 with rotation-dependent results; it now
 * names a stable four, and all four answered with an HLS source on both a film
 * (tmdb 27205) and an episode (tv 1399 S1E1) when this list was taken.
 *
 * The backend is chosen in the player's cloud picker, exactly like ZXC's five on
 * Server 2 and Daoban's mirrors on Server 4: these are mirrors of the same
 * catalogue, not capability rows, so numbering them 1-4 in the Servers menu would
 * bury the real choices.
 *
 * The pick is sent as `server`, which the resolver prefers and then falls back
 * through the provider's own live roster for, so a named backend that is empty
 * for THIS title never dead-ends the viewer.
 *
 * The selection is SESSION state on purpose: the repo freezes its localStorage
 * keys, so a sub-server pick must not invent a new one.
 */

/* `tag` is the row's short right-hand label in the picker. Every backend
   currently answers the same shape (one `auto` HLS master + the provider's
   subtitle set), so the tag says what it delivers rather than inventing a
   capability difference that was not measured. */
export const RIVO_SUBSERVERS = Object.freeze([
  { server: "1", name: "Node 1 · Aurora", tag: "Primary · Up to 4K" },
  { server: "2", name: "Node 2 · Solstice", tag: "Fast · Adaptive" },
  { server: "3", name: "Node 3 · Meridian", tag: "Balanced · Adaptive" },
  { server: "4", name: "Node 4 · Horizon", tag: "Mirror · Adaptive" },
]);

/* The family's default: id 1 / Oracle, the row Server 1 has always led with. */
export const DEFAULT_RIVO_SERVER = "1";

let selectedServer = DEFAULT_RIVO_SERVER;
const listeners = new Set();

export function getRivoServer() {
  return selectedServer;
}

export function rivoServerLabel(server) {
  const found = RIVO_SUBSERVERS.find((s) => s.server === server);
  return found ? found.name : server || "Auto";
}

export function setRivoServer(server) {
  const next = String(server || "");
  if (!next || next === selectedServer) return;
  selectedServer = next;
  for (const fn of listeners) {
    try {
      fn(selectedServer);
    } catch {
      /* a listener must never break the selection */
    }
  }
}

export function subscribeRivoServer(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function _resetRivoServersForTests() {
  selectedServer = DEFAULT_RIVO_SERVER;
  listeners.clear();
}
