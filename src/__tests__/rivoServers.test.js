// Server 1 is ONE menu row over RIVO's FOUR backends (Oracle, Phoenix, Kraken,
// Titan). These tests pin the family catalogue, the session pick, and the
// contract that the row resolves the PICKED backend as `server` — so the named
// backend is tried first and the provider's own live roster follows.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { resolveRivoMock } = vi.hoisted(() => ({ resolveRivoMock: vi.fn() }));
vi.mock("../api/streamResolve", () => ({
  streamResolve: {
    resolveRivo: resolveRivoMock,
    resolveZxc: vi.fn(),
  },
}));

import { sourceByKey, sourceByServer } from "../constants/sources";
import {
  DEFAULT_RIVO_SERVER,
  RIVO_SUBSERVERS,
  _resetRivoServersForTests,
  getRivoServer,
  setRivoServer,
  rivoServerLabel,
} from "../constants/rivoServers";

beforeEach(() => {
  resolveRivoMock.mockReset();
  resolveRivoMock.mockResolvedValue({ source: {}, variants: [], audioTracks: [] });
  _resetRivoServersForTests();
});

describe("RIVO backends", () => {
  it("lists the provider's whole family, in its own order", () => {
    expect(RIVO_SUBSERVERS.map((s) => s.server)).toEqual(["1", "2", "3", "4"]);
    expect(DEFAULT_RIVO_SERVER).toBe("1");
    expect(getRivoServer()).toBe(DEFAULT_RIVO_SERVER);
    expect(rivoServerLabel("2")).toBe("Phoenix");
  });

  it("resolves the picked backend as `server`", async () => {
    setRivoServer("3");
    expect(getRivoServer()).toBe("3");
    await sourceByKey("rivo-1").resolve({ type: "movie", id: "550" }, {});
    expect(resolveRivoMock).toHaveBeenCalledWith(
      { type: "movie", id: "550", server: "3" },
      {},
    );
  });

  it("ignores an empty or repeated pick instead of clearing the family default", () => {
    setRivoServer("2");
    setRivoServer("");
    expect(getRivoServer()).toBe("2");
    setRivoServer("2");
    expect(getRivoServer()).toBe("2");
  });

  it("re-derives every family backend onto the Server 1 row", () => {
    for (const backend of RIVO_SUBSERVERS) {
      expect(sourceByServer(backend.server)?.key).toBe("rivo-1");
    }
  });
});
