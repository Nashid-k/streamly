// Daoban is ONE menu row over FIFTEEN mirrors, and the two things that can
// silently break it are pinned here:
//
//   1. The request the handler builds (endpoint + Referer + the Safari UA that
//      the provider's WAF requires). Measured 2026-12-01: the API answers 403
//      without a Referer, and 403 to Chrome/curl user agents; the media proxy
//      needs neither.
//   2. The sub-server store the cloud picker reads — including the roster the
//      provider echoes back, which must replace the cold-start copy.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { lookup } = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup, default: { lookup } }));

const { default: handler } = await import("../../api/stream.js");
const {
  DAOBAN_SUBSERVERS,
  getDaobanServer,
  getDaobanServers,
  setDaobanServer,
  setDaobanServers,
  daobanServerLabel,
  subscribeDaobanServer,
  _resetDaobanServersForTests,
} = await import("../constants/daobanServers.js");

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
let streamsPayload = {};

beforeEach(() => {
  lookup.mockReset();
  lookup.mockResolvedValue([{ address: "93.184.216.34" }]);
  requests = [];
  _resetDaobanServersForTests();
  streamsPayload = {
    sources: [
      {
        serverId: "vl-primary",
        serverName: "Thames",
        quality: "720p",
        kind: "mp4",
        url: "https://api.daoban.lol/api/proxy/stream?c=low",
        subtitles: [{ label: "English", lang: "en", url: "https://api.daoban.lol/api/subtitles/proxy?c=s" }],
      },
      {
        serverId: "vl-primary",
        serverName: "Thames",
        quality: "1080p",
        kind: "mp4",
        url: "https://api.daoban.lol/api/proxy/stream?c=high",
        subtitles: [],
      },
    ],
    servers: [
      { id: "vl-primary", name: "Thames", language: "" },
      { id: "ss-ganga", name: "Ganga", language: "hi" },
    ],
    partial: true,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input, init) => {
      const url = String(typeof input === "string" ? input : input?.url || input);
      requests.push({ url, headers: (init && init.headers) || {} });
      if (url.includes("/api/streams")) return json(streamsPayload);
      return new Response("upstream unavailable", { status: 502 });
    }),
  );
});

afterEach(() => _resetDaobanServersForTests());

async function resolve(body) {
  const res = makeRes();
  await handler(
    { method: "POST", body: { action: "resolvedaoban", ...body }, headers: { "x-forwarded-for": "203.0.113.9" } },
    res,
  );
  // The handler's `json()` writes a serialized body.
  return typeof res.body === "string" ? JSON.parse(res.body) : res.body;
}

describe("resolvedaoban", () => {
  it("asks the provider's streams endpoint with the Referer its WAF requires", async () => {
    await resolve({ type: "tv", id: "328722", season: 1, episode: 30, server: "vl-primary" });
    const call = requests.find((r) => r.url.includes("/api/streams"));
    expect(call).toBeTruthy();
    const url = new URL(call.url);
    expect(url.searchParams.get("type")).toBe("tv");
    expect(url.searchParams.get("id")).toBe("328722");
    expect(url.searchParams.get("season")).toBe("1");
    expect(url.searchParams.get("episode")).toBe("30");
    expect(url.searchParams.get("server")).toBe("vl-primary");
    // 403 without this exact referer shape.
    expect(String(call.headers.referer)).toBe("https://daoban.lol/watch/tv/328722/1/30");
  });

  it("sends the Safari user agent and drops the Chrome client hints", async () => {
    await resolve({ type: "movie", id: "27205" });
    const call = requests.find((r) => r.url.includes("/api/streams"));
    expect(String(call.headers["user-agent"])).toContain("Safari");
    // Contradicting the UA with Chrome hints is a 403, so they must be absent.
    expect(call.headers["sec-ch-ua"]).toBeUndefined();
    expect(call.headers["sec-ch-ua-platform"]).toBeUndefined();
  });

  it("publishes the highest quality as the source and keeps the ladder", async () => {
    const out = await resolve({ type: "tv", id: "328722", season: 1, episode: 30 });
    expect(out.ok).toBe(true);
    expect(out.source.kind).toBe("mp4");
    expect(out.source.url).toContain("c=high");
    // One rung is published: each quality is a SEPARATE file here, so an
    // in-stream ladder switch would swap `video.src` mid-playback. The top
    // rendition is the source; the picker's job is the mirror, not the rung.
    expect(out.variants.map((v) => v.quality)).toEqual(["1080p"]);
    expect(out.servers).toHaveLength(2);
    expect(out.partial).toBe(true);
  });

  it("reports a mirror that has no source without pretending the title is gone", async () => {
    streamsPayload = { sources: [], servers: [{ id: "ss-ganga", name: "Ganga", language: "hi" }] };
    const out = await resolve({ type: "tv", id: "328722", season: 1, episode: 30, server: "ss-ganga" });
    expect(out.ok).toBe(false);
    expect(out.code).toBe("no-source");
    // The roster still travels, so the picker can offer another mirror.
    expect(out.servers).toHaveLength(1);
    expect(out.server).toBe("ss-ganga");
  });
});

describe("daoban sub-server store", () => {
  it("ships all fifteen mirrors", () => {
    expect(DAOBAN_SUBSERVERS).toHaveLength(15);
    expect(getDaobanServers()).toHaveLength(15);
  });

  it("adopts the roster the provider echoes back", () => {
    setDaobanServers([{ id: "x", name: "X", language: "en" }]);
    expect(getDaobanServers()).toEqual([{ id: "x", name: "X", language: "en" }]);
  });

  it("notifies subscribers on a selection change and names the mirror", () => {
    const seen = [];
    const off = subscribeDaobanServer((id) => seen.push(id));
    setDaobanServer("ss-ganga");
    expect(getDaobanServer()).toBe("ss-ganga");
    expect(daobanServerLabel("ss-ganga")).toBe("Ganga");
    expect(daobanServerLabel("")).toBe("Auto");
    expect(seen).toEqual(["ss-ganga"]);
    off();
    setDaobanServer("");
    expect(seen).toEqual(["ss-ganga"]);
  });

  it("resets a selected mirror when a refreshed roster removes it", () => {
    const seen = [];
    const off = subscribeDaobanServer((id) => seen.push(id));
    setDaobanServer("ss-ganga");
    setDaobanServers([{ id: "new-mirror", name: "New mirror", language: "en" }]);
    expect(getDaobanServer()).toBe("");
    expect(seen).toEqual(["ss-ganga", ""]);
    off();
  });

  it("ignores selections that are not in the current provider roster", () => {
    setDaobanServer("not-in-roster");
    expect(getDaobanServer()).toBe("");
    setDaobanServers([{ id: "new-mirror", name: "New mirror", language: "en" }]);
    setDaobanServer("ss-ganga");
    expect(getDaobanServer()).toBe("");
    setDaobanServer("new-mirror");
    expect(getDaobanServer()).toBe("new-mirror");
  });

  it("drops duplicate mirror ids while preserving provider order", () => {
    setDaobanServers([
      { id: "mirror-a", name: "A" },
      { id: "mirror-a", name: "Duplicate A" },
      { id: "mirror-b", name: "B" },
    ]);
    expect(getDaobanServers()).toEqual([
      { id: "mirror-a", name: "A", language: "" },
      { id: "mirror-b", name: "B", language: "" },
    ]);
  });
});
