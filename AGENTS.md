# AGENTS.md — 0-i18n

**This repo holds data only** (catalogs + glossary + CI). The lookup code is elsewhere:
`zero-i18n` in `0-libs` (Rust) and `@0/i18n` in `0-ui` (TypeScript). See
[`docs/adr/0002`](docs/adr/0002-runtime-in-0-libs-and-0-ui-data-here.md).

## Working here

- Edit catalogs under `locales/`. The format is in [`docs/catalog-format.md`](docs/catalog-format.md);
  `python3 tools/validate.py` checks it, and CI runs it on every PR.
- **Clean room:** write every entry from the plain meaning of the English, in ordinary computing
  vocabulary. Never consult or copy another product's localisation, string table or translated UI.
- The shared catalog (`common.tsv`) grows **additively** — never rewrite an existing shared row;
  an app that disagrees adds an override in its `<app>.tsv`. See
  [`docs/adr/0003`](docs/adr/0003-shared-catalog-grows-additively.md).
- A feature PR in an *app* adds the English string only. Translations land here, later, and never
  block an app PR or release — a missing translation shows English.
- Changing a behaviour of the runtimes? Add a case to `conformance/fixtures/` first; it pins the
  behaviour into both runtimes at once.

## Suite standards

Follows the forkable-co `0-contrib` standards (git workflow, conventional commits, naming).
`time-and-i18n.md` there is the authority for the i18n rules the apps must follow.

> TODO: wire the `0-contrib` AGENTS.md render + `check-agents` drift gate (as the other platform
> repos do) once this repo is pushed and has its `.0-contrib-ref` pin.
