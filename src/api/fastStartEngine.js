/* ── Fast-start engine: the fastest row that ANSWERS starts playback ──────
   The player used to walk its server rows strictly one at a time: a row that
   was slow (or a title that row simply does not carry) had to FINISH before
   the next was even asked, so the viewer waited for the sum of the attempts.

   Measured live on 2026-12-01, cold, one process per call:

     title             Server 1 RIVO   Server 2 Andromeda   Server 3 Orion
     movie 27205            3086 ms            2875 ms          7597 ms
     tv 1399 S1E1           1741 ms            3197 ms          4685 ms
     tv 328722 S1E30  2026 ms no-source       1663 ms          6687 ms
     movie 1339713          1423 ms            1258 ms          2848 ms

   No row is fastest across the board — Server 1 wins the episode while
   Server 2 wins two of the films — so "always start at row N" cannot be the
   answer. What IS reliably true is that the walk pays for the loser.

   This engine hedges instead: it starts the preferred row immediately and, if
   that row has not SETTLED after `hedgeMs`, starts the next one alongside it.
   The first success wins and every other attempt is aborted, so a slow or
   missing row costs at most the hedge delay instead of its full timeout.

   It is deliberately small and provider-agnostic: it knows nothing about RIVO
   or ZXC, only that a row is `{ key, label, resolve }` and that `resolve`
   returns a payload or throws. A failure with `code: "no-source"` is a normal
   race outcome, not an abort. */

/* How long the preferred row gets on its own before the backstop joins.
   Deliberately ABOVE every healthy cold resolve measured (1.0-3.1 s) and well
   under the 7 s per-row timeout: running two resolves at once costs ~400 ms of
   contention even for the row that wins (measured 2026-12-01), so the hedge is
   a safety net for a HUNG primary, not the normal path. A primary that fails
   outright does not wait for it at all — the engine starts the next row the
   moment the failure lands. */
export const FAST_START_HEDGE_MS = 3200;

/* Per-title winner memory. Which row is fastest is a property of the TITLE, not
   of the app (Server 1 won the episode, Server 2 won two films), so the row
   that answered last time for this exact episode leads next time instead of the
   race being run from the same fixed order every session. Bounded: a Map that
   only ever holds the titles watched in this session. */
const WINNER_MEMORY_MAX = 200;
const winnerMemory = new Map();

function titleKey(args) {
  const { type, id, season, episode } = args || {};
  if (!type || !id) return "";
  return `${type}:${id}:${season ?? ""}:${episode ?? ""}`;
}

/* The row that served this title last, or "" when nothing is remembered. */
export function preferredSourceKey(args) {
  const key = titleKey(args);
  return key ? winnerMemory.get(key) || "" : "";
}

function rememberWinner(args, sourceKey) {
  const key = titleKey(args);
  if (!key || !sourceKey) return;
  winnerMemory.set(key, sourceKey);
  while (winnerMemory.size > WINNER_MEMORY_MAX) {
    winnerMemory.delete(winnerMemory.keys().next().value);
  }
}

export function _resetFastStartForTests() {
  winnerMemory.clear();
}

function abortError() {
  const error = new Error("Playback attempt aborted");
  error.name = "AbortError";
  return error;
}

/* Race the given rows. Resolves with `{ def, result, elapsedMs, started }`
   where `def` is the row that actually answered. Rejects with the FIRST
   failure recorded (so a real `no-source` keeps its code and message instead
   of being masked by a later timeout), or with an AbortError when the parent
   signal fires. */
export function raceSources(defs, args, options = {}) {
  const { signal, hedgeMs = FAST_START_HEDGE_MS, ...rest } = options;
  const rows = (Array.isArray(defs) ? defs : []).filter(
    (def) => def && typeof def.resolve === "function",
  );
  if (rows.length === 0) {
    const error = new Error("no servers available to resolve");
    error.code = "no-source";
    return Promise.reject(error);
  }

  return new Promise((resolve, reject) => {
    const controllers = new Set();
    let settled = false;
    let started = 0;
    let inFlight = 0;
    let firstError = null;
    let hedgeTimer = null;

    const detach = () => {
      if (hedgeTimer) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      if (signal && typeof signal.removeEventListener === "function") {
        signal.removeEventListener("abort", onParentAbort);
      }
    };

    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      detach();
      // Every loser is cancelled here, not just left to time out: the whole
      // point is that nobody pays for a row that did not win.
      for (const controller of controllers) controller.abort();
      controllers.clear();
      fn(value);
    };

    function onParentAbort() {
      finish(reject, abortError());
    }

    const launchNext = () => {
      if (settled || started >= rows.length) return;
      const def = rows[started];
      started += 1;
      const controller = new AbortController();
      controllers.add(controller);
      if (signal) {
        if (signal.aborted) {
          finish(reject, abortError());
          return;
        }
        // The parent only has to be observed once; finish() detaches it.
        signal.addEventListener?.("abort", onParentAbort, { once: true });
      }
      inFlight += 1;
      const startedAt = Date.now();
      // Called SYNCHRONOUSLY: a caller that inspects the mock immediately after
      // firing (the warm-resolve leg does) must see the request, not a
      // microtask that has not run yet.
      let attempt;
      try {
        attempt = def.resolve(args, { ...rest, signal: controller.signal });
      } catch (error) {
        attempt = Promise.reject(error);
      }
      Promise.resolve(attempt)
        .then(
          (result) => {
            inFlight -= 1;
            controllers.delete(controller);
            rememberWinner(args, def.key);
            finish(resolve, { def, result, elapsedMs: Date.now() - startedAt, started });
          },
          (error) => {
            inFlight -= 1;
            controllers.delete(controller);
            if (error?.name === "AbortError") return;
            if (!firstError) firstError = error;
            if (settled) return;
            if (inFlight === 0 && started >= rows.length) {
              finish(reject, firstError);
              return;
            }
            // A row that failed outright is not worth waiting the hedge out:
            // start the next one immediately.
            if (hedgeTimer) {
              clearTimeout(hedgeTimer);
              hedgeTimer = null;
            }
            launchNext();
            if (!settled && started < rows.length) {
              hedgeTimer = setTimeout(launchNext, hedgeMs);
            }
          },
        );
      if (started < rows.length) {
        hedgeTimer = setTimeout(launchNext, hedgeMs);
      }
    };

    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    launchNext();
  });
}

export default raceSources;
