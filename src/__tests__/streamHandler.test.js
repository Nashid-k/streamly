// End-to-end guard for the reported production failure:
//
//   POST /api/stream -> 500 (Internal Server Error)
//   [Streamly][download] <provider> has no downloadable stream
//
// The 500 was not a provider failure: api/stream.js imported `resolveUrl`
// from src/utils/hlsPlaylist.js (then named downloadQuality.js), which never
// exported it, so the ESM module
// failed to LINK and every action threw before the handler ever ran. The client
// then reported the 500 as "no downloadable stream", which is why the real cause
// was invisible from the app's own logs.
//
// These tests drive the actual handler with a stub req/res, so a future link or
// dispatch regression shows up here instead of on someone's title page.
import { describe, it, expect, beforeEach, vi } from "vitest";
import crypto from "node:crypto";

// Hermetic DNS: the handler's SSRF pass resolves hostnames, so without this the
// issued-host fence tests would depend on real resolution (and on a particular
// public *.workers.dev subdomain actually existing). Every name resolves public;
// the fence, not DNS, is what the tests exercise. The contract seed is read from
// the module so a provider rename can never strand this suite.
const { lookup } = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup, default: { lookup } }));

const { default: handler, clearAvailabilityCache } = await import("../../api/stream.js");

function makeRes() {
  const res = {
    statusCode: null,
    headers: {},
    body: null,
    ended: false,
    status(code) {
      res.statusCode = code;
      return res;
    },
    setHeader(key, value) {
      res.headers[key.toLowerCase()] = value;
      return res;
    },
    json(payload) {
      res.body = payload;
      res.ended = true;
      return res;
    },
    send(payload) {
      res.body = payload;
      res.ended = true;
      return res;
    },
    end() {
      res.ended = true;
      return res;
    },
  };
  return res;
}

async function call(body, { method = "POST" } = {}) {
  const req = { method, body, headers: { "x-forwarded-for": "203.0.113.9" } };
  const res = makeRes();
  await handler(req, res);
  return res;
}

beforeEach(() => {
  vi.restoreAllMocks();
  lookup.mockReset();
  lookup.mockResolvedValue([{ address: "93.184.216.34" }]);
  clearAvailabilityCache();
  // Hermetic: no test may reach a real provider. A refused upstream is itself a
  // legitimate structured failure, so the assertions below still hold.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("upstream unreachable", { status: 502 })),
  );
});

describe("POST /api/stream", () => {
  it("answers a preflight without touching the network", async () => {
    const res = await call(null, { method: "OPTIONS" });
    expect(res.statusCode).toBe(204);
    expect(res.headers["access-control-allow-methods"]).toContain("POST");
  });

  it("rejects a non-POST with 405 instead of throwing", async () => {
    // The deployed function answered even a GET with 500, because the module
    // never loaded. A loaded module answers 405 here.
    const res = await call(null, { method: "GET" });
    expect(res.statusCode).toBe(405);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "method" });
  });

  it("rejects an unknown action with a 400 JSON envelope, not a 500", async () => {
    const res = await call({ action: "nope" });
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "bad-action" });
  });

  /* Retired actions have no handler left, so the dispatch falls through to the
     400 default. A stale client (or a cached bundle in a service worker) must
     get a clean 400 envelope naming the problem — never a 500, and never a
     silent empty success the player would show as a playable-but-black server.
     Every resolver that has been cut, and why:
       · `resolvevidcore` (Server 5, VidRack) — every ladder row was AES-128
         behind an api.dlproxy.com key host that 403s us, fatal to hls.js
         (2026-10-04);
       · `resolvevidsrc` / `resolvenhd` — providers deleted with iframe playback
         (2026-10-03);
       · `resolve` — the old embed-download resolver; its hosts (CineSrc,
         VidCore, 2embed, peachify, vidup) were all retired with it;
       · `manifest` — redundant now that hls.js parses playlists itself. */
  it.each([
    "resolve",
    "resolvevidcore",
    "resolvevidsrc",
    "resolvenhd",
    "resolvezxc",
    "zxcintro",
    "resolvedaoban",
    "capabilities",
    "manifest",
  ])(
    "answers the retired action %s with a clean 400",
    async (action) => {
      const res = await call({ action, type: "movie", id: "27205" });
      expect(res.statusCode).toBe(400);
      expect(res.statusCode).not.toBe(500);
      expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "bad-action" });
    },
  );

  it("tolerates a malformed JSON body instead of crashing", async () => {
    const res = await call("{not json");
    expect(res.statusCode).toBe(400);
    expect(res.statusCode).not.toBe(500);
  });

  it.each(["availability", "playlist", "segment"])(
    "%s without a URL returns a structured refusal, never a 500",
    async (action) => {
      // No upstream host supplied, so the handler must bail out through its own
      // error path. What matters is the shape: a JSON envelope with ok:false,
      // not an unhandled throw (which Vercel renders as a bodiless 500).
      const res = await call({ action });
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
      expect(res.statusCode).toBeLessThan(600);
      const payload = JSON.parse(res.body);
      expect(payload.ok).toBe(false);
      expect(typeof payload.error).toBe("string");
    },
  );

});

describe("POST /api/stream — issued-host relay fence", () => {
  // The fence runs AFTER SSRF/public-destination validation but BEFORE any
  // network I/O, so these hosts are chosen to resolve publicly (example.org is
  // IANA's reserved-documentation domain) yet never be issued by a resolver.
  // A fresh instance admits nothing but the two trusted origins, so the
  // unissued-host cases must 403 without a single fetch.
  it("refuses a playlist on an unissued host with 403 before any network I/O", async () => {
    const fetchMock = vi.fn(async () => new Response("nope", { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await call({ action: "playlist", playlistUrl: "https://example.org/play.m3u8" });
    expect(res.statusCode).toBe(403);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "host-not-issued" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a segment on an unissued host with 403 before any network I/O", async () => {
    const fetchMock = vi.fn(async () => new Response("nope", { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await call({
      action: "segment",
      url: "https://example.org/seg.ts",
      range: { start: 0, max: 1048576 },
    });
    expect(res.statusCode).toBe(403);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "host-not-issued" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("admits the trusted provider origin without a prior issuance", async () => {
    // b-cdn.net is a trusted CDN root whose subdomains rotate per title, so it
    // is always allowed — a fresh instance must be able to play immediately.
    const fetchMock = vi.fn(async () => new Response("nope", { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await call({ action: "playlist", playlistUrl: "https://b-cdn.net/provider/master.m3u8" });
    expect(res.statusCode).not.toBe(403);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("media relay requests look like subresource fetches, not document navigations", async () => {
    // VidBolt's CDN answers 404 to a document-navigation fingerprint
    // (sec-fetch-dest: document), so the playlist/segment relay must send
    // subresource metadata instead. Regression for the WolfTV master/audio
    // playlists and segments that could never load through /api/stream.
    const fetchMock = vi.fn(async () => new Response("#EXTM3U", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const playlist = await call({ action: "playlist", playlistUrl: "https://b-cdn.net/provider/master.m3u8" });
    expect(playlist.statusCode).toBe(200);
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers["sec-fetch-dest"]).toBe("empty");
    expect(init.headers["sec-fetch-mode"]).toBe("cors");
    expect(init.headers["sec-fetch-site"]).toBe("cross-site");
    expect(init.headers["sec-fetch-user"]).toBeUndefined();
    expect(init.headers["sec-ch-ua"]).toBeUndefined();
    expect(init.headers["sec-fetch-dest"]).not.toBe("document");
    const seg = await call({
      action: "segment",
      url: "https://b-cdn.net/seg.ts",
      range: { start: 0, max: 1024 },
    });
    expect(seg.statusCode).toBe(200);
    const segInit = fetchMock.mock.calls[fetchMock.mock.calls.length - 1][1];
    expect(segInit.headers["sec-fetch-dest"]).toBe("empty");
    expect(segInit.headers.range).toBe("bytes=0-1023");
  });

  it("self-bootstraps a host that a served playlist body references", async () => {
    // Provider CDN rotation can hand a playlist body a host this instance never
    // touched (issueHostsInText admits every URL a relayed body references), so
    // the very next segment on that host passes the fence it would have failed
    // a request earlier.
    const fetchMock = vi.fn((url) =>
      String(url).includes("b-cdn.net")
        ? Promise.resolve(
            new Response("#EXTM3U\n#EXTINF:10,\nhttps://example.com/seg1.ts\n", { status: 200 }),
          )
        : Promise.resolve(new Response("nope", { status: 502 })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const playlist = await call({ action: "playlist", playlistUrl: "https://b-cdn.net/provider/master.m3u8" });
    expect(playlist.statusCode).toBe(200);
    const seg = await call({
      action: "segment",
      url: "https://example.com/seg1.ts",
      range: { start: 0, max: 1048576 },
    });
    // The fence passed (no 403) and the segment URL actually reached the network.
    expect(seg.statusCode).not.toBe(403);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("example.com"))).toBe(true);
  });

  it("does not let one *.workers.dev host admit a sibling tenant", async () => {
    // The served body references ONE Cloudflare worker. The registrable-domain
    // grouping must not fold every *.workers.dev host onto one shared root, or
    // planting a single URL would open the relay to every other tenant.
    const fetchMock = vi.fn((url) =>
      String(url).includes("b-cdn.net")
        ? Promise.resolve(
            new Response("#EXTM3U\n#EXTINF:10,\nhttps://alpha.workers.dev/seg1.ts\n", { status: 200 }),
          )
        : Promise.resolve(new Response("nope", { status: 502 })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const playlist = await call({ action: "playlist", playlistUrl: "https://b-cdn.net/provider/master.m3u8" });
    expect(playlist.statusCode).toBe(200);

    const own = await call({
      action: "segment",
      url: "https://alpha.workers.dev/seg1.ts",
      range: { start: 0, max: 1048576 },
    });
    expect(own.statusCode).not.toBe(403);

    const sibling = await call({
      action: "segment",
      url: "https://beta.workers.dev/seg2.ts",
      range: { start: 0, max: 1048576 },
    });
    expect(sibling.statusCode).toBe(403);
    expect(JSON.parse(sibling.body)).toMatchObject({ ok: false, code: "host-not-issued" });
  });
});

/* RIVO is a separate upstream contract (rivo.st / f.rivo.st), so it gets its
   own action and its own guard: the payload must be RE-SHAPED, not copied.
   Every RIVO source is a master playlist and Server 1 lists one master per
   language — those become the entry source, the Quality ladder and the Audio
   menu's sibling dubs respectively. */
describe("resolveRivo", () => {
  const MASTER = [
    "#EXTM3U",
    "#EXT-X-STREAM-INF:BANDWIDTH=1875000,RESOLUTION=1920x1080",
    "https://cdn.example/en/1080/index.m3u8",
    "#EXT-X-STREAM-INF:BANDWIDTH=1000000,RESOLUTION=1280x720",
    "https://cdn.example/en/720/index.m3u8",
  ].join("\n");

  const payload = {
    provider: "rivo",
    server: "Server 1",
    sources: [
      { url: "https://cdn.example/en/master.m3u8", kind: "hls", quality: "1080p (English)" },
      { url: "https://cdn.example/fr/master.m3u8", kind: "hls", quality: "1080p (French)" },
      { url: "https://cdn.example/ta/master.m3u8", kind: "hls", quality: "1080p (Tamil)" },
      { url: "https://cdn.example/fr2/master.m3u8", kind: "hls", quality: "1080p (French)" },
    ],
    subtitles: [],
  };

  const stubRivo = () => {
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://f.rivo.st/api/source/")) {
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (target === payload.sources[0].url) {
        return new Response(MASTER, {
          status: 200,
          headers: { "content-type": "application/vnd.apple.mpegurl" },
        });
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("re-shapes per-language masters into source + ladder + audioTracks", async () => {
    stubRivo();
    const res = await call({ action: "resolveRivo", type: "movie", id: "1339713", server: "1" });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.server).toBe("Server 1");
    // The entry master is loaded as-is so hls.js keeps its own ABR + audio groups.
    expect(body.source).toMatchObject({
      url: payload.sources[0].url,
      kind: "hls",
      multiLevelMaster: true,
      refUrl: "https://f.rivo.st/",
    });
    // Quality menu = the master's REAL ladder, not the language rows.
    expect(body.variants.map((v) => v.height)).toEqual([1080, 720]);
    // Audio menu = the other language masters, de-duped on label.
    expect(body.audioTracks).toEqual([
      { label: "French", uri: payload.sources[1].url },
      { label: "Tamil", uri: payload.sources[2].url },
    ]);
  });

  it("carries season/episode into the TV request", async () => {
    const fetchMock = stubRivo();
    await call({ action: "resolveRivo", type: "tv", id: "1399", season: "1", episode: "1", server: "1" });
    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls[0]).toContain("https://f.rivo.st/api/source/tv/1399?");
    expect(calledUrls[0]).toContain("s=1");
    expect(calledUrls[0]).toContain("e=1");
    expect(calledUrls[0]).toContain("server=1");
  });

  it("keeps the source playable with one Auto rung when the master cannot be fetched", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const target = String(url);
        if (target.startsWith("https://f.rivo.st/api/source/")) {
          return new Response(JSON.stringify(payload), { status: 200 });
        }
        return new Response("gone", { status: 502 });
      }),
    );
    const res = await call({ action: "resolveRivo", type: "movie", id: "1339713", server: "1" });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.variants).toEqual([{ uri: payload.sources[0].url, height: 0, bandwidth: 0 }]);
    expect(body.audioTracks).toHaveLength(2);
  });

  it("picks the film-language master when the roster is fully language-tagged", async () => {
    // The live Premalu (tmdb 1149791) Server 1 shape, measured 2026-11-02:
    // Hindi first, Malayalam second, plus a second Malayalam rung. Treating
    // sources[0] as the original played Hindi under a row the player labeled
    // Malayalam from TMDB (user report).
    const tagged = {
      provider: "rivo",
      server: "Server 1",
      sources: [
        { url: "https://cdn.example/hi/master.m3u8", kind: "hls", quality: "1080p (Hindi)" },
        { url: "https://cdn.example/ml/master.m3u8", kind: "hls", quality: "1080p (Malayalam)" },
        { url: "https://cdn.example/te/master.m3u8", kind: "hls", quality: "1080p (Telugu)" },
        { url: "https://cdn.example/ml2/master.m3u8", kind: "hls", quality: "480p (Malayalam)" },
      ],
      subtitles: [],
    };
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://f.rivo.st/api/source/")) {
        return new Response(JSON.stringify(tagged), { status: 200 });
      }
      if (target === tagged.sources[1].url) {
        return new Response(MASTER, { status: 200 });
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({
      action: "resolveRivo",
      type: "movie",
      id: "1149791",
      server: "1",
      originalLanguage: "ml",
    });
    const body = JSON.parse(res.body);
    // The Malayalam master IS the stream now, and it was the one loaded for the
    // ladder (not the Hindi master that happens to sit first).
    expect(body.source.url).toBe(tagged.sources[1].url);
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toContain(tagged.sources[1].url);
    // Row 0 is named from the SOURCE's own language, not from TMDB.
    expect(body.audioOriginalLang).toBe("ml");
    // The other languages remain; the 480p Malayalam sibling is the same audio
    // at another rung, not a second track.
    expect(body.audioTracks).toEqual([
      { label: "Hindi", uri: tagged.sources[0].url },
      { label: "Telugu", uri: tagged.sources[2].url },
    ]);
  });

  it("labels the entry with its OWN language when the film language is not offered", async () => {
    // Same all-tagged shape, but this roster has no Malayalam at all. The handler
    // must fall back to the provider's first row AND say that row is Hindi —
    // calling it Malayalam was the audible lie.
    const onlyHiTe = {
      provider: "rivo",
      server: "Server 1",
      sources: [
        { url: "https://cdn.example/hi/master.m3u8", kind: "hls", quality: "1080p (Hindi)" },
        { url: "https://cdn.example/te/master.m3u8", kind: "hls", quality: "1080p (Telugu)" },
      ],
      subtitles: [],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const target = String(url);
        if (target.startsWith("https://f.rivo.st/api/source/")) {
          return new Response(JSON.stringify(onlyHiTe), { status: 200 });
        }
        if (target === onlyHiTe.sources[0].url) {
          return new Response(MASTER, { status: 200 });
        }
        return new Response("nope", { status: 404 });
      }),
    );

    const res = await call({
      action: "resolveRivo",
      type: "movie",
      id: "1149791",
      server: "1",
      originalLanguage: "ml",
    });
    const body = JSON.parse(res.body);
    expect(body.source.url).toBe(onlyHiTe.sources[0].url);
    expect(body.audioOriginalLang).toBe("hi");
    expect(body.audioTracks).toEqual([{ label: "Telugu", uri: onlyHiTe.sources[1].url }]);
  });

  it("keeps RIVO subtitle variants out of the Audio menu and the entry", async () => {
    // Live Server 1 rosters mix audio masters with "(Arabic sub)" / "(Russian
    // sub)" rows. Those are the same audio with a subtitle track, not dubs:
    // exposing them put "Arabic sub" in the Audio menu, and picking one played
    // a subtitle-only row that read as "Server 1 has no audio".
    const mixed = {
      provider: "rivo",
      server: "Server 1",
      sources: [
        { url: "https://cdn.example/en/master.m3u8", kind: "hls", quality: "1080p (English)" },
        { url: "https://cdn.example/fr/master.m3u8", kind: "hls", quality: "1080p (French)" },
        { url: "https://cdn.example/ar-sub/master.m3u8", kind: "hls", quality: "1080p (Arabic sub)" },
        { url: "https://cdn.example/ru-sub/master.m3u8", kind: "hls", quality: "720p (Russian sub)" },
        { url: "https://cdn.example/ru.mp4", kind: "mp4", quality: "1080p (Russian)" },
      ],
      subtitles: [],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const target = String(url);
        if (target.startsWith("https://f.rivo.st/api/source/")) {
          return new Response(JSON.stringify(mixed), { status: 200 });
        }
        if (target === mixed.sources[0].url) {
          return new Response(MASTER, { status: 200 });
        }
        return new Response("nope", { status: 404 });
      }),
    );

    const res = await call({
      action: "resolveRivo",
      type: "movie",
      id: "1101383",
      server: "1",
      originalLanguage: "en",
    });
    const body = JSON.parse(res.body);
    expect(body.source.url).toBe(mixed.sources[0].url);
    expect(body.audioTracks).toEqual([{ label: "French", uri: mixed.sources[1].url }]);
    expect(body.audioOriginalLang).toBe("en");
  });

  it("discovers the live roster and tries its servers instead of a hardcoded list", async () => {
    const roster = (ids) =>
      new Response(
        JSON.stringify({ servers: ids.map((id) => ({ id, label: `Server ${id}` })) }),
        { status: 200 },
      );
    const fallback = {
      provider: "rivo",
      server: "Server 3",
      sources: [
        {
          url: "https://b.rivo.st/proxy?u=live",
          kind: "hls",
          quality: "auto",
          subProvider: "Server 3",
          provider: "rivo",
          direct: true,
        },
      ],
      subtitles: [],
    };
    const empty = { provider: "rivo", server: "Server 1", sources: [], subtitles: [] };
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target === "https://f.rivo.st/api/servers?v=7") return roster(["1", "3", "6"]);
      if (target.startsWith("https://f.rivo.st/api/source/")) {
        if (target.includes("server=1")) {
          return new Response(JSON.stringify(empty), { status: 200 });
        }
        if (target.includes("server=3")) {
          return new Response(JSON.stringify(fallback), { status: 200 });
        }
        return new Response(JSON.stringify({ ...empty, server: "Server 6" }), { status: 200 });
      }
      if (target === fallback.sources[0].url) {
        return new Response(MASTER, { status: 200 });
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveRivo", type: "movie", id: "27205", server: "1" });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.provider).toBe("rivo");
    // RIVO's internal id is echoed for diagnostics; the menu row stays Server 1.
    expect(body.server).toBe("Server 3");
    expect(body.source.url).toBe(fallback.sources[0].url);
    expect(body.variants.map((v) => v.height)).toEqual([1080, 720]);
    expect(body.audioTracks).toEqual([]);
    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls).toContain("https://f.rivo.st/api/servers?v=7");
    expect(calledUrls.some((u) => u.includes("server=3"))).toBe(true);
    // Neither 2 nor 5 was advertised, so the handler must not invent requests.
    expect(calledUrls.some((u) => u.includes("server=2"))).toBe(false);
    expect(calledUrls.some((u) => u.includes("server=5"))).toBe(false);
  });

  it("uses the static roster when server discovery is unavailable", async () => {
    const fallback = {
      provider: "rivo",
      server: "Server 3",
      sources: [{ url: "https://cdn.example/3/master.m3u8", kind: "hls", quality: "auto" }],
      subtitles: [],
    };
    const empty = { provider: "rivo", server: "empty", sources: [], subtitles: [] };
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target === "https://f.rivo.st/api/servers?v=7") {
        return new Response("unavailable", { status: 502 });
      }
      if (target.startsWith("https://f.rivo.st/api/source/")) {
        if (target.includes("server=3")) return new Response(JSON.stringify(fallback), { status: 200 });
        return new Response(JSON.stringify(empty), { status: 200 });
      }
      if (target === fallback.sources[0].url) return new Response(MASTER, { status: 200 });
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveRivo", type: "movie", id: "27205", server: "1" });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.server).toBe("Server 3");
    expect(body.source.url).toBe(fallback.sources[0].url);
  });

  it("uses the aggregate endpoint when the live roster is empty", async () => {
    const aggregate = {
      provider: "rivo-backend",
      sources: [
        {
          url: "https://1.rivo.st/m3u8-proxy.m3u8?p=aggregate",
          kind: "hls",
          quality: "1080p Studio Master (6.0 Mbps AAC)",
          subProvider: "movenerds",
        },
      ],
      subtitles: [],
    };
    const empty = { provider: "rivo", server: "empty", sources: [], subtitles: [] };
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target === "https://f.rivo.st/api/servers?v=7") {
        return new Response(JSON.stringify({ servers: [] }), { status: 200 });
      }
      if (target === "https://f.rivo.st/api/source/movie/27205") {
        return new Response(JSON.stringify(aggregate), { status: 200 });
      }
      if (target.startsWith("https://f.rivo.st/api/source/")) {
        return new Response(JSON.stringify(empty), { status: 200 });
      }
      if (target === aggregate.sources[0].url) return new Response(MASTER, { status: 200 });
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveRivo", type: "movie", id: "27205", server: "1" });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.provider).toBe("rivo-backend");
    expect(body.server).toBe("1");
    expect(body.source.url).toBe(aggregate.sources[0].url);
    // The aggregate row's "(6.0 Mbps AAC)" is metadata, not an audio language.
    expect(body.audioTracks).toEqual([]);
    expect(body.audioOriginalLang).toBe("");
    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls).toContain("https://f.rivo.st/api/source/movie/27205");
  });

  it("keeps Server 5's bitrate metadata out of the Audio menu", async () => {
    const server5 = {
      provider: "rivo",
      server: "Server 5",
      sources: [
        {
          url: "https://cdn.example/5/studio.m3u8",
          kind: "hls",
          quality: "1080p Studio Master (6.0 Mbps AAC)",
        },
        {
          url: "https://cdn.example/5/pure.m3u8",
          kind: "hls",
          quality: "1080p Pure Studio Master (5.0 Mbps AAC)",
        },
        { url: "https://cdn.example/5/ultra.m3u8", kind: "hls", quality: "1080p Ultra FHD" },
        { url: "https://cdn.example/5/fr.m3u8", kind: "hls", quality: "1080p (French)" },
      ],
      subtitles: [],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const target = String(url);
        if (target.startsWith("https://f.rivo.st/api/source/")) {
          return new Response(JSON.stringify(server5), { status: 200 });
        }
        if (target === server5.sources[0].url) {
          return new Response(MASTER, { status: 200 });
        }
        return new Response("nope", { status: 404 });
      }),
    );

    const res = await call({ action: "resolveRivo", type: "movie", id: "27205", server: "5" });
    const body = JSON.parse(res.body);
    // First row has only technical parentheses, so it is the untagged entry.
    expect(body.source.url).toBe(server5.sources[0].url);
    expect(body.audioTracks).toEqual([{ label: "French", uri: server5.sources[3].url }]);
    expect(body.audioOriginalLang).toBe("");
  });

  it("drops lookmovie/movy rows before choosing the playback entry", async () => {
    const server6 = {
      provider: "rivo",
      server: "Server 6",
      sources: [
        {
          url: "https://cdn.example/lookmovie.m3u8",
          kind: "hls",
          quality: "1080p",
          subProvider: "lookmovie",
        },
        {
          url: "https://cdn.example/movy.m3u8",
          kind: "hls",
          quality: "1080p",
          provider: "movy",
        },
        {
          url: "https://cdn.example/good.m3u8",
          kind: "hls",
          quality: "1080p",
          subProvider: "movenerds",
        },
      ],
      subtitles: [],
    };
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://f.rivo.st/api/source/")) {
        return new Response(JSON.stringify(server6), { status: 200 });
      }
      if (target === server6.sources[2].url) return new Response(MASTER, { status: 200 });
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveRivo", type: "movie", id: "27205", server: "6" });
    const body = JSON.parse(res.body);
    expect(body.source.url).toBe(server6.sources[2].url);
    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls).not.toContain(server6.sources[0].url);
    expect(calledUrls).not.toContain(server6.sources[1].url);
  });

  it("reports an unreachable RIVO host when every sibling attempt fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("connect reset");
      }),
    );
    const res = await call({ action: "resolveRivo", type: "movie", id: "27205", server: "1" });
    const body = JSON.parse(res.body);
    expect(body).toMatchObject({ ok: false, code: "upstream" });
  });

  it("rejects a malformed id with a 400, not a 500", async () => {
    const res = await call({ action: "resolveRivo", type: "movie", id: "not-a-number", server: "1" });
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "bad-id" });
  });

  it("reports an empty RIVO roster as no-source instead of a broken payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ provider: "files", server: "library", sources: [] }), { status: 200 })),
    );
    const res = await call({ action: "resolveRivo", type: "movie", id: "1339713", server: "library" });
    const body = JSON.parse(res.body);
    expect(body).toMatchObject({ ok: false, code: "no-source" });
  });
});

/* Koddo's native player is Turnstile-gated; its vidnest embed contract is
   server-feasible: an AES-256-GCM sealed JSON payload pointing at a Cloudflare
   Worker HLS master. These tests pin validation, the encrypted request/decrypt
   round trip, master verification, backend fallback and relay-host issuance. */
describe("resolveKoddo", () => {
  const VIDNEST_KEY = "K3p8vQ2mX9rL5wZ0fN7bG1sH4tJ6dC9_y8S3wM1nQ5pL2";
  const WORKER_HOST = "web-utils.koddo1.workers.dev";
  const MASTER_URL = `https://${WORKER_HOST}/hls/tok/master.m3u8`;
  const AUDIO_URL = `https://${WORKER_HOST}/hls/tok/index-a1.m3u8`;
  const AUDIO_PLAYLIST = ["#EXTM3U", "#EXT-X-VERSION:6"].join("\n");
  const MASTER = [
    "#EXTM3U",
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio0",NAME="default",DEFAULT=YES,AUTOSELECT=YES,URI="https://' +
      WORKER_HOST +
      '/hls/tok/index-a1.m3u8"',
    '#EXT-X-STREAM-INF:BANDWIDTH=2153496,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2",AUDIO="audio0"',
    `https://${WORKER_HOST}/hls/tok/index-v1.m3u8`,
  ].join("\n");

  function sealKoddoPayload(payload, nonce) {
    const key = crypto
      .createHash("sha256")
      .update(`${nonce}|${VIDNEST_KEY}`)
      .digest();
    const iv = Buffer.alloc(12, 7);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(payload), "utf8"),
      cipher.final(),
    ]);
    const packed = Buffer.concat([iv, ciphertext, cipher.getAuthTag()]).toString("base64url");
    return JSON.stringify({ v: 2, n: nonce, d: packed });
  }

  const hlsPayload = (url = MASTER_URL) => ({
    title: "Inception",
    year: 2010,
    host: "voe",
    server: "voe.sx",
    sources: [{ language: "Multi", quality: "auto", type: "hls", url }],
    streams: [{ language: "Original", quality: "", type: "hls", url }],
    subtitles: [{ lang: "English", url: "https://subs.example/e.vtt" }],
  });

  it("rejects a malformed TMDB id with a 400 before any provider call", async () => {
    const fetchMock = vi.fn(async () => new Response("nope", { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await call({ action: "resolveKoddo", type: "movie", id: "not-a-number" });
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "bad-id" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("seals the nonce, decrypts the payload and returns the HLS master ladder", async () => {
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://promox.vidnest.fun/primesrc/movie/27205")) {
        const nonce = new URL(target).searchParams.get("_n");
        expect(nonce).toBeTruthy();
        return new Response(sealKoddoPayload(hlsPayload(), nonce), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (target === MASTER_URL) {
        return new Response(MASTER, {
          status: 200,
          headers: { "content-type": "application/vnd.apple.mpegurl" },
        });
      }
      if (target === AUDIO_URL) {
        return new Response(AUDIO_PLAYLIST, {
          status: 200,
          headers: { "content-type": "application/vnd.apple.mpegurl" },
        });
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body).toMatchObject({
      ok: true,
      server: "koddo",
      provider: "Koddo",
      backend: "primesrc",
      source: {
        kind: "hls",
        url: MASTER_URL,
        refUrl: "https://vidnest.fun/",
        multiLevelMaster: true,
      },
      audioTracks: [{ label: "default", uri: AUDIO_URL }],
    });
    expect(body.variants.map((v) => v.height)).toEqual([720]);
    expect(body.variants[0].uri).toBe(`https://${WORKER_HOST}/hls/tok/index-v1.m3u8`);
    expect(body.subtitles).toEqual([
      { label: "English", lang: "English", uri: "https://subs.example/e.vtt" },
    ]);
  });

  it("carries season/episode into the TV request", async () => {
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://promox.vidnest.fun/primesrc/tv/1399/2/7")) {
        const nonce = new URL(target).searchParams.get("_n");
        return new Response(sealKoddoPayload(hlsPayload(), nonce), { status: 200 });
      }
      if (target === MASTER_URL) return new Response(MASTER, { status: 200 });
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({
      action: "resolveKoddo",
      type: "tv",
      id: "1399",
      season: "2",
      episode: "7",
    });
    expect(JSON.parse(res.body).ok).toBe(true);
    const called = fetchMock.mock.calls.map(([url]) => String(url));
    expect(called[0]).toContain("https://promox.vidnest.fun/primesrc/tv/1399/2/7?_n=");
  });

  it("falls through to primesrc-prem when the first backend is down", async () => {
    const premMasterUrl = "https://web-utils.koddo2.workers.dev/hls/tok2/master.m3u8";
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://promox.vidnest.fun/primesrc/")) {
        return new Response("bad gateway", { status: 502 });
      }
      if (target.startsWith("https://promox.vidnest.fun/primesrc-prem/movie/27205")) {
        const nonce = new URL(target).searchParams.get("_n");
        return new Response(sealKoddoPayload(hlsPayload(premMasterUrl), nonce), { status: 200 });
      }
      if (target === premMasterUrl) {
        return new Response(MASTER.replaceAll(WORKER_HOST, "web-utils.koddo2.workers.dev"), {
          status: 200,
        });
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.backend).toBe("primesrc-prem");
    expect(body.source.url).toBe(premMasterUrl);
  });

  it("rejects a backend whose decrypted source is not a real m3u8 and tries the other", async () => {
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://promox.vidnest.fun/primesrc/")) {
        const nonce = new URL(target).searchParams.get("_n");
        return new Response(sealKoddoPayload(hlsPayload("https://dead.example/master.m3u8"), nonce), {
          status: 200,
        });
      }
      if (target === "https://dead.example/master.m3u8") {
        return new Response("<html>not a playlist</html>", { status: 200 });
      }
      if (target.startsWith("https://promox.vidnest.fun/primesrc-prem/")) {
        const nonce = new URL(target).searchParams.get("_n");
        return new Response(sealKoddoPayload(hlsPayload(), nonce), { status: 200 });
      }
      if (target === MASTER_URL) return new Response(MASTER, { status: 200 });
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.backend).toBe("primesrc-prem");
  });

  it("answers no-source when both backends return empty source lists", async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).startsWith("https://promox.vidnest.fun/")) {
        const nonce = new URL(String(url)).searchParams.get("_n");
        return new Response(sealKoddoPayload({ sources: [], streams: [] }, nonce), { status: 200 });
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const res = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "no-source" });
  });

  it("answers no-source when the backend says 404 and upstream when every attempt is 502", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("missing", { status: 404 })));
    const notFound = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    expect(JSON.parse(notFound.body)).toMatchObject({ ok: false, code: "no-source" });

    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad gateway", { status: 502 })));
    const down = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    expect(JSON.parse(down.body)).toMatchObject({ ok: false, code: "upstream" });
  });

  it("answers upstream instead of throwing on a tampered ciphertext", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const nonce = new URL(String(url)).searchParams.get("_n");
        const raw = JSON.parse(sealKoddoPayload(hlsPayload(), nonce));
        raw.d = raw.d.slice(0, -4) + "AAAA";
        return new Response(JSON.stringify(raw), { status: 200 });
      }),
    );
    const res = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "upstream" });
  });

  it("issues the worker host so playlist and segment relays pass the fence", async () => {
    const SEGMENT_URL = `https://${WORKER_HOST}/hls/tok/seg.webp`;
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.startsWith("https://promox.vidnest.fun/primesrc/movie/27205")) {
        const nonce = new URL(target).searchParams.get("_n");
        return new Response(sealKoddoPayload(hlsPayload(), nonce), { status: 200 });
      }
      if (target === MASTER_URL) return new Response(MASTER, { status: 200 });
      if (target === SEGMENT_URL) {
        return new Response(Buffer.from("ftyp"), {
          status: 206,
          headers: { "content-range": "bytes 0-3/4", "content-length": "4" },
        });
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const resolved = await call({ action: "resolveKoddo", type: "movie", id: "27205" });
    expect(JSON.parse(resolved.body).ok).toBe(true);

    const playlist = await call({ action: "playlist", playlistUrl: MASTER_URL });
    expect(playlist.statusCode).toBe(200);
    expect(String(playlist.body)).toContain("#EXTM3U");

    const segment = await call({
      action: "segment",
      url: SEGMENT_URL,
      range: { start: 0, max: 1024 },
    });
    expect(segment.statusCode).toBe(200);
    expect(Buffer.from(segment.body).toString()).toBe("ftyp");
  });
});

/* WolfTV embeds VidBolt as its only playback server. The handler fetches the
   VidBolt embed page for its short-lived `window.__vbTok`, calls VidBolt's
   `/api/resolve` with the token (and retries the `.xyz` API mirror if the
   primary fails), then returns the main inline multi-audio HLS master plus a
   Source Stream entry for the separate 4K master. These tests pin validation,
   the browser-shaped headers, source selection, host issuance and failures. */
describe("resolveWolfTV", () => {
  const EMBED_URL = "https://vidbolt.st/movie/911430?theme=E2B65C&autoPlay=true";
  const RESOLVE_URL = "https://vidbolt.st/api/resolve?type=movie&id=911430&hevc=0";
  const MIRROR_URL = "https://vidbolt.xyz/api/resolve?type=movie&id=911430&hevc=0";
  const TOKEN = "vb-token-abc123";
  const MAIN_URL =
    "https://api.vidbolt.cymru/p/tok/d/06/movies/30/911430/v/main/master.m3u8";
  const UHD_URL =
    "https://api.vidbolt.cymru/p/tok/d/06/movies/30/911430/v/4k/master.m3u8";
  const SEGMENT_URL =
    "https://img.vidbolt.cymru/d/06/movies/30/911430/v/main/720p/seg-1.png";
  const EMBED_HTML = `<!doctype html><html><script>window.__vbTok = "${TOKEN}";</script></html>`;
  const MAIN_MASTER = [
    "#EXTM3U",
    "#EXT-X-VERSION:3",
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",LANGUAGE="en",NAME="English",DEFAULT=YES,AUTOSELECT=YES,URI="audio/en-1/index.m3u8"',
    '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",LANGUAGE="en",NAME="English",DEFAULT=NO,AUTOSELECT=YES,URI="subs/en-1/index.m3u8"',
    '#EXT-X-STREAM-INF:BANDWIDTH=15861000,AVERAGE-BANDWIDTH=5090000,RESOLUTION=1920x800,CODECS="avc1.640028,mp4a.40.2",AUDIO="aud",SUBTITLES="subs"',
    "video/720p/index.m3u8",
    '#EXT-X-STREAM-INF:BANDWIDTH=2580000,RESOLUTION=1280x528,CODECS="avc1.64001f,mp4a.40.2",AUDIO="aud"',
    "video/480p/index.m3u8",
  ].join("\n");
  const UHD_MASTER = [
    "#EXTM3U",
    "#EXT-X-VERSION:3",
    '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="subs",LANGUAGE="en",NAME="English",DEFAULT=NO,AUTOSELECT=YES,URI="subs/en-1/index.m3u8"',
    '#EXT-X-STREAM-INF:BANDWIDTH=23452000,AVERAGE-BANDWIDTH=16097000,RESOLUTION=3840x2160,SUBTITLES="subs"',
    "video/2160p/index.m3u8",
  ].join("\n");

  function header(headers, name) {
    const key = Object.keys(headers || {}).find((k) => k.toLowerCase() === name.toLowerCase());
    return key === undefined ? undefined : headers[key];
  }

  function movieSources() {
    return [
      {
        url: MAIN_URL,
        kind: "hls",
        quality: "Auto",
        language: null,
        qualities: ["720p", "480p"],
        master: MAIN_MASTER,
      },
      {
        url: UHD_URL,
        kind: "hls",
        quality: "4K",
        language: null,
        separate: true,
      },
    ];
  }

  function moviePayload(sources = movieSources()) {
    return JSON.stringify({
      stream: {
        server: "orion",
        sources,
        thumbnails: "https://img.vidbolt.cymru/d/06/movies/30/911430/thumbs/thumbs.vtt",
        resolvedAt: 1798864899100,
        freshUntil: 1798865499100,
      },
    });
  }

  function wolfFetchMock(overrides = {}) {
    return vi.fn(async (url, init) => {
      const target = String(url);
      if (overrides.resolve?.(target, init)) return overrides.resolve(target, init);
      if (target === EMBED_URL) return new Response(EMBED_HTML, { status: 200 });
      if (target === RESOLVE_URL) return new Response(moviePayload(), { status: 200 });
      if (target === UHD_URL) return new Response(UHD_MASTER, { status: 200 });
      return new Response("nope", { status: 404 });
    });
  }

  it("rejects a malformed TMDB id with a 400 before any provider call", async () => {
    const fetchMock = vi.fn(async () => new Response("nope", { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await call({ action: "resolveWolfTV", type: "movie", id: "not-a-number" });
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body)).toMatchObject({ ok: false, code: "bad-id" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads the embed token, sends the iframe/API headers and returns the inline master ladder", async () => {
    const fetchMock = wolfFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveWolfTV", type: "movie", id: "911430" });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body).toMatchObject({
      ok: true,
      server: "wolftv",
      provider: "WolfTV",
      backend: "orion",
      source: {
        kind: "hls",
        url: MAIN_URL,
        refUrl: "https://vidbolt.st/",
        multiLevelMaster: true,
      },
      audioTracks: [],
      subtitles: [],
      sourceVariants: [
        { height: 720, label: "Multi-audio" },
        { height: 2160, label: "Muxed audio" },
      ],
    });
    expect(body.variants.map((v) => v.height)).toEqual([800, 528]);
    expect(body.variants[0]).toMatchObject({
      uri: "https://api.vidbolt.cymru/p/tok/d/06/movies/30/911430/v/main/video/720p/index.m3u8",
      bandwidth: 15861000,
      audio: "aud",
    });

    // The main master is inline: embed + resolve, no third master fetch.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [embedUrl, embedInit] = fetchMock.mock.calls[0];
    expect(String(embedUrl)).toBe(EMBED_URL);
    expect(header(embedInit.headers, "referer")).toBe("https://wolftv.st/");
    expect(header(embedInit.headers, "sec-fetch-dest")).toBe("iframe");
    expect(header(embedInit.headers, "sec-fetch-mode")).toBe("navigate");
    expect(header(embedInit.headers, "sec-fetch-site")).toBe("cross-site");
    expect(header(embedInit.headers, "sec-ch-ua")).toBeUndefined();
    expect(header(embedInit.headers, "user-agent")).toContain("Chrome/131");

    const [resolveUrl, resolveInit] = fetchMock.mock.calls[1];
    expect(String(resolveUrl)).toBe(RESOLVE_URL);
    expect(header(resolveInit.headers, "X-VB-Token")).toBe(TOKEN);
    expect(header(resolveInit.headers, "referer")).toBe("https://vidbolt.st/");
    expect(header(resolveInit.headers, "origin")).toBe("https://vidbolt.st");
    expect(header(resolveInit.headers, "sec-fetch-dest")).toBe("empty");
    expect(header(resolveInit.headers, "sec-fetch-mode")).toBe("cors");
    expect(header(resolveInit.headers, "sec-fetch-site")).toBe("same-origin");
    expect(header(resolveInit.headers, "sec-ch-ua")).toBeUndefined();
  });

  it("selects the separate 4K master only when sourceHeight asks for it", async () => {
    const fetchMock = wolfFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    const fourK = await call({
      action: "resolveWolfTV",
      type: "movie",
      id: "911430",
      sourceHeight: 2160,
    });
    const fourKBody = JSON.parse(fourK.body);
    expect(fourKBody.ok).toBe(true);
    expect(fourKBody.source.url).toBe(UHD_URL);
    expect(fourKBody.variants.map((v) => v.height)).toEqual([2160]);
    // The Source Stream picker keeps both options whichever source is active.
    expect(fourKBody.sourceVariants).toEqual([
      { height: 720, label: "Multi-audio" },
      { height: 2160, label: "Muxed audio" },
    ]);
    const uhdCall = fetchMock.mock.calls.find(([url]) => String(url) === UHD_URL);
    expect(uhdCall).toBeTruthy();
    expect(header(uhdCall[1].headers, "referer")).toBe("https://vidbolt.st/");

    const main = await call({
      action: "resolveWolfTV",
      type: "movie",
      id: "911430",
      sourceHeight: 720,
    });
    const mainBody = JSON.parse(main.body);
    expect(mainBody.ok).toBe(true);
    expect(mainBody.source.url).toBe(MAIN_URL);
    expect(fetchMock.mock.calls.filter(([url]) => String(url) === UHD_URL)).toHaveLength(1);
  });

  it("carries season/episode into the TV embed and resolve URLs", async () => {
    const TV_EMBED =
      "https://vidbolt.st/tv/1399/1/2?theme=E2B65C&autoPlay=true";
    const TV_RESOLVE =
      "https://vidbolt.st/api/resolve?type=tv&id=1399&season=1&episode=2&hevc=0";
    const TV_MASTER = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",LANGUAGE="en",NAME="English",DEFAULT=YES,AUTOSELECT=YES,URI="audio/en-1/index.m3u8"',
      '#EXT-X-STREAM-INF:BANDWIDTH=5500000,RESOLUTION=1920x1080,AUDIO="aud"',
      "video/1080p/index.m3u8",
    ].join("\n");
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target === TV_EMBED) return new Response(EMBED_HTML, { status: 200 });
      if (target === TV_RESOLVE) {
        return new Response(
          JSON.stringify({
            stream: {
              server: "atlas",
              sources: [
                {
                  url: "https://api.vidbolt.cymru/p/tok/d/19/tv/99/1399/s01/e02/v/main/master.m3u8",
                  kind: "hls",
                  quality: "Auto",
                  qualities: ["1080p", "720p"],
                  master: TV_MASTER,
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      return new Response("nope", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({
      action: "resolveWolfTV",
      type: "tv",
      id: "1399",
      season: "1",
      episode: "2",
    });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.backend).toBe("atlas");
    expect(body.variants.map((v) => v.height)).toEqual([1080]);
    expect(body.sourceVariants).toEqual([]);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([TV_EMBED, TV_RESOLVE]);
  });

  it("falls back to the vidbolt.xyz API mirror when the primary resolve fails", async () => {
    const fetchMock = wolfFetchMock({
      resolve: (target) => {
        if (target === RESOLVE_URL) return new Response("bad gateway", { status: 502 });
        if (target === MIRROR_URL) return new Response(moviePayload(), { status: 200 });
        return null;
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await call({ action: "resolveWolfTV", type: "movie", id: "911430" });
    const body = JSON.parse(res.body);
    expect(body.ok).toBe(true);
    expect(body.source.url).toBe(MAIN_URL);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      EMBED_URL,
      RESOLVE_URL,
      MIRROR_URL,
    ]);
    const mirrorInit = fetchMock.mock.calls[2][1];
    expect(header(mirrorInit.headers, "X-VB-Token")).toBe(TOKEN);
    expect(header(mirrorInit.headers, "origin")).toBe("https://vidbolt.xyz");
    expect(header(mirrorInit.headers, "referer")).toBe("https://vidbolt.xyz/");
  });

  it("answers no-source/upstream for missing embed, token, sources and master failures", async () => {
    // Embed 404 -> no-source.
    vi.stubGlobal("fetch", vi.fn(async () => new Response("missing", { status: 404 })));
    expect(JSON.parse((await call({ action: "resolveWolfTV", type: "movie", id: "911430" })).body))
      .toMatchObject({ ok: false, code: "no-source" });

    // Embed 502 -> upstream.
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 502 })));
    expect(JSON.parse((await call({ action: "resolveWolfTV", type: "movie", id: "911430" })).body))
      .toMatchObject({ ok: false, code: "upstream" });

    // Embed without the token -> upstream, no API request.
    const noToken = vi.fn(async () => new Response("<html>no token</html>", { status: 200 }));
    vi.stubGlobal("fetch", noToken);
    expect(JSON.parse((await call({ action: "resolveWolfTV", type: "movie", id: "911430" })).body))
      .toMatchObject({ ok: false, code: "upstream" });
    expect(noToken).toHaveBeenCalledTimes(1);

    // Resolve 404 -> no-source; resolve 502 on both hosts -> upstream.
    const notFoundFetch = wolfFetchMock({
      resolve: (target) =>
        target === RESOLVE_URL || target === MIRROR_URL
          ? new Response("missing", { status: 404 })
          : null,
    });
    vi.stubGlobal("fetch", notFoundFetch);
    expect(JSON.parse((await call({ action: "resolveWolfTV", type: "movie", id: "911430" })).body))
      .toMatchObject({ ok: false, code: "no-source" });
    expect(notFoundFetch).toHaveBeenCalledTimes(2);

    const downFetch = wolfFetchMock({
      resolve: (target) =>
        target === RESOLVE_URL || target === MIRROR_URL
          ? new Response("bad gateway", { status: 502 })
          : null,
    });
    vi.stubGlobal("fetch", downFetch);
    expect(JSON.parse((await call({ action: "resolveWolfTV", type: "movie", id: "911430" })).body))
      .toMatchObject({ ok: false, code: "upstream" });
    expect(downFetch).toHaveBeenCalledTimes(3);

    // No HLS sources in the stream -> no-source.
    const emptyFetch = wolfFetchMock({
      resolve: (target) =>
        target === RESOLVE_URL
          ? new Response(JSON.stringify({ stream: { server: "orion", sources: [] } }), { status: 200 })
          : null,
    });
    vi.stubGlobal("fetch", emptyFetch);
    expect(JSON.parse((await call({ action: "resolveWolfTV", type: "movie", id: "911430" })).body))
      .toMatchObject({ ok: false, code: "no-source" });

    // The 4K master itself unreachable -> upstream.
    const masterDown = wolfFetchMock({
      resolve: (target) =>
        target === UHD_URL ? new Response("down", { status: 502 }) : null,
    });
    vi.stubGlobal("fetch", masterDown);
    expect(
      JSON.parse(
        (await call({ action: "resolveWolfTV", type: "movie", id: "911430", sourceHeight: 2160 }))
          .body,
      ),
    ).toMatchObject({ ok: false, code: "upstream" });
  });

  it("issues the VidBolt hosts so playlist and segment relays pass the fence", async () => {
    const fetchMock = wolfFetchMock({
      resolve: (target) => {
        if (target === MAIN_URL) return new Response(MAIN_MASTER, { status: 200 });
        if (target === SEGMENT_URL) {
          return new Response(Buffer.from("ftyp"), {
            status: 206,
            headers: { "content-range": "bytes 0-3/4", "content-length": "4" },
          });
        }
        return null;
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    const resolved = await call({ action: "resolveWolfTV", type: "movie", id: "911430" });
    expect(JSON.parse(resolved.body).ok).toBe(true);

    const playlist = await call({
      action: "playlist",
      playlistUrl: MAIN_URL,
      refUrl: "https://vidbolt.st/",
    });
    expect(playlist.statusCode).toBe(200);
    expect(String(playlist.body)).toContain("#EXTM3U");
    const playlistCall = fetchMock.mock.calls.find(([url]) => String(url) === MAIN_URL);
    expect(header(playlistCall[1].headers, "referer")).toBe("https://vidbolt.st/");

    const segment = await call({
      action: "segment",
      url: SEGMENT_URL,
      refUrl: "https://vidbolt.st/",
      range: { start: 0, max: 1024 },
    });
    expect(segment.statusCode).toBe(200);
    expect(Buffer.from(segment.body).toString()).toBe("ftyp");
    const segmentCall = fetchMock.mock.calls.find(([url]) => String(url) === SEGMENT_URL);
    expect(header(segmentCall[1].headers, "referer")).toBe("https://vidbolt.st/");
  });
});
