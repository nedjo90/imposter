<!-- Dossier de review Imposter Lab — pièce 09. Plan d'action consolidé. -->

> **Pièce 09 — Plan d'action consolidé et séquencé.**
> Backlog priorisé issu des 8 audits. À destination de la session de dev. Aucun code n'est écrit ici.
> Légende effort : **S** < 0,5 j · **M** ~1-2 j · **L** > 2 j. Priorité : **P1** bloquant/fondamental ·
> **P2** important · **P3** dette/confort.

## Principe directeur

La règle qui structure tout le plan : **pour chaque feature « décorative » (promise par l'UI mais non
servie par le moteur), trancher entre _implémenter_ et _retirer_ — jamais laisser l'entre-deux actuel.**
Un retrait honnête (S) vaut mieux qu'une promesse non tenue. L'implémentation (L) n'est justifiée que si la
feature est au cœur de la valeur produit.

---

## Vague 0 — Sécuriser l'existant (à faire avant de toucher au code) — ~1 jour

Objectif : ne rien perdre, ne rien exposer. Tout en effort S.

| # | Action | Pièce | Pourquoi maintenant |
|---|---|---|---|
| 0.1 | Committer `.gitignore` (avec `*.sqlite*`, `test/sample/`, `.imposter-runtime/`) **en premier** | 08 §2.2 | rend `git add -A` sûr ; 1,35 Go protégés par une règle non committée |
| 0.2 | Compléter `.cfignore` (`deploy/.imposter_api_key`, `*.sqlite*`, `.imposter-config`, `doc`, `.github`) et `.dockerignore` (`test/sample`, `deploy/`, `doc/`) | 08 §2.5, §6 | le secret part actuellement dans le droplet CF ; 1,1 Go dans l'image |
| 0.3 | Committer le code de prod non suivi : `engine-controller.ts`, `deploy-verify.ts`, + suites de test garde-fous | 08 §3 | importés par `server.ts`/`admin-service.ts` ; perte possible sur `git checkout` |
| 0.4 | Sortir `test/sample/` du dépôt versionné (déplacer hors arbre, documenter le chemin dans `doc/state.md`) | 08 §2.3 | corpus de 1,1 Go référencé par aucun code ; gonfle tout |
| 0.5 | Découper les 62 changements selon le plan de commit en 7 étapes | 08 §11 | historique lisible ; fix + test garde-fou ensemble |

---

## Vague 1 — Vérité & sécurité (P1) — ~3-4 jours

Objectif : que les tests disent la vérité, et fermer les failles. Forte densité de S.

| # | Action | Pièce | Sév. | Effort |
|---|---|---|---|---|
| 1.1 | Test « endpoint à 2 réponses + variante d'erreur → config à 2 candidates ; moveUp change la réponse servie » (échouera, **documente le no-op**) | 02 §3 | Critique | S |
| 1.2 | Corriger l'XSS `ApiExplorer` : `spec.replace(/</g,'\\u003c')` + `iframe sandbox="allow-scripts"` | 03 §1.6 | Critique | S |
| 1.3 | Vendoriser ou retirer les CDN tiers runtime (Monaco, Swagger UI, js-yaml) — surface supply-chain en prod CF | 03 §1.5/1.6 | Majeur | M |
| 1.4 | Fix pollution repo des tests : helper `cds-boot.ts` (mkdtemp + `IMPOSTER_CONFIG_DIR`) importé par chaque fichier `cds.test` | 02 §5 | Majeur | S |
| 1.5 | Chemins runtime des tests moteur → `.imposter-runtime/` (au lieu de `/tmp` hardcodé) ; `test:engine` échoue (ne skip pas) si jar absent | 02 §5 | Majeur | S |
| 1.6 | Brancher `test:engine` + `smoke.sh` dans la CI ; enchaîner `smoke.sh` à la fin de `deploy.sh` (échec = rouge) | 05 §2/§6 | Majeur | S |
| 1.7 | Corriger le headline « 376 tests » de `doc/ui-ux-status.md` ; réaligner les déclarations « livré » sur-optimistes (U41/U42/U44/U54/U55) | 02 §0, 06 §2.2 | Majeur | S |
| 1.8 | Supprimer/réparer les 3 tautologies + le faux invariant + les triples-échappatoires | 02 §1 | Mineur→Majeur | S |
| 1.9 | Garde-fou de concurrence sur `deploy` (rejeter si déjà `deploying`) + test 2 deploys simultanés | 07 §9, 02 §7b | Majeur | M |

---

## Vague 2 — Trancher les features décoratives (P1) — effort variable selon décisions

Chaque ligne est une **décision produit** avant code. Le retrait est S, l'implémentation L.

| # | Décision | Pièce | Si on RETIRE (S) | Si on IMPLÉMENTE (L) |
|---|---|---|---|---|
| 2.1 | **Matching / priorité / template des réponses** | 01 §2, 07 §1 | retirer les 5 actions `Responses`, les colonnes `matchRule/priority/isTemplate`, RuleBuilder, ResponseMatchEditor | resources multiples + matchers Imposter (`queryParams`/`requestHeaders`), `isTemplate→template:true`, `orderBy priority` dans `readEndpoints` |
| 2.2 | **OData / EDMX** | 01 §2, 07 §1 | retirer OData de l'UI et du discours, bloquer le `live` sans endpoint | monter `odata-mock` au boot (route `/od/:slug` + invalidation), brancher `createMockStore` |
| 2.3 | **SOAP : réponses éditées** | 01 §2 | assumer « SOAP = enveloppes stub depuis WSDL » dans la doc | générer les fichiers réponse SOAP depuis les rows `Responses` ; transmettre `apiKey` ; router le path sous `/m/<slug>` |
| 2.4 | **ConfigVersions** | 07 §3 | assumer « audit visuel seul » | download du `configYaml` + `restore(revision)` + diff |
| 2.5 | **`ImposterSupervisor` vs `EngineController`** | 02 §2, 06 §2.3 | supprimer `supervisor.ts` + ses 15 tests | brancher la supervision (back-off, restart-on-crash) dans `EngineController` |

> Recommandation par défaut pour un POC : **retirer** 2.1 et 2.2 (rapide, honnête), **implémenter** 2.3
> (SOAP est annoncé « complet ») et 2.5 (le vrai contrôleur n'a aucun restart-on-crash, c'est un risque réel).

---

## Vague 3 — Ménage du frontend (P1/P2) — ~3-4 jours

| # | Action | Pièce | Effort |
|---|---|---|---|
| 3.1 | Purger ~890 LOC mortes : `MassLifecycleHandler`+`MassResult`, `RuleBuilder`+fragment, `ImportDiagnoseHandler`, `MessageLogHandler` (2/3)+fragments orphelins, `EmptyState`+fragment, `StatusMixMicroChart`+colonne | 03 §1 | S |
| 3.2 | Remplacer `CodeEditor` (423 l.) par `sap.ui.codeeditor.CodeEditor` natif sur ses 4 usages | 03 §1.5 | M |
| 3.3 | Remplacer `ProtocolMixMicroChart` par une colonne texte annotée ou un micro-chart natif | 03 §1.9 | S |
| 3.4 | Refondre le câblage `wireProtocol` : controller-extension ou fragments conditionnels par `protocol` ; `ConfirmApply`→`MessageBox.confirm` | 03 §1.12 | M |
| 3.5 | Simplifier `GuidedCreate` : slug/unicité côté CAP (`before CREATE`), `await ctx.created()` avant le toast, retirer les handlers fantômes du fragment | 03 §1.10 | M |
| 3.6 | Décision `ServicesList` (2e List Report inatteignable) : ajouter un point d'entrée ou supprimer routes+target+SelectionVariants | 03 §3 | S |
| 3.7 | `InlineCreationRows` sur service non-draft → `Inline`/`NewPage` (mode réservé draft) | 03 §3 | S |
| 3.8 | Passe i18n : une langue par défaut, externaliser tous les libellés (annotations `{i18n>…}`, fragments, messages serveur) | 03 §2, 06 §3, 07 §8 | M |
| 3.9 | `action.execute()` déprécié → `invoke()` (5 occurrences) | 03 §1.11 | S |

---

## Vague 4 — Reconstruire l'Overview en point d'entrée (P1 UX) — ~4-6 jours

| # | Action | Pièce | Effort |
|---|---|---|---|
| 4.1 | Champ virtuel `mockUrl` (`/m/<slug>`) en `after('READ')` + header Service OP (`DataFieldWithUrl` + copier) ; corriger l'ambiguïté `basePath` | 06 §2.4 | S |
| 4.2 | Persister `lastError` dans `verifyAndMark` + MessageStrip Service OP + colonne card erreurs | 06 §2.5 | S |
| 4.3 | Redirection `/` → `/overview-ui/` (`cds.on('bootstrap')`) + liens croisés overview↔admin + script `watch-overview` | 06 §2.1 | S |
| 4.4 | Fonction/entité `EngineStatus` (lecture de `EngineController`) + card « État moteur » | 06 §4 c1 | M |
| 4.5 | Vue CDS agrégée `ServiceStats` + card « Parc de mocks » (donuts statut/protocole) | 06 §4 c2 | M |
| 4.6 | Rendre les cards actionnables (navigation URL d'abord) ; card « Catalogue d'endpoints » (entité `Endpoints` + `mockUrl`) ; card « Quick actions » (linklist) | 06 §4 | M |
| 4.7 | Corriger les réglages OVP (listFlavor, globalFilter mal ciblé, nom de service dans la card versions, statut `deploying` visible) ; smoke OPA overview | 06 §2.2 | S |

---

## Vague 5 — Compléter le cycle de vie produit (P2) — ~1 semaine

| # | Action | Pièce | Effort |
|---|---|---|---|
| 5.1 | Action `undeploy()`/`stop()` (retire la config + reload) | 07 §2 | M |
| 5.2 | Handler `before('DELETE', Services)` → `removeServiceConfig` + reload (suppression cascadée réelle) | 07 §2 | M |
| 5.3 | Export : `exportProject()`/`exportConfig()` bundle téléchargeable (YAML + specs) | 07 §4 | M |
| 5.4 | `validateConfig()` (dry-run avant deploy) | 07 §5 | M |
| 5.5 | Clarifier `generateConfig` vs `deploy` : badge « N révisions non déployées » ou fusion avec toggle « snapshot only » | 07 §8 | M |
| 5.6 | Slug de service unique **persisté** (colonne dédiée) au lieu du recalcul à chaud sans table de collision | 07 §10 | M |
| 5.7 | Rendre `importOpenApi/Edmx/Wsdl` internes (entrée canonique = `importSpec`) ; envisager `applySource` unique | 07 §6 | S |
| 5.8 | (si produit) try-it intégré, log d'accès SSE, `@restrict` par action | 07 §5/§9 | L |

---

## Vague 6 — Bâtir les tests (P1→P3, transverse, en continu)

### 6a. Backend — réorganiser puis combler (pièce 02 §7)
- Adopter la convention cible : `unit/` (1 module = 1 fichier, pur) · `service/admin.<domaine>.test.ts` ·
  `property/fuzz.<surface>.test.ts` · `security/guards.test.ts` · `engine/<sujet>.live.test.ts` · `fixtures/` · `helpers/`.
- Fusionner ~60 doublons (supervisor, proxy, config-writer ×3, detect ×3, error-templates, soap…).
- Combler les trous prioritaires : `engine-controller` (fake spawn/fetch), `deploy-verify` (via `fetchImpl`
  injecté, enfin utilisé), `server.ts` (503 sans `IMPOSTER_URL`, `/healthz`), fork (perte spec/wsdl/apiKey),
  apiKey SOAP, 2 deploys concurrents, deploy d'un service `odata`. **Catalogue complet en pièce 02 §7b.**

### 6b. Frontend QUnit + OPA — du vernis au filet (pièce 04)
- **Prérequis** : décisions de câblage (3.1) + hooks de testabilité (`_resetForTest`/factory par page) +
  extraction de logique pure dans `webapp/ext/lib/` (`slugify`, `matchRule`, `monacoTheme`, `swaggerDoc`, `diagnose`).
- **QUnit P1** : le test fragment-level qui attrape `wireProtocol` (binding `wsdl`/`xml`), `ImportHandler`,
  `GuidedCreateHandler`, rendu/fallback de `CodeEditor`. Forcer le fallback `<textarea>` (CDN bloqué) comme
  chemin déterministe de test.
- **OPA5 large (J1→J10)** : import de spec, GuidedCreate, navigation renforcée (assertion de **contenu**, pas
  de présence), édition de Response (body/match/moveUp/duplicate/variant), generate+deploy (vérifier l'état
  **honnête**, non « faux live »), applySpec+ConfirmApply, **J7 SOAP/OData = non-régression `wireProtocol`
  en `todo`**, actions de masse (si recâblées), message log, états vides. Nouveaux page objects Endpoint/Response/ServicesList.
- **Infra** : épingler UI5 1.147.0 partout (supprime le skew karma vs flpSandbox) + mode CDN-bloqué en test
  + `karma-junit-reporter` + coverage à seuil bas.

### 6c. E2E — fermer le trou central (pièce 05)
- Outillage **wdi5** (réutiliser `cap-server.js` avec `IMPOSTER_EMBEDDED=true` + `mkdtemp` config-dir ;
  teardown JVM via `ctrl.stop()`). Garder l'OPA pour les parcours UI-only.
- 5 scénarios golden : **E2E-1 REST** (import petstore → édit body → deploy → `curl /m/petstore/pets` =
  body édité), **E2E-2 SOAP** (fault custom), **E2E-3 OData** (`$metadata` + entityset), **E2E-4 erreurs**
  (spec invalide = message propre, moteur down = `error` honnête), **E2E-5 versioning** (2 deploys → incrément).
- Corpus `test/sample` (métadonnées seules) en 3 étages : smoke (~10 fixtures committées) / nightly (~100
  seedées, stratifiées par taille) / sweep hebdo complet hors UI. Critères : jamais de 500, soit `ImportResult`
  cohérent soit 4xx propre, pas de crash moteur. Rapport agrégé par famille d'échec.

### 6d. CI cible (pièces 05 §6, 08 §8)
- Supprimer `release.yaml` (placeholders `<org/repo>`) et `cf.yaml` (déploie un `mta.yaml` sans DB) ; garder `test.yaml`.
- Pipeline étagé : **1.** lint+tsc+`npm test`+QUnit · **2.** OPA5 + `test:engine` · **3.** E2E smoke (wdi5) +
  `smoke.sh` post-deploy · **4.** nightly corpus.

---

## Vague 7 — Hygiène & réorganisation finale (P2/P3) — pièce 08

- Supprimer `deploy/controlplane-lite/` (obsolète, référencé nulle part) ; regrouper le buildpack legacy
  sous `deploy/legacy-buildpack/` avec date de péremption ; faire de `deploy/docker/` la voie canonique.
- Décider du trio `mta.yaml`/`xs-security.json`/`app/router/` (supprimer ou réparer avec module DB).
- Corriger le `Dockerfile` (copie sélective au lieu de tout `/app` ; `npm ci --omit=dev`).
- `doc/` : `legacy-handoff.md` → `doc/archive/` ; acter le sort des `PROPOSITIONS-*.md` supprimés (refs cassées).
- Supprimer `repro-engine.mts` (couvert par les tests) ; régénérer ou supprimer `test/http/AdminService.http`.
- Adopter réellement `#cds-models` dans les handlers (sinon c'est du lest que la CI régénère pour rien).
- **Arborescence cible complète et conventions en pièce 08 (b)/(c).**

---

## Récapitulatif par sévérité (constats Critique & Majeur, toutes pièces)

| Sév. | Constat | Pièce |
|---|---|---|
| Critique | Matching/priorité/template décoratifs (jamais déployés) | 01, 02, 07 |
| Critique | OData/EDMX = coquille (provider non câblé) | 01, 07 |
| Critique | SOAP : réponses éditées non déployées, mock non joignable via `/m` | 01 |
| Critique | XSS `ApiExplorer` (injection spec dans iframe srcdoc same-origin) | 03 |
| Critique | `wireProtocol` neutralisé en no-op silencieux | 03, 04 |
| Critique | Aucun E2E UI→CAP→moteur (promesse produit non testée) | 05 |
| Critique | Overview vitrine : pas de point d'entrée, pas de navigation, moteur invisible, URL du mock nulle part | 06 |
| Critique | Code de prod non committé ; ignores non committés ; secret expédié sur CF ; 1,1 Go dans l'image Docker | 08 |
| Majeur | god-file `admin-service.ts` (814 l.) ; fork perd spec/wsdl/apiKey ; ConfigVersions écriture seule | 01, 07 |
| Majeur | ~890 LOC d'extensions mortes ; CodeEditor réinvente le natif ; i18n FR/EN incohérente | 03, 06 |
| Majeur | Tests de code mort (supervisor, odata-mock) ; modules de prod non testés (engine-controller, server, deploy-verify) ; ~60 doublons ; `--test-force-exit` masque des fuites | 02 |
| Majeur | QUnit = mécanique ManagedObject ; OPA = smoke read-only ; 4 routes/7 jamais visitées ; skew UI5 | 04 |
| Majeur | `test:engine` et `smoke.sh` dans aucun pipeline ; harnais front mort `run-in-container.sh` | 05 |
| Majeur | Pas d'undeploy/stop/export ; suppression non cascadée ; sémantique generate/deploy floue ; slug non unique | 07 |
| Majeur | 5 chemins de déploiement (3 morts) ; CI fantôme ; mta/router boilerplate ; `db.sqlite-wal` non ignoré | 08 |
