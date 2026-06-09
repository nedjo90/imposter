#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Data-plane launcher for Cloud Foundry.
# - bundled JRE 21 (Imposter 4.9.2 is incompatible with JDK 22+ — GraalVM/Truffle)
# - the jar MUST sit alone in engine/: Imposter scans the jar's own directory as
#   its plugin path, and sibling files there break bundled-plugin discovery
#   (RuntimeException: Could not find the plugin 'js-detector').
# - configDir is absolute, listen on the port CF injects ($PORT).
exec ./jre/bin/java -jar engine/imposter.jar --configDir "$PWD/config" --listenPort "${PORT:-8080}"
