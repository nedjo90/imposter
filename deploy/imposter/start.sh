#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Data-plane launcher for Cloud Foundry.
# - bundled JRE 21 (Imposter 4.9.2 is incompatible with JDK 22+ — GraalVM/Truffle)
# - the jar MUST sit alone in engine/: Imposter scans the jar's own directory as
#   its plugin path, and sibling files there break bundled-plugin discovery
#   (RuntimeException: Could not find the plugin 'js-detector').
# - configDir is absolute, listen on the port CF injects ($PORT).
# - IMPOSTER_CONFIG_SCAN_RECURSIVE: the control-plane's deploy writes each service
#   to a per-slug SUBDIR (<configDir>/<slug>/<slug>-config.yaml). Imposter does NOT
#   recurse by default, so without this flag those runtime-deployed mocks are never
#   discovered (only top-level pre-seeded configs are) and `deploy` honestly reports
#   `error`. This flag makes the data-plane serve the nested layout.
export IMPOSTER_CONFIG_SCAN_RECURSIVE=true
exec ./jre/bin/java -jar engine/imposter.jar --configDir "$PWD/config" --listenPort "${PORT:-8080}"
