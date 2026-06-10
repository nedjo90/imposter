<!-- Dossier de review Imposter Lab — TODO opérationnelle (cases à cocher). Dérivée de 09-plan-action.md. -->

# TODO — Review & refinement Imposter Lab

Checklist actionnable dérivée du [plan d'action](09-plan-action.md). Cocher au fil de l'eau.
Légende : **[S]** < 0,5 j · **[M]** ~1-2 j · **[L]** > 2 j · 🔴 Critique · 🟠 Majeur · ⚪ Mineur.

---

## Vague 0 — Sécuriser l'existant (avant de toucher au code)

- [x] 🔴 [S] Committer `.gitignore` **en premier** (avec `*.sqlite*`, `test/sample/`, `.imposter-runtime/`)
- [x] 🔴 [S] Compléter `.cfignore` (`deploy/.imposter_api_key`, `*.sqlite*`, `.imposter-config`, `doc`, `.github`) + `.dockerignore` (`test/sample`, `deploy/`, `doc/`)
- [x] 🔴 [S] Committer le code de prod non suivi : `engine-controller.ts`, `deploy-verify.ts` + suites garde-fous
- [x] 🟠 [S] Sortir `test/sample/` du dépôt versionné, documenter le chemin dans `doc/state.md` (→ `../test-sample-corpus/`)
- [x] 🟠 [M] Découper les 62 changements selon le plan de commit en 7 étapes (pièce 08 §11)

## Vague 1 — Vérité & sécurité

- [x] 🔴 [S] Test « endpoint à 2 réponses + variante d'erreur → config à 2 candidates ; moveUp change la réponse servie » (échouera = documente le no-op) → `test/matching-priority.todo.test.ts` (2 todo, no-op confirmé)
- [x] 🔴 [S] Corriger l'XSS `ApiExplorer` : échapper `</script>` + `iframe sandbox="allow-scripts"`
- [x] 🟠 [M] Vendoriser ou retirer les CDN tiers runtime (Monaco, Swagger UI, js-yaml) → Swagger UI + js-yaml vendorisés ; Monaco laissé avec TODO(3.2)
- [x] 🟠 [S] Helper `cds-boot.ts` (mkdtemp + `IMPOSTER_CONFIG_DIR`) → stoppe la pollution du repo par les tests (6 fichiers polluaient `.imposter-config/`)
- [x] 🟠 [S] Chemins runtime des tests moteur → `.imposter-runtime/` ; `test:engine` échoue (ne skip pas) si jar absent
- [x] 🟠 [S] Brancher `test:engine` + `smoke.sh` dans la CI ; enchaîner `smoke.sh` à la fin de `deploy.sh`
- [x] 🟠 [S] Corriger le headline « 376 tests » + réaligner les « livré » sur-optimistes (U41/U42/U44/U54/U55) → 690
- [x] 🟠 [S] Supprimer/réparer les 3 tautologies + le faux invariant + les triples-échappatoires
- [x] 🟠 [M] Garde-fou de concurrence sur `deploy` (rejeter si déjà `deploying`) + test 2 deploys simultanés

## Vague 2 — Trancher les features décoratives (décision produit AVANT code)

> **Décision (2026-06-10) : IMPLÉMENTER les 5** (pas de retrait). Décorations promues en vraies features.

- [x] 🔴 **matching/priorité/template** → IMPLÉMENTÉ (1 resource/réponse, matchers depuis matchRule, orderBy priority, template:true ; todo→réel)
- [x] 🔴 **OData/EDMX** → IMPLÉMENTÉ (`odata-mock` monté au boot sous `/od/<slug>`, $metadata + entity sets, verify honnête)
- [x] 🟠 **SOAP réponses éditées** → IMPLÉMENTÉ (réponses éditées + apiKey + service joignable sous `/m/<slug>`)
- [x] 🟠 **ConfigVersions** → IMPLÉMENTÉ (download + restore[+nouvelle révision] + diff ; UI header actions)
- [x] 🟠 **`ImposterSupervisor` vs `EngineController`** → supervision (back-off + restart-on-crash) branchée dans EngineController ; supervisor mort supprimé

## Vague 3 — Ménage du frontend

- [x] 🟠 [S] Purger ~890 LOC mortes : MassLifecycle+MassResult, RuleBuilder+fragment, ImportDiagnose, MessageLog orphelins, StatusMix+colonne (**−1136 LOC** ; EmptyState **gardé** car utilisé par ApiExplorer ; ResponseMatchEditor **gardé** car matching réel depuis 2.1)
- [x] 🟠 [M] Remplacer `CodeEditor` (423 l.) par `sap.ui.codeeditor.CodeEditor` natif (4 usages) → Monaco CDN supprimé (−527 LOC) ; `language`→`type` ; harnais unit restauré (ApiExplorer/EmptyState)
- [x] ⚪ [S] Remplacer `ProtocolMixMicroChart` par colonne texte annotée / micro-chart natif → colonne texte « 3 REST · 1 SOAP · 1 OData »
- [x] 🔴 [M] Refondre le câblage `wireProtocol` (controller-extension ou fragments conditionnels) ; `ConfirmApply`→`MessageBox.confirm` → virtuals `editorSource`/`editorLanguage` + bind direct ; hack supprimé ; 4 erreurs tsc ApiSection éliminées ; OPA 30 verts
- [ ] 🟠 [M] Simplifier `GuidedCreate` : slug/unicité côté CAP, `await ctx.created()`, retirer les handlers fantômes
- [x] 🟠 [S] Décider `ServicesList` (2e List Report inatteignable) : point d'entrée ou suppression
- [x] ⚪ [S] `InlineCreationRows` sur service non-draft → `Inline`/`NewPage`
- [ ] 🟠 [M] Passe i18n : une langue, externaliser tous les libellés (annotations/fragments/messages serveur)
- [x] ⚪ [S] `action.execute()` déprécié → `invoke()` (2 restantes après 3.4/3.1)

## Vague 4 — Reconstruire l'Overview en point d'entrée

- [ ] 🔴 [S] Champ virtuel `mockUrl` (`/m/<slug>`) + header Service OP (`DataFieldWithUrl` + copier) ; corriger l'ambiguïté `basePath`
- [ ] 🟠 [S] Persister `lastError` dans `verifyAndMark` + MessageStrip Service OP + colonne card erreurs
- [ ] 🔴 [S] Redirection `/` → `/overview-ui/` + liens croisés overview↔admin + script `watch-overview`
- [ ] 🟠 [M] Fonction/entité `EngineStatus` + card « État moteur »
- [ ] 🟠 [M] Vue CDS `ServiceStats` + card « Parc de mocks » (donuts statut/protocole)
- [ ] 🟠 [M] Cards actionnables (navigation URL) + card « Catalogue d'endpoints » + card « Quick actions »
- [ ] ⚪ [S] Corriger réglages OVP (listFlavor, globalFilter, nom de service dans versions, statut `deploying`) + smoke OPA overview

## Vague 5 — Compléter le cycle de vie produit

- [ ] 🟠 [M] Action `undeploy()`/`stop()` (retire config + reload)
- [ ] 🟠 [M] Handler `before('DELETE', Services)` → `removeServiceConfig` + reload (suppression cascadée)
- [ ] 🟠 [M] Export : `exportProject()`/`exportConfig()` bundle téléchargeable
- [ ] 🟠 [M] `validateConfig()` (dry-run avant deploy)
- [ ] 🟠 [M] Clarifier `generateConfig` vs `deploy` : badge « non déployé » ou fusion
- [ ] 🟠 [M] Slug de service unique **persisté** (colonne dédiée)
- [ ] ⚪ [S] Rendre `importOpenApi/Edmx/Wsdl` internes ; envisager `applySource` unique
- [ ] ⚪ [L] (si produit) try-it intégré, log d'accès SSE, `@restrict` par action

## Vague 6 — Bâtir les tests

### Backend
- [ ] 🟠 [M] Adopter la convention de nommage cible (`unit/` `service/` `property/` `security/` `engine/*.live` `fixtures/` `helpers/`)
- [ ] 🟠 [M] Fusionner ~60 doublons (supervisor, proxy, config-writer×3, detect×3, error-templates, soap…)
- [ ] 🟠 [M] Combler les trous : `engine-controller`, `deploy-verify` (fetchImpl), `server.ts`, fork, apiKey SOAP, 2 deploys concurrents, deploy `odata` (catalogue pièce 02 §7b)

### Frontend QUnit + OPA
- [ ] 🟠 [S] Hooks de testabilité (`_resetForTest`/factory par page) + extraire la logique pure dans `webapp/ext/lib/`
- [ ] 🔴 [M] QUnit P1 : test fragment-level `wireProtocol` (`todo`), `ImportHandler`, `GuidedCreate`, rendu/fallback `CodeEditor`
- [ ] 🟠 [L] OPA5 J1→J10 (import, GuidedCreate, navigation+contenu, édition Response, generate+deploy honnête, applySpec, **J7 SOAP/OData non-régression**, mass, message log, états vides) + nouveaux page objects
- [ ] 🟠 [S] Infra : épingler UI5 1.147.0 partout + mode CDN-bloqué en test + JUnit/coverage

### E2E
- [ ] 🔴 [M] Mettre en place **wdi5** (réutiliser `cap-server.js` avec `IMPOSTER_EMBEDDED=true`, teardown JVM)
- [ ] 🔴 [L] 5 scénarios golden : E2E-1 REST · E2E-2 SOAP · E2E-3 OData · E2E-4 erreurs · E2E-5 versioning
- [ ] 🟠 [L] Corpus `test/sample` en 3 étages (smoke / nightly seedé / sweep hebdo) + critères automatisables + rapport par famille d'échec

### CI
- [ ] 🟠 [S] Supprimer `release.yaml` + `cf.yaml` ; garder `test.yaml`
- [ ] 🟠 [M] Pipeline étagé : lint+unit → OPA+engine → E2E smoke+`smoke.sh` → nightly corpus

## Vague 7 — Hygiène & réorganisation finale

- [ ] 🟠 [S] Supprimer `deploy/controlplane-lite/` ; regrouper le buildpack legacy sous `deploy/legacy-buildpack/` ; `deploy/docker/` = voie canonique
- [ ] 🟠 [S] Décider le trio `mta.yaml`/`xs-security.json`/`app/router/` (supprimer ou réparer avec module DB)
- [ ] 🟠 [M] Corriger le `Dockerfile` (copie sélective + `npm ci --omit=dev`)
- [ ] ⚪ [S] `doc/legacy-handoff.md` → `doc/archive/` ; acter le sort des `PROPOSITIONS-*.md` (refs cassées)
- [ ] ⚪ [S] Supprimer `repro-engine.mts` ; régénérer ou supprimer `test/http/AdminService.http`
- [ ] ⚪ [M] Adopter réellement `#cds-models` dans les handlers `admin-service.ts`
- [ ] ⚪ [S] Appliquer l'arborescence cible + conventions (pièce 08 b/c)
