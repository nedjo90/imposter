#!/usr/bin/env bash
# Runs the front-end QUnit/OPA tests headless INSIDE the test container:
# boots the real CAP app (in-memory, engine off), drives the container's
# Chromium against the served test pages, prints pass/fail. The repo is bind-
# mounted at /repo; node 22 lives in /opt/node; chromium is the system one.
set -uo pipefail
export PATH=/opt/node/bin:$PATH
export PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
cd /repo/poc

PORT=4044
echo "==> booting CAP app on :$PORT (in-memory, embedded engine off)…"
NODE_OPTIONS="--import tsx" CDS_TYPESCRIPT=true IMPOSTER_EMBEDDED=false PORT=$PORT \
  npx cds-serve > /tmp/srv.log 2>&1 &
SRV=$!
for i in $(seq 1 60); do grep -q 'server listening' /tmp/srv.log 2>/dev/null && break; sleep 1; done
grep -iE 'listening|error' /tmp/srv.log | tail -2

FAIL=0
echo; echo "==================== UNIT TESTS ===================="
node app/admin/test/qunit-runner.mjs "http://localhost:$PORT/admin-ui/test/unit/unitTests.qunit.html" 120000 || FAIL=1
echo; echo "================ OPA INTEGRATION ==================="
node app/admin/test/qunit-runner.mjs "http://localhost:$PORT/admin-ui/test/integration/opaTests.qunit.html" 240000 || FAIL=1

kill "$SRV" 2>/dev/null
echo; echo "==> done (FAIL=$FAIL)"
exit $FAIL
