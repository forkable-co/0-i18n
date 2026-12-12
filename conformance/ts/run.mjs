// TS conformance harness. Loads conformance/fixtures/*.json and runs each case through the
// @0/i18n runtime, asserting output === expected. Runnable with plain `node run.mjs` today; the
// real runtime call is marked TODO(wire-runtime).
//
//   node run.mjs            # pending cases are reported, exit 0 (scaffold mode)
//   STRICT=1 node run.mjs   # pending cases fail (use once @0/i18n is wired)

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(here, "..", "fixtures");
const strict = process.env.STRICT === "1";

// TODO(wire-runtime): import { makeI18n } from "@0/i18n" and build an instance from case.catalogs,
// then call t / tc / tn. Until then, throw Pending so cases are reported, not silently passed.
class Pending extends Error {}
function runCase(_c) {
  throw new Pending();
}

let pass = 0, fail = 0, pending = 0;
const failures = [];

for (const file of readdirSync(fixturesDir).filter((f) => f.endsWith(".json"))) {
  const { cases } = JSON.parse(readFileSync(join(fixturesDir, file), "utf8"));
  for (const c of cases) {
    try {
      const got = runCase(c);
      if (got === c.expected) pass++;
      else { fail++; failures.push(`${file} › ${c.name}: got ${JSON.stringify(got)}, want ${JSON.stringify(c.expected)}`); }
    } catch (e) {
      if (e instanceof Pending) pending++;
      else { fail++; failures.push(`${file} › ${c.name}: threw ${e.message}`); }
    }
  }
}

console.log(`ts conformance: ${pass} passed, ${fail} failed, ${pending} pending (runtime not wired)`);
for (const f of failures) console.error("  ✗ " + f);

if (fail > 0) process.exit(1);
if (pending > 0 && strict) { console.error("pending cases are failures under STRICT=1"); process.exit(1); }
process.exit(0);
