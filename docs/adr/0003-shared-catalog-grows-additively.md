# The shared catalog grows additively

Migrating an app into the shared catalog never changes an existing `common.tsv` row. Where a new
app would translate a shared string differently, its wording becomes an **override in its own
`<app>.tsv`**, not an edit to the shared row. New shared strings are promoted only from strings the
shared catalog does not already hold: used by two or more apps and translated alike in most of the
locales they share.

## Why

Re-seeding `common.tsv` each time an app moves would flip "winning" translations and churn every
already-migrated app's overrides, re-reviewing strings that were already reviewed. Additive growth
keeps earlier apps stable: an app gains a shared translation for a string it previously showed in
English, and where it means something different by that English it keeps an override, so a homograph
never shows another app's meaning.

## Rules

- **`@msg` rows are never promoted.** An `@msg` is a template that matches runtime messages; a
  generic one (`{path}: {e}`) in `common.tsv` would match other apps' messages. `@msg` rows stay in
  each app's catalog even when several apps share them.
- **Corrections change a shared row in place.** A shared row wrong in *every* app that uses it (a
  wrong meaning, a misspelling, broken grammar, untranslated English, the wrong script) is fixed
  where it stands — an override would leave every other app showing the error. The PR lists each
  corrected row with its error and a reviewer confirms each. A *preference* (a synonym, formal vs
  informal address) is an override, never a correction. Shared rows are never deleted.
- **A correction reaches regional locales that fall back to the row.** Any override or regional row
  now identical to the corrected text is redundant and the checker rejects it, so the same PR
  removes it.

## Reference

Adapted from storytold/craft-i18n
[ADR 0003](https://github.com/storytold/craft-i18n/blob/main/docs/adr/0003-shared-catalog-grows-additively.md),
including its `@msg` and corrections amendments.
