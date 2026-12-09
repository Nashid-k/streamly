import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/* ── CSS contract reader ───────────────────────────────────────────────────
   The styles under src/tvos/styles are the product. Several of their numbers
   are not expressible in a component test (a spring curve, a focus scale, a
   z-order, the 5:3 icon ratio), so these helpers read the stylesheet as text
   and let a test assert the contract directly.

   Deliberately not a full CSS parser: it understands flat rules, at-rules
   (recurse into @media / @supports / @keyframes), comma selector lists, and
   declarations. That is enough for every contract here and small enough to
   stay readable. */

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function readSrc(relativePath) {
  return readFileSync(resolve(SRC, relativePath), "utf8");
}

export function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function matchBrace(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const char = text[i];
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/* Flat list of { selector, body, atRule? }. At-rules are kept (so
   `@keyframes name` and `@media (...)` are addressable) and their contents are
   also flattened, which makes keyframe steps ordinary rules. */
export function parseRules(css, atRule) {
  const text = stripComments(css);
  const out = [];
  let index = 0;
  while (index < text.length) {
    const open = text.indexOf("{", index);
    if (open === -1) break;
    const close = matchBrace(text, open);
    if (close === -1) break;
    const selector = text.slice(index, open).trim();
    const body = text.slice(open + 1, close);
    if (selector) {
      out.push({ selector, body, atRule });
      if (selector.startsWith("@") && body.includes("{")) {
        out.push(...parseRules(body, selector));
      }
    }
    index = close + 1;
  }
  return out;
}

export function selectorsIn(rule) {
  return rule.selector.split(",").map((part) => part.trim());
}

export function rules(css, selector) {
  return parseRules(css).filter((rule) => selectorsIn(rule).includes(selector));
}

/* The tvOS sheets carry `@media (prefers-reduced-motion: reduce)` overrides on
   top of the base contract. Base-contract assertions must read the BASE rule,
   not whichever declaration the naive parser saw last. */
export function baseRules(css, selector) {
  const found = rules(css, selector).filter((rule) => !rule.atRule);
  if (!found.length) throw new Error(`No CSS rule for selector: ${selector}`);
  return found;
}

export function maybeRule(css, selector) {
  return baseRules(css, selector).at(-1);
}

export function rule(css, selector) {
  const found = baseRules(css, selector);
  if (!found.length) throw new Error(`No CSS rule for selector: ${selector}`);
  return found[found.length - 1];
}

/* A declaration inside one rule body. Anchored to the start of a declaration so
   `transform` cannot match `transform-origin`. */
export function decl(body, property) {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = body.match(new RegExp(`(?:^|[;{])\\s*${escaped}\\s*:\\s*([^;]+)`, "m"));
  return match?.[1].trim();
}

export function varDeclarations(css) {
  const out = [];
  for (const match of stripComments(css).matchAll(/(?:^|[;{])\s*(--[\w-]+)\s*:\s*([^;]+)/gm)) {
    out.push({ name: match[1], value: match[2].trim() });
  }
  return out;
}

export function allVars(css) {
  return Object.fromEntries(varDeclarations(css).map(({ name, value }) => [name, value]));
}

export function referencedVars(css) {
  return new Set(
    [...stripComments(css).matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]),
  );
}

export function numbers(value) {
  return (String(value).match(/-?\d*\.?\d+/g) || []).map(Number);
}

export function durationMs(value) {
  return numbers(value)[0];
}

export function keyframeSteps(css, name) {
  return parseRules(rule(css, `@keyframes ${name}`).body);
}

export function keyframeStep(css, name, step) {
  const found = keyframeSteps(css, name).find((rule) => selectorsIn(rule).includes(step));
  if (!found) throw new Error(`No ${step} step in @keyframes ${name}`);
  return found;
}

/* Sheet reader for the tvOS style set: styles("tokens.css", "focus.css"). */
export function styles(...names) {
  return names.map((name) => readSrc(`tvos/styles/${name}`)).join("\n");
}
