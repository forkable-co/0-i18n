# 0-i18n

Shared translations and terminology for the forkable-co **0 suite**. This repository holds **data
only** — the TSV catalogs, the glossary, the format spec, and the CI that checks them. The lookup
code lives elsewhere and is shared like the rest of the suite's substrate:

| Layer | Lives in | Name | Consumed by |
|-------|----------|------|-------------|
| **Catalogs + glossary + CI** | **this repo** (`0-i18n`) | — | embedded at build time |
| **Rust runtime** | [`0-libs`](https://github.com/forkable-co/0-libs) | `zero-i18n` (`zero_i18n`) | Rust apps (`type0`, `data0`, `0-core`) + the zero-runtime widget |
| **TS runtime** | [`0-ui`](https://github.com/forkable-co/0-ui) | `@0/i18n` | the React app surfaces |

> **The rule that keeps this safe:** `0-i18n` is **fully optional**. An app builds, tests and runs
> without it — in English. Point an app at a checkout and it embeds the catalogs. A build with no
> checkout still builds offline, in a fork, or on a mirror. See
> [`docs/adr/0002`](docs/adr/0002-runtime-in-0-libs-and-0-ui-data-here.md).

This mirrors the structure of storytold's [`craft-i18n`](https://github.com/storytold/craft-i18n):
we replicate its **format and tooling**, never its translation content (see the clean-room note in
every catalog header and [`GLOSSARY.md`](GLOSSARY.md)).

## Layout

```
locales/<locale>/common.tsv    shared strings — the suite-wide terminology layer
locales/<locale>/<app>.tsv     one app's strings and its overrides of shared ones
drafts/<locale>/<catalog>.tsv  rows shown but not yet accepted by a reviewer
GLOSSARY.md                    terminology decisions (what a shared term means, and why)
docs/catalog-format.md         the format every catalog obeys (CI enforces it)
docs/adr/                      architecture decisions
tools/validate.py             offline format checker (the primary CI gate; no network, no runtime)
conformance/                   fixtures + harnesses that run BOTH runtimes and assert they agree
```

## How an app consumes it

Apps **never list `0-i18n` in `Cargo.toml` or `package.json`.** They point a build-time env var at a
checkout, exactly as the runtime docs describe:

```sh
git clone https://github.com/forkable-co/0-i18n ../0-i18n
ZERO_I18N_DIR=$PWD/../0-i18n cargo build --release     # Rust: zero-i18n's build.rs embeds the catalogs
ZERO_I18N_DIR=$PWD/../0-i18n pnpm build                # TS:  @0/i18n's build step embeds them as chunks
```

- **Unset** (default): English-only, builds offline.
- **Set to a checkout**: the catalogs for the app's own locales are embedded.
- **`ZERO_I18N_REQUIRED=1`**: a missing/invalid checkout is a hard error. Releases set it, so a
  release never ships English-only by accident.

The runtime, not this repo, performs the `<locale-with-region>` → `<base>` → English fallback.

## Standardising terminology

Shared strings live in `common.tsv`; an app overrides a shared string only by putting its own
wording in its `<app>.tsv`. The shared catalog grows **additively** — migrating an app never
rewrites an existing shared row. See [`docs/adr/0003`](docs/adr/0003-shared-catalog-grows-additively.md)
and [`GLOSSARY.md`](GLOSSARY.md).

MPL-2.0.
