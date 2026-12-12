# Lookup code lives in the runtime repos; 0-i18n holds only data

The catalog parser, lookup, plural selection, locale matching and pseudo-locale live in the
runtime crates/packages:

- **`zero-i18n`** in [`0-libs`](https://github.com/forkable-co/0-libs) — the Rust runtime, for the
  Rust backends (`type0`, `data0`, `0-core`) and the zero-runtime embeddable widget.
- **`@0/i18n`** in [`0-ui`](https://github.com/forkable-co/0-ui) — the TypeScript runtime, for the
  React app surfaces.

This repository holds **only catalogs, the glossary, the format spec, and the CI that checks them.**
Apps embed the catalogs **at build time** from `ZERO_I18N_DIR` (as the suite already does for other
build-time assets) and **never list `0-i18n` in `Cargo.toml` or `package.json`.**

## Why

- **The suite already ships two runtimes, one per stack.** The Rust runtime belongs in `0-libs`
  (naming rule 2: shared crates live there, named `zero-<area>`); the TS runtime belongs in `0-ui`
  (the frontend substrate). Apps already pin both repos by one `rev`, so the code costs **no new
  dependency**.
- **The data stays optional.** A git/npm dependency on `0-i18n` would make every build — offline,
  in a fork, on a mirror — need it. An env var does not: unset means English-only but still
  builds. `ZERO_I18N_REQUIRED=1` turns a missing checkout into a hard error for releases.
- **One format, two readers, proven equal.** Because neither runtime owns the format, they can
  drift. The [`conformance/`](../../conformance) suite in *this* repo runs **both** runtimes over
  shared fixtures and asserts identical output — the anti-drift gate lives with the data, not with
  either runtime.

## Considered options

- **Code copied into each app**: rejected — copies drift (this is the failure craft-i18n records
  for its own apps).
- **Code in this repository, consumed as a dependency**: rejected — adds a dependency per stack and
  makes the data repo mandatory for every build.
- **Rust runtime in `0-i18n` instead of `0-libs`**: rejected — it would need a carve-out from
  naming rule 2 and split the Rust-shared surface across two repos. Keeping `zero-i18n` in `0-libs`
  needs no amendment; cross-runtime agreement is held by the conformance suite regardless of where
  the runtimes live.

## Reference

Adapted from storytold/craft-i18n
[ADR 0002](https://github.com/storytold/craft-i18n/blob/main/docs/adr/0002-runtime-in-craft-libs-data-in-craft-i18n.md).
We follow its split and its build-time-embedding model; our only divergence is the second (TS)
runtime, which `0-libs` cannot host, so it lives in `0-ui`.
