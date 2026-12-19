#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# The plugin's $VERSION is the single source of truth. The frontend package,
# the status line of every README and the changelog must name the same version.
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(perl -ne "print \$1 if /^our \\\$VERSION\\s*=\\s*'([^']+)';/" Koha/Plugin/Bokstaden.pm)
[[ -n "$version" ]] || { echo "No \$VERSION in Koha/Plugin/Bokstaden.pm" >&2; exit 1; }

status=0
frontend=$(node -p "require('./frontend/package.json').version")
if [[ "$frontend" != "$version" ]]; then
  echo "frontend/package.json has $frontend, the plugin has $version (run scripts/sync-version.sh)" >&2
  status=1
fi
for f in README.md README.sv.md README.uk.md; do
  if ! grep -Eq "^(Pre-alpha|Pre-alfa|Пре-альфа) \\(${version//./\\.}\\)\\." "$f"; then
    echo "$f: the status line does not name version $version" >&2
    status=1
  fi
done
if ! grep -q "^## \\[${version//./\\.}\\]" CHANGELOG.md; then
  echo "CHANGELOG.md has no entry for $version" >&2
  status=1
fi
[[ $status -eq 0 ]] && echo "version $version: OK"
exit $status
