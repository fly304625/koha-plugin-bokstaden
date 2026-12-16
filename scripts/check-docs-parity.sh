#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Every numbered chapter must exist in docs/en, docs/sv and docs/uk,
# and the library templates and the README must exist in all three languages.
set -euo pipefail
cd "$(dirname "$0")/.."

chapters() { find "docs/$1" -maxdepth 1 -name '[0-9][0-9]-*.md' -printf '%f\n' | cut -c1-2 | sort; }

status=0
for lang in sv uk; do
  if ! diff <(chapters en) <(chapters "$lang") >/dev/null; then
    echo "Chapter numbers differ between docs/en and docs/$lang:" >&2
    diff <(chapters en) <(chapters "$lang") >&2 || true
    status=1
  fi
done
for f in docs/en/templates.md docs/sv/mallar.md docs/uk/templates.md \
  README.md README.sv.md README.uk.md; do
  [[ -f "$f" ]] || { echo "Missing $f" >&2; status=1; }
done
[[ $status -eq 0 ]] && echo "docs parity: OK"
exit $status
