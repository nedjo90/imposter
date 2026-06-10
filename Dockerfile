# syntax=docker/dockerfile:1
#
# Multi-stage build for imposter-lab. Works with Docker AND buildah (SAP BAS):
#
#   buildah build -t imposter-lab .                          # runtime image (gated on back-end tests)
#   buildah build --target test-front -t il-fronttest .      # run QUnit + OPA5 in a container
#   buildah build --target test-back  -t il-backtest  .      # run the back-end suite in a container
#
# "Tests in Docker": the back-end suite runs as a build stage that GATES the
# runtime image (a failing test fails the build); the front-end suite is its own
# target. See deploy/docker/README.md.

############################################################
# JRE 21 — Imposter 4.9.2 needs Java 11-21 (JDK 22+ breaks GraalVM/Truffle)
############################################################
FROM eclipse-temurin:21-jre AS jre

############################################################
# Base — Node + workspace deps (one `npm ci` covers app/* via npm workspaces)
############################################################
FROM node:22-bookworm-slim AS base
ENV PUPPETEER_SKIP_DOWNLOAD=true
WORKDIR /app
# Manifests first, for layer caching
COPY package.json package-lock.json ./
COPY app/admin/package.json ./app/admin/
COPY app/overview/package.json ./app/overview/
RUN npm ci
# Then the sources
COPY . .

############################################################
# test-back — fast, deterministic back-end suite; gates the runtime image
############################################################
FROM base AS test-back
RUN npm test && touch /app/.tested-back

############################################################
# test-front — QUnit + OPA5 via karma + headless Chromium
############################################################
FROM base AS test-front
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium fonts-liberation ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV CHROME_BIN=/usr/bin/chromium
ENV CHROME_NO_SANDBOX=1
RUN npm run test:opa --prefix app/admin

############################################################
# ui — build the Fiori apps served by the runtime (SERVE_UI_DIST=true)
############################################################
FROM base AS ui
RUN npm run build --prefix app/admin \
 && (npm run build --prefix app/overview || echo "overview build skipped")

############################################################
# runtime — stateless control-plane + embedded Imposter (Node + JRE + jar + UI)
############################################################
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# JRE 21 + Imposter engine jar (jar ALONE in its dir for plugin-path isolation)
COPY --from=jre /opt/java/openjdk /opt/java/openjdk
RUN mkdir -p /opt/imposter \
 && curl -sSL -o /opt/imposter/imposter.jar \
      https://github.com/imposter-project/imposter-jvm-engine/releases/download/v4.9.2/imposter-4.9.2.jar
ENV IMPOSTER_JAVA=/opt/java/openjdk/bin/java
ENV IMPOSTER_JAR=/opt/imposter/imposter.jar

# App + deps from test-back: referencing that stage makes the back-end tests a
# build-time QUALITY GATE — no green tests, no image.
COPY --from=test-back /app /app
# Built UI on top
COPY --from=ui /app/app/admin/dist ./app/admin/dist
COPY --from=ui /app/app/overview/dist ./app/overview/dist

# Defaults: CF sets CDS_ENV=production (XSUAA + Postgres bound); docker-compose
# overrides CDS_ENV=container (dummy auth + Postgres, no BTP services).
ENV CDS_ENV=production \
    CDS_TYPESCRIPT=true \
    NODE_OPTIONS=--import\ tsx \
    SERVE_UI_DIST=true \
    IMPOSTER_CONFIG_DIR=/app/.imposter-config

EXPOSE 4004
CMD ["npx", "cds-serve"]
