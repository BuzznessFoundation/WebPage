#!/usr/bin/env sh
# Retención mensual de leads. Correr en el NAS/VPS con las env de Contentful.
set -eu
cd "$(dirname "$0")/.."
npm run leads:cleanup -- --apply
