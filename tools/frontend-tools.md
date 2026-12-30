# Frontend i18n tools

The shared tooling that keeps every 0-suite SPA's UI strings translatable (the
0-contrib **Time & i18n** standard). Catalog data lives in `../locales`; these
tools operate on an **app's** `web/` tree.

Both load the *target app's* own `typescript` (so they parse TSX exactly as the
app does); run them from an app that has `node_modules` installed.

## `i18n-lint.mjs` — the CI gate (keeps i18n current)

Fails the build if a **JSX text node**, or a string-literal
`aria-label`/`placeholder`/`title`/`label` attribute, isn't routed through the
shared `t()` runtime. Low-noise: it does **not** flag object-literal `label:`
keys (ribbon/option tables that keep English keys, translated at their render
site). A genuinely non-translatable literal (e.g. a brand wordmark) is exempted
with an inline `i18n-ignore` comment on the same line.

Each app **copies this into `web/scripts/i18n-lint.mjs`** and wires it into its
`typecheck` (and `build`, if build calls `tsc` directly) so it runs in web-ci:

```jsonc
// web/package.json
"typecheck": "node scripts/i18n-build.mjs && node scripts/i18n-lint.mjs && tsc --noEmit",
"i18n:lint": "node scripts/i18n-lint.mjs"
```

Copied in, it checks its own `../src`. It also runs standalone for an ad-hoc
check: `node tools/i18n-lint.mjs ../<app>/web`.

## `i18n-codemod.mjs` — one-shot retrofit

Wraps the mechanical bulk of an app's strings in `t()` (JSX text + the four
attributes above) and adds the import, so retrofitting a new/forked app is a
script run + a short hand-finish rather than a per-string grind:

```sh
node tools/i18n-codemod.mjs ../<app>/web src/App.tsx src/dialogs.tsx src/Ribbon.tsx
```

It leaves the **judgment cases** for you (it reports the ones it SKIPPED):
interpolated sentences (`t("Page {n}", { n })`), ternary/error-message literals,
and object-literal option tables (translate those at the render site, keeping the
English text as the key). Finish, then run `i18n-lint.mjs` until clean.

## `i18n-extract.mjs` — the key inventory

Lists the `(context, source)` keys an app routes through `t()`/`tc()`/`tn()` — the
English KEY inventory. It is the seed for authoring that app's catalogs here
(`locales/<lang>/<app>.tsv`) and the `--keys-from` input in
[`importing.md`](importing.md). Output is TSV on stdout (`context <TAB> source`, a
catalog row minus the translation); a summary goes to stderr.

```sh
node tools/i18n-extract.mjs ../<app>/web > /tmp/<app>.keys.tsv
```

AST-based (not regex), so it matches what the runtime looks up. It captures two
kinds of key:

- **Direct literal calls** — `t("Save")`, `tc("menu","Preview")`,
  `tn("{n} card","{n} cards", n)`, and string literals in a ternary argument.
- **Label tables** — the rule-9 pattern `i18n-lint`/`i18n-codemod` leave alone: a
  dynamic `t(col.label)` tells it the property `label` holds English keys, so it
  then harvests string-literal values of the t()-fed properties from object
  literals. Values that look like identifiers (camelCase, dotted, a URL, a bare
  number) are dropped as noise and counted; pass `--suspect` to keep them.

Like the others it loads the app's own `typescript`; for an app whose
`node_modules` aren't installed, point `--ts <dir>` at any suite typescript.

## Wiring a new app (the full picture)

1. Add the `@0/i18n` runtime + `web/scripts/i18n-build.mjs` + `web/src/i18n/`
   (copy an existing app, e.g. file0) and a `.0-i18n-ref` pin.
2. Wrap strings — `i18n-codemod.mjs` for the bulk, then hand-finish.
3. Copy `i18n-lint.mjs` into `web/scripts/` and wire it into `typecheck`/`build`.
4. Extract the key inventory — `i18n-extract.mjs ../<app>/web` — to seed catalogs,
   then author translations as `../locales/<lang>/<app>.tsv` here in 0-i18n (optional;
   English is the default until a catalog exists).
