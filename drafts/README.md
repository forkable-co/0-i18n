# drafts/

Rows an app already shows but no reviewer has accepted yet (e.g. an AI-assisted first catalog).
Listed here, **outside `locales/`**, so no app reads them.

```
drafts/<locale>/<catalog>.tsv      e.g. drafts/fr/type0.tsv for locales/fr/type0.tsv
context <TAB> English source text  one row per draft, written exactly as in the catalog
```

Two columns (context, source), escaped as in the catalog; `#` and blank lines ignored. A row must
name a real row of its catalog. When a reviewer accepts a draft, the next sync removes it from this
list. See [`docs/catalog-format.md`](../docs/catalog-format.md) for the full rule.
