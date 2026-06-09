#!/usr/bin/env bash
#
# One-shot deploy of imposter-lab to SAP BTP Cloud Foundry (build-free).
#
#   Topology:  client ─▶ control-plane (CAP Node + Fiori, public)
#                         └─/m/**─▶ Imposter data-plane (JVM, API-key gated)
#
# Prereqs: logged in to CF (`cf login --sso`), Java not required locally.
# Usage:   bash deploy/deploy.sh            # full deploy (imposter + control-plane)
#          bash deploy/deploy.sh imposter   # only the data-plane
#          bash deploy/deploy.sh cap         # only the control-plane
#
set -euo pipefail
cd "$(dirname "$0")/.."                       # -> poc/ root
ROOT="$PWD"
DEPLOY="$ROOT/deploy"
REGION_DOMAIN="cfapps.us10-001.hana.ondemand.com"   # adjust to your CF landscape

JRE_URL="https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jre/hotspot/normal/eclipse"
JAR_URL="https://github.com/imposter-project/imposter-jvm-engine/releases/download/v4.9.2/imposter-4.9.2.jar"
WHAT="${1:-all}"

# --- shared API key (gates the data-plane). Reused across runs. ---------------
KEY_FILE="$DEPLOY/.imposter_api_key"
if [[ ! -f "$KEY_FILE" ]]; then
  head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32 > "$KEY_FILE"
fi
API_KEY="$(cat "$KEY_FILE")"

deploy_imposter() {
  echo "==> Staging Imposter data-plane (bundled JRE 21 + stock jar)…"
  local S; S="$(mktemp -d)"
  mkdir -p "$S/engine" "$S/jre"
  # Cache big artifacts under deploy/.cache so re-runs are fast.
  mkdir -p "$DEPLOY/.cache"
  [[ -f "$DEPLOY/.cache/imposter.jar" ]] || curl -sSL -o "$DEPLOY/.cache/imposter.jar" "$JAR_URL"
  [[ -f "$DEPLOY/.cache/jre21.tar.gz" ]] || curl -sSL -o "$DEPLOY/.cache/jre21.tar.gz" "$JRE_URL"
  cp "$DEPLOY/.cache/imposter.jar" "$S/engine/imposter.jar"        # jar ALONE in engine/ (plugin-path isolation)
  tar xzf "$DEPLOY/.cache/jre21.tar.gz" -C "$S/jre" --strip-components=1
  cp -r "$DEPLOY/imposter/config" "$S/config"
  cp "$DEPLOY/imposter/start.sh" "$S/start.sh"; chmod +x "$S/start.sh"
  cp "$DEPLOY/imposter/manifest.yml" "$S/manifest.yml"
  ( cd "$S" && cf push )
  cf set-env imposter IMPOSTER_API_KEY "$API_KEY" >/dev/null
  cf restart imposter
  cf map-route imposter apps.internal --hostname imposter >/dev/null 2>&1 || true
  rm -rf "$S"
}

deploy_cap() {
  echo "==> Building the Fiori app (ui5 build)…"
  ( cd "$ROOT/app/admin" && npm run build )
  echo "==> Pushing the CAP control-plane…"
  cf push -f "$DEPLOY/controlplane/manifest.yml" --no-start
  cf set-env imposter-lab IMPOSTER_API_KEY "$API_KEY" >/dev/null
  cf start imposter-lab
}

case "$WHAT" in
  imposter) deploy_imposter ;;
  cap)      deploy_cap ;;
  all)      deploy_imposter; deploy_cap ;;
  *) echo "usage: deploy.sh [all|imposter|cap]"; exit 1 ;;
esac

echo
echo "==> Smoke test"
CP="https://imposter-lab.$REGION_DOMAIN"
curl -fsS "$CP/healthz" && echo
curl -fsS -o /dev/null -w "  REST  /m/petstore/pets -> %{http_code}\n" "$CP/m/petstore/pets"
curl -fsS -o /dev/null -w "  OData /admin/Projects  -> %{http_code}\n" "$CP/admin/Projects?\$top=1"
echo "  UI:   $CP/admin-ui/index.html"
