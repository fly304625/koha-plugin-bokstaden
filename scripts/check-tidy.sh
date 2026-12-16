#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Fails if any Perl file is not formatted with the project's perltidy profile.
set -euo pipefail
cd "$(dirname "$0")/.."

status=0
while IFS= read -r -d '' file; do
  if ! perltidy --profile=.perltidyrc -st -se "$file" | cmp -s - "$file"; then
    echo "Not tidy: $file (run: make tidy)" >&2
    status=1
  fi
done < <(find Koha t \( -name '*.pm' -o -name '*.t' \) -print0)
[[ $status -eq 0 ]] && echo "perltidy: OK"
exit $status
