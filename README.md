# Imposter Lab — control-plane (POC)

Control-plane of a universal API-mock SaaS, built **SAP-idiomatic**: SAP CAP
(Node.js, TypeScript) for the backend + a **Fiori Elements** UI (TypeScript,
annotation-driven). It manages mock **Projects → Services → Endpoints →
Responses**, generates a canonical **Imposter** configuration from them, and
snapshots it as versions.

Key capabilities (all tested):

- **Drop anything** — `importSpec` sniffs the uploaded document
  (`srv/lib/detect.ts`) and routes to the right importer.
- **REST mocks** from an OpenAPI 3.x / Swagger 2.0 spec — `importOpenApi`
  turns a spec into a project + service + endpoints + responses, then
  `generateConfig` / `deploy` produce and write the canonical Imposter config.
- **OData mocks** from an uploaded EDMX — `importEdmx` converts EDMX → CSN at
  ingestion and persists it; the **generic provider** (`srv/lib/odata-mock.ts`)
  deploys that CSN into a transient store seeded with synthetic data, so CAP
  serves `$filter/$top/$skip/$orderby/key` **for real** (de-risks design R1; the
  HTTP hot-mount finding is documented in the design's R1 row).
- **Chaos** — per-response `delay` and `fail` (EmptyResponse / CloseConnection)
  emitted into the Imposter config.
- **Security** — an optional per-service API-key gate (`security` block).

> Project docs live in [`doc/`](./doc/) — start with [`doc/state.md`](./doc/state.md).
> Design rationale: [`doc/architecture.md`](./doc/architecture.md) (§3.5 front doctrine);
> Imposter capabilities: [`doc/imposter-reference.md`](./doc/imposter-reference.md).

### Mock proxy (`/m/**`)

The control-plane fronts the **Imposter data-plane**: `srv/server.ts` adds a
`/m/**` reverse-proxy to `IMPOSTER_URL` (streaming method + headers + body, so
REST and SOAP POST work) and a `/healthz` probe. Core logic is the unit-tested
`srv/lib/imposter-proxy.ts`. Imposter runs as its **own process/app** (JVM) — one
language per runtime.

### Deploy to SAP BTP Cloud Foundry

Build-free deployment (stock buildpacks, no `docker build`) lives in
[`deploy/`](./deploy/README.md): `bash deploy/deploy.sh` pushes the Imposter
data-plane + this CAP control-plane and smoke-tests them.

### Docker (one portable image)

The whole stack also ships as a single OCI image (CAP + embedded Imposter + built
UI). Build/test/push with Docker **or buildah** (SAP BAS has no Docker daemon),
run the full stack locally with `docker compose up`, or deploy to CF from the
image. Tests run *inside* the build — the back-end suite **gates** the image and
the QUnit/OPA5 suite is a `test-front` target. See
[`deploy/docker/README.md`](./deploy/docker/README.md).

## Stack

| Layer | Tech |
|---|---|
| Control plane | **CAP** `@sap/cds` 9, **TypeScript** (run via the standard `cds` CLI which auto-uses `tsx`) |
| Model types | `@cap-js/cds-typer` → `@cds-models/` |
| Front | **Fiori Elements** List Report / Object Page, **TypeScript**, served by `cds-plugin-ui5` (live TS→JS transpile) |
| Front extension | a UI5 **custom control** (`ext/control/CodeEditor.ts`) wrapping the Monaco editor — the doctrine's "extension = component" |
| Tests | `@cap-js/cds-test` + Node's native test runner (`node --test`) via `tsx` |
| Mock engine | **Imposter** (native binary, co-container) — config generated here, served there |

## Prerequisites

```bash
npm i -g @sap/cds-dk @sap/generator-fiori
```

## Run

```bash
npm install                 # server deps
npm install --prefix app/admin   # Fiori app deps
npm run watch-admin         # = cds watch --open admin-ui/index.html
```

- **Fiori app:** `http://localhost:4004/admin-ui/index.html`
  (the UI is mounted by `cds-plugin-ui5`; the mount path is configured in
  `package.json` → `cds.cds-plugin-ui5.modules.admin.mountPath`).
- **OData service:** `http://localhost:4004/admin/` (`$metadata`, `Projects`, …).

> ⚠️ `/admin/webapp/...` is CAP's **raw static** path and serves the
> *untranspiled* TypeScript sources — it will not work. Always use the
> `cds-plugin-ui5` mount `/admin-ui/`. This is the same convention as the
> official `cap-sflight` sample (apps served under their own mount, not under a
> `/webapp` path).

Dev auth is `dummy` (no login); production uses XSUAA (`[production]` profile).
Seed data (3 projects, 5 services, …) is loaded from `db/data/*.csv`.

**Persistence (per CDS profile):** dev → **file-based SQLite** `db.sqlite`
(survives restarts); tests → **in-memory SQLite** (isolated, fresh per run);
`production` / `container` → **PostgreSQL** (`@cap-js/postgres`). Create the local
file once with `npx cds deploy`. On restart the server rebuilds the Imposter
config-dir from the DB (the source of truth), so a deployed mock survives an
ephemeral filesystem — see `regenerateAllConfigs()` in `srv/admin-service.ts`.

## Test

```bash
npm test          # unit (transform / config-writer / supervisor) + cds.test integration
```

All quality gates (the same the CI runs):

```bash
npx tsc --noEmit                                   # backend types
npx tsc --noEmit --project app/admin/tsconfig.json # Fiori app types
npx cds compile srv                                # model + UI annotations
npx cds lint .                                     # ESLint (cds + typescript-eslint)
npm test
```

**Rule:** the VS Code *Problems* panel must stay empty — these three commands
(`tsc`, `cds compile`, `cds lint`) are exactly what feeds it.

### Front-end tests (OPA5)

An OPA5 journey drives the real UI: List Report → open a project → drill into a
service → assert the Monaco "Definition" section and the Generate config / Deploy
actions (`app/admin/webapp/test/integration/FirstJourney.js`).

- **In a browser** (no extra tooling): with the app running, open
  `http://localhost:4004/admin-ui/test/integration/opaTests.qunit.html`.
- **Headless / CI**: `npm run test:opa --prefix app/admin` — Karma + `karma-ui5`
  run it on headless Chromium (provided by Puppeteer); the `karma/cap-server.js`
  middleware boots the CAP backend (in-memory + seed) and proxies `/admin`. This
  runs in GitHub Actions (`opa-journey` job). It needs a Chromium with system
  libraries available (CI runners and most dev machines have them).

## Layout

```
db/schema.cds                Projects / Services / Endpoints / Responses / ConfigVersions
db/data/*.csv                seed data
srv/admin-service.cds        AdminService (OData V4) + actions
srv/admin-service.ts         handlers: slug, generateConfig, deploy, fork,
                             importOpenApi (REST), importEdmx (OData)
srv/lib/                     pure, golden-tested core:
  openapi-to-imposter.ts       OpenAPI 3.x / Swagger 2.0 → Imposter config (+ report)
  model-to-imposter.ts         DB model  → Imposter config
  imposter-yaml.ts             YAML (de)serialisation
  config-writer.ts             atomic config-dir writer + debounce + boot regeneration
  supervisor.ts                Imposter child-process supervisor (injectable spawn)
  edmx.ts                      EDMX → deployable CSN (cds.import + strip external/skip)
  odata-mock.ts                generic OData provider: CSN → in-memory store + synthetic
                               data; CAP serves $filter/$top/$skip/$orderby/key for real
app/annotations.cds          @UI annotations driving the Fiori Elements UI
app/admin/                   generated Fiori Elements app (TypeScript)
  webapp/ext/control/CodeEditor.ts        Monaco-based custom control (graceful textarea fallback)
  webapp/ext/fragment/DefinitionSection*  custom Object Page section using it
test/                        unit + cds.test suites
```

## Notes / gotchas captured during the build

- **TypeScript service impls** load under the standard `cds` CLI because `tsx`
  is a dependency. Avoid **inline `type` imports** (`import { x, type Y }`) in
  files cds loads — split them into a separate `import type {}` (cap-sflight
  convention).
- `cds-typer` regenerates a redundant `jsconfig.json`; it is disabled via
  `cds.typer.js_config_path: false` (paths live in `tsconfig.json`).
- Never name a CDS element `kind` (reserved by `cds-typer`).
- The Fiori app is **not** ESLint-linted by the project config (root ESLint
  ignores `app/admin/**`), matching cap-sflight; it is still type-checked.
