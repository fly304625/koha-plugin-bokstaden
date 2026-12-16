#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Post-quantum release signature (ML-DSA-65, FIPS 204). Run on the trusted
# signing machine, never in CI (see docs/en/05-cryptography.md).
#   scripts/sign-mldsa.sh keygen <dir>          create a key pair (once)
#   scripts/sign-mldsa.sh sign <key.pem> <file> create <file>.mldsa65.sig
#   scripts/sign-mldsa.sh verify <pub.pem> <file>
set -euo pipefail

require_openssl() {
  local v
  v=$(openssl version | awk '{print $2}')
  if ! printf '3.5.0\n%s\n' "$v" | sort -V -C; then
    echo "OpenSSL >= 3.5 is required for ML-DSA (found $v)" >&2
    exit 1
  fi
}

require_openssl
case "${1:-}" in
  keygen)
    dir="${2:?directory}"
    umask 077
    mkdir -p "$dir"
    openssl genpkey -algorithm ML-DSA-65 -out "$dir/bokstaden-release-mldsa65.key.pem"
    openssl pkey -in "$dir/bokstaden-release-mldsa65.key.pem" -pubout -out "$dir/bokstaden-release-mldsa65.pub.pem"
    echo "Private key: $dir/bokstaden-release-mldsa65.key.pem (keep offline, back it up encrypted)"
    ;;
  sign)
    openssl pkeyutl -sign -rawin -inkey "${2:?key}" -in "${3:?file}" -out "$3.mldsa65.sig"
    echo "Signed: $3.mldsa65.sig"
    ;;
  verify)
    openssl pkeyutl -verify -rawin -pubin -inkey "${2:?pub}" -in "${3:?file}" -sigfile "$3.mldsa65.sig"
    ;;
  *)
    sed -n '4,9p' "$0" >&2
    exit 2
    ;;
esac
