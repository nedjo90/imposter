# Docker / buildah workflow

Everything ships as **one OCI image**: the CAP control-plane, the embedded
Imposter engine (Node + JRE 21 + jar), and the built Fiori UI. Persistence is
**external** (PostgreSQL), so the container is stateless and disposable — on every
start it rebuilds the Imposter config-dir from the database.

> **SAP BAS has no Docker daemon.** `docker` is redirected to **buildah** (a
> daemonless image builder). You can *build, test and push* images here; *running*
> the full stack needs a Docker/podman host (your laptop) or Cloud Foundry.

## Build the runtime image (back-end tests gate the build)

```bash
buildah build -t imposter-lab .
```

The `test-back` stage runs `npm test`; if it fails, the image is not produced.

> **SAP BAS disk note.** buildah's default storage lives under `$HOME`, which has
> a small quota (~10 GB) and uses the space-hungry `vfs` driver → builds fail with
> `no space left on device`. Point storage at the big `/tmp` volume:
>
> ```bash
> buildah --root /tmp/.buildah/storage --runroot /tmp/.buildah/run \
>   build --target test-back -t imposter-lab-backtest .
> ```
>
> (Add the same `--root/--runroot` to every `buildah` command, or set
> `CONTAINERS_STORAGE_CONF` to a config pointing there.)

## Run the front-end tests (QUnit + OPA5) in a container

```bash
buildah build --target test-front -t imposter-lab-fronttest .
```

Headless Chromium is installed in the stage; UI5 is loaded from `ui5.sap.com`
(ensure the build network can reach it — behind a corporate proxy, pass
`--build-arg HTTPS_PROXY=...` or vendor UI5).

## Push to Docker Hub

```bash
buildah login docker.io                       # your Docker Hub credentials
buildah push imposter-lab docker.io/<your-user>/imposter-lab:latest
```

## Run the full stack locally (Docker/podman host, NOT BAS)

```bash
docker compose up --build      # control-plane + PostgreSQL, http://localhost:4004
```

## Deploy to Cloud Foundry

```bash
cf push -f deploy/docker/manifest.yml --var dockerhub_user=<your-user>
```

Binds the BTP-managed `postgresql` instance; health check hits `/healthz`.

### One-off schema deploy (first push only)

The container serves but does **not** deploy the schema on boot (`cds deploy`
drops & recreates, which would wipe data on every restart). Create the schema +
seed **once** after the first push with a CF task:

```bash
cf run-task imposter-lab --command "npx cds deploy --profile container" --name db-init
```

Re-run only when the data model changes (it resets data). After that, restarts
just re-read the persisted DB and rebuild the Imposter config from it (pillar 2).

## Image layout

| Stage        | Purpose                                                        |
|--------------|---------------------------------------------------------------|
| `jre`        | Eclipse Temurin JRE 21 (Imposter needs Java 11-21)            |
| `base`       | Node + workspace deps (`npm ci` covers `app/*`)               |
| `test-back`  | runs `npm test` — **gates** the runtime image                 |
| `test-front` | runs `npm run test:opa` (QUnit + OPA5) — standalone target    |
| `ui`         | `ui5 build` of the Fiori apps                                 |
| `runtime`    | stateless control-plane + embedded Imposter + built UI        |
