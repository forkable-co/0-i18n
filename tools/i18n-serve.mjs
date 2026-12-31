#!/usr/bin/env node
// i18n-serve — emit an app's catalog chunks for INSTALL-TIME central serving.
//
// The install-time counterpart of an app's `web/scripts/i18n-build.mjs`. That
// script embeds catalogs into the SPA bundle at *image-build* time, so every
// image bakes every locale — which does not scale as the catalog count grows and
// a turnkey install only wants a few. This script runs at *install* time instead:
// a chart init-container clones this repo at the pinned ref and runs
//
//   node tools/i18n-serve.mjs --app grid0 --out /i18n --locales en,mi
//
// writing exactly the same chunk shape the @0/i18n runtime expects, into a volume
// the app server then serves at /app/i18n/*. The app image carries no catalogs;
// adding a locale is a chart value flip + ref bump, not an image rebuild. This is
// the single source of the emit FORMAT; keep it in step with i18n-build.mjs (they
// write byte-identical chunks for the same locale).
//
// Output (into --out):
//   locales.json        the index: [{ locale, name }] for every emitted locale
//   <locale>.json       one chunk per locale: { embedded: [[locale, commonTsv, appTsv], …] }
//
// A locale is emitted only if it has the app's own catalog (locales/<locale>/<app>.tsv),
// so we never offer a language that has only shared strings. A regional locale
// (e.g. pt-BR) also embeds its base (pt) when present, exactly like i18n-build.
// `en` in --locales is ignored: English is the key, not a catalog, and is always
// available at runtime. --locales omitted ⇒ every locale that has the app catalog.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

// The 0-i18n checkout root: --src, else the repo this script lives in.
const SRC = arg("src", join(dirname(fileURLToPath(import.meta.url)), ".."));
const APP = arg("app");
const OUT = arg("out");
const LOCALES_ARG = arg("locales"); // comma-separated allowlist, or null for all

if (!APP || !OUT) {
  console.error("usage: node tools/i18n-serve.mjs --app <name> --out <dir> [--locales en,mi] [--src <0-i18n dir>]");
  process.exit(1);
}

const localesDir = join(SRC, "locales");
if (!existsSync(localesDir)) {
  console.error(`i18n-serve: no locales/ under ${SRC} — is --src a 0-i18n checkout?`);
  process.exit(1);
}

// The requested allowlist (minus en, which is never a catalog). null ⇒ all.
const want = LOCALES_ARG
  ? new Set(LOCALES_ARG.split(",").map((s) => s.trim()).filter((s) => s && s !== "en"))
  : null;

function read(path) {
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

/** The `@id\tlanguage.name\t<name>` value from either catalog, or the code. */
function languageName(common, app, locale) {
  for (const tsv of [app, common]) {
    for (const line of tsv.split("\n")) {
      const c = line.split("\t");
      if (c[0] === "@id" && c[1] === "language.name" && c[2]) return c[2];
    }
  }
  return locale;
}

/** (locale, commonTsv, appTsv) tuples for a locale, plus its base when regional. */
function embeddedFor(locale) {
  const tuples = [];
  const add = (loc) => {
    tuples.push([loc, read(join(localesDir, loc, "common.tsv")), read(join(localesDir, loc, `${APP}.tsv`))]);
  };
  add(locale);
  const dash = locale.lastIndexOf("-");
  if (dash > 0) {
    const last = locale.slice(dash + 1);
    const isRegion = /^[a-z]{2}$/.test(last) || /^[0-9]{3}$/.test(last);
    const base = locale.slice(0, dash);
    if (isRegion && existsSync(join(localesDir, base))) add(base);
  }
  return tuples;
}

const index = [];
const chunks = {};
const missing = [];

for (const entry of readdirSync(localesDir, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
  const locale = entry.name;
  if (want && !want.has(locale)) continue;
  // Offer a locale only if it has the app's own catalog.
  if (!existsSync(join(localesDir, locale, `${APP}.tsv`))) continue;
  const embedded = embeddedFor(locale);
  const [, common, app] = embedded[0];
  index.push({ locale, name: languageName(common, app, locale) });
  chunks[locale] = { embedded };
}

// A requested locale we could not emit (no <app>.tsv) is worth flagging: the
// install asked for a language this app has no catalog for. Not fatal — the app
// simply won't offer it — but the operator should know their tick had no effect.
if (want) {
  for (const loc of want) if (!chunks[loc]) missing.push(loc);
}

// Clear the output dir's CONTENTS (idempotent re-run) without removing OUT
// itself — at install it is a mount point (an emptyDir volume), which cannot be
// rmdir'd (EBUSY).
mkdirSync(OUT, { recursive: true });
for (const e of readdirSync(OUT)) rmSync(join(OUT, e), { recursive: true, force: true });
for (const { locale } of index) {
  writeFileSync(join(OUT, `${locale}.json`), JSON.stringify(chunks[locale]) + "\n");
}
writeFileSync(join(OUT, "locales.json"), JSON.stringify(index, null, 2) + "\n");

console.error(
  `i18n-serve: ${APP} → ${OUT}: ${index.length} locale(s) [${index.map((i) => i.locale).join(", ") || "none"}]` +
  (missing.length ? `; requested but no ${APP} catalog: ${missing.join(", ")}` : "")
);
