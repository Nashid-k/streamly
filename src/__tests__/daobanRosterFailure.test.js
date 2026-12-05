import { afterEach, describe, expect, it, vi } from "vitest";
import { streamResolve } from "../api/streamResolve";
import {
  getDaobanServers,
  _resetDaobanServersForTests,
} from "../constants/daobanServers";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  _resetDaobanServersForTests();
});

describe("Daoban roster refresh on unsuccessful resolves", () => {
  it("adopts the live mirror roster returned with a no-source response", async () => {
    const servers = [
      { id: "mirror-new", name: "New mirror", language: "en" },
      { id: "mirror-backup", name: "Backup", language: "hi" },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: false,
            error: "The selected mirror has no source for this title.",
            code: "no-source",
            servers,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    await expect(
      streamResolve.resolveDaoban({ type: "movie", id: "27205", server: "old-mirror" }),
    ).rejects.toMatchObject({ code: "no-source" });

    expect(getDaobanServers()).toEqual(servers);
  });
});
