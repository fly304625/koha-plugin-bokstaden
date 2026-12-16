#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Phase 0 smoke test: starts koha-testing-docker (KTD) with this plugin,
# installs it from source, runs every test inside Koha and checks the REST
# endpoints. Everything lives in one work directory; nothing else is touched.
#
# Requirements: docker (with compose), git, node >= 22, npm, curl, zip.
#
# Usage:
#   scripts/ktd-smoke.sh                 # Koha main
#   KOHA_VERSION=25.11 scripts/ktd-smoke.sh
#   scripts/ktd-smoke.sh down            # stop and remove the KTD containers
#
# Environment:
#   WORKDIR       work directory (default: ~/fixes/bokstaden)
#   KOHA_VERSION  main | 26.05 | 25.11 | 24.11 ... (default: main)
#   KTD_NAME      KTD project name (default: bokstaden)
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WORKDIR="${WORKDIR:-$HOME/fixes/bokstaden}"
KOHA_VERSION="${KOHA_VERSION:-main}"
KTD_NAME="${KTD_NAME:-bokstaden}"
PLUGIN_NAME="koha-plugin-bokstaden"
STAFF_URL="http://localhost:8081"
LOG="$WORKDIR/logs/ktd-smoke-$(date +%Y%m%d-%H%M%S).log"

KTD_HOME="$WORKDIR/koha-testing-docker"
export KTD_HOME
export PATH="$KTD_HOME/bin:$PATH"

say() { printf '\n== %s\n' "$*"; }
fail() { printf '\nFAILED: %s\nLog: %s\n' "$*" "$LOG" >&2; exit 1; }

if [[ "${1:-}" == "down" ]]; then
  ktd --name "$KTD_NAME" down
  exit 0
fi

mkdir -p "$WORKDIR/logs" "$WORKDIR/plugins"
exec > >(tee -a "$LOG") 2>&1

say "Checking tools"
for tool in docker git node npm curl zip; do
  command -v "$tool" >/dev/null || fail "$tool is not installed"
done
docker info >/dev/null 2>&1 || fail "Docker is not running"
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || fail "Node.js >= 22 is required"

if [[ "$KOHA_VERSION" == "main" ]]; then
  KOHA_BRANCH="main"
  KOHA_IMAGE="main"
else
  KOHA_BRANCH="${KOHA_VERSION}.x"
  KOHA_IMAGE="$KOHA_VERSION"
fi

say "Copying the plugin into $WORKDIR/plugins/$PLUGIN_NAME"
rm -rf "$WORKDIR/plugins/$PLUGIN_NAME"
mkdir -p "$WORKDIR/plugins/$PLUGIN_NAME"
(cd "$REPO_DIR" && tar --exclude='./frontend/node_modules' --exclude='./dist' -cf - .) \
  | (cd "$WORKDIR/plugins/$PLUGIN_NAME" && tar -xf -)

say "Building the frontend"
(cd "$WORKDIR/plugins/$PLUGIN_NAME/frontend" && npm ci --ignore-scripts --no-audit --no-fund && npm run build)

say "Building the .kpz (for a manual upload test later)"
(cd "$WORKDIR/plugins/$PLUGIN_NAME" && ./scripts/build-kpz.sh "$WORKDIR/dist")

say "Getting Koha ($KOHA_BRANCH) and koha-testing-docker"
if [[ ! -d "$WORKDIR/kohaclone/.git" ]]; then
  git clone --branch "$KOHA_BRANCH" --single-branch --depth 1 https://github.com/Koha-Community/Koha.git "$WORKDIR/kohaclone"
else
  git -C "$WORKDIR/kohaclone" fetch --depth 1 origin "$KOHA_BRANCH"
  git -C "$WORKDIR/kohaclone" checkout -q -B "$KOHA_BRANCH" FETCH_HEAD
fi
if [[ ! -d "$KTD_HOME/.git" ]]; then
  git clone --depth 1 https://gitlab.com/koha-community/koha-testing-docker.git "$KTD_HOME"
else
  git -C "$KTD_HOME" pull -q --ff-only
fi

say "Configuring KTD"
cp "$KTD_HOME/env/defaults.env" "$KTD_HOME/.env"
{
  echo "SYNC_REPO=$WORKDIR/kohaclone"
  echo "PLUGINS_DIR=$WORKDIR/plugins"
  echo "KOHA_IMAGE=$KOHA_IMAGE"
  echo "LOCAL_USER_ID=$(id -u)"
} >> "$KTD_HOME/.env"
LOCAL_USER_ID="$(id -u)"
export SYNC_REPO="$WORKDIR/kohaclone" PLUGINS_DIR="$WORKDIR/plugins" KOHA_IMAGE LOCAL_USER_ID

say "Starting KTD (first start downloads several GB and takes a while)"
ktd --name "$KTD_NAME" --plugins up -d
ktd --name "$KTD_NAME" --wait-ready 600 || fail "KTD did not become ready"

# Commands as the Koha instance user (same as the CI) and as root in the container.
kshell() { ktd --name "$KTD_NAME" --shell --run "$1"; }
kroot() { docker exec "${KTD_NAME}-koha-1" bash -c "$1"; }

say "Installing the plugin from source"
kshell "cd /kohadevbox/koha && perl misc/devel/install_plugins.pl" || fail "install_plugins.pl failed"

say "Enabling REST basic auth for the smoke checks (KTD only)"
kroot "echo \"UPDATE systempreferences SET value = '1' WHERE variable = 'RESTBasicAuth';\" | koha-mysql kohadev" \
  || fail "could not enable RESTBasicAuth"

say "Restarting Plack so Koha loads the plugin's API routes"
kroot "koha-plack --restart kohadev" || fail "could not restart Plack"
for _ in $(seq 1 30); do
  [[ "$(curl -s -o /dev/null -w '%{http_code}' "$STAFF_URL/")" != "000" ]] && break
  sleep 2
done

say "Running all plugin tests inside Koha"
kshell "cd /kohadevbox/plugins/$PLUGIN_NAME && PERL5LIB=\$PERL5LIB:. prove -r -s t/" || fail "plugin tests failed"

say "Checking the REST endpoints"
code=$(curl -s -o /dev/null -w '%{http_code}' "$STAFF_URL/api/v1/contrib/bokstaden/world")
[[ "$code" == "401" ]] || fail "GET /world without login returned $code, expected 401"
echo "OK  /world without login -> 401"

body=$(curl -s -u koha:koha -w '\n%{http_code}' "$STAFF_URL/api/v1/contrib/bokstaden/world")
code=$(printf '%s' "$body" | tail -n1)
json=$(printf '%s' "$body" | sed '$d')
[[ "$code" == "200" ]] || fail "GET /world as staff returned $code: $json"
# shellcheck disable=SC2016 # JavaScript template literal, not a shell expansion
printf '%s' "$json" | node -e '
  let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
    const w = JSON.parse(s);
    if (w.schema_version !== 1 || w.mode !== "team" || !Array.isArray(w.districts)) process.exit(1);
    console.log(`OK  /world as staff -> 200, districts: ${w.districts.length}`);
  });' || fail "unexpected /world body: $json"

bundle_json="$WORKDIR/Koha/Plugin/Bokstaden/bundle.json"
[[ -f "$bundle_json" ]] || fail "bundle.json missing: run the frontend build first"
for asset in $(node -e 'const b = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); console.log(b.js, b.css);' "$bundle_json"); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$STAFF_URL/api/v1/contrib/bokstaden/static/assets/$asset")
  [[ "$code" == "200" ]] || fail "static asset $asset returned $code (check the static_routes URL)"
  echo "OK  static/assets/$asset -> 200"
done

say "All automatic checks passed"
cat <<EOF
Now check by hand in the browser (login koha / koha):
  Town page:      $STAFF_URL/cgi-bin/koha/plugins/run.pl?class=Koha::Plugin::Bokstaden&method=tool
  Configuration:  $STAFF_URL/cgi-bin/koha/plugins/run.pl?class=Koha::Plugin::Bokstaden&method=configure
  .kpz upload:    Administration -> Manage plugins -> Upload: $(ls "$WORKDIR"/dist/*.kpz)

Stop KTD:  $0 down
Log:       $LOG
EOF
