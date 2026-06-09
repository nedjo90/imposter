# Deploying imposter-lab to SAP BTP Cloud Foundry (build-free)

Kyma was withdrawn from SAP BTP **trial**, so the target is **Cloud Foundry**.
There is no `docker build` anywhere: stock buildpacks + a stock Imposter jar.

```
client ─▶ control-plane  (CAP Node + Fiori Elements, public route)
            │  serves /admin (OData v4), /admin-ui (Fiori), /healthz
            └─ /m/** ──▶ Imposter data-plane (JVM, separate app)
                          REST /m/petstore/**  +  SOAP /m/petsoap
```

Two CF apps, one language per app (the architecture decision): a pure-Node
control-plane and a JVM data-plane.

## Quick start

```bash
cf login --sso                 # SAP BTP trial (us10), org/space of your choice
bash deploy/deploy.sh          # stages + pushes both apps, then smoke-tests
```

`deploy.sh` downloads the JRE 21 + Imposter jar (cached under `deploy/.cache/`),
stages the data-plane, generates & wires a shared API key, builds the Fiori app
and pushes the control-plane.

## The two apps

### `imposter` — data-plane (`deploy/imposter/`)
- `binary_buildpack` runs a **bundled JRE 21** + stock `imposter-4.9.2.jar`.
  - Why a bundled JRE: Imposter 4.9.2's GraalVM engine **crashes on JDK 22+**
    (`NoSuchMethodError: sun.misc.Unsafe.ensureClassInitialized`). 11–21 only.
  - Why the jar sits **alone in `engine/`**: Imposter scans the jar's own
    directory as its plugin path; sibling files there break bundled-plugin
    discovery (`Could not find the plugin 'js-detector'`).
- Listens on `$PORT`; `start.sh` passes `--listenPort "$PORT"`.
- **Security**: a single root `security` block (default-Deny + Permit on
  `X-Api-Key`, value from `IMPOSTER_API_KEY`) gates the REST mock. Only the
  control-plane, which injects the key, can use it.

### `imposter-lab` — control-plane (`deploy/controlplane/manifest.yml`)
- `nodejs_buildpack` runs `npm start` (`cds-serve`), pushed from the `poc/` root.
- A PoC-only CDS profile relaxes the productive config (`CDS_ENV=cf-poc`):
  `auth: dummy`, **sqlite in-memory + CSV seed**, and the BTP-only required
  services (xsuaa / html5-repo / connectivity / destinations / app-logging)
  disabled.
- `NPM_CONFIG_PRODUCTION=false` installs the devDeps needed at runtime (tsx,
  `@cap-js/sqlite`, the UI build toolchain).
- `.profile` exports `NODE_OPTIONS=--import tsx` **at launch only** — setting it
  as a normal env var would break the buildpack's `npm install` (tsx isn't
  installed yet during staging).
- `DEPLOY_IN_MEMORY=true` → `srv/server.ts` deploys the schema + seed into the
  in-memory DB once at boot (`cds watch` does this in dev; a production profile
  does not).
- `SERVE_UI_DIST=true` → serves the built Fiori app (`app/admin/dist`, produced
  by `ui5 build`) under `/admin-ui`. `cds-plugin-ui5` is a dev-only server and
  is not loaded in production.
- `IMPOSTER_URL` points at the data-plane; `IMPOSTER_API_KEY` is set out-of-band
  (`cf set-env`, never in git) and injected on every `/m/**` hop.

## Endpoints (once deployed)

| URL | What |
|---|---|
| `https://imposter-lab.<domain>/admin-ui/index.html` | Fiori Elements UI |
| `https://imposter-lab.<domain>/admin/$metadata` | OData v4 service |
| `https://imposter-lab.<domain>/m/petstore/pets` | REST mock (via proxy) |
| `https://imposter-lab.<domain>/m/petsoap` | SOAP mock (via proxy) |
| `https://imposter-lab.<domain>/healthz` | liveness |

## Known constraints & the clean-up path (to do together)

- **No container-to-container networking on SAP BTP.** `cf add-network-policy`
  needs the `network.write` UAA scope, which trial users don't have. So the two
  apps talk over public routes; the data-plane is gated by the API key instead
  of network isolation. The internal route (`imposter.apps.internal`) is mapped
  and ready for the day c2c is available.
- **SOAP isn't behind the API key.** Imposter permits only ONE root `security`
  block and applies it per plugin-config (it gates the REST mock). The clean fix
  is to **co-locate Imposter as a control-plane sidecar** (localhost-only), which
  removes the data-plane's public route entirely and protects REST + SOAP alike.
- **PoC relaxations** (auth: dummy, in-memory DB, UI served statically) are the
  `cf-poc` profile only. Productionising = deploy via `mta.yaml` with XSUAA + an
  app router + HTML5 application repository + HANA.
