#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Every numbered chapter must exist in both docs/en and docs/sv,
# and the library templates must exist in both languages.
set -euo pipefail
cd "$(dirname "$0")/.."

chapters() { find "docs/$1" -maxdepth 1 -name '[0-9][0-9]-*.md' -printf '%f\n' | cut -c1-2 | sort; }

status=0
if ! diff <(chapters en) <(chapters sv) >/dev/null; then
  echo "Chapter numbers differ between docs/en and docs/sv:" >&2
  diff <(chapters en) <(chapters sv) >&2 || true
  status=1
fi
for pair in "docs/en/templates.md:docs/sv/mallar.md" "README.md:README.sv.md"; do
  for f in ${pair//:/ }; do
    [[ -f "$f" ]] || { echo "Missing $f" >&2; status=1; }
  done
done
[[ $status -eq 0 ]] && echo "docs parity: OK"
exit $status
