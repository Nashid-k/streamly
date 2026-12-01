/* The ZXC row's sub-server catalogue.
 *
 * ZXC (vidstuck.cc) is ONE provider with FIVE named backends behind it, and
 * which of them carries a given title is NOT stable: measured on 2026-12-01 the
 * provider's own roster advertised all five (`andromeda`, `orion`, `milkyway`,
 * `atlas`, `berkas`) while individual rows came and went between scrapes. The
 * menu therefore shows ONE "Server 2" row and this cloud picker chooses the
 * backend, exactly like Server 4 does for Daoban's fifteen mirrors — a backend
 * choice is a mirror/capacity choice, not a different capability row.
 *
 * `prefer` (not `server`) is what the row sends, so a backend with no source for
 * THIS title falls through the rest of the family in one round trip instead of
 * dead-ending the viewer on a banner.
 *
 * The selection is SESSION state on purpose: the repo freezes its localStorage
 * keys, so a sub-server pick must not invent a new one.
 */

/* `tag` is the row's short right-hand label in the picker (the same slot a
   Daoban mirror uses for its language), so it stays one or two words. */
export const ZXC_SUBSERVERS = Object.freeze([
  { server: "andromeda", name: "Andromeda", tag: "Up to 1080p" },
  { server: "orion", name: "Orion", tag: "Original audio" },
  { server: "milkyway", name: "Milky Way", tag: "Original audio" },
  { server: "atlas", name: "Atlas", tag: "Original audio" },
  { server: "berkas", name: "Berkas", tag: "Original audio" },
]);

/* The family's default. Andromeda is the backend the Server 2 row has always
   led with; "#1 in the seed", not a promise that it is available today. */
export const DEFAULT_ZXC_SERVER = "andromeda";

let selectedServer = DEFAULT_ZXC_SERVER;
const listeners = new Set();

export function getZxcServer() {
  return selectedServer;
}

export function zxcServerLabel(server) {
  const found = ZXC_SUBSERVERS.find((s) => s.server === server);
  return found ? found.name : server || "Auto";
}

export function setZxcServer(server) {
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

export function subscribeZxcServer(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function _resetZxcServersForTests() {
  selectedServer = DEFAULT_ZXC_SERVER;
  listeners.clear();
}
