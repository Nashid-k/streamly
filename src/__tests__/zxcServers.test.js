// Server 2 is ONE menu row over ZXC's FIVE backends (andromeda, orion,
// milkyway, atlas, berkas). These tests pin the family catalogue, the session
// pick, and the contract that the row resolves the PICKED backend as `prefer` —
// so a backend with no source for this title falls through the family instead of
// dead-ending (which is what a hidden, hardcoded Andromeda-only row did).
import { beforeEach, describe, expect, it, vi } from "vitest";

const { resolveZxcMock } = vi.hoisted(() => ({ resolveZxcMock: vi.fn() }));
vi.mock("../api/streamResolve", () => ({
  streamResolve: {
    resolveZxc: resolveZxcMock,
    resolveRivo: vi.fn(),
  },
}));

import { sourceByKey, sourceByServer } from "../constants/sources";
import {
  DEFAULT_ZXC_SERVER,
  ZXC_SUBSERVERS,
  _resetZxcServersForTests,
  getZxcServer,
  setZxcServer,
  zxcServerLabel,
} from "../constants/zxcServers";

beforeEach(() => {
  resolveZxcMock.mockReset();
  resolveZxcMock.mockResolvedValue({ source: {}, variants: [], audioTracks: [] });
  _resetZxcServersForTests();
});

describe("ZXC backends", () => {
  it("lists the provider's whole family, in its own order", () => {
    expect(ZXC_SUBSERVERS.map((s) => s.server)).toEqual([
      "andromeda",
      "orion",
      "milkyway",
      "atlas",
      "berkas",
    ]);
    expect(DEFAULT_ZXC_SERVER).toBe("andromeda");
    expect(getZxcServer()).toBe(DEFAULT_ZXC_SERVER);
    expect(zxcServerLabel("milkyway")).toBe("Milky Way");
  });

  it("resolves the picked backend as `prefer`, never as a strict pin", async () => {
    setZxcServer("berkas");
    expect(getZxcServer()).toBe("berkas");
    await sourceByKey("zxc-andromeda").resolve({ type: "movie", id: "550" }, {});
    expect(resolveZxcMock).toHaveBeenCalledWith(
      { type: "movie", id: "550", prefer: "berkas" },
      {},
    );
    // A strict `server` pin would dead-end instead of walking the family.
    expect(resolveZxcMock.mock.calls[0][0].server).toBeUndefined();
  });

  it("ignores an empty or repeated pick instead of clearing the family default", () => {
    setZxcServer("atlas");
    setZxcServer("");
    expect(getZxcServer()).toBe("atlas");
    setZxcServer("atlas");
    expect(getZxcServer()).toBe("atlas");
  });

  it("re-derives every family backend onto the Server 2 row", () => {
    for (const backend of ZXC_SUBSERVERS) {
      expect(sourceByServer(backend.server)?.key).toBe(
        backend.server === "orion" ? "zxc-orion" : "zxc-andromeda",
      );
    }
  });
});
