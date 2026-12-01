// The fast-start engine is what stops the player paying for every server it
// rejects. These tests pin the three properties that make it worth having:
// the preferred row leads, a slow row is hedged (not awaited), and the first
// SUCCESS wins with the losers cancelled.
import { afterEach, describe, it, expect } from "vitest";
import {
  raceSources,
  FAST_START_HEDGE_MS,
  preferredSourceKey,
  _resetFastStartForTests,
} from "../api/fastStartEngine";

const row = (key, resolve) => ({ key, label: key, server: key, resolve });
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

afterEach(() => _resetFastStartForTests());

describe("raceSources", () => {
  it("leads with the preferred row and settles on it when it is fast", async () => {
    const order = [];
    const fast = row("first", async () => {
      order.push("first");
      return { ok: 1 };
    });
    const slow = row("second", async () => {
      order.push("second");
      await delay(500);
      return { ok: 2 };
    });
    const out = await raceSources([fast, slow], {}, { hedgeMs: 1000 });
    expect(out.def.key).toBe("first");
    expect(out.result).toEqual({ ok: 1 });
    expect(out.started).toBe(1);
    expect(order).toEqual(["first"]);
  });

  it("starts the backstop only after the hedge, and the first success wins", async () => {
    const starts = [];
    const slow = row("slow", async () => {
      starts.push("slow");
      await delay(400);
      return { from: "slow" };
    });
    const quick = row("quick", async () => {
      starts.push("quick");
      return { from: "quick" };
    });
    const out = await raceSources([slow, quick], {}, { hedgeMs: 50 });
    expect(starts).toEqual(["slow", "quick"]);
    expect(out.def.key).toBe("quick");
    expect(out.result).toEqual({ from: "quick" });
  });

  it("cancels the loser instead of letting it finish", async () => {
    let loserSignal = null;
    const loser = row("loser", (args, { signal }) => {
      loserSignal = signal;
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    });
    const winner = row("winner", async () => ({ from: "winner" }));
    const out = await raceSources([loser, winner], {}, { hedgeMs: 20 });
    expect(out.def.key).toBe("winner");
    expect(loserSignal.aborted).toBe(true);
  });

  it("moves on immediately when a row fails, without waiting the hedge out", async () => {
    const startedAt = Date.now();
    const dead = row("dead", async () => {
      const error = new Error("no source");
      error.code = "no-source";
      throw error;
    });
    const alive = row("alive", async () => ({ from: "alive" }));
    const out = await raceSources([dead, alive], {}, { hedgeMs: 5000 });
    expect(out.def.key).toBe("alive");
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });

  it("rejects with the FIRST failure when every row fails", async () => {
    const first = new Error("title absent");
    first.code = "no-source";
    await expect(
      raceSources(
        [
          row("a", async () => { throw first; }),
          row("b", async () => { throw new Error("timeout"); }),
        ],
        {},
        { hedgeMs: 10 },
      ),
    ).rejects.toThrow("title absent");
  });

  it("propagates a parent abort as an AbortError", async () => {
    const controller = new AbortController();
    const hang = row("hang", () => new Promise(() => {}));
    const pending = raceSources([hang], {}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("rejects instead of hanging when there is nothing to race", async () => {
    await expect(raceSources([], {}, {})).rejects.toMatchObject({ code: "no-source" });
  });

  it("remembers which row won, per title, so the next play leads with it", async () => {
    const args = { type: "tv", id: "328722", season: 1, episode: 30 };
    // Server 2 is the only row that has this episode: it must be remembered.
    const slowMiss = row("rivo-1", async () => {
      const error = new Error("no source");
      error.code = "no-source";
      throw error;
    });
    const hit = row("zxc-andromeda", async () => ({ from: "andromeda" }));
    await raceSources([slowMiss, hit], args, { hedgeMs: 10 });
    expect(preferredSourceKey(args)).toBe("zxc-andromeda");
    // A different episode is a different answer, not a shared assumption.
    expect(preferredSourceKey({ ...args, episode: 29 })).toBe("");
    expect(preferredSourceKey({ type: "movie", id: "27205" })).toBe("");
  });

  it("hedges above the measured healthy resolves, well under the per-row timeout", () => {
    // Healthy cold resolves measured 1.0-3.1 s on 2026-12-01 and the player
    // bounds a row at 7 s: below the former the hedge would fire on healthy
    // starts (and cost ~400 ms of contention), above the latter it could never
    // rescue a hung row.
    expect(FAST_START_HEDGE_MS).toBeGreaterThan(3100);
    expect(FAST_START_HEDGE_MS).toBeLessThan(7000);
  });
});
