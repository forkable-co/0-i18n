#!/usr/bin/env node
// i18n-codemod — wrap the mechanical cases in t() when retrofitting an app.
//
// A one-shot retrofit tool (not run in CI — that's i18n-lint.mjs). It wraps the
// bulk of an app's user-facing strings so the hand-finish is only the judgment
// cases (interpolated sentences, ternaries, object-literal option tables, error
// messages — which it deliberately leaves alone and, for mixed text, reports).
//
// Usage: node tools/i18n-codemod.mjs <appWebDir> <file.tsx> [file2.tsx ...]
//   e.g. node tools/i18n-codemod.mjs ../myapp/web src/App.tsx src/dialogs.tsx
// Loads the target project's own `typescript` for a faithful TSX parse.
//
// Wraps:
//   • JSX text nodes that are pure text (parent has NO {expression} children) and
//     contain a letter → `{t("…")}` (surrounding whitespace preserved; internal
//     whitespace collapsed for the key).
//   • string-literal values of these JSX attributes: aria-label, ariaLabel,
//     placeholder, title, label → `attr={t("…")}`.
// Adds `import { t } from "./i18n";` after the last import if any edit was made.
//
// Does NOT touch: object-literal properties (so ribbon/option DATA tables keep
// English keys, translated at render BY HAND), JSX {expressions}, attributes
// outside the whitelist, or parents that mix text + expressions (reported as
// SKIPPED — a sentence with an interpolation must become ONE t() call by hand).
// After running: hand-finish the SKIPPED items + verify with i18n-lint.mjs.

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const [, , webDir, ...files] = process.argv;
if (!webDir || files.length === 0) {
  console.error("usage: node i18n-codemod.mjs <appWebDir> <file.tsx> [file2.tsx ...]");
  process.exit(1);
}
const require = createRequire(join(resolve(webDir), "package.json"));
const ts = require("typescript");

const ATTRS = new Set(["aria-label", "ariaLabel", "placeholder", "title", "label"]);
const hasLetter = (s) => /[A-Za-z]/.test(s);
const key = (s) => s.replace(/\s+/g, " ").trim();

let totalWrapped = 0;
let totalSkipped = 0;

for (const rel of files) {
  const path = resolve(webDir, rel);
  const text = readFileSync(path, "utf8");
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  const skipped = [];
  let lastImportEnd = 0;
  let alreadyImportsT = false;

  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      lastImportEnd = Math.max(lastImportEnd, node.getEnd());
      const spec = node.moduleSpecifier.getText(sf);
      if (spec === '"./i18n"' || spec === "'./i18n'") {
        const b = node.importClause?.namedBindings;
        if (b && ts.isNamedImports(b) && b.elements.some((e) => e.name.text === "t"))
          alreadyImportsT = true;
      }
    }

    if (node.kind === ts.SyntaxKind.JsxText) {
      const raw = node.getText(sf);
      const k = key(raw);
      const parent = node.parent;
      const siblings =
        parent && (ts.isJsxElement(parent) || ts.isJsxFragment(parent)) ? parent.children : [];
      const mixed = siblings.some((c) => c.kind === ts.SyntaxKind.JsxExpression);
      if (k && hasLetter(k)) {
        if (mixed) {
          skipped.push(`  JSX text (mixed with {expr}): ${JSON.stringify(k).slice(0, 60)}`);
        } else {
          const lead = raw.match(/^\s*/)[0];
          const trail = raw.match(/\s*$/)[0];
          edits.push({
            start: node.getStart(sf),
            end: node.getEnd(),
            repl: `${lead}{t(${JSON.stringify(k)})}${trail}`,
          });
        }
      }
    }

    if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(sf);
      const init = node.initializer;
      if (ATTRS.has(name) && ts.isStringLiteral(init) && hasLetter(init.text)) {
        edits.push({
          start: init.getStart(sf),
          end: init.getEnd(),
          repl: `{t(${JSON.stringify(init.text)})}`,
        });
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(sf);

  if (edits.length === 0) {
    console.log(`${rel}: no edits.${skipped.length ? ` (${skipped.length} skipped)` : ""}`);
    if (skipped.length) console.log(skipped.join("\n"));
    continue;
  }

  edits.sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of edits) out = out.slice(0, e.start) + e.repl + out.slice(e.end);

  if (!alreadyImportsT) {
    const imp = '\nimport { t } from "./i18n";';
    if (lastImportEnd > 0) out = out.slice(0, lastImportEnd) + imp + out.slice(lastImportEnd);
    else out = `import { t } from "./i18n";\n` + out;
  }

  writeFileSync(path, out);
  totalWrapped += edits.length;
  totalSkipped += skipped.length;
  console.log(`${rel}: wrapped ${edits.length}, skipped ${skipped.length}`);
  if (skipped.length) console.log(skipped.join("\n"));
}

console.log(`\nTOTAL: wrapped ${totalWrapped}, skipped(manual) ${totalSkipped}`);
