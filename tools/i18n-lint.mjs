#!/usr/bin/env node
// i18n-lint — fail if a user-facing string isn't wrapped in t().
//
// The suite's i18n enforcement gate (0-contrib standard "Time & i18n"). It fails
// the build when a JSX text node, or a string-literal `aria-label`/`placeholder`/
// `title`/`label` attribute, isn't routed through the shared `t()` runtime — so a
// new un-translated string can't merge.
//
// Precise + low-noise by design — it mirrors what the i18n codemod wraps, and does
// NOT look at object-literal `label:` keys (ribbon/option tables that keep English
// KEYS, translated at their render site). A genuinely non-translatable literal
// (e.g. a brand wordmark) is exempted with an inline `i18n-ignore` comment.
//
// Usage — two modes:
//   • In an app (copied to web/scripts/): wire into `typecheck`/`build` as
//       "node scripts/i18n-lint.mjs"      → checks ../src (its own web).
//   • Standalone from this repo:
//       node tools/i18n-lint.mjs <appWebDir>   → checks <appWebDir>/src.
// Loads the target project's own `typescript` for a faithful TSX parse.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// webDir: an explicit arg (standalone), else the parent of this script (in-app).
const WEB = process.argv[2]
  ? resolve(process.argv[2])
  : join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(WEB, "src");
const require = createRequire(join(WEB, "package.json"));
const ts = require("typescript");

const ATTRS = new Set(["aria-label", "ariaLabel", "placeholder", "title", "label"]);
const hasLetter = (s) => /[A-Za-z]/.test(s);
// The i18n runtime itself carries the one intentional literal ("English").
const SKIP_DIRS = new Set(["i18n", "generated", "wasm"]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(p, out);
    } else if (/\.tsx$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

const violations = [];
for (const path of walk(SRC)) {
  const text = readFileSync(path, "utf8");
  const lines = text.split("\n");
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const at = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  // Escape hatch for a genuinely non-translatable literal (e.g. a brand wordmark):
  // put `i18n-ignore` in a comment on the same line.
  const ignored = (line) => (lines[line - 1] || "").includes("i18n-ignore");
  const add = (node, what) => {
    const line = at(node);
    if (!ignored(line)) violations.push({ path, line, what });
  };
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) {
      const k = node.getText(sf).replace(/\s+/g, " ").trim();
      if (k && hasLetter(k)) add(node, `JSX text "${k.slice(0, 50)}"`);
    }
    if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(sf);
      if (ATTRS.has(name) && ts.isStringLiteral(node.initializer) && hasLetter(node.initializer.text)) {
        add(node, `${name}="${node.initializer.text.slice(0, 50)}"`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

if (violations.length) {
  console.error(`i18n-lint: ${violations.length} un-translated user-facing string(s) — wrap in t():\n`);
  for (const v of violations) console.error(`  ${relative(WEB, v.path)}:${v.line}  ${v.what}`);
  console.error("\n(If a literal is genuinely not user-facing, move it out of JSX text / the flagged attribute, or mark the line with an `i18n-ignore` comment.)");
  process.exit(1);
}
console.log("i18n-lint: ok — all user-facing strings are translated.");
