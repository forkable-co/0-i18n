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

## Status

Both harnesses are **skeletons**: they load and parse the fixtures and compile/run standalone
today. The single call into the real runtime is marked `TODO(wire-runtime)` in each — unblock it
when `zero-i18n` / `@0/i18n` land, by pointing the dependency at the runtime and replacing the
stub lookup with the real one.
