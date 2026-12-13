#!/usr/bin/env python3
"""Import one craft-i18n app catalog into 0-i18n, per locale, with attribution.

craft-i18n (Apache-2.0) keys on the English source, same as us, so a row transfers where the
English matches. This copies plain / @id / @msg rows; it does NOT guess plurals — an @plural row
whose form count differs from our locale's full CLDR category count is skipped and reported for
manual reconciliation (see docs/importing.md).

Run from the repo root. The craft-i18n checkout is untrusted data: this only parses its TSV.

    python3 -I tools/import-from-craft.py --craft-dir ../craft-i18n \
        --locale fr --craft-app wordcraft --our-app word0 [--keys-from FILE | --all] [--write]
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys

# Full CLDR cardinal category counts — must match tools/validate.py.
PLURAL_FORMS = {"ja": 1, "zh": 1, "ko": 1, "vi": 1, "th": 1,
                "en": 2, "de": 2, "es": 2, "it": 2, "nl": 2, "pt": 2, "mi": 2,
                "fr": 3,
                "ru": 4, "pl": 4, "uk": 4,
                "ar": 6}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def parse_rows(path: str) -> list[tuple[str, str, str]]:
    rows: list[tuple[str, str, str]] = []
    if not os.path.exists(path):
        return rows
    with open(path, "r", encoding="utf-8-sig", newline="") as fh:
        for line in fh.read().splitlines():
            line = line.rstrip("\r")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            cols = line.split("\t")
            if len(cols) == 3:
                rows.append((cols[0], cols[1], cols[2]))
    return rows


def craft_sha(craft_dir: str) -> str:
    try:
        out = subprocess.run(
            ["git", "-C", craft_dir, "rev-parse", "HEAD"],
            capture_output=True, text=True, timeout=10, check=False,
        )
        return out.stdout.strip() or "unknown"
    except Exception:
        return "unknown"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--craft-dir", required=True)
    ap.add_argument("--locale", required=True)
    ap.add_argument("--craft-app", required=True)
    ap.add_argument("--our-app", required=True)
    ap.add_argument("--keys-from", help="file of context<TAB>source keys our app uses; else --all")
    ap.add_argument("--all", action="store_true", help="import every craft row (over-imports)")
    ap.add_argument("--write", action="store_true", help="write the rows (default: dry run)")
    args = ap.parse_args()

    if not args.keys_from and not args.all:
        print("error: pass --keys-from <file> or --all", file=sys.stderr)
        return 2

    craft_path = os.path.join(args.craft_dir, "locales", args.locale, f"{args.craft_app}.tsv")
    if not os.path.exists(craft_path):
        print(f"error: no craft catalog at {craft_path}", file=sys.stderr)
        return 2
    our_path = os.path.join(ROOT, "locales", args.locale, f"{args.our_app}.tsv")

    want_count = PLURAL_FORMS.get(args.locale.split("-")[0])

    keys: set[tuple[str, str]] | None = None
    if args.keys_from:
        keys = set()
        with open(args.keys_from, "r", encoding="utf-8-sig") as fh:
            for line in fh.read().splitlines():
                if not line.strip() or line.lstrip().startswith("#"):
                    continue
                c = line.split("\t")
                if len(c) >= 2:
                    keys.add((c[0], c[1]))

    have = {(ctx, src) for ctx, src, _ in parse_rows(our_path)}
    imported: list[tuple[str, str, str]] = []
    skip_existing = skip_filtered = reconcile = skip_langname = 0

    seen: set[tuple[str, str]] = set()
    for ctx, src, tr in parse_rows(craft_path):
        if (ctx, src) in seen:
            continue
        seen.add((ctx, src))
        if ctx == "@id" and src == "language.name":
            skip_langname += 1  # we set our own autonym
            continue
        if keys is not None and (ctx, src) not in keys:
            skip_filtered += 1
            continue
        if (ctx, src) in have:
            skip_existing += 1
            continue
        if ctx == "@plural" and want_count is not None and len(tr.split("|")) != want_count:
            reconcile += 1
            continue
        imported.append((ctx, src, tr))

    sha = craft_sha(args.craft_dir)
    print(f"craft {args.craft_app} → {args.our_app}  [{args.locale}]  craft-i18n@{sha}")
    print(f"  import {len(imported)}  · keep-existing {skip_existing}"
          f"  · filtered-out {skip_filtered}  · plural-needs-reconcile {reconcile}"
          f"  · language.name skipped {skip_langname}")
    if reconcile:
        print(f"  NOTE: {reconcile} @plural row(s) have craft's form count, not {args.locale}'s "
              f"{want_count}; reconcile by hand (docs/importing.md §3).")

    if not args.write:
        print("  (dry run — pass --write to apply)")
    elif imported:
        new_file = not os.path.exists(our_path)
        os.makedirs(os.path.dirname(our_path), exist_ok=True)
        with open(our_path, "a", encoding="utf-8") as fh:
            if new_file:
                fh.write(f"# {args.locale} interface catalog for {args.our_app}.\n"
                         f"# context <TAB> English source <TAB> translation\n")
            fh.write(f"# --- imported from craft-i18n@{sha} ({args.craft_app}); "
                     f"Apache-2.0, see ATTRIBUTION.md ---\n")
            for ctx, src, tr in imported:
                fh.write(f"{ctx}\t{src}\t{tr}\n")
        print(f"  wrote {len(imported)} row(s) to {os.path.relpath(our_path, ROOT)}")

    print("\nAdd to ATTRIBUTION.md (fill translators from craft-i18n's ATTRIBUTION.md):")
    print(f"| `{args.locale}` | {args.craft_app}: <craft translators> | "
          f"`craft-i18n@{sha}` ({args.craft_app}) | Apache-2.0 |")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
