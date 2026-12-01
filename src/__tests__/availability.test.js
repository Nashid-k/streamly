// The cloud picker's data: which rows and which of Server 4's fifteen mirrors
// actually carry THIS episode.
//
// Measured on tv 328722 S1E30 (2026-12-01): only one mirror (`vl-primary`) had
// the episode even though all fifteen are one provider — so "Server 4 exists" is
// not the same question as "Server 4 can play this", and the picker has to answer
// the second one. These tests pin the probe's shape, its per-mirror verdicts, and
// the cache that stops a reopened menu from re-probing fifteen mirrors.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { lookup } = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup, default: { lookup } }));

const { default: handler, clearAvailabilityCache, zxcContractSeed } = await import(
  "../../api/stream.js"
);

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });

function makeRes() {
  const res = {
    statusCode: null,
    body: null,
    status(c) { res.statusCode = c; return res; },
    setHeader() { return res; },
    json(p) { res.body = p; return res; },
    send(p) { res.body = p; return res; },
    end() { return res; },
  };
  return res;
}

let requests = [];
let mirrorsWithSource = new Set(["vl-primary"]);

beforeEach(() => {
  lookup.mockReset();
  lookup.mockResolvedValue([{ address: "93.184.216.34" }]);
  requests = [];
  mirrorsWithSource = new Set(["vl-primary"]);
  clearAvailabilityCache();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input) => {
      const url = String(typeof input === "string" ? input : input?.url || input);
      requests.push(url);
      if (url.includes("daoban.lol/api/streams")) {
        const server = new URL(url).searchParams.get("server") || "";
        return json({
          sources: mirrorsWithSource.has(server)
            ? [{ url: `https://api.daoban.lol/api/proxy/stream?c=${server}`, quality: "1080p" }]
            : [],
        });
      }
      // RIVO and vidstuck are unreachable here: the probe must degrade to
      // "unknown" rather than claiming the rows are unavailable.
      return new Response("upstream unavailable", { status: 502 });
    }),
  );
});

afterEach(() => {
  clearAvailabilityCache();
  vi.unstubAllGlobals();
});

async function probe(body, ip = "203.0.113.9") {
  const res = makeRes();
  await handler(
    { method: "POST", body: { action: "availability", ...body }, headers: { "x-forwarded-for": ip } },
    res,
  );
  return typeof res.body === "string" ? JSON.parse(res.body) : res.body;
}

describe("availability", () => {
  it("probes every Daoban mirror and reports per-mirror verdicts", async () => {
    const out = await probe({ type: "tv", id: "328722", season: 1, episode: 30 });
    expect(out.ok).toBe(true);
    expect(out.mirrors).toHaveLength(15);
    expect(out.mirrors.filter((m) => m.available).map((m) => m.id)).toEqual(["vl-primary"]);
    // Every mirror was asked, with the episode AND the mirror id.
    const asked = requests.filter((u) => u.includes("daoban.lol/api/streams"));
    expect(asked).toHaveLength(15);
    const one = new URL(asked[0]);
    expect(one.searchParams.get("season")).toBe("1");
    expect(one.searchParams.get("episode")).toBe("30");
    expect(one.searchParams.get("fast")).toBe("1");
    expect(new Set(asked.map((u) => new URL(u).searchParams.get("server"))).size).toBe(15);
  });

  it("leaves a provider that never answered as unknown, not unavailable", async () => {
    const out = await probe({ type: "tv", id: "328722", season: 1, episode: 30 });
    // RIVO never returned a body; the picker must not print "Not available".
    expect(out.rivo).toBeNull();
    // vidstuck metadata failed, so there is no verdict for the ZXC rows.
    expect(out.zxc).toEqual({});
  });

  it("serves a repeated probe for the same episode from cache", async () => {
    await probe({ type: "movie", id: "27205" }, "203.0.113.10");
    const afterFirst = requests.length;
    const out = await probe({ type: "movie", id: "27205" }, "203.0.113.11");
    expect(requests.length).toBe(afterFirst);
    expect(out.mirrors).toHaveLength(15);
  });

  it("reports EVERY ZXC backend, not just the row's own server", async () => {
    // Server 2 is one row over the provider's five backends, so the probe has to
    // speak for all five — the picker's whole point is showing which of them
    // carries this episode. `berkas` is the one with a source here.
    const seed = zxcContractSeed();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input) => {
        const url = String(typeof input === "string" ? input : input?.url || input);
        requests.push(url);
        if (url.includes("daoban.lol/api/streams")) return json({ sources: [] });
        if (url.includes(seed.mintPath)) return json({ token: "tok", ts: "1700000000" });
        if (url.includes(seed.detailsPath)) {
          return json({ title: "Stub", release_date: "2024-01-01", imdb_id: "tt1" });
        }
        if (url.includes("/backend/servers/")) {
          const backend = url.split("/backend/servers/")[1].split("?")[0];
          return json({
            success: true,
            links:
              backend === "berkas"
                ? [{ link: Buffer.from("https://cdn.example/b.m3u8").toString("base64"), type: "hls", resolution: 1080 }]
                : [],
          });
        }
        return new Response("upstream unavailable", { status: 502 });
      }),
    );

    const out = await probe({ type: "tv", id: "328722", season: 1, episode: 30 });
    expect(Object.keys(out.zxc).sort()).toEqual([
      "andromeda",
      "atlas",
      "berkas",
      "milkyway",
      "orion",
    ]);
    expect(out.zxc.berkas).toBe(true);
    expect(out.zxc.andromeda).toBe(false);
    // Every backend was asked for THIS episode, not for the title alone.
    const asked = requests.filter((u) => u.includes("/backend/servers/"));
    expect(asked).toHaveLength(5);
    // The episode identity is on every sources call, under the contract's own
    // obfuscated param name (a bare title lookup reports everyone as empty).
    const one = new URL(asked[0]);
    expect(one.searchParams.get(seed.params.episode)).toBe("30");
    expect(one.searchParams.get(seed.params.season)).toBe("1");
  });

  it("rejects a body without a numeric TMDB id", async () => {
    const res = makeRes();
    await handler(
      {
        method: "POST",
        body: { action: "availability", type: "tv", id: "not-a-number" },
        headers: { "x-forwarded-for": "203.0.113.12" },
      },
      res,
    );
    const out = typeof res.body === "string" ? JSON.parse(res.body) : res.body;
    expect(out.ok).toBe(false);
    expect(out.code).toBe("bad-id");
  });
});
