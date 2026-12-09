import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTO_SOURCE } from "../constants/sources";
import { streamResolve } from "../api/streamResolve";
import { _resetFastStartForTests } from "../api/fastStartEngine";

/* The no-pick player path must always open on Server 1. It used to race the
   remembered row / Server 2 beside it, so a faster film hit could visibly start
   playback on a later server (the user's "always starts with server1"). */
describe("AUTO_SOURCE start order", () => {
  const args = { type: "movie", id: "27205", title: "Inception" };

  afterEach(() => {
    vi.restoreAllMocks();
    _resetFastStartForTests();
  });

  it("waits for Server 1 instead of racing another row", async () => {
    let zxcCalls = 0;
    vi.spyOn(streamResolve, "resolveRivo").mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      return { ok: true, server: "oracle", source: { url: "https://server1.test/master.m3u8" }, variants: [] };
    });
    vi.spyOn(streamResolve, "resolveZxc").mockImplementation(async () => {
      zxcCalls += 1;
      return { ok: true, server: "andromeda", source: { url: "https://server2.test/master.m3u8" }, variants: [] };
    });

    const result = await AUTO_SOURCE.resolve(args, {});

    expect(result.server).toBe("oracle");
    expect(zxcCalls).toBe(0);
  });

  it("falls back to the next row only after Server 1 fails", async () => {
    const missing = Object.assign(new Error("no source"), { code: "no-source" });
    vi.spyOn(streamResolve, "resolveRivo").mockRejectedValue(missing);
    vi.spyOn(streamResolve, "resolveZxc").mockResolvedValue({
      ok: true,
      server: "andromeda",
      source: { url: "https://server2.test/master.m3u8" },
      variants: [],
    });

    const result = await AUTO_SOURCE.resolve(args, {});

    expect(result.server).toBe("andromeda");
  });

  it("a start-only (warm) resolve never falls through to a later row", async () => {
    // The details-page warm lives for minutes and is handed to the player as-is.
    // If it were allowed to fall through, a Server 1 hiccup there would make a
    // LATER play begin on Server 2 without asking Server 1 again.
    const missing = Object.assign(new Error("no source"), { code: "no-source" });
    vi.spyOn(streamResolve, "resolveRivo").mockRejectedValue(missing);
    const zxc = vi.spyOn(streamResolve, "resolveZxc").mockResolvedValue({
      ok: true,
      server: "andromeda",
      source: { url: "https://server2.test/master.m3u8" },
      variants: [],
    });

    await expect(AUTO_SOURCE.resolve(args, { startOnly: true })).rejects.toBe(missing);
    expect(zxc).not.toHaveBeenCalled();
  });
});
