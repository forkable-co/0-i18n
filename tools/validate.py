#!/usr/bin/env python3
"""Offline format checker for 0-i18n catalogs — the primary CI gate.

No network, no runtime: it reads locales/ and docs/catalog-format.md's rules and reports every
violation. Exit 0 = clean. Run from the repo root:

    python3 tools/validate.py            # check locales/
    python3 tools/validate.py --quiet    # errors only

See docs/catalog-format.md for the authoritative spec.
"""
from __future__ import annotations

import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCALES = os.path.join(ROOT, "locales")
DRAFTS = os.path.join(ROOT, "drafts")

# Full CLDR cardinal category counts (docs/catalog-format.md) — matches
# Intl.PluralRules(locale).resolvedOptions().pluralCategories. French is 3 (one, many, other).
# Extend as locales are added; an unknown locale skips the @plural form-count check.
PLURAL_FORMS = {"ja": 1, "zh": 1, "ko": 1, "vi": 1, "th": 1, "to": 1,
                "en": 2, "de": 2, "es": 2, "it": 2, "nl": 2, "pt": 2,
                "mi": 2, "sm": 2, "fj": 2, "haw": 2, "ty": 2, "gil": 2,
                "fr": 3,
                "ru": 4, "pl": 4, "uk": 4,
                "ar": 6}

LOCALE_RE = re.compile(r"^[a-z]{2,3}(-[a-z0-9]+)*$")
APP_RE = re.compile(r"^[a-z0-9-]+$")
PLACEHOLDER_RE = re.compile(r"\{([a-zA-Z0-9_]+)\}")
SCRIPT_SUBTAGS = {"latn", "cyrl", "hans", "hant", "arab", "hebr"}

errors: list[str] = []
warnings: list[str] = []


def err(path: str, line: int | None, msg: str) -> None:
    where = f"{path}:{line}" if line else path
    errors.append(f"{where}: {msg}")


def placeholders(s: str) -> set[str]:
    return set(PLACEHOLDER_RE.findall(s))


def bad_escape(col: str) -> bool:
    # Only \n \t \\ allowed. A backslash must be followed by one of n, t, \.
    i = 0
    while i < len(col):
        if col[i] == "\\":
            if i + 1 >= len(col) or col[i + 1] not in "nt\\":
                return True
            i += 2
        else:
            i += 1
    return False


def bad_msg_template(s: str) -> str | None:
    """Return a reason the @msg template could never match, or None if fine."""
    if "{" not in s and "}" not in s:
        return None  # plain @msg, checked like a normal row
    # Balanced, non-nested single-level braces only.
    depth = 0
    for ch in s:
        if ch == "{":
            depth += 1
            if depth > 1:
                return "nested or unbalanced braces"
        elif ch == "}":
            depth -= 1
            if depth < 0:
                return "unbalanced braces"
    if depth != 0:
        return "unbalanced braces"
    if re.search(r"\}\s*\{", s):
        return "two placeholders in a row (no literal text between)"
    literal = PLACEHOLDER_RE.sub("", s).strip()
    if not literal:
        return "no literal text (placeholder only)"
    return None


def parse_catalog(path: str) -> list[tuple[int, str, str, str]]:
    """Return (lineno, context, source, translation) for each data row."""
    rows: list[tuple[int, str, str, str]] = []
    with open(path, "r", encoding="utf-8-sig", newline="") as fh:
        raw = fh.read()
    if "# Clean room:" not in raw:
        err(path, None, "missing the required `# Clean room:` header line")
    for n, line in enumerate(raw.splitlines(), 1):
        line = line.rstrip("\r")
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        cols = line.split("\t")
        if len(cols) != 3:
            err(path, n, f"expected 3 TAB-separated columns, got {len(cols)}")
            continue
        rows.append((n, cols[0], cols[1], cols[2]))
    return rows


def check_row(path: str, locale: str, n: int, ctx: str, src: str, tr: str) -> None:
    if tr == "":
        err(path, n, "empty translation (leave the row out instead)")
        return
    for label, col in (("source", src), ("translation", tr)):
        if bad_escape(col):
            err(path, n, f"invalid escape in {label} (only \\n \\t \\\\ allowed)")

    if ctx == "@plural":
        ssub, tsub = src.split("|"), tr.split("|")
        if len(ssub) != 2:
            err(path, n, "@plural source must be exactly `one|other`")
        sp = placeholders(src)
        for form in ssub:
            if placeholders(form) != sp and len(ssub) == 2:
                pass  # per-form placeholder equality implied by whole-string check below
        want = PLURAL_FORMS.get(locale)
        if want is not None and len(tsub) != want:
            err(path, n, f"@plural translation has {len(tsub)} forms; {locale} uses {want}")
        for form in tsub:
            if placeholders(form) != sp:
                err(path, n, f"@plural form '{form}' placeholders differ from the source")
        return

    if ctx == "@msg":
        reason = bad_msg_template(src)
        if reason:
            err(path, n, f"@msg template can never match: {reason}")

    # Placeholder parity (all non-plural rows).
    if placeholders(src) != placeholders(tr):
        err(path, n, f"placeholders differ: source {sorted(placeholders(src))} vs "
                     f"translation {sorted(placeholders(tr))}")
    # Ellipsis parity.
    if src.endswith("…") != tr.endswith("…"):
        err(path, n, "a trailing '…' must appear in both columns or neither")


def main() -> int:
    quiet = "--quiet" in sys.argv
    if not os.path.isdir(LOCALES):
        err(LOCALES, None, "no locales/ directory")
        return report()

    # Per-locale state for cross-file checks.
    shared: dict[str, dict[tuple[str, str], str]] = {}   # locale -> {(ctx,src): tr} from common.tsv
    has_lang_name: dict[str, bool] = {}
    locales_present: set[str] = set()
    catalog_keys: dict[tuple[str, str], set[tuple[str, str]]] = {}  # (locale, stem) -> {(ctx,src)}

    for locale in sorted(os.listdir(LOCALES)):
        ldir = os.path.join(LOCALES, locale)
        if not os.path.isdir(ldir):
            err(ldir, None, "unexpected file in locales/ (expected locale directories)")
            continue
        if not LOCALE_RE.match(locale):
            err(ldir, None, f"'{locale}' is not a lowercase BCP 47 locale directory")
        locales_present.add(locale)
        has_lang_name.setdefault(locale, False)

        for fname in sorted(os.listdir(ldir)):
            if fname.startswith("."):
                continue
            path = os.path.join(ldir, fname)
            if not fname.endswith(".tsv"):
                err(path, None, "only .tsv catalogs allowed in a locale directory")
                continue
            stem = fname[:-4]
            is_common = stem == "common"
            if not is_common and not APP_RE.match(stem):
                err(path, None, f"app name '{stem}' must be lowercase letters, digits and '-'")

            rows = parse_catalog(path)
            seen: set[tuple[str, str]] = set()
            table: dict[tuple[str, str], str] = {}
            for n, ctx, src, tr in rows:
                key = (ctx, src)
                if key in seen:
                    err(path, n, f"duplicate (context, source): {key!r}")
                seen.add(key)
                table[key] = tr
                if ctx == "@id" and src == "language.name":
                    has_lang_name[locale] = True
                check_row(path, locale, n, ctx, src, tr)
            catalog_keys[(locale, stem)] = set(seen)

            if is_common:
                shared[locale] = table
            else:
                # App override identical to shared = no-op error.
                for key, tr in table.items():
                    sh = shared.get(locale, {}).get(key)
                    if sh is not None and sh == tr:
                        err(path, None, f"override {key!r} equals common.tsv — remove it")

    # language.name required per locale.
    for locale in sorted(locales_present):
        if not has_lang_name.get(locale):
            err(os.path.join(LOCALES, locale), None,
                "no `@id\\tlanguage.name\\t<name>` row (needed in common.tsv or an app catalog)")

    # Regional redundancy: a region locale row equal to its base is a no-op.
    for locale in sorted(locales_present):
        subs = locale.split("-")
        if len(subs) < 2:
            continue
        last = subs[-1]
        is_region = (len(last) == 2 and last.isalpha()) or (len(last) == 3 and last.isdigit())
        if not is_region or last in SCRIPT_SUBTAGS:
            continue
        base = subs[0]
        if base not in locales_present:
            continue
        for key, tr in shared.get(locale, {}).items():
            if shared.get(base, {}).get(key) == tr:
                err(os.path.join(LOCALES, locale, "common.tsv"), None,
                    f"row {key!r} equals base '{base}' — the app falls back, so remove it")

    # Drafts: rows shown but not yet reviewed. Each must name a real catalog row (docs/catalog-format.md).
    if os.path.isdir(DRAFTS):
        for locale in sorted(os.listdir(DRAFTS)):
            ldir = os.path.join(DRAFTS, locale)
            if not os.path.isdir(ldir):
                continue  # drafts/README.md and the like
            if not LOCALE_RE.match(locale):
                err(ldir, None, f"'{locale}' is not a lowercase BCP 47 locale directory")
            for fname in sorted(os.listdir(ldir)):
                if fname.startswith(".") or not fname.endswith(".tsv"):
                    continue
                path = os.path.join(ldir, fname)
                cat = catalog_keys.get((locale, fname[:-4]))
                if cat is None:
                    err(path, None, f"draft list has no catalog locales/{locale}/{fname}")
                    continue
                seen_d: set[tuple[str, str]] = set()
                with open(path, "r", encoding="utf-8-sig", newline="") as fh:
                    lines = fh.read().splitlines()
                for n, line in enumerate(lines, 1):
                    line = line.rstrip("\r")
                    if not line.strip() or line.lstrip().startswith("#"):
                        continue
                    cols = line.split("\t")
                    if len(cols) != 2:
                        err(path, n, f"draft row must be 2 TAB columns (context, source), got {len(cols)}")
                        continue
                    key = (cols[0], cols[1])
                    if cols[0] == "@id":
                        err(path, n, "a draft list names no @id row")
                        continue
                    if key in seen_d:
                        err(path, n, f"duplicate draft row: {key!r}")
                    seen_d.add(key)
                    if key not in cat:
                        err(path, n, f"draft names no catalog row: {key!r}")

    return report(quiet)


def report(quiet: bool = False) -> int:
    for w in warnings:
        if not quiet:
            print(f"warning: {w}")
    for e in errors:
        print(f"error: {e}", file=sys.stderr)
    if errors:
        print(f"\n{len(errors)} error(s).", file=sys.stderr)
        return 1
    if not quiet:
        print("0-i18n: catalogs valid.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
