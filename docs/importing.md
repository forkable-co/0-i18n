# Importing translations from craft-i18n

When a 0-suite app is forked from a storytold Crafting App (e.g. WordCraft → `word0`,
GridCraft → the spreadsheet app), that app's translations already exist in
[`craft-i18n`](https://github.com/storytold/craft-i18n) across ~50 locales. craft-i18n is
**Apache-2.0** (dual `MIT OR Apache-2.0`), so we may reuse them **with attribution**. This is the
procedure.

> English is the **key** everywhere. A craft row transfers to our app only where the English source
> text is **identical** to what our app renders. The big cross-app win is the `common` promotion
> (step 5), not raw copying.

## 1. Point at a craft-i18n checkout

```sh
git clone https://github.com/storytold/craft-i18n ../craft-i18n
( cd ../craft-i18n && git rev-parse HEAD )   # record this SHA for attribution
```

## 2. Import one app's catalog, per locale

```sh
# dry run (prints what would import + anything needing manual work)
python3 tools/import-from-craft.py --craft-dir ../craft-i18n \
    --locale fr --craft-app wordcraft --our-app word0

# write it
python3 tools/import-from-craft.py --craft-dir ../craft-i18n \
    --locale fr --craft-app wordcraft --our-app word0 --write
```

- Only rows whose English key our app uses are imported — pass `--keys-from <file>` (one
  `context<TAB>source` per line, e.g. the app's extracted strings) to filter; `--all` imports every
  craft row (useful before the app's key list exists, but it over-imports).
- A row already in our catalog is left as-is (never overwrites our wording).
- The helper writes imported rows under an `# imported from craft-i18n@<sha>` header — these are
  **not** clean-room; don't carry the clean-room header onto them.

## 3. Reconcile plurals (the one real gotcha)

craft-i18n uses a **narrower plural model** than we do: its `@plural` rows carry the forms integers
0–1000 reach (French = 2: `one|other`), whereas we use the locale's **full CLDR categories**
(French = 3: `one|many|other`). So a craft French `@plural` row has one fewer form than our
validator requires.

The helper does **not** guess plural forms. It **skips** `@plural` rows whose form count ≠ our
locale's category count and reports them. Reconcile each by hand (or with a reviewer): re-emit the
forms for our full category set, filling a category craft lacks (e.g. French `many`) from craft's
`other` form — correct for every integer count craft covered, and the rare `many` case degrades to
the `other` wording exactly as craft did. `docs/catalog-format.md` lists the category order.

## 4. Record attribution

The helper prints a row for `ATTRIBUTION.md`. Paste it, and copy the **translator credits for that
locale from craft-i18n's own `ATTRIBUTION.md`** verbatim (including any "AI-assisted / not
native-reviewed" notes — don't launder provenance). Make sure `NOTICE` still lists craft-i18n.

## 5. Promote shared strings to `common` (the family win)

After ≥2 apps hold a catalog for a locale, run the additive promotion (ADR 0003): a string **two or
more apps use and translate alike** moves from the app catalogs into `common.tsv`; an app that
translates it differently keeps its own wording as an override. Never rewrite an existing `common`
row (`docs/adr/0003-shared-catalog-grows-additively.md`). This is what makes one language's work
serve the whole family.

## 6. Validate

```sh
python3 tools/validate.py
```

Fix every error before opening the PR. The import PR is **data only** — it adds no app code, and
(per the i18n standard) never blocks on translations.
