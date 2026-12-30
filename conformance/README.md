# Conformance — the anti-drift gate

Two runtimes read one format, so they can drift. This suite holds **one set of fixtures**
([`fixtures/*.json`](fixtures)) and two thin harnesses that run **the same cases** through each
runtime and assert identical output:

- [`rust/`](rust) — depends on `zero-i18n` (from `0-libs`), runs the cases, asserts.
- [`ts/`](ts) — depends on `@0/i18n` (from `0-ui`), runs the same cases, asserts.

CI runs both. A behaviour change that lands in only one runtime fails here. **Adding a case is how
you pin a behaviour into both runtimes at once** — write the fixture first, then make each runtime
pass it.

Each fixture case is self-contained (inline mini-catalogs), so the suite does not depend on
`locales/`. Format rules for `locales/` are a separate, offline check (`tools/validate.py`).

## Pinned runtimes

Both runtimes are pinned by rev in [`runtime-revs.env`](runtime-revs.env), the way apps pin
`0-libs` / `0-ui`. Bump both (or either) in lockstep when a runtime changes behaviour; a bump is
its own PR. The Rust rev also lives in [`rust/Cargo.toml`](rust/Cargo.toml) — keep the two in step.

## Running

```sh
# Rust — cargo fetches zero-i18n at the pinned rev
cd rust && STRICT=1 cargo run

# TS — clone @0/i18n at the pinned rev, then run on a Node with TS type-stripping (>= 22.18 / 23.6)
cd ts && ./fetch-runtime.sh && STRICT=1 node run.mjs
```

Both report `N passed, 0 failed` today (15 shared cases). `STRICT=1` (what CI uses) additionally
fails if a runtime cannot be loaded, so a silently-skipped suite can never look green.
