# Glossary

What the suite's shared terms mean, so every app translates them the same way. A term here is a
`common.tsv` row: add to this file when you promote a string to the shared catalog, and link the
glossary entry in the PR.

**Clean room.** Every entry — here and in the catalogs — is written from the plain meaning of the
English in ordinary computing vocabulary. No other product's localisation, string table or
translated UI is consulted or copied.

## How to read this

| Column | Meaning |
|--------|---------|
| **English (key)** | the source string exactly as apps write it |
| **Meaning** | the one meaning the shared row carries, suite-wide |
| **Not** | meanings that must take an app override instead (homographs) |

## Terms

| English (key) | Meaning | Not |
|---------------|---------|-----|
| `Save` | Persist the current document/record to storage. | "Save" as in rescue, or a sports save. |
| `Tenant` | An isolated customer workspace (one `tenant_id`). | A building occupant. |
| `Member` | A user who belongs to a tenant, with a role. | A limb; a set member. |
| `Archive` (verb) | Hide a record from default views without deleting it. | Compress into a `.zip`/`.tar`. |

_Seed entries — extend as strings are promoted. Each addition names the two-or-more apps that share
it (ADR 0003)._

## Promoted shared terms

Backfilled when the shared common layer was seeded. These are the promoted terms whose meaning is
worth pinning suite-wide — mostly homographs, where an app that means something else by the same
English must take an override rather than the shared row (ADR 0003). Generic promoted terms with a
single obvious meaning (`Email`, `Password`, `Cancel`, `Loading…`, …) are not listed.

| English (key) | Meaning | Not | Apps |
|---------------|---------|-----|------|
| `Open` | Reveal a document, board or item for viewing/editing (the action). | The "open" visibility level ("Space is now open") — a status label; kept per-app. | plan0, type0, word0, grid0 |
| `Share` | Give other people access to a document or item. | A market/ownership share. | plan0, pdf0 |
| `Link` | A hyperlink to a URL or resource. | A chain link; to link (associate) records. | plan0, word0, grid0 |
| `Text` | Textual body content. | An SMS; to text someone. | plan0, word0, pdf0, grid0 |
| `Page` | One page of a document. | To page (summon) a person. | word0, pdf0 |
| `Draft` | An unpublished, in-progress version. | Draught (air/beer); conscription. | type0, word0 |
| `Format` | Apply visual formatting / arrangement. | To format (erase) a disk. | word0, pdf0, grid0 |
| `Review` | Examine and comment on changes. | A published critique or rating. | word0, pdf0, grid0 |
| `Home` | The app's home screen / starting view. | A residence. | word0, pdf0, grid0, file0 |
| `Table` | A grid of rows and columns. | Furniture; to table (postpone). | word0, grid0 |
| `Comment` / `Comments` | A note attached to content for discussion. | A source-code comment (engine data, not translated). | plan0, word0, pdf0, grid0 |
| `Labels` | User-assigned tags on an item. | A shipping/print label; a form-field label. | plan0, word0 |
| `Status` | The current state of an item (active, done, …). | Social standing. | plan0, type0 |
| `Priority` | The importance level of an item. | Legal priority. | plan0, type0 |
| `Type` | The kind/category of an item. | To type on a keyboard. | plan0, grid0 |
| `Access` | Permission to view or use something. | To access (verb); the database product. | plan0, pdf0 |
| `Resolved` | A comment/thread marked settled. | Image resolution. | type0, word0 |
| `Normal` | The default style or view. | Statistically normal. | word0, grid0 |
| `Protect` | Restrict changes to content. | — | word0, pdf0, grid0 |
