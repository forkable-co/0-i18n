# TSV catalogs, keyed by the English source text

Each string is a TAB-separated row `context <TAB> English <TAB> translation`, and the **English
source text is the key**. There are no English catalogs: a missing translation falls back to the
key itself.

## Why

- **No id to invent or keep in sync.** `t!("Save")` carries its own key. A feature PR adds the
  English and ships; translations arrive later without touching feature code.
- **A missing translation is harmless.** The key *is* a correct English string, so a gap shows
  English, never a raw id like `btn.save`.
- **Diffable and reviewable.** Line-oriented TSV reviews as plain text and merges without a tool.
- **Format-stable across runtimes.** The same file feeds the Rust and the TS runtime; neither owns
  the format.

## Considered options

- **Numeric or dotted ids** (`btn.save`): rejected — an id to mint, wire and keep unique, and a gap
  shows the id.
- **JSON/YAML message bundles**: rejected — nests and reorders under formatters, so diffs are noisy
  and merges conflict; TSV stays one row per string.

Contexts and the `@plural`/`@id`/`@msg` conventions layer onto this without changing the key rule
(see [`catalog-format.md`](../catalog-format.md)).
