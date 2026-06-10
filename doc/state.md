# Imposter Lab — État courant

> Document d'état **vivant** : la référence à jour de l'architecture et de l'avancement.
> Le « pourquoi » détaillé est dans [`architecture.md`](./architecture.md) ; les capacités
> Imposter dans [`imposter-reference.md`](./imposter-reference.md). Dernière mise à jour : **2026-06-10**.

## 1. Ce que c'est

Control-plane d'un SaaS de mock d'API universel (REST / OData / SOAP), **SAP-idiomatique** :
SAP CAP (Node.js, TypeScript) + UI **Fiori Elements**. Il gère **Projects → Services →
Endpoints → Responses**, en génère une **config Imposter** canonique, et pilote un moteur
**Imposter** qui sert les mocks.

## 2. Topologie (mono-instance, moteur embarqué)

```
            ┌─────────────────────────── 1 conteneur ───────────────────────────┐
  HTTP ───► │  CAP control-plane (Node/TS)   ──/m/**──►  Imposter (JVM enfant)   │ ──► mocks
            │  OData /admin · UI /admin-ui                4.9.2 JAR + JRE 21       │
            │  régénère le config-dir depuis la DB au boot                        │
            └──────────────┬──────────────────────────────────────────────────────┘
                           │ persistance
                           ▼
                 SQLite (dev/test)  |  PostgreSQL (prod/container)
```

- **Moteur embarqué** : le control-plane lance Imposter comme **process JVM enfant** dans le
  **même conteneur** (`srv/lib/engine-controller.ts`). Une topologie unique partout.
- **`/m/**`** : reverse-proxy du control-plane vers le moteur (`srv/server.ts`,
  `srv/lib/imposter-proxy.ts`). `/healthz` = sonde liveness.
- Décision actée : **mono-instance** ; l'image officielle `outofcoffee/imposter` n'est **pas**
  utilisée (elle imposerait un split 2-conteneurs qui casse sur CF, faute de volume partagé).

## 3. Persistance (par profil CDS)

| Profil | Base | Auth | Usage |
|---|---|---|---|
| défaut (dev) | **SQLite fichier** `db.sqlite` | dummy | `cds watch` ; survit aux redémarrages |
| `[test]` | **SQLite `:memory:`** | dummy | `npm test` (isolé, frais par fichier) |
| `[production]` | **PostgreSQL** | xsuaa | CF avec XSUAA + Postgres bindés |
| `[container]` | **PostgreSQL** | dummy | image Docker / compose (sans services BTP) |

- Driver : **`@cap-js/postgres`**. La DB est la **source de vérité**.
- `cds deploy` (one-shot) crée le schéma + le seed (`db/data/*.csv`). En prod il ne doit
  **pas** tourner à chaque boot (`cds deploy` recrée → effacerait les données).

## 4. Rechargement au boot (le correctif d'archi clé)

Le config-dir Imposter est **dérivé** et, sur CF/Docker, **éphémère**. Au démarrage le serveur
le **reconstruit depuis la DB** :

1. `AdminService.regenerateAllConfigs()` — lit tous les services non-`draft`, rebâtit la config
   par service, écrit le config-dir (`config-writer.regenerateConfigDir`). Collisions de slug
   désambiguïsées + loguées.
2. Le moteur Imposter démarre avec la config complète.
3. `AdminService.reconcileDeployed()` — re-sonde chaque service et fixe `live`/`error` ; **résout
   les services bloqués en `deploying`** (crash en plein deploy).

Câblé dans `srv/server.ts` (`cds.on('served')`, uniquement quand le moteur embarqué tourne).
Tests : `test/deploy.reload.test.ts`.

**OData (Vague 2.2)** — Imposter n'a pas de plugin OData : un mock OData est servi **par le
process CAP lui-même**, sous le chemin canonique **`/od/<slug>`** (distinct de `/m/**`, réservé
au proxy Imposter). Au boot, `AdminService.mountOdataServices()` rebâtit pour chaque service OData
non-`draft` un store SQLite mémoire jetable depuis le CSN persisté (`createMockStore`,
`odata-mock.ts`) et **monte** la route (`srv/lib/odata-mount.ts` : document de service, `$metadata`
compilé via `cds.compile.to.edmx`, GET de collection délégué au store pour `$top/$skip/$filter…`).
Le deploy (re)monte + dispose l'ancien store (invalidation sur changement de modèle), la suppression
du service démonte la route, et `verifyOdataRoute` sonde la route locale `/od/<slug>/$metadata` pour
un `live` **honnête**. Tests : `test/odata-mount.test.ts`.

## 5. Déploiement

- **Docker (recommandé)** — une image OCI (CAP + JRE + jar + UI). Construite avec **buildah**
  dans BAS (pas de daemon Docker). Voir [`../deploy/docker/`](../deploy/docker/) :
  `Dockerfile` multi-stage, `docker-compose.yml`, `manifest.yml` (cf push --docker-image).
  Les **tests tournent dans le build** (`test-back` *gate* l'image ; `test-front` = cible OPA).
- **Legacy buildpack** — `deploy/deploy.sh` + `deploy/controlplane*` / `deploy/imposter`
  (poussée build-free, profil `cf-poc`, SQLite in-memory). **Conservé** comme repli ; à retirer
  une fois l'image Docker validée par l'utilisateur sur un hôte Docker.

## 6. Environnement BTP (trial)

- Global account `66ad1277trial`, subaccount `trial`, **Cloud Foundry us10** (`cf-us10-001`),
  org `66ad1277trial`, space `dev`, API `https://api.cf.us10-001.hana.ondemand.com`.
- **PostgreSQL** : offering `postgresql-db` plan `trial`, instance `postgresql`
  (`1dea439e-64fe-47fe-86a3-fb2f302719d8`) — créée et `ready`. (Service-key à créer au moment
  du binding.)
- `diego_docker` **enabled** → `cf push --docker-image` possible.
- CLI `btp` v2.106.1 installé (`~/.local/bin/btp`).
- Registre image : **Docker Hub** (compte utilisateur ; `buildah login` + `buildah push`).

> **Note BAS** : pas de daemon Docker → `docker` redirige vers **buildah**. Le stockage buildah
> doit pointer sur `/tmp` (`--root /tmp/.buildah/storage`), le quota `$HOME` (~10 Go) étant trop
> petit pour le driver `vfs`.

## 7. Tests

- **Back** : `npm test` → **729 verts** (profil `test`, SQLite `:memory:`). Validé **dans Docker**
  via `buildah build --target test-back` (gate de l'image).
- **Moteur (live)** : `npm run test:engine` (Imposter réel ; **échec dur** si jar/JRE absent — plus de skip silencieux).
- **Front (QUnit + OPA5)** : `npm run test:opa --prefix app/admin` → **29 verts** (22 QUnit + 7 OPA5),
  headless, EXIT 0. **Réparé** : `pretest:opa` transpile `webapp/**/*.ts → .js` avant karma
  (karma-ui5 en mode CDN-`url` sert `webapp/` statiquement sans la middleware de transpile → le
  navigateur 404ait sur `CodeEditor.js`). Cf. `app/admin/karma/README.md`. Sur un hôte headless sans
  libs système, fournir Chromium via `CHROME_LIB_PATH` (+ `FONTCONFIG_FILE`) ; en Docker/CI le
  `chromium` système + `fonts-liberation` sont installés (cible `test-front`).
- Gates qualité (doivent rester EXIT 0) : `npx tsc --noEmit` · `npx cds compile srv` ·
  `npx cds lint .` · `(cd app/admin && npx tsc --noEmit)`.
- **Corpus de specs `test/sample`** (~1,1 Go, ~10 000 fixtures OpenAPI/EDMX/WSDL) : **hors du
  dépôt** (référencé par aucun code, gonflerait contexte/image). Emplacement local :
  **`../test-sample-corpus/`** (sœur de `poc/`, sous-dossiers `edmx/ openapi-json/ openapi-yaml/
  wsdl/`). Ignoré via `.gitignore` (`test/sample/`). Destiné au futur sweep corpus (cf. plan de
  tests, pièce 05) ; à re-symlinker en `test/sample` si on rebranche ces campagnes.

## 8. Points ouverts

| # | Sujet | Détail |
|---|---|---|
| 1 | ~~OPA~~ **réglé** | OPA/QUnit verts (29) via `pretest:opa` transpile. _Reste mineur_ : seed `orders-odata` sans CSN → warning au boot (`mountOdataServices`) ; nettoyer le seed ou re-importer l'EDMX. |
| 2 | **Binding Postgres** | Créer la service-key + `cds bind` (local) ; bind du service `postgresql` à l'app (CF). Valider `cds deploy --profile production` sur le vrai Postgres. |
| 3 | **Retrait du deploy legacy** | Supprimer `deploy/controlplane*`, `deploy/imposter`, le profil `[cf-poc]` et le chemin `DEPLOY_IN_MEMORY` une fois l'image Docker validée. |
| 4 | **Slugs de services non uniques** | `serviceSlug` dérive du nom (non unique) → collision possible ; désambiguïsée au boot mais à corriger à la source (slug unique par service). |

## 9. Fichiers clés

```
db/schema.cds                      modèle (Projects/Services/Endpoints/Responses/ConfigVersions)
srv/admin-service.ts               service CAP + actions + regenerateAllConfigs/reconcileDeployed
srv/server.ts                      bootstrap : /m proxy, /od OData, /healthz, moteur embarqué, reload-au-boot
srv/lib/engine-controller.ts       cycle de vie du moteur Imposter (JVM enfant)
srv/lib/config-writer.ts           écriture atomique + regenerateConfigDir (DB → config-dir)
srv/lib/deploy-verify.ts           sonde data-plane REST/SOAP + route OData locale (live/error)
srv/lib/odata-mock.ts              provider OData générique (store SQLite mémoire jetable)
srv/lib/odata-mount.ts             montage des mocks OData sous /od/<slug> (registry + invalidation)
Dockerfile · docker-compose.yml    image unique + stack portable
deploy/docker/                     manifest CF docker + README buildah
```

## 10. Préférences de travail (demandeur)

Necati Han (Creos), dev SAP CAP/Fiori, **strict** : TypeScript obligatoire, **zéro VS Code
Problems** (tsc/cds compile/cds lint EXIT 0), vrais CLIs, pas de hacks, pas de réinvention.
Langue : **français**.
