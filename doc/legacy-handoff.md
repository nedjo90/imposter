# Imposter Lab — Handoff

> # ⛔️ SUPERSEDED — archive historique
> Ce handoff est **périmé** (parle de `poc-kyma/` supprimé, de Kyma, de « 41/46 tests »,
> de SQLite in-memory, et ignore PostgreSQL / Docker / le rechargement-au-boot).
> **L'état courant fait foi dans [`state.md`](./state.md).** Conservé pour l'historique
> uniquement — ne pas s'y fier pour l'état réel du projet.

> ## ⏩ STATUS 2026-06-09 (pivot Kyma → Cloud Foundry)
> **Kyma was withdrawn from SAP BTP trial.** The deployment target is now **SAP
> BTP Cloud Foundry** (trial, us10). Deployment is **live** and tracked in
> `poc/deploy/` (the old root `poc-kyma/` is gone; its artifacts were rebuilt
> there, inside the git-tracked `poc/` so they persist).
> - **Data-plane** (`imposter` app): stock `imposter-4.9.2.jar` on a bundled
>   **JRE 21** via `binary_buildpack` (jar isolated in `engine/` — plugin-path
>   gotcha; JDK 22+ crashes it). REST + SOAP **proven on CF**. Gated by an
>   `X-Api-Key` (env `IMPOSTER_API_KEY`).
> - **Control-plane** (`imposter-lab` app): the real CAP app — `srv/server.ts`
>   adds `/m/**` proxy (→ data-plane, injects the key) + `/healthz`; serves OData
>   `/admin` (sqlite in-memory + seed) and the built Fiori UI at `/admin-ui`.
>   PoC profile `CDS_ENV=cf-poc`. One-shot: `bash poc/deploy/deploy.sh`.
> - Gates 0, **46 tests** green (added `imposter-proxy` tests).
> - **Constraints**: no c2c networking on BTP (→ public routes + API key); SOAP
>   not key-gated (Imposter one-block limit) → finish with an Imposter **sidecar**
>   (localhost). Productionise via `mta.yaml` (XSUAA + approuter + HTML5 + HANA).
> - Full details: `poc/deploy/README.md`. Local Docker/Kyma notes below are
>   historical.

Handoff for a fresh AI session (no shared memory). Everything below is the real
state of the repo plus what's left.

Language note: the user speaks French; reply in French. The user is an SAP CAP/Fiori
developer and is **strict**: TypeScript mandatory, **zero VS Code Problems**
(`tsc --noEmit`, `cds compile`, `cds lint` must all be EXIT 0), real CLIs, no hacks,
no reinventing the wheel.

Language note: the user speaks French; reply in French. The user is an SAP CAP/Fiori
developer and is **strict**: TypeScript mandatory, **zero VS Code Problems**
(`tsc --noEmit`, `cds compile`, `cds lint` must all be EXIT 0), real CLIs, no hacks,
no reinventing the wheel.

---

## 0. TL;DR — where things stand

Two independent things live in `/home/user/projects/imposter-lab/`:

| Folder | What it is | State |
|---|---|---|
| `poc/` | **The product**: SAP CAP control-plane (Node/TS) + Fiori Elements UI. Manages mock Projects→Services→Endpoints→Responses, generates canonical **Imposter** config, drop-a-spec import, etc. | **Mature.** ~34 commits, 41 backend tests green, all gates 0. Has its own git repo. |
| `poc-kyma/` | **Deployment PoC** proving the runtime architecture: a Node control-plane that proxies `/m/**` to a **separate Imposter container** (data-plane). | **In progress.** Files written + the proxy is unit-proven; the container stack was **never run** (no Docker in the old sandbox). **Your job: run it with Docker and prove it.** |

**The architecture decision that drives `poc-kyma`** (important, the user insisted on it):
- The real Imposter engine is **JVM** (Java 11+); the user refuses to mix **JS+Java in one runtime** on SAP BTP.
- Resolution: Imposter runs as its **own container** (data-plane). The CAP/Node app (control-plane) stays pure Node and **proxies `/m/**`** to Imposter. One language per container = clean BTP deploy. This is normal microservices, NOT a messy mix.
- We do **not** reimplement a mock engine in Node (user rejected that). Imposter handles REST + **SOAP/WSDL** + OData natively.

---

## 1. `poc/` — the CAP control-plane + Fiori UI (the product)

Run it:
```bash
cd poc
npm run watch            # cds watch (TS via tsx)
# Front shell (Fiori Launchpad sandbox): /admin-ui/test/flpSandbox.html
# Standalone:                            /admin-ui/index.html
npm test                 # 41 tests (node --test); needs port 4004 free
```
Gates (must stay 0): `npx tsc --noEmit` · `npx cds compile srv` · `npx cds lint .` · `(cd app/admin && npx tsc --noEmit)`.

### What it does (all implemented + tested)
- **Model**: Projects → Services → Endpoints → Responses → ConfigVersions (`db/schema.cds`). NON-draft (deliberate — see gotchas). Services carry `spec` (OpenAPI), `edmx`, `csn`, `apiKey`.
- **Import (“drop anything”)**: `importSpec` sniffs the content (`srv/lib/detect.ts`) → routes to `importOpenApi` (OpenAPI 3.x / Swagger 2.0 → project+service+endpoints+responses, stores `spec`) or `importEdmx` (EDMX → CSN, persisted). `loadSpec` (`srv/lib/imposter-yaml.ts`) = `YAML.parse`, so JSON **and** YAML both work.
- **Config generation**: `model-to-imposter.ts` + `config-writer.ts` produce the canonical Imposter config + response files. `generateConfig` snapshots a ConfigVersion; `deploy` writes the config-dir + marks the service `live`.
- **Chaos**: per-Response `delayMs` + `fail` (EmptyResponse/CloseConnection) emitted into the config.
- **Security**: per-Service `apiKey` → Imposter `security` block (default Deny + Permit on `X-Api-Key`).
- **Generic OData provider (design risk R1, de-risked)**: `srv/lib/edmx.ts` (EDMX→CSN via cds-dk, strips `@cds.external`/`@cds.persistence.skip`) + `srv/lib/odata-mock.ts` (deploy CSN into a transient sqlite store + synthetic rows → **CAP executes `$filter/$top/$skip/$orderby/key` for real**). Proven at CQN level in `test/odata-provider.test.ts`. **HTTP hot-mount after bootstrap does NOT work** (OData adapter not initialised — `metadataCache` undefined) → must mount at boot / use a multiplexing service. Documented in `../SAAS-CAP-DESIGN.md` R1.
- **applySpec** (bound action): edit the OpenAPI source → re-derives endpoints/responses (deep composition replace) + persists the spec. Tested.
- **Supervisor** (`srv/lib/supervisor.ts`): child-process supervisor for the external Imposter (injectable spawn, back-off, tested). Currently unused at runtime (kept for the co-container pattern).
- **Seed**: the demo service `smartypro.openapi` (slug `smartyproopenapi`, 3 endpoints, spec stored) is seeded via **`db/data/*.csv`** (proper CAP seed; the spec is a `spec` column on Services.csv, minified JSON). There is **no** runtime file-read hook anymore.

### Front (Fiori Elements, TypeScript, `app/admin/`)
- List Report (Projects) with a custom toolbar action **“Import spec”** → `ext/ImportHandler.ts` (standalone FE custom-action handler, `this`=ExtensionAPI) opening a dialog (`ext/fragment/ImportDialog.fragment.xml`) with a FileUploader (multiple files) + an editable Monaco to paste; calls `importSpec`.
- Object Page (Service) has ONE custom section **“API — source & Swagger”** (`ext/fragment/ApiSection.fragment.xml` + `.ts`): a `sap.ui.layout.Splitter` with the **editable Monaco** (`ext/control/CodeEditor.ts`, Monaco from CDN, prettifies JSON on display) on the left and **Swagger UI** (`ext/control/ApiExplorer.ts`, swagger-ui-dist in an **isolated iframe**, JSON+YAML) on the right. A SegmentedButton (OpenAPI source / Split / Swagger) maximises a pane or splits 55/45. An “Apply changes” button calls the bound `applySpec`.
- Custom controls: `CodeEditor` (Monaco, graceful textarea fallback, prettify) and `ApiExplorer` (Swagger UI in iframe — iframe because swagger-ui-dist is UMD and collides with UI5’s AMD loader).
- OPA journey in `app/admin/webapp/test/integration/` (can’t run headless in sandbox — needs a browser/CI).

### Hard-won front gotchas (DO NOT relearn these)
- **UI5 view cache**: UI5 caches parsed XML views/fragments in the browser **IndexedDB** (`sap-ui-xx-viewCache`), which **survives hard reload**. We disabled it in BOTH bootstraps via `data-sap-ui-xx-view-cache="false"` (`webapp/index.html` + `webapp/test/flpSandbox.html`). If a fragment change “doesn’t show”, the user must **F12 → Application → Clear site data** once.
- **`sap.ui.core.CSSSize` DOES accept `vh`/`vw`/`calc()`** (verified the actual UI5 1.147 regex). An earlier wrong belief that it rejected `vh` was actually the view-cache masking changes. Section height is responsive: `calc(100vh - 14rem)`.
- **FE custom-section event handlers**: `core:require` must sit on the **same element** as the `press`/`selectionChange` (the SAP fe-fpm pattern), NOT on an ancestor, or the handler never fires.
- **FE custom ACTION** (List Report toolbar) handler = a **standalone module** where `this` is the ExtensionAPI (NOT a controller extension).
- Don’t hardcode pixel sizes — the user hates absolute values; use `vh`/`calc`/`%`.
- Kill zombie servers on 4004 via `ss -ltnp | grep :4004` PID extraction (NOT `pkill -f "cds serve"` → self-matches).

---

## 2. `poc-kyma/` — the deployment PoC (YOUR MAIN JOB)

Goal: **prove** control-plane (Node) + Imposter data-plane (separate container) works, **build-free** (stock images + ConfigMaps, deployable to SAP BTP **Kyma** with `kubectl` only — because **SAP BAS has no Docker engine**, confirmed), and runnable **locally with Docker**.

### Current files
```
poc-kyma/
  config/                       # FLAT Imposter config dir (flat so a ConfigMap can hold it)
    petstore-config.yaml        #   REST mock, plugin: rest, basePath /m/petstore, GET/POST /pets, POST has delay 400ms
    listPets.json, createPet.json
    petsoap-config.yaml         #   SOAP mock, plugin: soap, wsdlFile petservice.wsdl, binding/operation getPet
    petservice.wsdl             #   hand-written WSDL (urn:petsoap, operation getPet, address /m/petsoap)
    getPetResponse.xml          #   SOAP response envelope
  proxy/server.js               # control-plane, PURE NODE (zero npm deps) — proxies /m/** to IMPOSTER_URL, /health, else 404
  docker-compose.yml            # local: outofcoffee/imposter + node:20-alpine running proxy/server.js (NO build)
  k8s/deploy.yaml               # Kyma: imposter Deployment+Service (config via ConfigMap) + proxy Deployment+Service (script via ConfigMap)
  k8s/apirule.yaml              # Kyma APIRule (v2) exposing ONLY the proxy publicly
  soap-request.xml              # sample SOAP body for curl
  README.md                     # NOTE: deploy section is STALE (still describes building images) — reconcile to build-free
```

### What’s proven vs not
- ✅ `proxy/server.js` (pure Node) unit-proven against a fake upstream: `/health` ok, `/m/**` proxied **with body** (so SOAP POST works), non-`/m` → 404.
- ✅ All YAML/JSON/XML artifacts validated (parse OK, WSDL well-formed).
- ❌ **The actual Imposter container was never run** (no Docker/Java11 in the old sandbox). **This is the gap you close.**

### YOUR immediate tasks (you have Docker)
1. **Run it locally and prove the chain**:
   ```bash
   cd poc-kyma && docker compose up
   curl localhost:4000/m/petstore/pets                 # expect the listPets JSON
   curl -i -X POST localhost:4000/m/petstore/pets       # expect 201 + ~400ms delay
   curl -X POST -H 'Content-Type: text/xml' --data @soap-request.xml localhost:4000/m/petsoap   # expect the SOAP getPetResponse
   ```
2. **Fix the SOAP config if Imposter rejects it.** The WSDL + `petsoap-config.yaml` are **best-effort, untested**. Imposter’s SOAP plugin matches by `binding`/`operation`/`soapAction` and derives the served path from the WSDL `<soap:address location>`. Check Imposter SOAP docs (`https://docs.imposter.sh`), adjust the binding/operation/path until a SOAP request returns `getPetResponse.xml`. This is the riskiest untested piece.
3. **Reconcile `poc-kyma/README.md`** to the build-free flow (it still has `docker build/push`; the real flow is ConfigMaps + stock images — see `k8s/deploy.yaml` header).
4. **Kyma deploy** (once the user enables Kyma — see README §2; trial Kyma takes ~30–60 min to provision and BAS has `kubectl`):
   ```bash
   kubectl create configmap imposter-config --from-file=config/
   kubectl create configmap proxy-src       --from-file=proxy/server.js
   kubectl apply -f k8s/deploy.yaml -f k8s/apirule.yaml
   # public URL = host in apirule.yaml + cluster domain
   ```
   Verify the APIRule apiVersion matches the cluster (`gateway.kyma-project.io/v2` vs legacy `v1beta1` — README has both forms).

### Imposter facts you’ll need
- Official image: `outofcoffee/imposter:latest` (also `imposterproject/imposter`). Default configDir `/opt/imposter/config`, port 8080, **watches** the dir (hot reload).
- Config files: `*-config.yaml` (or `.json`). REST: `plugin: rest`, `basePath`, `resources[{method,path,response:{statusCode,staticFile,headers,delay:{exactDelayMs},fail}}]`. SOAP: `plugin: soap`, `wsdlFile`, `resources[{binding,operation,response:{staticFile}}]`. Security: top-level `security` block.
- ConfigMaps are **flat** (keys can’t contain `/`) → that’s why `config/` is flat and `staticFile` paths have no subdir.
- The previous session downloaded a portable **JRE 17** to `/tmp/jre17/` and **`/tmp/imposter.jar`** (v4.9.2, 103MB) to run Imposter without Docker — **you don’t need them** (use the container), but if useful: `/tmp/jre17/bin/java -jar /tmp/imposter.jar --configDir <dir> --listenPort 8080`. (These `/tmp` files may not persist into your session.)

### Optional next step (after the PoC is proven)
Replace the minimal `proxy/server.js` with the **real CAP control-plane** (`../poc`): wire it to write the generated config-dir into the shared location + proxy `/m/**` (the proxy logic is ~30 lines, already proven). That makes `poc/` + Imposter the full product topology.

---

## 3. Design docs (repo root, NOT under git)
- `SAAS-CAP-DESIGN.md` — full architecture rationale (§3.5 front doctrine: always Fiori Elements + annotations, extensions as reusable UI5 controls, TS mandatory; R1 generic OData provider finding).
- `INVENTAIRE-IMPOSTER.md` — Imposter capabilities inventory.

## 4. Environment notes
- This repo: `poc/` is a git repo (commit messages end with the Co-Authored-By trailer); `poc-kyma/` is **not** under git yet.
- Old sandbox limits (yours differ): Java **1.8** only, **no Docker**, no headless browser. You have Docker → run the container stack.
- SAP BAS has **no Docker engine** (can’t build/run images in a dev space) — that’s WHY the Kyma path is build-free (stock images + ConfigMaps + `kubectl`).

## 5. Suggested order for you
1. `docker compose up` in `poc-kyma/`, prove REST (easy) then **SOAP** (fix WSDL/config as needed). ← the actual “prove the architecture” deliverable.
2. Fix `poc-kyma/README.md` to build-free.
3. When Kyma is up: deploy with the ConfigMap + `kubectl apply` flow; curl the public APIRule URL.
4. (Optional) swap the minimal proxy for the real `poc/` CAP control-plane.
