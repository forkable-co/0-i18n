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
