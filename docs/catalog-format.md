# Catalog format

A catalog is one locale's translations of a set of strings: `locales/<locale>/common.tsv` for
shared strings, `locales/<locale>/<app>.tsv` for one app's strings and its overrides of shared
ones. `tools/validate.py` checks every rule below, and CI runs it on every PR.

## Rows

One string per line, **three columns separated by a TAB**:

```
context <TAB> English source text <TAB> translation
```

- **Source text** is the English exactly as the app writes it (`t!("Save")` in Rust, `t("Save")`
  in TS). It is the key: English is never translated, so **there are no English catalogs**.
- **Context** is usually empty. A plain word (`menu`, `preview`) is a label that tells apart two
  meanings of the same English; the app falls back to the plain row. Contexts starting with `@`
  mean something to the runtime, and only these exist:
  - `@plural` — a string chosen by a count (see below).
  - `@id` — the source is a stable id (e.g. a command id), not English; the translation is the
    label shown for it.
  - `@msg` — a longer message (errors, status text), checked like a plain row. With a `{name}`
    placeholder it is a template that matches any text there, and CI rejects one the apps could
    never match: a `{` with no `}`, two placeholders in a row (`{a}{b}`), or no literal text at
    all (`{x}` alone). The runtime skips such a row and shows English.
- **Escapes** inside a column: `\n`, `\t`, `\\`. No others.
- `{name}` **placeholders** must appear in both the source text and the translation, in any order.
- A trailing `…` in one column needs one in the other.
- An empty translation is an error: leave the row out and the app shows English.
- Each (context, source text) appears once per catalog.
- Lines starting with `#` and blank lines are ignored. Windows line endings and a BOM are fine.

## Language name

Each `common.tsv` names its language in that language, for the apps' language pickers:

```
@id	language.name	Français
```

Without it a picker shows the locale code, so CI requires the row in every locale (in its
`common.tsv` or an app's catalog).

## Plurals

An `@plural` row's source text is `one|other` English forms, both carrying the same placeholders.
Its translation lists the locale's plural forms, `|`-separated, in **CLDR order** (`zero`, `one`,
`two`, `few`, `many`, `other`, omitting those the language does not use). The count of forms is the
locale's **full CLDR cardinal categories** — exactly
`Intl.PluralRules(locale).resolvedOptions().pluralCategories`: 1 for Japanese, 2 for English,
**3 for French (`one, many, other`)**, 4 for Russian (`one, few, many, other`), 6 for Arabic. A
language CLDR has no plural rules for has no `@plural` rows.

```
# English source stays one|other; French lists its three forms (one | many | other)
@plural	{n} page|{n} pages	{n} page|{n} pages|{n} pages
```

Both runtimes select the form with CLDR plural rules — `Intl.PluralRules` (TS) and ICU4X (Rust),
both tracking current CLDR — so a given count picks the same form in both (French `1 000 000` is
`many`, not `other`). The `conformance/` suite asserts this.

> **Polynesian two-form languages (`mi`, `sm`, `fj`, `haw`, `ty`, `gil`) — identical forms only, for now.**
> CLDR gives these two cardinal categories (`one, other`), and the TS runtime (`Intl`) follows it.
> The **Rust runtime's currently pinned ICU4X data selects `other` for every count** (including 1)
> for these languages, so a `@plural` row whose `one` and `other` forms **differ** would render
> differently on a Rust surface than on the web. Until the Rust pin (`conformance/runtime-revs.env`
> `OLIBS_REV`) is bumped to an ICU4X that carries their `one` rule, **write both forms identically**
> — which is also the natural Polynesian rendering, since the noun is not inflected for number and
> the count sits in the numeral (`{n} rā`). The conformance suite pins this drift-free guarantee.

## Locales and files

- Locale directories are lowercase BCP 47: `fr`, `pt-br`, `zh-hans`, `sr-latn`.
- Files are `common.tsv` or `<app>.tsv`, `<app>` in lowercase letters, digits and `-`.
- Files starting with `.` are ignored; anything else is an error.
- An app row identical in context, source **and** translation to `common.tsv` is an error: the
  override changes nothing.
- A regional-locale row (`es-mx`) identical to its base (`es`) is an error: the app falls back
  region → base, so the row changes nothing. Script variants (`sr-latn`, `zh-hans`, `zh-hant`)
  never fall back. `pt-br` falls back only if `pt/` exists.

## Fallback — what an app shows

For `pt-br` the runtime looks up, in order:

```
pt-br/<app>.tsv → pt-br/common.tsv → pt/<app>.tsv → pt/common.tsv → the English source text
```

An app catalog's row wins over the shared one, in that locale only. A missing translation never
errors. A row the runtime does not understand (a newer `@` context) is skipped and logged, and the
string shows in English.

## Header

Every catalog starts with this header (CI requires the `# Clean room:` line):

```
# <Language> (<locale>) interface catalog for <every 0-suite app | AppName>.
# Columns, separated by a TAB:  context <TAB> English source text <TAB> translation
#   context  usually empty. `@plural`, `@id` and `@msg` mean something to the runtime; any other
#            word is a label that tells apart two meanings of the same English.
#   escapes  \n  \t  \\  inside a column. `{name}` placeholders must appear in both columns (in any
#            order), and a trailing "…" in one needs one in the other.
#   @plural  English `one|other`; the translation lists this language's plural forms, `|`-separated.
#   Lines starting with # and blank lines are ignored. A missing entry shows in English.
#
# Clean room: every entry was written from the plain meaning of the English text in ordinary
# computing vocabulary. No other product's localisation, string table or translated UI was
# consulted or copied; add entries the same way.
```
