#!/usr/bin/env bash
#
# Live smoke battery against the DEPLOYED Cloud Foundry apps.
# Usage: bash deploy/smoke.sh [<control-plane-base-url> <data-plane-base-url>]
#
set -uo pipefail
CP="${1:-https://imposter-lab.cfapps.us10-001.hana.ondemand.com}"
DP="${2:-https://imposter-dataplane.cfapps.us10-001.hana.ondemand.com}"

pass=0; fail=0
check() { # <label> <expected-code> <curl-args...>
  local label="$1" exp="$2"; shift 2
  local code; code="$(curl -s -o /dev/null -m 30 -w '%{http_code}' "$@")"
  if [[ "$code" == "$exp" ]]; then printf '  ✓ %-46s [%s]\n' "$label" "$code"; pass=$((pass+1));
  else printf '  ✗ %-46s [got %s, want %s]\n' "$label" "$code" "$exp"; fail=$((fail+1)); fi
}
contains() { # <label> <substring> <curl-args...>
  local label="$1" needle="$2"; shift 2
  if curl -s -m 30 "$@" | grep -q "$needle"; then printf '  ✓ %-46s [has %q]\n' "$label" "$needle"; pass=$((pass+1));
  else printf '  ✗ %-46s [missing %q]\n' "$label" "$needle"; fail=$((fail+1)); fi
}

echo "== Control-plane $CP =="
check "GET /healthz" 200 "$CP/healthz"
check "GET /admin-ui/index.html (Fiori UI)" 200 "$CP/admin-ui/index.html"
check "GET /admin/\$metadata (OData)" 200 "$CP/admin/\$metadata"
contains "GET /admin/Projects has seed data" "Pet Store Demo" "$CP/admin/Projects"
check "GET /m/petstore/pets (REST via proxy)" 200 "$CP/m/petstore/pets"
contains "REST body has a pet" "Bubbles" "$CP/m/petstore/pets"
check "POST /m/petstore/pets (REST)" 201 -X POST "$CP/m/petstore/pets"
check "POST /m/petsoap (SOAP via proxy)" 200 -X POST -H 'Content-Type: text/xml' --data @"$(dirname "$0")/soap-request.xml" "$CP/m/petsoap"
contains "SOAP body has getPetResponse" "getPetResponse" -X POST -H 'Content-Type: text/xml' --data @"$(dirname "$0")/soap-request.xml" "$CP/m/petsoap"

echo "== Data-plane $DP (must be gated) =="
check "GET /m/petstore/pets WITHOUT key → 401" 401 "$DP/m/petstore/pets"

echo
echo "  $pass passed, $fail failed"
[[ "$fail" -eq 0 ]]
