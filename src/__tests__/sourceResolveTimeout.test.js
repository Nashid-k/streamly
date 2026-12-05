import { describe, expect, it } from "vitest";
import { sourceResolveTimeout } from "../components/player/engine/useSourceResolve";

describe("sourceResolveTimeout", () => {
  it("allows the RIVO live-roster resolver to finish its bounded server-side walk", () => {
    expect(sourceResolveTimeout("rivo-1")).toBe(54_000);
  });

  it("keeps the normal timeout for providers without an internal roster walk", () => {
    expect(sourceResolveTimeout("zxc-andromeda")).toBe(7_000);
  });
});
