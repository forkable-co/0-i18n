#!/usr/bin/env bash
# Clone @0/i18n (in 0-ui) at the pinned rev into ./.runtime, as an app would check out a sibling
# repo. Mirrors how apps consume the runtime by rev; keeps the harness offline after one fetch.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck disable=SC1091
source ../runtime-revs.env

rm -rf .runtime
git clone --quiet --no-checkout https://github.com/forkable-co/0-ui .runtime
git -C .runtime checkout --quiet "$OUI_REV"
echo "fetched @0/i18n @ ${OUI_REV} into conformance/ts/.runtime"
