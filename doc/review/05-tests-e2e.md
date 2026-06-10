<!-- Dossier de review Imposter Lab — pièce 05. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 05 — Stratégie de tests de bout en bout (UI→CAP→moteur)**
> Contre-expertise adversariale sur les assertions porteuses : **1 confirmé, 6 nuancés, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/e2e.verdicts.md`.

---

## Audit — Stratégie de tests de bout en bout (E2E)
### POC Imposter Lab — control-plane de mocks au-dessus d'Imposter 4.9.2

---

## 1. Cartographie de l'existant : quelle couche chaque suite traverse RÉELLEMENT

| Suite | Lancement | UI réelle (DOM) ? | CAP réel ? | config-writer ? | Moteur Imposter réel ? | Couvre la chaîne complète ? |
|---|---|---|---|---|---|---|
| **Unit QUnit** (`webapp/test/unit/*.qunit.js`) | karma (`test:opa`) + puppeteer Chromium | Oui (contrôles isolés) | Non | Non | Non | Non — DOM seul |
| **OPA5 journey** (`webapp/test/integration/FirstJourney.js`) | karma + `cap-server.js` | Oui | **Oui** (CAP in-memory via proxy `/admin`) | Non | Non (`IMPOSTER_EMBEDDED=false`) | **Non** — UI + CAP mais 0 action métier déclenchée |
| **`*.deep.test.ts`, `AdminService.*`** | `cds.test` (node:test) | Non | Oui | Oui (deploy écrit la config) | **Non** — stub 200 (`dataplane-stub.ts`) | Non |
| **`demoniac.front` / `monkey.front`** | `cds.test` | **Non** (nom trompeur : pilote l'OData « comme le ferait l'UI ») | Oui | Oui | Non (stub) | Non |
| **`test/engine/*.test.ts`** | `node:test` + `harness.ts` (vrai JVM) | Non | **Non** (CAP absent) | Partiel (`generated`, `embedded-reload`, `deploy-recursive` appellent `buildConfigFromModel`/`writeServiceConfig`) | **Oui** (vrai jar) | Non — pas de CAP, pas d'UI |
| **`deploy/smoke.sh`** | curl contre CF déployé | Non | Oui (prod) | — | Oui (déployé) | Partiel post-déploiement, **non lancé en CI/par `deploy.sh`** |

### LE TROU (confirmé)
**Aucun test ne traverse UI → CAP → config-writer → moteur Imposter → réponse mockée.**
Les deux extrémités existent mais ne se touchent jamais :
- L'OPA5 (`FirstJourney.js`:9-42) **assure uniquement la présence** de pages/boutons (`iSeeThisPage`, `iSeeTheServiceActions`) ; il **ne clique jamais** Generate/Deploy ni n'importe une spec ni ne `curl` un mock. Et il tourne avec `IMPOSTER_EMBEDDED=false` (`cap-server.js`:22) → moteur absent par construction.
- Les tests engine (`test/engine/generated.test.ts`:30, `embedded-reload.test.ts`:18-21) partent de `buildConfigFromModel(...)` en mémoire et **court-circuitent toute la couche CAP** (entités, action bound `deploy`, `regenerateAllConfigs`) : `grep "cds.test|generateConfig|importOpenApi" test/engine/` ne renvoie **rien**.
- Les tests back de déploiement (`AdminService.test.ts`:13, `deploy.deep.test.ts`:55) déploient contre un **stub HTTP qui répond 200 à tout** (`dataplane-stub.ts`:18-25) : ils prouvent la logique de statut `live/error`, **jamais que le body édité est réellement servi** par Imposter.

**Conclusion :** la promesse produit centrale — « j'édite une réponse dans l'UI, je déploie, le mock sert mon body » — n'est vérifiée par **aucun** test automatisé. C'est l'angle mort #1.

---

## 2. Constats sur l'outillage de test existant

### [Majeur] `app/admin/test/run-in-container.sh` est du code mort orphelin — effort S
`grep -rn "run-in-container"` (hors node_modules) sur tout le dépôt ne renvoie **aucune référence** : ni Dockerfile, ni CI (`test.yaml`), ni `deploy/docker/README.md` (qui documente la voie karma `test:opa`, README:35,83). Ce script boote pourtant CAP différemment de karma : il lance un `cds-serve` séparé sur :4044 puis pilote `qunit-runner.mjs` contre les pages unit **ET** OPA (`run-in-container.sh`:22-24), là où karma+`cap-server.js` est la voie officielle. **Deux harnais front concurrents** dont un mort. Recommandation : supprimer `run-in-container.sh` + `qunit-runner.mjs` s'ils ne sont pas réintégrés, OU les promouvoir comme harnais E2E unique (voir §4) et retirer la voie karma. Trancher, ne pas garder les deux.

### [Mineur] Le CONTEXTE PROJET référence `karma.conf.js`/`cap-server.js` ET le prompt cite `qunit-runner.mjs` : redondance d'outillage front confirmée — effort S
Les deux existent réellement (`app/admin/karma.conf.js`, `app/admin/karma/cap-server.js`, `app/admin/test/qunit-runner.mjs`). Le `cap-server.js` boote CAP via `cds serve --in-memory` (`cap-server.js`:62) et ne proxifie que `/admin` (`:50`), donc l'UI est servie par karma/ui5.sap.com et le backend par CAP : c'est un bon socle E2E à réutiliser, à condition d'y activer le moteur (cf. §3).

### [Majeur] `deploy/smoke.sh` n'est lancé par personne automatiquement — effort S
`deploy.sh` fait un unique `curl /healthz` (`deploy.sh`:92) mais **n'appelle jamais `smoke.sh`** (`grep "smoke" deploy/deploy.sh` → vide), alors que `smoke.sh` est la seule batterie qui exerce réellement la chaîne complète end-to-end (UI servie + OData seedé + `/m/petstore/pets` REST + `/m/petsoap` SOAP + gating 401 du data-plane, `smoke.sh`:27-41). C'est le test E2E le plus complet du dépôt, et il est purement manuel. Recommandation : l'enchaîner à la fin de `deploy.sh` (et faire échouer le déploiement si rouge) + l'ajouter en job post-deploy dans `cf.yaml`.

### [Majeur] `test:engine` (vrai moteur) n'est dans AUCUN pipeline — effort S
Les seuls tests qui démarrent le vrai jar (`test/engine/**`) ne sont lancés ni par `npm test` (le script `test` ne globe que `test/*.test.ts`, package.json:scripts.test), ni par la CI (`test.yaml` ne fait que `npm test` + `test:opa`), ni par le Dockerfile (`test-back` = `npm test` uniquement, Dockerfile:36). La seule validation « config produite réellement valide pour Imposter » n'est donc **jamais exécutée automatiquement**. Le jar + JRE sont pourtant présents en environnement (`/tmp/imposter-4.9.2.jar`, `.imposter-runtime/`). Recommandation : ajouter un job CI `engine` qui télécharge jar+JRE (cache) et lance `npm run test:engine`.

---

## 3. Recommandation d'outillage E2E : **wdi5** (ferme)

**Verdict : wdi5, pas Playwright brut.** Justification étayée par le code lu :
- Les assertions ciblent des contrôles UI5/FE par `controlType`/`id` regex FE (`ServicesObjectPage.js`:24 `controlType: 'imposter.lab.admin.ext.control.CodeEditor'`, `:34` `Properties({text:'Generate config'})`, JourneyRunner `:11` `fe::FacetSection`). Les id Fiori Elements sont générés/instables (`__fe::...`, suffixes dynamiques) : un Playwright à sélecteurs CSS serait fragile et devrait réimplémenter la résolution de contrôle UI5. wdi5 expose `asControl({selector:{controlType, properties}})` — **exactement le modèle déjà utilisé en OPA**, réutilisable quasi tel quel.
- wdi5 pilote un **vrai navigateur via WebDriver** (≠ OPA qui tourne dans la même page) → il peut, dans le **même** test, faire un appel HTTP au moteur Imposter (`fetch`/axios depuis le contexte Node du test) après l'action UI. C'est ce qui débloque le « un seul test UI **et** backend **et** moteur ».
- Headless container BAS (chromium système, port 8088 déjà éprouvé d'après la mémoire `front-test-loop`) : wdi5 supporte `chromedriver` headless `--no-sandbox` (déjà géré pour karma, `karma.conf.js`:34).

### Setup esquissé (réutilisation maximale)
```
wdio.conf.ts
  ├─ onPrepare:  réutiliser cap-server.js#node() MAIS avec IMPOSTER_EMBEDDED=true
  │              + IMPOSTER_JAVA/IMPOSTER_JAR (findEngineRuntime defaults OK)
  │              + IMPOSTER_CONFIG_DIR=mkdtemp  → CAP démarre le vrai moteur
  │              (server.ts:31 EMBED_ENGINE, engine-controller.ts:start())
  ├─ baseUrl:    http://localhost:8088/admin-ui/index.html  (UI servie par cds-serve, pas karma)
  ├─ services:   wdi5 + chromedriver (CHROME_NO_SANDBOX dans le container)
  └─ onComplete: ctrl.stop() + rm configDir   (teardown JVM, cf. harness after())
```
Point clé du teardown : le moteur est un enfant JVM (`engine-controller.ts`:84 `spawn`) ; réutiliser le pattern `stop()`/`SIGTERM` déjà présent. Pour les assertions moteur, exposer l'URL data-plane au test (en embedded c'est `http://localhost:$IMPOSTER_ENGINE_PORT` ou via le proxy `/m/**` du control-plane, server.ts) afin de `curl` le mock sans réseau externe.

**Note de faisabilité (honnête) :** Fiori Elements n'a pas d'intégration wdi5 « officielle » aussi mûre que l'OPA `sap/fe/test/*`. Risque réel de devoir écrire des sélecteurs `controlType` à la main pour les dialogues d'import. Mitigation : garder l'OPA existant pour les parcours UI-only, et réserver wdi5 aux 5-6 scénarios golden qui doivent toucher le moteur. **Ne pas jeter l'OPA.**

---

## 4. Catalogue E2E concret proposé (P1 d'abord)

Chaque scénario = étapes UI → vérif backend (OData) → vérif moteur (curl `/m/...`).

**[P1] E2E-1 Golden path REST (petstore)** — effort L
UI : ouvrir dialogue Import (`ImportHandler.ts`/`ImportDialog.fragment.xml`) → coller petstore.yaml → créer le Service. Backend : `GET /admin/Endpoints?$filter=service_ID eq ...` liste ≥1 endpoint ; éditer une Response (body) via `ResponseBodyEditor` → vérifier `Responses` mis à jour. UI : cliquer Generate config puis Deploy → attendre statut `live`. **Moteur** : `curl /m/petstore/pets` renvoie **le body édité** (pas le seed). C'est le test qui ferme le trou #1.

**[P1] E2E-2 SOAP (WSDL)** — effort M
UI : Import WSDL → Deploy. Moteur : `POST /m/<slug>` SOAP → enveloppe `getXxxResponse` ; vérifier une **fault custom** (le harness engine prouve déjà `transferRequest`→fault 500, rest.test.ts:151 — le porter via la chaîne CAP). Réutiliser `deploy/soap-request.xml`.

**[P1] E2E-3 OData/EDMX** — effort M
UI : Import EDMX → Deploy. Moteur : `GET /m/<slug>/$metadata` (200, XML EDMX) + un entityset renvoie un objet généré. (`odata-mock.ts` côté lib.)

**[P2] E2E-4 Erreurs propres** — effort M
(a) Import d'une spec invalide → **message UI propre** (MessagePopover, `MessageLogHandler.ts`) et **pas de 500** (invariant déjà tenu côté OData par `monkey.front`, à élever en UI). (b) Moteur down (ne pas démarrer la JVM / pointer un port mort) → Deploy doit échouer **honnêtement** en `error`, pas faux `live` (régression historique gardée par `deploy-verify.ts`, `deploy.deep.test.ts`:126 — à rejouer via l'UI).

**[P2] E2E-5 Versioning** — effort S
UI : 2× Deploy d'un même service → `GET /admin/ConfigVersions?$filter=service_ID eq ...` montre l'incrément monotone (invariant déjà couvert en `demoniac.front`, à élever au niveau UI).

---

## 5. Exploitation du corpus `test/sample` (1,1 Go — métadonnées seules)

Métadonnées relevées (find/printf, **aucun contenu lu**) : 4933 openapi-yaml, 3703 wsdl, 795 openapi-json, 784 edmx ; **10 215 fichiers** ; tailles min 468 o, p50 ~30 Ko, p95 ~362 Ko, **max ~58 Mo**. Le max à 58 Mo est décisif : un sweep naïf risque OOM/DoS au parse → l'échantillonnage doit être **stratifié par taille**, pas seulement par type.

### [P2] Stratégie 3 étages — effort M (smoke) + M (nightly) + L (sweep)
1. **Smoke (~10 fixtures committées, légères)** : 2-3 par type, < 50 Ko, choisies déterministes, **dans le repo** (pas dans `test/sample` qui est trop gros) → tournent à chaque PR via l'API d'import directe (`importOpenApi`/`importWsdl`/`importEdmx`, **hors UI**). Couplage faible, < 1 min.
2. **Nightly (~100, aléatoire avec seed fixe)** : tirage stratifié par {type × bucket de taille (S/M/L/XL p95+)} pour garantir des gros fichiers ; seed imprimé pour repro (pattern `monkey-lib.rng` déjà présent). Import API directe, **pas d'UI** (l'UI est trop lente pour 100 specs).
3. **Sweep hebdo complet (10 215, batch hors UI)** : import API en parallélisme borné, en streaming, avec **timeout par fichier** et **cap mémoire** (le 58 Mo doit être borné, cf. bug DoS historique gardé par `maniac.deep.test.ts`).

### Critères de réussite automatisables (par fichier)
- **Jamais de 500** (réutilise l'invariant `monkey.front`).
- Résultat **binaire propre** : soit `ImportResult` cohérent (≥1 endpoint, slug unique), soit erreur **4xx** explicite — jamais d'exception non gérée.
- Au deploy d'un échantillon : **pas de crash du moteur** (la JVM reste up ; gating recursive déjà prouvé par `deploy-recursive.test.ts`).
- **Rapport agrégé par famille d'échec** (ex. « WSDL multi-binding », « OpenAPI 3.1 nullable », « EDMX v2 ») → backlog priorisé, pas 10 000 logs bruts.

---

## 6. CI cible — pipeline étagé

État actuel (`test.yaml`) : 2 jobs — `quality` (lint/typecheck/`npm test`) + `opa-journey` (`test:opa`). **Manque** : (1) le vrai moteur (`test:engine`), (2) le smoke post-déploiement (`smoke.sh` non câblé), (3) tout E2E UI→moteur, (4) le corpus.

| Étage | Contenu | Budget | État actuel |
|---|---|---|---|
| 1. Lint+unit | lint, tsc, `npm test`, QUnit unit | ~3-5 min | **OK** |
| 2. Intégration | OPA5 (`test:opa`) + **`test:engine`** | ~5-8 min | OPA OK ; **engine manquant** |
| 3. E2E smoke | wdi5 E2E-1..3 (vrai moteur embedded) + `smoke.sh` post-deploy | ~8-12 min | **inexistant** |
| 4. Nightly corpus | ~100 specs seedées, rapport familles | ~15-30 min | **inexistant** |

### [Mineur] `release.yaml` contient des placeholders non résolus — effort S
`release.yaml`:13-17 référence `<org/repo>/.github/workflows/test.yaml@main` : le pipeline de release est **inopérant tel quel** (placeholder littéral). À corriger avant de s'appuyer dessus comme gate de release.

---

## Synthèse priorisée

| # | Constat | Sév. | Effort |
|---|---|---|---|
| 1 | Aucun test UI→CAP→config-writer→moteur (le trou central) → catalogue wdi5 E2E-1..5 | Critique | L |
| 2 | `test:engine` (vrai moteur) dans aucun pipeline | Majeur | S |
| 3 | `smoke.sh` jamais lancé auto (ni par deploy.sh ni en CI) | Majeur | S |
| 4 | `run-in-container.sh` + `qunit-runner.mjs` : harnais front mort/redondant vs karma | Majeur | S |
| 5 | Stratégie corpus 3 étages + critères automatisables | Majeur (valeur) | M→L |
| 6 | `release.yaml` placeholders `<org/repo>` non résolus | Mineur | S |
| 7 | OPA5 vérifie présence seulement, jamais d'action métier | Mineur | M |