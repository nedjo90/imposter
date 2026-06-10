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

# Cache the big artifacts once under deploy/.cache.
ensure_artifacts() {
  mkdir -p "$DEPLOY/.cache"
  [[ -f "$DEPLOY/.cache/imposter.jar" ]] || curl -sSL -o "$DEPLOY/.cache/imposter.jar" "$JAR_URL"
  [[ -f "$DEPLOY/.cache/jre21.tar.gz" ]] || curl -sSL -o "$DEPLOY/.cache/jre21.tar.gz" "$JRE_URL"
}

# Stage the bundled JRE + jar INTO the control-plane droplet so it runs Imposter
# in-process (embedded). .cfignore must NOT exclude .imposter-runtime/.
stage_embedded_runtime() {
  ensure_artifacts
  echo "==> Staging embedded engine runtime into .imposter-runtime/ …"
  rm -rf "$ROOT/.imposter-runtime"
  mkdir -p "$ROOT/.imposter-runtime/jre"
  cp "$DEPLOY/.cache/imposter.jar" "$ROOT/.imposter-runtime/imposter.jar"
  tar xzf "$DEPLOY/.cache/jre21.tar.gz" -C "$ROOT/.imposter-runtime/jre" --strip-components=1
}

deploy_cap() {
  echo "==> Building the Fiori app (ui5 build)…"
  ( cd "$ROOT/app/admin" && npm run build )
  stage_embedded_runtime    # ship the engine inside the control-plane (embedded)
  echo "==> Pushing the CAP control-plane (embedded Imposter)…"
  cf push -f "$DEPLOY/controlplane/manifest.yml" --no-start
  cf set-env imposter-lab IMPOSTER_API_KEY "$API_KEY" >/dev/null
  # CF keeps env vars that a manifest no longer lists. A previous (two-app) deploy
  # may have set IMPOSTER_URL → it would override embedded mode. Force-remove it.
  cf unset-env imposter-lab IMPOSTER_URL >/dev/null 2>&1 || true
  cf start imposter-lab
}

# Default is EMBEDDED: a single control-plane app that runs Imposter in-process.
# `imposter` / `external` still deploy the legacy separate data-plane app.
# `stage` ONLY provisions the engine runtime into .imposter-runtime/ (jar + JRE 21)
# without touching Cloud Foundry — used by CI to prepare `npm run test:engine`.
case "$WHAT" in
  imposter|external) deploy_imposter ;;
  cap|all)           deploy_cap ;;
  stage|runtime)     stage_embedded_runtime; echo "==> Runtime staged in .imposter-runtime/ (no CF deploy)."; exit 0 ;;
  *) echo "usage: deploy.sh [all|cap|imposter|stage]   (all=cap=embedded; imposter=legacy separate data-plane; stage=download engine runtime only)"; exit 1 ;;
esac

echo
echo "==> Waiting for the embedded JVM to boot (resilient — it takes a few seconds)"
CP="https://imposter-lab.$REGION_DOMAIN"
# poll the embedded engine through the proxy until it answers (or give up after ~60s)
code=000
for i in $(seq 1 20); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$CP/m/__system/health" || echo 000)
  [ "$code" = "200" ] && break
  sleep 3
done
echo "  Engine  /m/__system/health -> $code (proceeding to smoke battery)"

# Final verdict: the live smoke battery. A smoke failure MUST fail the deploy
# (non-zero exit), so a broken deploy goes RED instead of falsely green.
# smoke.sh takes [<control-plane-url> <data-plane-url>]; the data-plane arg keeps
# its default (legacy separate app) when this is an embedded deploy.
echo
echo "==> Smoke test (deploy verdict)"
bash "$DEPLOY/smoke.sh" "$CP"
