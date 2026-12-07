// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Hls from "hls.js";

/* ── The "config option hls.js has never heard of" bug class ───────────────
   hls.js merges the user config over its defaults by spreading it
   (`mergeConfig` → `{...defaultsCopy, ...userConfig}`), so an invented or
   misspelled key is accepted and then never read. Nothing throws, nothing logs,
   and the feature it was supposed to switch on simply does not exist.

   That is how the ABR seed shipped dead: `pickInitialBandwidthBits` was
   computed from `navigator.connection` + the remembered provider throughput,
   unit-tested, and handed to `initialBandwidthEstimate` — a name hls.js has
   never had (the real one is `abrEwmaDefaultEstimate`). Auto therefore always
   opened on hls.js's own default rung, which is what a viewer saw as a blocky
   240p/360p picture on a full-screen panel. `abrEnabled` was dead the same way
   (Auto ABR is always on until a level is pinned).

   The guard: every top-level key in our `new Hls({...})` block must exist in
   `Hls.DefaultConfig`, or be one of the legacy names hls.js still maps
   explicitly in `mergeConfig`. */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE = resolve(ROOT, "components/player/engine/useSourceResolve.js");

/* hls.js 1.7 deprecates the flat loading knobs in favour of `*LoadPolicy`, but
   `mergeConfig` still reads them and rewrites them into the policy objects, so
   they are live options even though they are absent from `DefaultConfig`. */
const LEGACY_BUT_MAPPED = new Set([
  "manifestLoadingTimeOut",
  "manifestLoadingMaxRetry",
  "manifestLoadingRetryDelay",
  "manifestLoadingMaxRetryTimeout",
  "levelLoadingTimeOut",
  "levelLoadingMaxRetry",
  "levelLoadingRetryDelay",
  "levelLoadingMaxRetryTimeout",
  "fragLoadingTimeOut",
  "fragLoadingMaxRetry",
  "fragLoadingRetryDelay",
  "fragLoadingMaxRetryTimeout",
]);

/* Drop `//` comments without touching string literals — a comment that happens
   to contain a comma or a brace must not look like a config entry. */
function stripLineComments(text) {
  let out = "";
  let quote = null;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quote) {
      out += char;
      if (char === "\\") {
        out += text[i + 1] ?? "";
        i += 1;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      out += char;
      continue;
    }
    if (char === "/" && text[i + 1] === "/") {
      const newline = text.indexOf("\n", i);
      i = newline === -1 ? text.length : newline - 1;
      continue;
    }
    out += char;
  }
  return out;
}

/* The object literal handed to `new Hls(...)`, with its outer braces removed. */
function hlsConfigBody(source) {
  const marker = "new Hls({";
  const markerAt = source.indexOf(marker);
  if (markerAt === -1) throw new Error("`new Hls({` not found in useSourceResolve.js");
  const open = markerAt + marker.length - 1;
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  throw new Error("unbalanced `new Hls({...})` block in useSourceResolve.js");
}

/* Split the body on the commas that separate its OWN entries, so keys of the
   nested `createStreamlyLoader({...})` object never leak in. */
function topLevelEntries(body) {
  const entries = [];
  let depth = 0;
  let current = "";
  for (const char of body) {
    if ("{[(".includes(char)) depth += 1;
    else if ("}])".includes(char)) depth -= 1;
    if (char === "," && depth === 0) {
      entries.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  entries.push(current);
  return entries;
}

function configKeys() {
  const source = stripLineComments(readFileSync(ENGINE, "utf8"));
  return topLevelEntries(hlsConfigBody(source))
    .map((entry) => /^\s*([A-Za-z_$][\w$]*)\s*:/.exec(entry)?.[1])
    .filter(Boolean);
}

describe("hls.js config options are real options", () => {
  it("parses the player's Hls config", () => {
    const keys = configKeys();
    // A parser that silently finds nothing would make the guard below vacuous.
    expect(keys.length).toBeGreaterThan(8);
    expect(keys).toContain("loader");
    expect(keys).toContain("capLevelToPlayerSize");
  });

  it("seeds Auto ABR through the option hls.js actually reads", () => {
    // The shipped bug: the seed was computed and then dropped on the floor.
    expect(Hls.DefaultConfig).toHaveProperty("abrEwmaDefaultEstimate");
    expect(configKeys()).toContain("abrEwmaDefaultEstimate");
  });

  it("never hands hls.js an option it does not define", () => {
    const known = Hls.DefaultConfig;
    const offenders = configKeys().filter(
      (key) => !(key in known) && !LEGACY_BUT_MAPPED.has(key),
    );
    expect(
      offenders,
      `hls.js would silently ignore: ${offenders.join(", ")}`,
    ).toEqual([]);
  });
});
