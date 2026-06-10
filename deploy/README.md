# Deploying imposter-lab to SAP BTP Cloud Foundry (build-free)

Kyma was withdrawn from SAP BTP **trial**, so the target is **Cloud Foundry**.
There is no `docker build` anywhere: stock buildpacks + a stock Imposter jar.

**ONE app, embedded engine (dev/prod parity).** The CAP control-plane runs the
Imposter mock engine as a managed child process in the SAME container, sharing the
SAME config dir — identical to running locally. `deploy` writes the config, the
control-plane restarts the engine (Imposter has no hot-reload), verifies the mock
actually serves, and only then marks it `live`. No separate data-plane app, no
container-to-container networking, no public data-plane route.

```
client ─▶ imposter-lab  (single CF app)
            │  /admin (OData v4) · /admin-ui (Fiori) · /healthz
            └─ /m/** ──▶ embedded Imposter on localhost:$IMPOSTER_ENGINE_PORT
                          (in-process JVM child, shares the config dir)
```

## Quick start

```bash
cf login --sso                 # SAP BTP trial (us10), org/space of your choice
bash deploy/deploy.sh          # stages the engine into the app + pushes it, then smoke-tests
```

`deploy.sh` downloads the JRE 21 + Imposter jar (cached under `deploy/.cache/`),
stages them into `.imposter-runtime/` inside the control-plane droplet, builds the
Fiori app, sets a shared API key, and pushes the single `imposter-lab` app.

### Migrating from the old two-app setup

The separate `imposter` data-plane app is **no longer needed** — delete it so the
single app gets the whole quota:

```bash
cf apps                        # see what's deployed
cf delete imposter -r -f       # remove the old separate data-plane (+ its route)
# (delete any other leftover PoC apps the same way)
bash deploy/deploy.sh          # redeploy imposter-lab in embedded mode
```

## How the single app is wired (`deploy/controlplane/manifest.yml`)

- `nodejs_buildpack` runs `npm start` (`cds-serve`), pushed from the `poc/` root.
- **Embedded engine**: `deploy.sh` stages a self-contained **JRE 21** + stock
  `imposter-4.9.2.jar` into `.imposter-runtime/`; `.profile` exports
  `IMPOSTER_JAVA`/`IMPOSTER_JAR` at launch; with `IMPOSTER_URL` **unset**,
  `srv/server.ts` starts + supervises Imposter on `localhost:$IMPOSTER_ENGINE_PORT`
  and the `/m/**` proxy targets it. The JVM heap is capped (`-Xmx512m`, override via
  `IMPOSTER_JAVA_OPTS`) so the engine + Node fit in one container.
  - Why a bundled JRE: Imposter 4.9.2's GraalVM engine **crashes on JDK 22+**
    (`NoSuchMethodError: sun.misc.Unsafe.ensureClassInitialized`). 11–21 only.
  - Why `IMPOSTER_CONFIG_SCAN_RECURSIVE=true` (set by the controller): `deploy`
    writes each service to a per-slug **subdir**; Imposter doesn't recurse by default.
- A PoC-only CDS profile relaxes the productive config (`CDS_ENV=cf-poc`):
  `auth: dummy`, **sqlite in-memory + CSV seed**, and the BTP-only required services
  (xsuaa / html5-repo / connectivity / destinations / app-logging) disabled.
- `NPM_CONFIG_PRODUCTION=false` installs the devDeps needed at runtime (tsx,
  `@cap-js/sqlite`, the UI build toolchain).
- `.profile` exports `NODE_OPTIONS=--import tsx` **at launch only** — as a normal
  env var it would break the buildpack's `npm install` (tsx isn't installed yet).
- `DEPLOY_IN_MEMORY=true` → schema + seed deployed into the in-memory DB at boot.
- `SERVE_UI_DIST=true` → serves the built Fiori app (`app/admin/dist`) under `/admin-ui`.
- `IMPOSTER_API_KEY` is set out-of-band (`cf set-env`, never in git).

> The legacy separate-data-plane path still exists (`bash deploy/deploy.sh imposter`,
> `deploy/imposter/`, and setting `IMPOSTER_URL` on the control-plane) if you ever
> want to split them again — but embedded is the default and the recommended setup.

## Endpoints (once deployed)

| URL | What |
|---|---|
| `https://imposter-lab.<domain>/admin-ui/index.html` | Fiori Elements UI |
| `https://imposter-lab.<domain>/admin/$metadata` | OData v4 service |
| `https://imposter-lab.<domain>/healthz` | liveness → `{"embedded":true,…}` |
| `https://imposter-lab.<domain>/m/__system/health` | embedded engine reachable (200) |
| `https://imposter-lab.<domain>/m/<slug>/…` | a mock — **after you Deploy that service in the UI** |

## Notes

- **In-memory DB**: state resets on every app restart (CF restage/scale). After a
  restart you re-Deploy services to repopulate the engine. (Productionising = HANA +
  boot-time regeneration of all live services' configs.)
- **Deploy latency**: a Deploy restarts the JVM child (~3–5s) because Imposter has no
  hot-reload — that's the in-progress (`deploying`) window before `live`.
- **PoC relaxations** (auth: dummy, in-memory DB, UI served statically) are the
  `cf-poc` profile only. Productionising = `mta.yaml` with XSUAA + app router + HTML5
  repo + HANA, keeping the same embedded engine.
