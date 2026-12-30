#!/usr/bin/env node
// i18n-extract — list the (context, source) keys an app routes through t()/tc()/tn().
//
// The third frontend i18n tool (alongside i18n-lint.mjs and i18n-codemod.mjs). It
// produces the English KEY inventory for an app — the seed for authoring that app's
// catalogs here in 0-i18n (locales/<lang>/<app>.tsv) and the `--keys-from` input
// docs/importing.md expects. Output is TSV on stdout: `context <TAB> source`, the
// same shape as a catalog row minus the translation; summary on stderr.
//
// Two sources of keys, both resolved from the AST (not regex), so it matches what
// the runtime actually looks up:
//   1. Direct literal calls:  t("Save")  tc("menu","Preview")  tn("{n} card","{n} cards", n)
//      Also string literals inside a ternary argument (t(cond ? "A" : "B")).
//   2. Label tables (the rule-9 pattern i18n-lint/​codemod leave alone): a dynamic
//      call like t(col.label) tells us the property `label` holds English KEYS; the
//      tool then harvests string-literal values of those t()-fed properties from
//      object literals. Values that look like identifiers/ids rather than UI text
//      (no letter, camelCase, dotted, a URL, a bare number) are dropped as noise
//      unless --suspect is passed; the count dropped is reported.
//
// Usage:
//   node tools/i18n-extract.mjs <appWebDir> [--ts <typescriptDir>] [--suspect]
//     e.g.  node tools/i18n-extract.mjs ../word0/web > /tmp/word0.keys.tsv
//   Loads the app's own `typescript` (faithful TSX parse); --ts points at a
//   typescript install for an app whose node_modules aren't present.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, resolve } from "node:path";

const argv = process.argv.slice(2);
const SUSPECT = argv.includes("--suspect");
const tsIdx = argv.indexOf("--ts");
const TS_DIR = tsIdx >= 0 ? argv[tsIdx + 1] : null;
const positional = argv.filter((a, i) => !a.startsWith("--") && !(tsIdx >= 0 && i === tsIdx + 1));
const WEB = positional[0] ? resolve(positional[0]) : null;
if (!WEB) {
  console.error("usage: node i18n-extract.mjs <appWebDir> [--ts <typescriptDir>] [--suspect]");
  process.exit(1);
}
const SRC = join(WEB, "src");

// Load typescript: the app's own, else --ts, else give a clear error.
let ts;
try {
  ts = createRequire(join(WEB, "package.json"))("typescript");
} catch {
  if (TS_DIR) try { ts = createRequire(join(resolve(TS_DIR), "package.json"))("typescript"); } catch {}
}
if (!ts && TS_DIR) {
  try { ts = (await import(resolve(TS_DIR, "lib/typescript.js"))).default; } catch {}
}
if (!ts) {
  console.error(`i18n-extract: could not load 'typescript'. Install the app's deps, or pass --ts <dir containing node_modules/typescript or a typescript package>.`);
  process.exit(2);
}

const SKIP_DIRS = new Set(["i18n", "generated", "wasm", "node_modules"]);
const FNS = new Set(["t", "tc", "tn"]);
const hasLetter = (s) => /[A-Za-z]/.test(s);
const encode = (v) => v.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t");

// A harvested TABLE value that looks like an identifier/id, not UI text.
function idLike(s) {
  if (!hasLetter(s)) return true;
  if (/^https?:\/\//.test(s)) return true;
  if (!/\s/.test(s)) {
    if (/[a-z][A-Z]/.test(s)) return true;          // camelCase
    if (/^[a-z0-9]+([._-][a-z0-9]+)+$/.test(s)) return true; // dotted/snake/kebab id
    if (/^[a-z0-9]{1,3}$/.test(s)) return true;      // tiny token (fx, org, id)
  }
  return false;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p, out); }
    else if (/\.(ts|tsx)$/.test(name) && !/\.d\.ts$/.test(name)) out.push(p);
  }
  return out;
}

// String literals reachable as a "value" expression: the literal itself, a
// no-substitution template, or either arm of a ternary. Else [] (dynamic).
function literals(node) {
  if (!node) return [];
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isParenthesizedExpression(node)) return literals(node.expression);
  if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)];
  return [];
}
// The property name if `node` is `a.b` / `a?.b` (a label-table access), else null.
function accessedProp(node) {
  let n = node;
  while (n && ts.isParenthesizedExpression(n)) n = n.expression;
  if (n && ts.isPropertyAccessExpression(n)) return n.name.text;
  return null;
}

const rows = new Map();     // "ctx\tsrc" -> Set(origin: 'call' | 'table')
const propsFed = new Map(); // propName -> count
let calls = 0, unresolved = 0;
const add = (ctx, src, origin) => {
  if (!src) return;
  const k = ctx + "\t" + src;
  if (!rows.has(k)) rows.set(k, new Set());
  rows.get(k).add(origin);
};
const recordProp = (expr) => {
  const p = accessedProp(expr);
  if (p) propsFed.set(p, (propsFed.get(p) || 0) + 1);
  else unresolved++;
};

const files = walk(SRC);
const sources = files.map((p) => {
  const text = readFileSync(p, "utf8");
  return [p, ts.createSourceFile(p, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)];
});

// Pass 1: calls.
for (const [, sf] of sources) {
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && FNS.has(node.expression.text)) {
      const fn = node.expression.text, a = node.arguments;
      calls++;
      if (fn === "t") {
        const ls = literals(a[0]);
        if (ls.length) ls.forEach((s) => add("", s, "call"));
        else recordProp(a[0]);
      } else if (fn === "tc") {
        const ctx = a[0] && (ts.isStringLiteral(a[0]) || ts.isNoSubstitutionTemplateLiteral(a[0])) ? a[0].text : null;
        const ls = literals(a[1]);
        if (ctx != null && ls.length) ls.forEach((s) => add(ctx, s, "call"));
        else if (ls.length) ls.forEach((s) => add("", s, "call")); // non-literal context: keep source, plain
        else unresolved++;
      } else { // tn
        const one = literals(a[0]), other = literals(a[1]);
        if (one.length === 1 && other.length === 1) add("@plural", one[0] + "|" + other[0], "call");
        else unresolved++;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// Pass 2: harvest object-literal values of properties that were fed to t().
let dropped = 0;
const propSet = new Set(propsFed.keys());
if (propSet.size) {
  for (const [, sf] of sources) {
    const visit = (node) => {
      if (ts.isPropertyAssignment(node)) {
        const name = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null;
        if (name && propSet.has(name)) {
          for (const s of literals(node.initializer)) {
            if (!SUSPECT && idLike(s)) { dropped++; continue; }
            add("", s, "table");
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
}

const keys = [...rows.keys()].sort();
for (const k of keys) {
  const [ctx, src] = k.split("\t");
  process.stdout.write(ctx + "\t" + encode(src) + "\n");
}
const tableOnly = [...rows.values()].filter((o) => !o.has("call")).length;
const props = [...propsFed.entries()].sort((a, b) => b[1] - a[1]).map(([p, c]) => `${p}×${c}`).join(" ");
console.error(
  `${relative(process.cwd(), WEB)}: ${files.length} files, ${calls} t/tc/tn calls, ` +
  `${keys.length} unique keys (${tableOnly} from label-tables only), ${unresolved} dynamic unresolved` +
  (dropped ? `, ${dropped} id-like table values dropped (use --suspect to keep)` : "") +
  (props ? `\n  properties fed to t(): ${props}` : "")
);
