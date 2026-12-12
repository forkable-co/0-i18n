// TS conformance harness. Loads conformance/fixtures/*.json and runs each case through the
// @0/i18n runtime, asserting output === expected.
//
// The runtime is a checkout of 0-ui at the pinned rev (run ./fetch-runtime.sh first), or set
// ZERO_I18N_TS to a @0/i18n index.ts. Runs on a Node that strips TS types (>= 22.18 / 23.6).
//
//   ./fetch-runtime.sh && node run.mjs            # mismatches fail
//   ./fetch-runtime.sh && STRICT=1 node run.mjs   # also fail if the runtime can't load (CI uses this)

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(here, "..", "fixtures");
const strict = process.env.STRICT === "1";
const runtimePath =
  process.env.ZERO_I18N_TS ?? join(here, ".runtime", "packages", "i18n", "src", "index.ts");

let I18n;
try {
  ({ I18n } = await import(runtimePath));
} catch (e) {
  console.error(`ts conformance: cannot load @0/i18n from ${runtimePath}: ${e.message}`);
  console.error("run ./fetch-runtime.sh first, or set ZERO_I18N_TS.");
  process.exit(strict ? 1 : 0);
}

function buildEmbedded(c) {
  const byLocale = new Map();
  for (const [key, rows] of Object.entries(c.catalogs)) {
    const slash = key.indexOf("/");
    const locale = key.slice(0, slash);
    const name = key.slice(slash + 1);
    const tsv = rows.map((r) => r.join("\t")).join("\n");
    const entry = byLocale.get(locale) ?? ["", ""];
    if (name === "common") entry[0] = tsv;
    else if (name === c.app) entry[1] = tsv;
    byLocale.set(locale, entry);
  }
  return [...byLocale.entries()].map(([locale, [common, app]]) => [locale, common, app]);
}

function runCase(c) {
  const i18n = new I18n(buildEmbedded(c), c.locale);
  const { fn, context, source, count, args } = c.call;
  if (fn === "tn") {
    const { n: _n, ...extra } = args ?? {};
    return i18n.tn(source, count, extra);
  }
  if (fn === "tc") return i18n.tc(context ?? "", source, args);
  if (fn === "t") return context ? i18n.tc(context, source, args) : i18n.t(source, args);
  throw new Error(`unknown call fn '${fn}'`);
}

let pass = 0,
  fail = 0;
const failures = [];

for (const file of readdirSync(fixturesDir).filter((f) => f.endsWith(".json"))) {
  const { cases } = JSON.parse(readFileSync(join(fixturesDir, file), "utf8"));
  for (const c of cases) {
    try {
      const got = runCase(c);
      if (got === c.expected) pass++;
      else {
        fail++;
        failures.push(`${c.name}: got ${JSON.stringify(got)}, want ${JSON.stringify(c.expected)}`);
      }
    } catch (e) {
      fail++;
      failures.push(`${c.name}: threw ${e.message}`);
    }
  }
}

console.log(`ts conformance: ${pass} passed, ${fail} failed`);
for (const f of failures) console.error("  ✗ " + f);
process.exit(fail > 0 ? 1 : 0);
