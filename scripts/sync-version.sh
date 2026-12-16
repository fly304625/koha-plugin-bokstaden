#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# The plugin's $VERSION is the single source of truth.
# Usage: scripts/sync-version.sh 0.1.0
set -euo pipefail
cd "$(dirname "$0")/.."
NEW="${1:?new version, e.g. 0.1.0}"
[[ "$NEW" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$ ]] || { echo "Not a SemVer version: $NEW" >&2; exit 1; }
TODAY=$(date -u +%Y-%m-%d)
perl -i -pe "s/^our \\\$VERSION(\\s*)= '.*?';/our \\\$VERSION\$1= '$NEW';/; s/date_updated(\\s*)=> '.*?'/date_updated\$1=> '$TODAY'/" \
  Koha/Plugin/Bokstaden.pm
(cd frontend && npm version --no-git-tag-version --allow-same-version "$NEW" >/dev/null)
grep -n "VERSION\|date_updated" Koha/Plugin/Bokstaden.pm | head -3
