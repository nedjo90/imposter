<!-- Dossier de review Imposter Lab — pièce 08. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 08 — Hygiène du dépôt & réorganisation**
> Contre-expertise adversariale sur les assertions porteuses : **1 confirmé, 6 nuancés, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/hygiene.verdicts.md`.

---

# Audit d'hygiène du dépôt — `poc/` (Imposter Lab)

Périmètre : hygiène et réorganisation du dépôt, branche `feat/ui-ux-elevation` (HEAD `795644a`). Audit 100 % lecture seule. **167 fichiers trackés**, `.git` = 5,7 Mo (historique propre, aucun gros blob committé), mais **62 entrées dans `git status`** (28 modifiés, 29 non suivis, 2 renommages stagés, 3 suppressions) et **~1,5 Go de fichiers non versionnés dans l'arbre de travail**.

## Synthèse

La bonne nouvelle : les suspects « classiques » (artefacts de build, DB, runtime, secret) ne sont **pas** trackés — `git ls-files` retourne 0 pour `app/*/dist`, `db.sqlite`, `@cds-models/`, `.imposter-runtime/`, `deploy/.cache/`, `deploy/.imposter_api_key`, et le secret n'apparaît dans **aucun** commit (`git log --all` vide). La mauvaise : (1) du **code de production load-bearing n'est pas committé**, (2) les règles d'ignore qui protègent 1,35 Go (`.imposter-runtime/`, `test/sample/*`) ne vivent que dans un `.gitignore` **non committé**, (3) le `.cfignore` laisse partir **le secret et l'état local dans le droplet CF**, (4) le contexte Docker embarque les **1,1 Go de specs d'échantillon**, (5) **cinq chemins de déploiement** coexistent dont au moins trois morts ou actés à supprimer, et la CI GitHub est un boilerplate cassé sur un dépôt **sans remote**.

---

## 1. Artefacts de build (`app/admin/dist/`, `app/overview/dist/`)

**[Mineur]** — Non trackés, correctement ignorés (`.gitignore:11-12` : `dist/` + `app/admin/dist/`, la 2e ligne est redondante avec la 1re). Présents localement (884 Ko + 56 Ko) car le déploiement CF buildpack les sert (`SERVE_UI_DIST=true`, `deploy/controlplane/manifest.yml`) : le `.cfignore` ne les exclut volontairement **pas** (ils doivent partir dans le droplet), et `deploy/deploy.sh:70` les régénère via `npm run build` avant chaque push. Cohérent.
**Recommandation** : supprimer la ligne redondante `.gitignore:12`. Effort **S**.

## 2. État local et runtime

### 2.1 `db.sqlite-shm` / `db.sqlite-wal` non ignorés — **[Majeur]**
`db.sqlite` est ignoré (`.gitignore:8` `*.sqlite`) mais pas les fichiers WAL : `git check-ignore db.sqlite-shm` → NOT-ignored, et `git status` les liste en `??`. Un `git add -A` committerait des binaires SQLite volatils.
**Recommandation** : remplacer `*.sqlite` par `*.sqlite*` (ou ajouter `*.sqlite-shm` / `*.sqlite-wal`). Effort **S**.

### 2.2 `.imposter-runtime/` (257 Mo) et `test/sample/` (1,1 Go) : protégés par un `.gitignore` NON committé — **[Critique]**
`git diff .gitignore` montre que les règles `.imposter-runtime/` et `test/sample/*` (lignes 18 et 25 de la version working tree) sont des **ajouts non committés**. Sur un clone frais de HEAD, ces 1,35 Go apparaîtraient non suivis ; toute manipulation d'index avant le commit du `.gitignore` est dangereuse.
**Recommandation** : committer le `.gitignore` en **premier**, avant tout autre commit. Préférer `test/sample/` à `test/sample/*` (forme canonique). Effort **S**.

### 2.3 `test/sample/` (1,1 Go, 10 215 fichiers) : corpus orphelin — **[Critique]**
Aucun code ne le référence : `grep -rn "test/sample" srv/*.ts srv/lib/*.ts test/*.ts test/engine/*.ts` → **0 occurrence**. C'est un corpus pour sessions adversariales manuelles, pas une fixture de la suite. Il pèse sur tout (find, grep, IDE, watchers) et surtout sur Docker (§6).
**Recommandation** : le sortir du dépôt (p.ex. `~/datasets/imposter-specs/`) et documenter son chemin dans `doc/state.md` ; à défaut, garder ignoré ET l'ajouter au `.dockerignore`. Effort **S**.

### 2.4 `@cds-models/`, `.imposter-config/`, `deploy/.cache/` — **[Mineur]**
Tous non trackés et ignorés (`.gitignore:5`, `.gitignore:15`, `deploy/.gitignore:2`). RAS côté git. Deux remarques : (a) `.imposter-config/` contient des **résidus de tests** (`deploy-crit-svc`, `genconf-crit-svc`, `golive-svc`, `liveread-svc`…) — des suites écrivent dans le config-dir de dev ; à nettoyer et à isoler (config-dir temporaire en test). (b) `@cds-models/` est généré mais **jamais importé** (§9.3). Effort **S**.

### 2.5 `deploy/.imposter_api_key` — secret : hors git ✔ mais expédié sur CF ✘ — **[Critique]**
Le fichier (32 octets, généré par `deploy/deploy.sh:25-29`) est ignoré (`deploy/.gitignore:3`) et n'a **jamais** été committé (`git log --all -- deploy/.imposter_api_key` vide). En revanche le `.cfignore` (11 lignes) ne l'exclut **pas** : `cf push -f deploy/controlplane/manifest.yml` pousse depuis la racine (`path: ../..`) et téléverse donc **le fichier de clé API dans le blobstore/droplet CF** — la clé même qui gate le data-plane. Même trou pour `db.sqlite*` (données dev locales), `.imposter-config/` (configs locales, potentiel conflit avec la régénération au boot) et `doc/` (~280 Ko inutiles).
**Recommandation** : ajouter au `.cfignore` : `deploy/.imposter_api_key`, `*.sqlite*`, `.imposter-config`, `doc`, `.github`. Effort **S**.

## 3. Code de production NON committé — **[Critique]**

`srv/lib/engine-controller.ts` et `srv/lib/deploy-verify.ts` sont **non suivis** (`git status` `??`) alors que :
- `srv/server.ts:6` (tracké, modifié) : `import { findEngineRuntime, EngineController, … } from './lib/engine-controller.js'`
- `srv/admin-service.ts:10` (tracké, modifié) : `import { getEngine } from './lib/engine-controller.js'`
- `doc/state.md:114-116` les liste comme « fichiers clés ».

HEAD est auto-cohérent (les versions HEAD de `server.ts`/`admin-service.ts` ne les importent pas), mais **toute la feature « moteur embarqué + reload au boot »** — le cœur du pivot d'architecture — vit uniquement dans le working tree : 2 modules srv, 11 suites de test (`deploy.*.test.ts`, `maniac.deep.test.ts`, `monkey.*`, `demoniac.*`, `engine/embedded-reload`, `engine/deploy-recursive`), 3 libs de test, le harnais front (`app/admin/test/`, `app/admin/webapp/test/unit/`), tout `doc/` sauf 2 fichiers, le chemin Docker complet, plus 28 fichiers trackés modifiés. Un `git checkout` malheureux ou une perte du workspace efface des jours de travail dont les garde-fous adversariaux (`maniac.deep.test.ts`).
**Recommandation** : committer immédiatement, en suivant le plan de découpage du §10. Effort **S** (mécanique) à **M** (validation par commit).

## 4. Fichiers errants à la racine

- **`repro-engine.mts`** **[Mineur]** — script de repro du bug deploy/reload (utilise `EngineController` réel), non suivi, non ignoré. Son scénario est désormais couvert par `test/engine/embedded-reload.test.ts` et `test/deploy.reload.test.ts`. **Supprimer**, ou déplacer dans `scripts/` s'il sert encore au debug. Effort **S**.
- **`test/http/AdminService.http`** **[Mineur]** — tracké, 25 Ko, généré (`cds add http`) le 9/06. Périmé : il ne couvre que `importEdmx`, `importSpec`, `generateConfig`, `deploy` — pas `importOpenApi`, `importWsdl`, `convertWsdlToOpenApi`, `fork`, `duplicate`, `addErrorVariant`, `applySpec`, `applyWsdl`, `moveUp/moveDown`. Régénérer (et le noter « généré, ne pas éditer ») ou supprimer — la suite `npm test` couvre déjà tout. Effort **S**.
- **`readme.md` (boilerplate CAP)** — suppression déjà stagée ; le vrai `README.md` projet existe. ✔ à committer.

## 5. Chemins de déploiement : 5 coexistent, 3 sont morts ou condamnés — **[Majeur]**

| # | Chemin | Fichiers | État |
|---|---|---|---|
| 1 | **Buildpack CF embedded** | `deploy/deploy.sh`, `deploy/controlplane/`, `.profile` | **Prouvé en prod** ; mais `doc/state.md:105` (point ouvert 3) acte déjà son retrait « une fois l'image Docker validée » |
| 2 | **Data-plane séparé legacy** | `deploy/imposter/` (manifest, start.sh, 6 configs démo) | Legacy explicite (`deploy/README.md:67-69`) ; le README dit même de **supprimer l'app** (`cf delete imposter`) |
| 3 | **`deploy/controlplane-lite/`** | manifest + server.js « pure-Node proxy » | Preuve de topologie c2c **obsolète** : commentaires (`manifest.yml:3-8`) sur une network-policy jamais obtenue ; route `imposter-dataplane` abandonnée |
| 4 | **Docker/buildah** | `Dockerfile`, `docker-compose.yml`, `deploy/docker/`, `.dockerignore` — tous **non committés** | Déclaré **« recommandé »** par `doc/state.md:64-67` |
| 5 | **MTA boilerplate** | `mta.yaml`, `xs-security.json`, `app/router/` | Jamais utilisé (§7) |

Incohérences documentaires : `deploy/README.md:4` affirme « *There is no `docker build` anywhere* » alors que `doc/state.md:64` recommande Docker et que le `Dockerfile` est à la racine ; `doc/README.md:19` qualifie `deploy/README.md` de « legacy ». `deploy/smoke.sh:8` cible encore `https://imposter-dataplane.…` (topologie 2 apps abandonnée) et attend un mock `petstore` live sur déploiement frais, ce que le mode in-memory ne garantit plus (`deploy/README.md:83-85`) ; `deploy.sh` embarque d'ailleurs son propre smoke-test (lignes 96-110).
**Recommandation** : exécuter le point ouvert 3 de `state.md` — supprimer `deploy/controlplane-lite/` **tout de suite** (rien ne le référence), regrouper 1+2 sous `deploy/legacy-buildpack/` avec une date de péremption, faire de `deploy/docker/` la voie canonique, réécrire `deploy/README.md` en index des chemins. Effort **M**.

## 6. Docker : contexte et image gonflés — **[Critique]**

- `.dockerignore` (non committé) n'exclut **pas** `test/sample/` : `Dockerfile:30` (`COPY . .` en stage `base`) ingère les 1,1 Go dans le contexte et la layer, puis `Dockerfile:75` (`COPY --from=test-back /app /app`) les propage **dans l'image runtime finale**.
- Même sans samples, l'image runtime hérite de **tout** `/app` du stage de test : suites de test, `node_modules` avec devDeps complètes (628 Mo localement), karma, etc. Le « quality gate » est une bonne idée, mais la copie intégrale ne l'est pas.
**Recommandation** : ajouter `test/sample` (et `deploy/`, `doc/`) au `.dockerignore` ; dans le stage `runtime`, copier sélectivement (`srv/`, `db/`, `package*.json`, `app/admin/dist`) + `npm ci --omit=dev`, en gardant la dépendance d'ordre sur `test-back` pour le gate (p.ex. `COPY --from=test-back /app/.tested-back /tmp/`, le fichier témoin existe déjà, `Dockerfile:37`). Effort **M**.

## 7. `mta.yaml` + `xs-security.json` + `app/router/` : boilerplate jamais utilisé — **[Majeur]**

`mta.yaml` est le squelette `cds init` (`description: "A simple CAP project"`, ID `poc`) : il ne contient **aucun module ni ressource DB** (pas de HANA, pas de Postgres) alors que l'app exige une DB, et il requiert connectivity/destination/html5-repo/logging que le profil réel (`cf-poc`/`container`) désactive (`package.json:80-83`). `app/router/` (3 fichiers, dont un `default-env.json` tracké — inoffensif : localhost uniquement) et `xs-security.json` (99 octets) ne servent que ce chemin. Aucun script ni doc active ne l'invoque ; seule la CI morte (§8) s'y adosse.
**Recommandation** : soit supprimer le trio (réintroduire proprement le jour du « productionising » XSUAA/HANA évoqué par `deploy/README.md:88-90`), soit le réparer (module DB + noms alignés) et le déclarer chemin cible — mais pas l'entre-deux actuel. Effort **S** (suppression) / **L** (réparation).

## 8. `.github/workflows/` : CI fantôme — **[Majeur]**

Le dépôt n'a **aucun remote** (`git remote -v` vide) : aucun de ces workflows n'a jamais tourné.
- `release.yaml:14,18` : `uses: <org/repo>/.github/workflows/…` — **placeholders littéraux**, le workflow est syntaxiquement invalide. Mort-né.
- `cf.yaml` : `APP_NAME: poc` (l.23), déploie via `npx cds up` (l.40, donc via le `mta.yaml` cassé du §7) et lit les logs d'un module `poc-db-deployer` (l.46) qui **n'existe pas** dans `mta.yaml`. Le vrai déploiement est `deploy/deploy.sh` (app `imposter-lab`). Incohérent de bout en bout.
- `test.yaml` : globalement cohérent avec les scripts réels (`npm test`, `npx tsc --noEmit`, `cds lint`, `npm run test:opa --prefix app/admin` — tous existent dans `package.json:29` et `app/admin/package.json`). À conserver. Réserve : `doc/state.md:103` signale qu'OPA sous chromium headless n'est pas encore stable — le job `opa-journey` échouera tant que le point ouvert 1 n'est pas réglé.
**Recommandation** : supprimer `release.yaml` et `cf.yaml` (ou réécrire `cf.yaml` sur le chemin Docker/deploy.sh le jour où un remote existe) ; garder `test.yaml`. Effort **S**.

## 9. `doc/` et documents racine

### 9.1 Restructuration en cours, bonne direction — **[Mineur]**
`doc/README.md` (index avec tableau de fraîcheur), `state.md` (état courant, fait foi), `architecture.md` (design d'origine avec bannière de réconciliation datée 2026-06-10), `imposter-reference.md` (référence stable) : structure saine, **mais 5 des 7 fichiers sont non committés**. `legacy-handoff.md` s'auto-déclare « ⛔️ SUPERSEDED » (l.3-7) : le déplacer dans `doc/archive/` plutôt que de le laisser au même niveau que les docs vivantes. Effort **S**.

### 9.2 `PROPOSITIONS-*.md` : suppression non actée — **[Majeur]**
- `PROPOSITIONS-UI-UX.md` → `doc/ui-ux-proposals.md` et `UI-UX-STATUS.md` → `doc/ui-ux-status.md` : renommages **stagés**, propres. ✔
- `PROPOSITIONS-INNOVATION.md` (**5 983 lignes** : 60 mini-specs produit) et `PROPOSITIONS-SYNTHESE.md` (54 lignes) : **supprimés du working tree, suppression non stagée, contenu non déplacé**. `doc/ui-ux-proposals.md:3` note que le fichier « n'existe plus » mais **au moins 5 références internes** y pointent encore (l.1136, 1215, 1241, 1291, 1305), plus `.claude/settings.local.json:8-9`.
**Recommandation** : décision explicite — (a) committer la suppression (le contenu reste dans l'historique git, c'est suffisant) ou (b) archiver dans `doc/archive/innovation-proposals.md` si le backlog produit doit rester consultable. Dans les deux cas, marquer les refs restantes comme historiques. Effort **S**.

### 9.3 Plomberie cds-typer non consommée — **[Mineur]**
Aucun fichier de `srv/` ni `test/` n'importe `#cds-models` (grep = 0), alors que tout est câblé : `package.json:36-38` (imports map), `tsconfig.json:17-19` (paths), devDeps `@cap-js/cds-typer`/`cds-types`, étape CI `npx cds-typer "*"` (`test.yaml`). La stack étant figée (cds-typer en fait partie), la recommandation n'est pas de retirer l'outil mais de **l'adopter réellement** (typer les handlers d'`admin-service.ts` avec `#cds-models/AdminService`) — sinon c'est du lest pur que la CI régénère pour rien. Effort **M** (adoption).

## 10. Trois jeux de configs Imposter : recouvrement limité, sort lié au legacy — **[Mineur]**

1. `.imposter-config/` — **généré** au runtime depuis la DB (ignoré). Source de vérité = DB ; OK (résidus de tests à nettoyer, §2.4).
2. `deploy/imposter/config/` — 6 fichiers **trackés**, configs démo écrites à la main pour le data-plane legacy. Disparaît avec le §5.2.
3. `test/engine/fixtures/` — 16 fichiers **trackés**, consommés par `test/engine/*.test.ts`. Légitime.
Le recouvrement est thématique (petstore) mais les fichiers diffèrent (diff `petservice.wsdl` vs `pet.wsdl` : DIFFERENT) — pas de duplication à proprement parler. Pas d'action propre ; la suppression du legacy règle le point 2. Effort **S**.

## 11. Stratégie de commit pour les 62 changements — **[Majeur]**, effort **M**

Ordre proposé (chaque étape doit laisser `npm test` + `tsc --noEmit` verts ; valider le périmètre exact en session de dev) :

1. **`chore(hygiene): ignores`** — `.gitignore` (avec `*.sqlite*`, `test/sample/`, `.imposter-runtime/`), `.cfignore` complété (§2.5). *À faire en premier : rend `git add -A` sûr.*
2. **`docs: restructure doc/`** — renames stagés + suppressions `readme.md`/`PROPOSITIONS-*` + nouveaux `doc/README.md`, `state.md`, `architecture.md`, `imposter-reference.md`, `legacy-handoff.md` (→ `doc/archive/`), `README.md` racine.
3. **`feat(engine): embedded Imposter + reload-au-boot`** — `srv/lib/engine-controller.ts`, `srv/lib/deploy-verify.ts`, `srv/server.ts`, `srv/admin-service.ts`, `srv/lib/config-writer.ts`, `db/schema.cds`, `.profile`, `package.json`/`package-lock.json`, `test/dataplane-stub.ts`, `test/deploy.*.test.ts`, `test/engine/embedded-reload.test.ts`, `test/engine/deploy-recursive.test.ts`, `test/engine/harness.ts`, `test/AdminService*.test.ts`, `test/regression-guards.deep.test.ts` + `deploy/deploy.sh`, `deploy/controlplane/manifest.yml`, `deploy/imposter/start.sh`, `deploy/README.md`.
4. **`fix(converters): durcissement session maniac`** — `srv/lib/detect.ts`, `openapi-to-imposter.ts`, `wsdl-to-imposter.ts`, `model-to-imposter.ts` + `test/maniac.deep.test.ts` (le garde-fou DOIT être committé avec les fixes).
5. **`test(adversarial)`** — `test/monkey*`, `test/demoniac*`.
6. **`test(front): harnais QUnit/OPA conteneurisé`** — `app/admin/test/`, `app/admin/webapp/test/unit/`, `karma.conf.js`, `karma/cap-server.js`, `testsuite.qunit.js` + extensions UI (`CodeEditor.ts`, `ApiSection.ts`, `manifest.json`, `app/annotations.cds`) — séparer UI vs harnais si possible.
7. **`feat(docker): image unique + compose`** — `Dockerfile`, `docker-compose.yml`, `.dockerignore` (**après** correctif §6), `deploy/docker/`.
8. **À jeter (pas de commit)** : `repro-engine.mts`, `db.sqlite-shm`/`-wal` (ignorés après l'étape 1), résidus `.imposter-config/`.

---

## (a) Tableau de verdicts

| Fichier / dossier | Statut git | Verdict | Justification |
|---|---|---|---|
| `app/admin/dist/`, `app/overview/dist/` | non tracké, ignoré (.gitignore:11-12) | **garder ignoré** | régénéré par `ui5 build`; requis dans le droplet CF (non-cfignoré, voulu) |
| `db.sqlite` | non tracké, ignoré (.gitignore:8) | **garder ignoré** + ajouter au .cfignore | état local dev |
| `db.sqlite-shm`, `db.sqlite-wal` | non tracké, **non ignoré** | **ignorer** (`*.sqlite*`) | binaires WAL volatils, risque `git add -A` |
| `@cds-models/` | non tracké, ignoré (.gitignore:5) | **garder ignoré** ; adopter `#cds-models` dans le code | généré par cds-typer, importé nulle part aujourd'hui |
| `.imposter-runtime/` (257 Mo) | non tracké, ignoré par règle **non committée** | **garder ignoré**, committer la règle | stagé par deploy.sh, jetable |
| `deploy/.cache/` (149 Mo) | non tracké, ignoré (deploy/.gitignore:2) | **garder ignoré** | cache de téléchargement |
| `deploy/.imposter_api_key` | non tracké, ignoré (deploy/.gitignore:3), jamais dans l'historique | **garder hors git** + **ajouter au .cfignore** | secret ; actuellement téléversé dans le droplet par `cf push` |
| `test/sample/` (1,1 Go, 10 215 fichiers) | non tracké, ignoré par règle **non committée** | **déplacer hors dépôt** (sinon ignorer git+docker) | référencé par aucun code ; gonfle contexte/image Docker |
| `repro-engine.mts` | non tracké, non ignoré | **supprimer** (ou `scripts/`) | repro couvert par `test/engine/embedded-reload.test.ts` |
| `test/http/AdminService.http` | tracké | **régénérer ou supprimer** | généré, périmé (manque importOpenApi/importWsdl/fork/…) |
| `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `deploy/docker/` | non trackés | **committer** (après fix §6) | voie de déploiement recommandée (state.md:64) |
| `deploy/controlplane/`, `deploy/deploy.sh`, `deploy/imposter/` | trackés (modifiés) | **garder transitoirement** sous `deploy/legacy-buildpack/`, retrait acté | state.md:105 planifie leur suppression post-validation Docker |
| `deploy/controlplane-lite/` | tracké | **supprimer** | preuve de topologie c2c obsolète, rien ne la référence |
| `deploy/smoke.sh`, `deploy/soap-request.xml` | trackés | **réécrire ou supprimer avec le legacy** | smoke.sh:8 cible `imposter-dataplane` (topologie abandonnée) |
| `.imposter-config/` | non tracké, ignoré | **garder ignoré**, purger les résidus de tests | dérivé de la DB |
| `test/engine/fixtures/` | tracké | **garder** | consommé par les tests engine |
| `deploy/imposter/config/` | tracké | **supprimer avec le legacy** | configs démo du data-plane séparé |
| `doc/state.md`, `architecture.md`, `imposter-reference.md`, `doc/README.md` | non trackés | **committer** | docs vivantes, non versionnées = risque de perte |
| `doc/legacy-handoff.md` | non tracké | **déplacer `doc/archive/` + committer** | s'auto-déclare SUPERSEDED |
| `doc/ui-ux-proposals.md`, `doc/ui-ux-status.md` | renames stagés | **committer** | restructuration propre |
| `PROPOSITIONS-INNOVATION.md` (5 983 l.), `PROPOSITIONS-SYNTHESE.md` | suppressions non stagées | **acter** : committer la suppression (historique suffit) ou archiver | refs cassées restantes dans ui-ux-proposals.md |
| `readme.md` (boilerplate CAP) | suppression stagée | **committer** | doublon du README.md projet |
| `.github/workflows/release.yaml` | tracké | **supprimer** | placeholders `<org/repo>` littéraux, invalide |
| `.github/workflows/cf.yaml` | tracké | **supprimer ou réécrire** | déploie `poc` via un mta.yaml sans DB ; vrai deploy = deploy.sh |
| `.github/workflows/test.yaml` | tracké | **garder** | cohérent avec les scripts réels |
| `mta.yaml`, `xs-security.json`, `app/router/` | trackés | **supprimer (ou réparer si voie MTA actée)** | boilerplate jamais utilisé, mta sans module DB |
| `srv/lib/engine-controller.ts`, `srv/lib/deploy-verify.ts` | **non trackés** | **committer immédiatement** | importés par srv/server.ts:6 et admin-service.ts:10 |
| suites de test non suivies (deploy/maniac/monkey/demoniac/engine + libs) | non trackées | **committer** | garde-fous des bugs corrigés |
| `app/admin/test/`, `app/admin/webapp/test/unit/` | non trackés | **committer** | harnais front QUnit/OPA |
| `db/data/*.csv`, `db/schema.cds` | trackés | **garder** | seed + modèle |

## (b) Arborescence cible

```
poc/
├── README.md                      # vitrine projet (pointe vers doc/)
├── package.json · package-lock.json · tsconfig.json · eslint.config.mjs
├── .gitignore · .cfignore · .dockerignore · .profile
├── Dockerfile · docker-compose.yml          # voie de déploiement canonique
├── .github/workflows/
│   └── test.yaml                  # (cf.yaml / release.yaml supprimés)
├── app/
│   ├── admin/                     # Fiori Elements (webapp/, test/, karma*, …)
│   ├── overview/                  # OVP (quasi vide — à étoffer ou assumer)
│   ├── annotations.cds · services.cds
│   └── (router/ : supprimé avec mta.yaml, ou conservé si voie MTA actée)
├── db/
│   ├── schema.cds
│   └── data/*.csv
├── srv/
│   ├── admin-service.cds · admin-service.ts · server.ts
│   └── lib/*.ts                   # incl. engine-controller.ts, deploy-verify.ts (committés)
├── deploy/
│   ├── README.md                  # réécrit : index des voies, Docker = canonique
│   ├── docker/                    # manifest.yml CF docker + README buildah
│   └── legacy-buildpack/          # TRANSITOIRE (suppression actée state.md §8.3)
│       ├── deploy.sh · smoke.sh · soap-request.xml
│       ├── controlplane/manifest.yml
│       └── imposter/              # data-plane séparé + configs démo
│   (controlplane-lite/ : SUPPRIMÉ)
├── doc/
│   ├── README.md (index) · state.md · architecture.md · imposter-reference.md
│   ├── ui-ux-proposals.md · ui-ux-status.md
│   └── archive/
│       ├── legacy-handoff.md
│       └── innovation-proposals.md   # si archivage choisi (sinon: historique git)
├── scripts/                       # outillage ad hoc (vide ou repro-engine.mts si conservé)
└── test/
    ├── *.test.ts · monkey-lib.ts · demoniac-lib.ts · dataplane-stub.ts
    ├── engine/  (+ fixtures/)
    └── http/AdminService.http     # régénéré, ou supprimé
(hors dépôt : ~/datasets/imposter-specs/   ← ex test/sample, 1,1 Go)
```

## (c) Conventions proposées

- **Docs** : tout dans `doc/`, indexé par `doc/README.md` avec tableau de fraîcheur ; `state.md` = unique source de l'état courant ; tout doc périmé part en `doc/archive/` (jamais supprimé silencieusement, jamais laissé au niveau des docs vivantes). Pas de `.md` de travail à la racine (seul `README.md` y vit).
- **Déploiement** : un sous-dossier de `deploy/` par voie, chacun avec son README ; `deploy/README.md` = index + déclaration de la voie canonique ; toute voie legacy porte une condition de suppression datée (déjà le cas via state.md §8.3).
- **Scripts ad hoc / repros** : `scripts/`, jamais à la racine ; un repro promu en test va dans `test/` et le script meurt.
- **Fixtures** : `test/engine/fixtures/` pour les fixtures consommées par les suites (petites, trackées) ; les corpus massifs (>quelques Mo) vivent **hors dépôt**, chemin documenté dans `doc/state.md`.
- **Secrets** : uniquement env vars / `cf set-env` ; tout fichier-clé local est ignoré dans `.gitignore` **et** `.cfignore` **et** `.dockerignore` (règle systématique : un secret ajouté à un ignore l'est aux trois).
- **Générés** (ignorés partout, jamais trackés) : `@cds-models/`, `gen/`, `dist/`, `.imposter-config/`, `.imposter-runtime/`, `*.sqlite*`, `deploy/.cache/`.
- **Discipline git** : commits par feature fonctionnelle testable (fix + son test garde-fou ensemble) ; jamais plus d'une session de travail sans commit ; le `.gitignore` se committe **avant** la matière qu'il protège.