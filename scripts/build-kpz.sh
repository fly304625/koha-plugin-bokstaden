#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds a reproducible .kpz: fixed timestamps, sorted entries, no extra metadata.
# Usage: scripts/build-kpz.sh [output-dir]
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="${1:-dist}"
VERSION=$(perl -ne 'print $1 if /^our \$VERSION\s*=\s*.([0-9][^'"'"'"]*)/' Koha/Plugin/Bokstaden.pm)
[[ -n "$VERSION" ]] || { echo "Cannot read plugin version" >&2; exit 1; }
EPOCH="${SOURCE_DATE_EPOCH:-$(git log -1 --format=%ct 2>/dev/null || echo 1767225600)}"

[[ -f Koha/Plugin/Bokstaden/staticapi.json && -f Koha/Plugin/Bokstaden/bundle.json ]] || { echo "Run the frontend build first (make build)" >&2; exit 1; }

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
cp -r Koha "$STAGE/"
find "$STAGE" -exec touch -h -d "@$EPOCH" {} +

mkdir -p "$OUT"
KPZ="$(cd "$OUT" && pwd)/bokstaden-v$VERSION.kpz"
rm -f "$KPZ"
(cd "$STAGE" && find Koha -type f | LC_ALL=C sort | TZ=UTC zip -X -q -D "$KPZ" -@)
sha256sum "$KPZ" | tee "$KPZ.sha256"
