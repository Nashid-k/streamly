import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTO_SOURCE, DEFAULT_SOURCE_KEY, PLAYER_SOURCES } from "../constants/sources";
import { streamResolve } from "../api/streamResolve";
import { _resetFastStartForTests } from "../api/fastStartEngine";

/* The no-pick player path must always open on Server 1. It used to race the
   remembered row / a later row beside Server 1, so a faster hit could visibly
   start playback on a later server (the user's "always starts with server1").
   WolfTV holds Server 1 since the 2027-01-02 roster reorder. */
describe("AUTO_SOURCE start order", () => {
  const args = { type: "movie", id: "27205", title: "Inception" };

  afterEach(() => {
    vi.restoreAllMocks();
    _resetFastStartForTests();
  });

  it("places WolfTV first as Server 1 and makes it the default start", () => {
    expect(DEFAULT_SOURCE_KEY).toBe("wolftv-1");
    expect(PLAYER_SOURCES.map((s) => [s.key, s.label])).toEqual([
      ["wolftv-1", "Server 1"],
      ["rivo-1", "Server 2"],
      ["koddo-1", "Server 3"],
    ]);
  });

  it("waits for Server 1 (WolfTV) instead of racing another row", async () => {
    let rivoCalls = 0;
    let koddoCalls = 0;
    vi.spyOn(streamResolve, "resolveWolfTV").mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      return {
        ok: true,
        server: "wolftv",
        source: { url: "https://server1.test/master.m3u8" },
        variants: [],
      };
    });
    vi.spyOn(streamResolve, "resolveRivo").mockImplementation(async () => {
      rivoCalls += 1;
      return { ok: true, server: "oracle", source: { url: "https://server2.test/master.m3u8" }, variants: [] };
    });
    vi.spyOn(streamResolve, "resolveKoddo").mockImplementation(async () => {
      koddoCalls += 1;
      return { ok: true, server: "koddo", source: { url: "https://server3.test/master.m3u8" }, variants: [] };
    });

    const result = await AUTO_SOURCE.resolve(args, {});

    expect(result.server).toBe("wolftv");
    expect(rivoCalls).toBe(0);
    expect(koddoCalls).toBe(0);
  });

  it("falls back to Server 2 RIVO only after Server 1 fails", async () => {
    const missing = Object.assign(new Error("no source"), { code: "no-source" });
    vi.spyOn(streamResolve, "resolveWolfTV").mockRejectedValue(missing);
    vi.spyOn(streamResolve, "resolveRivo").mockResolvedValue({
      ok: true,
      server: "oracle",
      source: { url: "https://server2.test/master.m3u8" },
      variants: [],
    });
    const koddo = vi.spyOn(streamResolve, "resolveKoddo").mockResolvedValue({
      ok: true,
      server: "koddo",
      source: { url: "https://server3.test/master.m3u8" },
      variants: [],
    });

    const result = await AUTO_SOURCE.resolve(args, {});

    expect(result.server).toBe("oracle");
    expect(koddo).not.toHaveBeenCalled();
  });

  it("falls through to Server 3 Koddo when Server 1 and Server 2 both fail", async () => {
    const missing = Object.assign(new Error("no source"), { code: "no-source" });
    vi.spyOn(streamResolve, "resolveWolfTV").mockRejectedValue(missing);
    vi.spyOn(streamResolve, "resolveRivo").mockRejectedValue(missing);
    vi.spyOn(streamResolve, "resolveKoddo").mockResolvedValue({
      ok: true,
      server: "koddo",
      source: { url: "https://server3.test/master.m3u8" },
      variants: [],
    });

    const result = await AUTO_SOURCE.resolve(args, {});

    expect(result.server).toBe("koddo");
  });

  it("a start-only (warm) resolve never falls through to a later row", async () => {
    // The details-page warm lives for minutes and is handed to the player as-is.
    // If it were allowed to fall through, a Server 1 hiccup there would make a
    // LATER play begin on Server 2 without asking Server 1 again.
    const missing = Object.assign(new Error("no source"), { code: "no-source" });
    vi.spyOn(streamResolve, "resolveWolfTV").mockRejectedValue(missing);
    const rivo = vi.spyOn(streamResolve, "resolveRivo").mockResolvedValue({
      ok: true,
      server: "oracle",
      source: { url: "https://server2.test/master.m3u8" },
      variants: [],
    });

    await expect(AUTO_SOURCE.resolve(args, { startOnly: true })).rejects.toBe(missing);
    expect(rivo).not.toHaveBeenCalled();
  });
});
