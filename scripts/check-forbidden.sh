#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Fails when any word on the maintainers' private list appears in the
# repository: file contents, file paths, commit messages, author and
# committer names and e-mails, tag names. The list itself is never part of
# the repository, and matches are reported by place only, never by content,
# because CI logs are public.
#
# The list (one case-insensitive fixed string per line, # for comments) comes
# from the BOKSTADEN_FORBIDDEN variable (a CI secret), or else from the file
# in BOKSTADEN_FORBIDDEN_FILE (default: ~/.config/bokstaden/forbidden).
#
# Usage: scripts/check-forbidden.sh [revision-range]   (default: all history)
set -euo pipefail
cd "$(dirname "$0")/.."

RANGE=${1:---all}
list=$(mktemp)
trap 'rm -f "$list"' EXIT

if [[ -n "${BOKSTADEN_FORBIDDEN:-}" ]]; then
  printf '%s\n' "$BOKSTADEN_FORBIDDEN" >"$list"
else
  file=${BOKSTADEN_FORBIDDEN_FILE:-$HOME/.config/bokstaden/forbidden}
  [[ -r "$file" ]] && cat "$file" >"$list"
fi
sed -i -e 's/\r$//' -e '/^[[:space:]]*#/d' -e '/^[[:space:]]*$/d' "$list"

if [[ ! -s "$list" ]]; then
  if [[ "${GITHUB_EVENT_NAME:-}" == "pull_request" ]]; then
    echo "::warning::No private word list in this run (pull request from a fork); check skipped."
    exit 0
  fi
  echo "No private word list found: set BOKSTADEN_FORBIDDEN or create ~/.config/bokstaden/forbidden." >&2
  exit 1
fi

status=0
report() {
  echo "Forbidden word in $1" >&2
  status=1
}

# Working tree (tracked and not ignored), by file and line number only.
while IFS= read -r hit; do report "file $hit"; done < <(
  git grep -I -i -n -F -f "$list" --untracked -- . | cut -d: -f1,2 || true
)
while IFS= read -r path; do report "path $path"; done < <(
  git ls-files --cached --others --exclude-standard | grep -i -F -f "$list" || true
)

# History: contents of every commit, paths, messages, names and e-mails.
for commit in $(git rev-list "$RANGE"); do
  short=${commit:0:7}
  if git grep -I -i -q -F -f "$list" "$commit" -- .; then report "commit $short (contents)"; fi
  if git ls-tree -r --name-only "$commit" | grep -q -i -F -f "$list"; then report "commit $short (paths)"; fi
  if git log -1 --format='%an%n%ae%n%cn%n%ce%n%B' "$commit" | grep -q -i -F -f "$list"; then
    report "commit $short (message or author)"
  fi
done
if git tag -l | grep -q -i -F -f "$list"; then report "a tag name"; fi

[[ $status -eq 0 ]] && echo "No forbidden words found."
exit $status
