// The ZXC/vidstuck mint contract is upstream data, not our design: it rotates
// on the provider's schedule and every rename breaks all playback rows at once.
// These tests pin the two parts discovery must read structurally:
//   · the `.post("/backend/…")` mint path, and
//   · the LITERAL body key carrying the AES-sealed frontend token — which is
//     NOT hex and NOT stable (2026-12-06 `pussy`; 2026-12-09 the mint path's
//     own tail), so a hardcoded value silently 400s every mint.
import { describe, expect, it } from "vitest";
import {
  deriveZxcContractFromChunks,
  describeZxcContractChange,
  zxcContractSeed,
} from "../../api/stream.js";

const MINT = "/backend/fsdfsfdf34354fd4354";
const TOKEN_KEY = MINT.split("/").pop();

// A compact mirror of the live shipped bundle: one hex param run, one mint
// `.post(…)` whose body carries the obfuscated params plus the seal call, and
// the sources query that replays ts/token/title/year/date.
const LIVE_SHAPE = [
  'let lq="f82a6d193c74e5b1082f",l1="a48e2c719d536b10f827",l0="9d62b4e8173a5c20f961",',
  'lz="a93d7e521c846b20f615",lW="e64b1a839d725c40f218",lX="c51f8a629d304e7b1526",',
  'l2="6f19a3d825e74b10c642",lZ="b42e9d718c536a20f861",lJ="7c31f5a829e604b17d62",',
  'l4="c73b5e918a264d70f142",lQ="d87a2c419e635b08f174";',
  "function useStream({media_type:e,tmdbId:t,season:r,episode:i,title:n,year:V,date:o,latestDate:l}){",
  'return useQuery({queryFn:async()=>{let c="orion",{data:f}=await api.post("' + MINT + '",',
  "{[lq]:t,[l1]:e,[l0]:c," + TOKEN_KEY + ":lY({id:t,media_type:e,path:c})," + '"tv"===e&&{[lZ]:r,[lJ]:i}}),',
  "h=new URLSearchParams({[lq]:t,[l1]:e,[l0]:c,[lz]:String(f.ts),[lW]:f.token,[lX]:n,[lQ]:V,[l2]:o});",
  '"tv"===e&&(h.set(lZ,String(r)),h.set(lJ,String(i)),l&&h.set(l4,l));}})}}',
].join("");

describe("ZXC mint contract discovery", () => {
  it("reads the rotating sealed-token body key from the mint body", () => {
    const contract = deriveZxcContractFromChunks([LIVE_SHAPE]);

    expect(contract).not.toBeNull();
    expect(contract.mintPath).toBe(MINT);
    // The key is the mint path's tail today — discovery must READ it, never pin it.
    expect(contract.fTokenParam).toBe(TOKEN_KEY);
    expect(contract.params).toMatchObject({
      tmdbId: "f82a6d193c74e5b1082f",
      mediaType: "a48e2c719d536b10f827",
      path: "9d62b4e8173a5c20f961",
      season: "b42e9d718c536a20f861",
      episode: "7c31f5a829e604b17d62",
      ts: "a93d7e521c846b20f615",
      token: "e64b1a839d725c40f218",
      title: "c51f8a629d304e7b1526",
      year: "d87a2c419e635b08f174",
      date: "6f19a3d825e74b10c642",
    });
    expect(contract.latestDateParam).toBe("c73b5e918a264d70f142");
  });

  it("reports a token-key rotation as a contract change (so the mint retries)", () => {
    const contract = deriveZxcContractFromChunks([LIVE_SHAPE]);
    const seed = zxcContractSeed();
    const changes = describeZxcContractChange(seed, contract);

    // The seed was repaired on 2026-12-09. No mint/token drift may remain, or
    // discovery would see a perpetual change; any real rotation must surface.
    expect(changes.some((c) => c.startsWith("mint "))).toBe(false);
    expect(changes.some((c) => c.startsWith("fTokenParam "))).toBe(false);

    const rotated = { ...contract, fTokenParam: "next-rotation" };
    expect(describeZxcContractChange(contract, rotated)).toEqual([
      "fTokenParam " + TOKEN_KEY + " -> next-rotation",
    ]);
  });

  it("pins the committed seed to the provider's current mint", () => {
    const seed = zxcContractSeed();
    expect(seed.mintPath).toBe(MINT);
    expect(seed.fTokenParam).toBe(TOKEN_KEY);
    expect(seed.detailsPath).toBe("/backend/tmdb/details");
  });
});
