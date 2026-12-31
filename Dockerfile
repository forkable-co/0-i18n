# syntax=docker/dockerfile:1
# 0-i18n — the suite's CATALOG IMAGE for install-time central serving.
#
# Data only: the locales/ catalogs plus tools/i18n-serve.mjs. A suite app chart
# runs this as an init-container —
#
#   node tools/i18n-serve.mjs --app <app> --out /i18n --locales <en,mi,…>
#
# — to populate a volume the app server then serves at /app/i18n/*. So no app
# image bakes catalogs, and adding a locale is a chart value flip + an image-tag
# bump, never an app rebuild. Airgap: this one small image carries the data;
# mirror it to the internal registry like any other image — the init-container
# needs no network, unlike cloning the repo at install.
FROM node:22-alpine
WORKDIR /opt/0-i18n
# Only what the emitter reads: the catalogs and the script itself. (GLOSSARY,
# conformance/, docs/, drafts/ and CI are authoring/validation, not runtime.)
COPY locales ./locales
COPY tools/i18n-serve.mjs ./tools/i18n-serve.mjs
# No default app: the chart's init-container passes --app/--out/--locales.
ENTRYPOINT ["node", "tools/i18n-serve.mjs"]
