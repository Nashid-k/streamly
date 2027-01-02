import { afterEach, describe, expect, it, vi } from "vitest";
import { streamResolve } from "../api/streamResolve";
import {
  _resetWarmResolveForTests,
  takeWarmResolve,
  warmResolve,
} from "../api/warmResolve";
import { _resetFastStartForTests } from "../api/fastStartEngine";

/* The details-page prefetch must warm ONLY the row playback is guaranteed to
   open on (Server 1 = WolfTV since the 2027-01-02 reorder). A warm token that
   snapshotted a fallback row would start a later play on Server 2/3 without
   the player ever retrying Server 1, which is the reported "starts from
   different servers" behaviour. */
describe("warmResolve start row", () => {
  const args = { type: "movie", id: "27205", title: "Inception" };

  afterEach(() => {
    vi.restoreAllMocks();
    _resetWarmResolveForTests();
    _resetFastStartForTests();
  });

  it("mints Server 1 only and clears itself when Server 1 fails", async () => {
    const missing = Object.assign(new Error("no source"), { code: "no-source" });
    vi.spyOn(streamResolve, "resolveWolfTV").mockRejectedValue(missing);
    const rivo = vi.spyOn(streamResolve, "resolveRivo").mockResolvedValue({
      server: "oracle",
      source: { url: "https://server2.test/master.m3u8" },
      variants: [],
    });
    const koddo = vi.spyOn(streamResolve, "resolveKoddo").mockResolvedValue({
      server: "koddo",
      source: { url: "https://server3.test/master.m3u8" },
      variants: [],
    });

    await expect(warmResolve(args)).rejects.toBe(missing);
    expect(rivo).not.toHaveBeenCalled();
    expect(koddo).not.toHaveBeenCalled();
    // A failed warm is not a handover: the player resolves Server 1 itself.
    expect(takeWarmResolve(args)).toBeNull();
  });

  it("hands Server 1's payload to the no-pick player", async () => {
    vi.spyOn(streamResolve, "resolveWolfTV").mockResolvedValue({
      server: "wolftv",
      source: { url: "https://server1.test/master.m3u8" },
      variants: [],
    });

    warmResolve(args);

    const pending = takeWarmResolve(args);
    expect(pending).not.toBeNull();
    await expect(pending).resolves.toMatchObject({ server: "wolftv" });
  });
});
