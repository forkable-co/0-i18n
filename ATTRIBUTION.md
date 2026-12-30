# Translation attribution

Per-locale provenance of the translations in `locales/`, and the licence each came under.

`0-i18n` is **MPL-2.0** (see `LICENSE`). Translations **imported** from a third-party open-source
catalog keep their own licence and are credited here and in [`NOTICE`](NOTICE), per the licensing
standard (attribution) and the source licence (e.g. Apache-2.0 §4). English is the source text (the
key), not a translation, and is not listed.

| Locale | Source / translators | From | Licence |
|---|---|---|---|
| `fr` | Authored for plan0 (clean-room, from the English), migrated into 0-i18n | plan0 `web/i18n` | MPL-2.0 (this repo) |
| `mi` | Machine-assisted first pass (Claude), clean-room from the English — **pending fluent te reo Māori review** (see `drafts/mi/`) | written here | MPL-2.0 (this repo) |
| `sm` | Machine-assisted first pass (Claude), clean-room from the English — **pending fluent Gagana Sāmoa review** (see `drafts/sm/`) | written here | MPL-2.0 (this repo) |

## Importing from craft-i18n (storytold)

storytold's [`craft-i18n`](https://github.com/storytold/craft-i18n) is **Apache-2.0** (dual
`MIT OR Apache-2.0`) and licence-compatible with this repo. When a forked app (e.g. WordCraft →
`word0`) brings its craft translations, add a row per imported catalog recording:

- the **locale**;
- the **translators**, copied from craft-i18n's own `ATTRIBUTION.md` for that locale (keep the names
  and the "AI-assisted / not native-reviewed" notes — don't launder them);
- the **source commit**, `craft-i18n@<full-sha>`, and the craft app it came from;
- **licence** `Apache-2.0`.

`tools/import-from-craft.py` prints the row to paste here. See [`docs/importing.md`](docs/importing.md)
for the full procedure, including the plural-arity reconciliation craft imports need.

<!-- Imported rows go below. None yet. -->
