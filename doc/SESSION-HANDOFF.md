# Handoff de session — 2026-06-10

> Pour une **prochaine session IA sans mémoire partagée**. État réel du dépôt à la
> fin de la session du 2026-06-10. L'architecture détaillée est dans
> [`state.md`](./state.md) ; ne pas se fier à [`legacy-handoff.md`](./legacy-handoff.md) (périmé).

## 0. Contexte

- Projet : `poc/` — control-plane SAP CAP (Node/TS) + UI Fiori Elements, pilotant un
  moteur **Imposter** embarqué (JVM) qui sert des mocks REST/OData/SOAP.
- Demande de la session : refactor **persistance PostgreSQL** + **rechargement de la
  config Imposter au boot** + **packaging Docker** (stack + tests portables), puis
  correction d'un **bug moteur** (tous les services en `error`).
- ⚠️ **Rien n'est commité** : tout est dans le working tree (branche
  `feat/ui-ux-elevation`). Voir §5 pour la liste des fichiers.
- L'utilisateur passe un **audit** ; ce document sert de point de reprise.

## 1. Fait + vérifié ✅

| Sujet | État | Preuve |
|---|---|---|
| **Pilier 1 — persistance par profils** | ✅ | dev = SQLite fichier `db.sqlite` ; test = `:memory:` ; prod/`container` = Postgres (`@cap-js/postgres`). `npm test` = **690 verts**. |
| **Pilier 2 — reload config au boot** | ✅ | `AdminService.regenerateAllConfigs()` (DB → config-dir) + `reconcileDeployed()` ; câblé dans `srv/server.ts`. Test `test/deploy.reload.test.ts`. |
| **Bug « tous les services en error »** | ✅ **corrigé + vérifié live** | voir §2. Au boot, Pet Store/Orders/Catalog/smartypro = **live** ; 0 warning « not live ». |
| **Tests dans Docker (back)** | ✅ | `buildah build --target test-back` → 690 tests verts **dans le conteneur**. |
| **Docs réorganisées** | ✅ | tout dans `poc/doc/`. |

## 2. Le bug corrigé cette session (détail pour audit)

**Symptôme** : `Config written, but the mock is not live: data-plane returned 404 …`
au boot ET au deploy, avec le moteur embarqué.

**Cause racine** : **race** dans `EngineController.waitReady()`. Le serveur HTTP
d'Imposter écoute *avant* d'avoir chargé les configs → répond **404 à tout** pendant
cette fenêtre. L'ancien test `if (res.status < 500) return true` prenait ce **404
pour un « ready »** → la vérif sondait dans le trou → `error`. (Le scan récursif des
sous-dossiers `<slug>/` fonctionne, ce n'était PAS la cause — confirmé par logs DEBUG
du vrai moteur : sonde 404 à 12:42:39, handlers ajoutés à 12:42:40.)

**Correctifs** :
- `srv/lib/engine-controller.ts` : `waitReady()` exige **HTTP 200** (route servie),
  pas `< 500`. Timeout 30 s. + logs configurables (`IMPOSTER_ENGINE_LOG=inherit`,
  `IMPOSTER_LOG_LEVEL`).
- `srv/lib/deploy-verify.ts` + `srv/admin-service.ts` (`probeTarget`) : un mock qui
  **modélise un 5xx** (chaos/erreur volontaire, ex. `catalog-rest` → 500) est **live**
  s'il sert exactement son `expectedStatus` ; seul un **404** (route absente) ou
  l'injoignable = pas live.
- Garde-fou : `test/engine/embedded-reload.test.ts` (LIVE, auto-skip sans jar) — 3 cas
  verts. Les tests à stub (toujours 200) ne couvraient pas ce trou.

## 3. Points OUVERTS (rangés) ⚠️

1. **`app/admin` tsc — 4 erreurs dans `webapp/ext/fragment/ApiSection.ts`.**
   Ce sont des **edits WIP non commités** de l'utilisateur (code défensif
   `panes()`/`wireProtocol()` : `parent` implicit-any TS7022, `Context` v2 vs v4
   TS2345). **PAS causé par le refactor** (`@sapui5/types` 1.147.2 inchangé, vérifié).
   → demander à l'utilisateur avant de corriger (c'est son travail en cours).
2. **`test-front` (QUnit + OPA5) dans Docker** : Chrome démarre (fix `--no-sandbox`
   via `CHROME_NO_SANDBOX`, dans `karma.conf.js` + stage `test-front` du Dockerfile),
   mais reste : (a) **transpilation TS des custom controls sous karma** dans le
   conteneur (`failed to load CodeEditor.js …`), (b) **timeout OPA**. À finir.
3. **Validation Postgres live** : créer la service-key BTP + `cds bind` (local) / bind
   du service `postgresql` (CF), puis `cds deploy --profile production`/`container`.
4. **Retrait du deploy legacy** : `deploy/controlplane*`, `deploy/imposter`, profil
   `[cf-poc]`, chemin `DEPLOY_IN_MEMORY` — à supprimer une fois l'image Docker validée
   sur un hôte Docker (gardés comme repli pour l'instant).
5. **Slugs de services non uniques** (`serviceSlug` dérive du nom) — collision
   désambiguïsée au boot mais à corriger à la source.
6. `cds lint` : 0 erreurs, **11 warnings** pré-existants (no-console). `tsc` back +
   `cds compile srv` = EXIT 0.

## 4. Commandes utiles

```bash
# Tests back (690)                     profil test = SQLite :memory:
npm test
# Test moteur réel (race + reload)     auto-skip sans jar/JRE
IMPOSTER_JAVA=/tmp/jdk-21.0.11+10-jre/bin/java IMPOSTER_JAR=/tmp/imposter-4.9.2.jar \
  node --import tsx --test --test-force-exit "test/engine/embedded-reload.test.ts"
# App réelle avec moteur embarqué + logs moteur
IMPOSTER_JAVA=/tmp/jdk-21.0.11+10-jre/bin/java IMPOSTER_JAR=/tmp/imposter-4.9.2.jar \
  IMPOSTER_ENGINE_LOG=inherit IMPOSTER_LOG_LEVEL=DEBUG \
  CDS_TYPESCRIPT=true NODE_OPTIONS="--import tsx" npx cds-serve   # :4004, moteur :8082
# Gates qualité
npx tsc --noEmit ; npx cds compile srv ; npx cds lint . ; (cd app/admin && npx tsc --noEmit)
# Docker (via buildah dans BAS) — STOCKAGE SUR /tmp (le quota $HOME est trop petit)
buildah --root /tmp/.buildah/storage --runroot /tmp/.buildah/run build --target test-back -t il-backtest .
```

## 5. État du working tree (non commité)

**Créés par cette session** : `Dockerfile`, `.dockerignore`, `docker-compose.yml`,
`deploy/docker/{manifest.yml,README.md}`, `doc/` (state, architecture, imposter-reference,
ui-ux-proposals, ui-ux-status, legacy-handoff, README, ce fichier),
`test/deploy.reload.test.ts`, `test/engine/embedded-reload.test.ts`.

**Modifiés par cette session** : `package.json` (profils + `@cap-js/postgres` + `CDS_ENV=test`),
`srv/admin-service.ts` (pilier 2 + probeTarget/verify), `srv/server.ts` (reload au boot),
`srv/lib/engine-controller.ts` (fix waitReady + logs), `srv/lib/deploy-verify.ts`
(`expectedStatus`), `app/admin/karma.conf.js` (launcher no-sandbox), `README.md`.

**Modifiés AVANT la session (WIP utilisateur, pas touchés par moi)** : `srv/lib/detect.ts`,
`openapi-to-imposter.ts`, `wsdl-to-imposter.ts`, `model-to-imposter.ts`, `config-writer.ts`,
`app/admin/.../ApiSection.ts` (cf. §3.1), `CodeEditor.ts`, `manifest.json`, etc.
`readme.md` (boilerplate) supprimé. `INVENTAIRE/SAAS-CAP-DESIGN/HANDOFF` déplacés dans `doc/`.

## 6. Environnement (non évident)

- **SAP BAS** (Business Application Studio) — **pas de daemon Docker** : `docker` →
  **buildah** (daemonless). On build/push ici ; on *fait tourner* la stack sur CF ou un
  hôte Docker. Stockage buildah → `/tmp/.buildah` (quota `$HOME` ~10 Go trop petit, driver `vfs`).
- **Moteur** : JRE 21 `/tmp/jdk-21.0.11+10-jre/bin/java` + `/tmp/imposter-4.9.2.jar`
  (le java système est sapmachine **25**, trop récent — Imposter 4.9.2 exige Java 11-21).
- **BTP** : trial, CF us10, org `66ad1277trial`, space `dev`. Instance Postgres
  `postgresql` (offering `postgresql-db` plan `trial`, id `1dea439e-64fe-47fe-86a3-fb2f302719d8`)
  **ready**. `diego_docker` enabled. CLI `btp` v2.106.1 dans `~/.local/bin`.
- Registre image : **Docker Hub** (compte utilisateur ; `buildah login`/`push`).
- Ports : control-plane `:4004`, moteur Imposter embarqué `:8082`.
