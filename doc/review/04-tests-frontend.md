<!-- Dossier de review Imposter Lab — pièce 04. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 04 — Tests frontend QUnit + OPA (catalogue large)**
> Contre-expertise adversariale sur les assertions porteuses : **1 confirmé, 6 nuancés, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/tests-front.verdicts.md`.

---

# Audit — Tests frontend QUnit + OPA (`app/admin`)

> Périmètre : `app/admin/webapp/test/**`, `app/admin/karma.conf.js`, `app/admin/karma/cap-server.js`, `app/admin/test/qunit-runner.mjs`, `app/admin/test/run-in-container.sh`, `app/admin/package.json`, et lecture complète de `app/admin/webapp/ext/**` pour cartographier le testable. Audit en lecture seule ; toutes les références fichier:ligne ont été lues réellement.

---

## 1. Synthèse

L'existant est un **vernis de tests** : 22 tests QUnit (15 CodeEditor + 7 MicroCharts) qui testent surtout la mécanique `ManagedObject` d'UI5, et 8 `opaTest` qui forment un smoke de navigation **read-only** sans jamais exécuter une seule action. **Zéro test** sur les 5 handlers d'extension, sur `ApiSection.ts` (siège du bug ouvert `wireProtocol`), sur `ApiExplorer`, `EmptyState`, `RuleBuilder`. 4 routes sur 7 du manifest ne sont jamais visitées par OPA.

Constat structurel majeur découvert en cartographiant le testable : **une part significative du code `ext/` n'est câblée nulle part** (MassLifecycleHandler 184 l., RuleBuilder 387 l. + fragment, `diagnose()` 148 l., `reportImportResult`/`runWithFeedback`, 2 fragments orphelins). Le catalogue de tests proposé ci-dessous distingue donc « tester maintenant » de « câbler d'abord, tester ensuite » — le verdict garder/supprimer appartient à l'auditeur extensions, mais **proposer des tests sur du code mort serait de l'over-engineering** ; je les liste en P3 conditionnel.

L'infra (karma + cap-server + qunit-runner + container) est globalement saine et astucieuse (CAP réel en mémoire, proxy `/admin`), mais souffre d'un **skew de versions UI5** (frame de test non épinglée vs app épinglée 1.147.0) et d'une dépendance réseau dure à 4 CDN.

---

## 2. Critique de l'existant

### 2.1 QUnit — `CodeEditor.qunit.js` (15 tests)

**[Majeur] Le contrôle n'est jamais rendu : 80 % de la surface réelle non couverte.**
- Réf : `app/admin/webapp/test/unit/control/CodeEditor.qunit.js:5-115` — aucun `placeAt`, aucun rendu.
- Les modules « properties & value » (l.5-46) vérifient des défauts et des round-trips `get/set` : c'est la mécanique `ManagedObject` d'UI5 qui est testée, pas le code du projet. Seul le module `format()` (l.48-102) exerce de la logique réelle (`CodeEditor.ts:349-360`) — c'est la partie utile de ce fichier.
- Non couvert alors que c'est là que vivent les bugs : le renderer flex/status-bar (`CodeEditor.ts:130-172`), le montage Monaco vs fallback `<textarea>` (`CodeEditor.ts:206-214, 281-297`), `prepared()` qui pretty-print le JSON et **bascule la language en yaml si le parse échoue** (`CodeEditor.ts:222-229` — comportement surprenant : un JSON invalide devient « yaml »), `setValue` qui pousse impérativement dans l'éditeur monté (`CodeEditor.ts:324-336`), la détection de thème (`CodeEditor.ts:90-106`), les events `save` (Ctrl+S) et la status bar `Ln/Col/Modified` (`CodeEditor.ts:299-306`), `copyToClipboard`/`download` (`CodeEditor.ts:393-408`).
- Le test l.109-114 (« setValue ne fire pas change ») est le seul qui documente un contrat non trivial. Bien.
- **Reco** : garder le module `format()`, supprimer ou compacter les tests get/set en un seul test « defaults », et ajouter les tests de rendu/fallback du catalogue §3. Effort S (élagage) + M (ajouts).

**[Mineur] Astuce de test absente : le fallback `<textarea>` est le chemin déterministe.** Monaco vient d'un CDN (`CodeEditor.ts:58`) ; en environnement de test, forcer le fallback (CDN bloqué) rend les tests de saisie/`change` rapides et stables. Aucun test n'exploite ce design pourtant prévu pour ça. Reco : exposer un hook de test (param URL ou propriété statique) pour court-circuiter `loadMonaco()`. Effort S.

### 2.2 QUnit — `MicroCharts.qunit.js` (7 tests)

**[Majeur] Les 3 tests « renders without throwing » sont quasi vides.**
- Réf : `app/admin/webapp/test/unit/control/MicroCharts.qunit.js:9-16` — `rendered()` fait un `setTimeout(250)` puis vérifie `control.getDomRef()` non nul. Or le renderer émet **inconditionnellement** le `<div>` racine (`StatusMixMicroChart.ts:26-33`) : l'assertion passe même si le montage du HarveyBall (qui se fait en asynchrone dans `sap.ui.require`, `StatusMixMicroChart.ts:48-86`) explose. Le test « no division by zero » (l.43-45) ne vérifie aucune division.
- Le sleep dur de 250 ms × 3 tests est à la fois lent et racé (le chargement de `sap.suite.ui.microchart` peut dépasser 250 ms à froid).
- Non couvert : le fallback texte `"x/y live"` quand la lib microchart manque (`StatusMixMicroChart.ts:80-85`), le tooltip (l.46), la destruction pendant un require en vol (l.58-59), et le fait que `draft`/`error` ne servent **que** dans le tooltip — un test de contenu l'aurait documenté.
- **Reco** : remplacer `rendered()` par une attente sur le DOM interne (`.sapSuiteHBMC` ou le textContent du fallback), asserter le contenu, ajouter le cas destroy-pendant-require. Effort S.

### 2.3 OPA — `FirstJourney.js` + pages

**[Majeur] Le journey est un smoke read-only ; aucune action n'est jamais exécutée.**
- Réf : `app/admin/webapp/test/integration/FirstJourney.js:10-42`. Séquence : load LR → search → press row 0 → OP projet → press row 0 services → OP service → 3 assertions de présence → teardown. Aucun Edit, aucun Apply, aucun Import, aucun bound action pressé. Le label « 12 OPA pass » recouvre 8 `opaTest` dont un teardown.
- Les 3 assertions custom sont des `waitFor` de présence avec `Opa5.assert.ok(true, …)` dans `success` (`ServicesObjectPage.js:20-28, 30-39, 41-49`). Le pattern est légal en OPA (le waitFor EST la vérification) mais **ne vérifie ni contenu, ni état, ni binding** — p. ex. `iSeeTheOpenApiSourceSection` passe même si le CodeEditor est vide ou bindé sur la mauvaise propriété (c'est exactement le bug wireProtocol que cette assertion laisse passer).
- `iSeeTheServiceActions` matche un `sap.m.Button` par texte anglais en dur `'Generate config'` (`ServicesObjectPage.js:33`) : fragile (i18n, renommage de label dans `app/annotations.cds:121`).
- `iPressRow(0)` indexé (`FirstJourney.js:18, 24`) : dépend de l'ordre du seed CSV. L'API FE accepte un matcher par valeurs de colonnes — `iPressRow({ name: 'Pet Store Demo' })`.
- **Reco** : conserver ce journey comme smoke P1 mais le renforcer (rows par valeurs, assertion de contenu de l'éditeur) et ajouter les parcours du §4. Effort S (durcissement) puis M-L (catalogue).

**[Mineur] Boilerplate généré jamais étoffé.**
- `pages/List.js:4-7` : `CustomPageDefinitions` 100 % vide — page object purement généré.
- `iPressSectionIconTabFilterButton` est défini **deux fois à l'identique** (`pages/ObjectPage.js:6-11` et `pages/ServicesObjectPage.js:11-17`) et **jamais appelé** (grep dans `test/` : 2 définitions, 0 usage). Son matcher `new RegExp(\`.*--fe::FacetSection::${section}-anchor$\`)` est en plus fragile (interpolation non échappée).
- **Reco** : supprimer l'action dupliquée morte ou la factoriser dans un helper partagé quand un journey en aura besoin. Effort S.

**[Majeur] 4 routes sur 7 jamais couvertes.**
- `manifest.json:102-121` déclare `EndpointObjectPage`, `ResponseObjectPage`, `ServicesList`, `ServicesListDetail`. Aucun page object n'existe pour elles ; le journey s'arrête au Service. Or c'est sur Endpoint/Response que vivent les features clés (body editor, match editor, moveUp/moveDown, duplicate, addErrorVariant, toggleTemplate — `app/annotations.cds:250-259`) et `ServicesList` porte le `quickVariantSelection` Draft/Live/Error (`manifest.json:318-324`).
- **Reco** : page objects `EndpointObjectPage.js`, `ResponseObjectPage.js`, `ServicesList.js` + journeys §4. Effort M.

**[Majeur] JourneyRunner : correct, mais une seule page de test = un seul gros run.**
- `pages/JourneyRunner.js:9-17` utilise bien `sap/fe/test/JourneyRunner` + flpSandbox — c'est le pattern FE recommandé. Mais `opaTests.qunit.js:25` ne charge que `FirstJourney` ; tout nouveau journey allongera un run monolithique partageant l'état applicatif (les journeys FE ne re-bootstrappent pas l'app entre `opaTest`). 
- **Reco** : un fichier HTML de suite par journey (pattern cap-sflight), tous déclarés dans `testsuite.qunit.js`, chacun avec son `iTearDownMyApp`. Effort S.

### 2.4 Le testable qui n'existe pas encore (code non câblé) — limite dure du catalogue

Ces constats conditionnent directement ce qui peut être testé. Verdict garder/supprimer hors de mon périmètre, mais l'état de câblage est un fait vérifié :

1. **[Critique] `MassLifecycleHandler.ts` (184 l.) n'est référencé par aucun manifest ni fragment actif.** Les seules occurrences de `MassLifecycle` dans tout `webapp/` sont le fichier lui-même et `MassResult.fragment.xml:22` (lui-même référencé par personne). Le manifest configure pourtant `selectionMode: "Multi"` sur la table services (`manifest.json:203-206`) — la moitié « sélection » existe, la moitié « actions » n'a jamais été branchée. **Aucun test OPA d'actions de masse n'est possible avant ce câblage** (3 entrées `actions` à ajouter dans `controlConfiguration` de l'ObjectPage projet, comme `manifest.json:147-163` le fait pour la List Report).
2. **[Critique] `RuleBuilder.ts` (387 l.) + `RuleBuilder.fragment.xml` ne sont montés nulle part.** Le manifest branche `ResponseMatchEditor` (`manifest.json:290-292`), qui utilise un **CodeEditor** sur `{matchRule}` (`ResponseMatchEditor.fragment.xml:9-12`), pas le RuleBuilder. L'éditeur visuel de règles complet (rows, parseRows/rowsToJson) est du code jamais exécuté en prod. Un « parcours RuleBuilder » OPA (demandé dans le brief) est aujourd'hui **impossible**.
3. **[Majeur] `ImportDiagnoseHandler.diagnose()` n'est importé par aucun fichier** (grep : seule occurrence = sa propre définition, `ImportDiagnoseHandler.ts:143`) **et n'a aucun test**, malgré sa docstring « Safe to call from unit tests » (l.137-141). Il duplique en plus `srv/lib/detect.ts` (le détecteur durci par la session maniac) avec une logique **divergente et plus faible** : `detectKind` (l.31-36) teste `RE_OPENAPI` sur tout le contenu sans la précédence `looksJson` du back (`srv/lib/detect.ts:13-18`), ré-ouvrant côté front le bug de détection corrigé côté back. S'il est conservé (le dialogue d'import annonce « auto-detected », `ImportDialog.fragment.xml:21`), il doit être câblé + testé ; sinon supprimé.
4. **[Majeur] `MessageLogHandler` : 2 exports sur 3 morts.** Seul `onShowMessages` est câblé (`manifest.json:160`). `reportImportResult` (l.105) et `runWithFeedback` (l.172) n'ont aucun appelant ; `MessagePopoverGlobal.fragment.xml` n'est référencé nulle part ; `EmptyState.fragment.xml` non plus (le contrôle `EmptyState` est vivant via `ApiExplorer.ts:203-217`, le fragment est orphelin).
5. **[Majeur] Singletons de module partout** : `dialog` (`ImportHandler.ts:20`, `GuidedCreateHandler.ts:29`), `resultDialog` (`MassLifecycleHandler.ts:32`), `popover` (`MessageLogHandler.ts:23`), `confirmDialog`/`pending`/`wired`/`convertTimer` (`ApiSection.ts:63-64, 98-99`). Conséquences : (a) tests QUnit dépendants de l'ordre (impossible de ré-exécuter `onImportSpec` proprement sans hook de reset, les modules `sap.ui.define` étant cachés) ; (b) bug latent réel : le dialog est détruit avec la vue qui l'a chargé (`api.loadFragment`) mais la référence module survit → le second `onImportSpec` après re-navigation ouvre un dialog détruit. **Reco** : exporter un `_resetForTest()` ou refactorer en factory par page. C'est un prérequis de testabilité. Effort S par handler.

### 2.5 Infra — karma / cap-server / runner / container / CI

**Ce qui est sain (à garder tel quel)** :
- `karma/cap-server.js` : booter le **vrai CAP** in-memory + seed et proxyfier `/admin` (l.40-55) est le bon choix (pattern cap-sflight) — pas de mockserver à maintenir, données via `db/data/*.csv` (seed riche : 4 REST + 1 SOAP + 1 OData, vérifié dans `imposter.lab-Services.csv`). Le forçage `IMPOSTER_EMBEDDED=false` (l.22) qui évite le spawn JVM en test est exactement ce qu'il faut.
- `test/qunit-runner.mjs` : hook QUnit propre (`evaluateOnNewDocument`, l.33-51), exit code correct, messages d'échec détaillés. Bon outil.
- CI : `.github/workflows/test.yaml:51-63` exécute bien le job OPA séparé du job qualité. 

**Les problèmes** :

1. **[Majeur] Skew de versions UI5 dans un même run OPA + dépendance réseau dure.** `karma.conf.js:23` sert `/resources` depuis `https://ui5.sap.com` **sans version** (= latest du jour) pour la frame de test (`opaTests.qunit.html:8`), tandis que l'app sous test (iframe lancée par le runner) bootstrappe `https://sapui5.hana.ondemand.com/1.147.0/...` épinglé (`flpSandbox.html:58, 61`). Deux runtimes UI5 différents cohabitent, et la moitié non épinglée peut casser le run à chaque patch SAPUI5. En mode container, `ui5.yaml:17` proxyfie aussi sans version. S'ajoutent Monaco (`CodeEditor.ts:58`, jsdelivr), Swagger UI + js-yaml (`ApiExplorer.ts:22-24`, unpkg), et le sandbox ushell CDN : **5 origines réseau requises pour un run "local"**. Reco : épingler 1.147.0 partout (`karma.conf.js` `ui5.url`, `ui5.yaml`), et pour les tests bloquer les CDN tiers afin de forcer les fallbacks déterministes (cf. §2.1). Effort S.
2. **[Mineur] `test:opa` est mal nommé** : karma-ui5 sans `testpage` explicite découvre `webapp/test/testsuite.qunit.html`, qui inclut **unit + intégration** (`testsuite.qunit.js:8-9`). Le script joue donc toute la suite. C'est très bien (la suite est complète), mais le nom ment et le job CI s'appelle « OPA5 journey » alors qu'il rejoue aussi les units déjà jouées nulle part ailleurs… en fait **les tests QUnit unitaires ne tournent en CI QUE via ce job** « opa ». Renommer `test:front`, et le documenter. Effort S.
3. **[Mineur] Aucun reporter exploitable en CI** : pas de `karma-junit-reporter`, pas de coverage configurée (le `qunit-coverage` chargé dans `opaTests.qunit.js:24` est un shim sans `data-sap-ui-cover-only` ni reporter ; il ne produit rien d'agrégé). Reco : `karma-junit-reporter` + `karma-coverage` (ou middleware d'instrumentation ui5) avec seuils doux au début. Effort S.
4. **[Mineur] `run-in-container.sh`** : port 4044 en dur (l.11) — collision possible ; `kill "$SRV"` (l.25) sans `trap` ni kill du groupe de process (npx → cds → tsx : orphelins possibles si le script meurt entre-temps). Reco : `trap 'kill 0' EXIT` + port aléatoire ou variable. Effort S.
5. **[Mineur] `unitTests.qunit.js:6-9` liste les fichiers de test à la main** — tout nouveau `.qunit.js` doit être ajouté manuellement (risque silencieux de test jamais exécuté). Reco : soit générer la liste, soit imposer par convention une revue du fichier dans la définition de done ; à 20+ fichiers, envisager le `Test Starter` UI5 (`sap/ui/test/starter`) qui découvre par config. Effort S-M.
6. **[Mineur] `flpSandbox.html:28-35` charge le plugin RTA** (`RuntimeAuthoringPlugin`) dans le sandbox de test : poids et bruit inutiles pour OPA. Reco : variante `flpSandboxTest.html` sans plugin. Effort S.

---

## 3. Catalogue QUnit proposé

**Pattern d'isolation des handlers** (réutilisable partout) : les handlers sont des fonctions libres avec `this: ExtensionAPI`. Construire un stub :
```js
const fakeBoundCtx = { getObject: () => ({ imported: 3 }) };
const fakeAction = { setParameter: sinon.spy(), execute: sinon.stub().resolves(), getBoundContext: () => fakeBoundCtx };
const fakeModel = { bindContext: sinon.stub().returns(fakeAction), bindList: sinon.stub().returns(fakeListBinding) };
const fakeApi = { getModel: () => fakeModel, refresh: sinon.spy(), loadFragment: sinon.stub().resolves(realOrStubDialog) };
handler.call(fakeApi /*, fakeEvent*/);
```
Pour les dialogs, deux niveaux : (a) stub complet du Dialog (rapide), (b) `Fragment.load` réel du XML + `JSONModel` (vérifie aussi les bindings du fragment). Charger `sap/ui/qunit/sinon-qunit-bridge` dans `unitTests.qunit.js` (il n'y est pas aujourd'hui — seul `opaTests.qunit.js:12-14` le shim).

### P1 — attrape des bugs connus ou probables

**`ext/fragment/ApiSection.ts` — le module le plus risqué, 0 test.**
- **Le test qui aurait attrapé le bug wireProtocol** : charger `ApiSection.fragment.xml` via `Fragment.load` (ou reconstruire l'arbre VBox→[Text caché, Toolbar, Splitter[CodeEditor, ApiExplorer]]), poser un binding context stub `{ getModel: () => fakeModel, getObject: () => ({ wsdl: '<definitions…>' }) }` avec `protocol='soap'`, laisser le formatter s'exécuter **dans les conditions réelles du fragment** (`core:require`, `ApiSection.fragment.xml:9-12`), puis asserter : `editor.getBinding('value').getPath() === 'wsdl'` et `editor.getLanguage() === 'xml'`. Aujourd'hui ce test **échoue** : la garde `ApiSection.ts:128-129` (`typeof self.getBindingContext !== 'function'`) court-circuite le câblage quand `this` est le namespace de module — le commentaire du code l'admet lui-même (l.124-127). C'est le test de non-régression à écrire en premier, marqué `todo` tant que le fix n'est pas fait.
  - Variante directe : `wireProtocol.call(textControl, 'soap')` avec arbre réel → vérifie le chemin nominal ; `wireProtocol.call(moduleNamespace, 'soap')` → documente le no-op actuel.
- `wireProtocol` odata : binding `edmx`, `explorer.setSpec('')` appelé (l.150-153).
- `refreshSoapPreview` (l.102-115) : avec `sinon.useFakeTimers()`, vérifier le debounce 400 ms (2 appels rapprochés → 1 seul `execute`), le succès (`explorer.setSpec(openapi)`) et le fallback « Invalid WSDL » sur reject (l.113).
- Idempotence `wired` (l.98, 133) : 2e appel sur le même contrôle = no-op ; **edge case à documenter** : navigation service SOAP A → service SOAP B réutilise les contrôles FE → `wired.has` vrai → la préview initiale de B n'est jamais convertie (seul un `change` la déclenche).
- `onModeChange` (l.42-59) : arbre réel SegmentedButton+Splitter ; clés `source`/`swagger`/`both` → tailles `100/0`, `0/100`, `55/45` ; splitter introuvable → toast, pas de throw.
- `onApplySpec`/`onConfirmApplyOk`/`onConfirmApplyCancel` (l.158-204) : charge le vrai `ConfirmApply.fragment.xml`, vérifie le `count` injecté dans le modèle `impact`, Cancel → `pending` purgé (rejouer Ok ensuite = no-op), Ok avec `protocol='soap'` → `bindContext('AdminService.applyWsdl(...)')` + paramètre `wsdl`, sinon `applySpec`+`spec` ; reject de `execute` → toast « Apply failed ». **Test bonus** : presser réellement le bouton « Remplacer » du fragment vérifie que la résolution par nom global `imposter.lab.admin.ext.fragment.ApiSection.onConfirmApplyOk` (`ConfirmApply.fragment.xml:13`) fonctionne après transpilation — c'est un pattern fragile qui mérite un test de fumée.

**`ext/ImportHandler.ts` — 0 test.**
- `importOne` : paramètres `name`/`content` passés, valeur `imported` extraite, défaut 0 si réponse vide (l.31-38).
- `confirmPasted` : nom ou contenu vide → toast de validation, pas d'appel action (l.45-50) ; succès → toast + `close` + `api.refresh()` (l.52-55) ; échec → toast « Import failed », **dialog laissé ouvert** (l.56-58 — comportement à documenter).
- `importFiles` : avec de vrais `new File(['{…}'], 'a.json')` (FileReader fonctionne headless) — 2 ok + 1 illisible → toast « Imported 2 file(s), 1 failed », strip d'extension du nom (l.68).
- Cycle de vie singleton : 1er `onImportSpec` → `loadFragment` ; 2e → `resetAndOpen` sans rechargement, modèle remis à zéro (l.40-43, 81-84) ; **cas dialog détruit** (vue recréée) → aujourd'hui crash probable, test `todo`.

**`ext/GuidedCreateHandler.ts` — 0 test.**
- `slugify` (l.39-44) : accents/espaces/symboles → tirets, trim des tirets, chaîne vide, nom 100 % symboles → `''` (Create alors désactivé par le binding `GuidedCreateDialog.fragment.xml:32`).
- `checkSlugUniqueness` (l.52-74) : collision → `slugState='Error'` ; **anti-course** : si le slug a changé pendant l'attente, l'état n'est pas appliqué (l.67-69) — testable en résolvant la promesse après mutation du modèle ; erreur réseau → état inchangé.
- `confirmCreate` (l.147-170) : validations (nom vide, slugState Error) ; succès → `bindList('/Projects').create({name, slug})`. **Test à écrire qui documentera un bug UX** : `binding.create()` n'est pas attendu (`created()` ignoré, l.163) → le toast « created » part avant la confirmation serveur ; un stub dont `create` lève en asynchrone montre que l'échec est silencieux.
- Code mort à signaler au dev : l.115-116 (`nameInput` lu puis `void`), et les handlers fantômes du fragment (`.onNameLiveChange`, `.onConfirmCreate`, `.onCancelCreate`, `GuidedCreateDialog.fragment.xml:16, 33, 36`) jamais résolus puisque le fragment est chargé sans controller — le câblage réel passe par `attachPress` (l.132-139). Un test au niveau fragment qui presse « Create » lèverait l'ambiguïté des deux mécanismes.

**`ext/control/CodeEditor.ts` — compléter les 15 tests existants.**
- `prepared()` via rendu fallback : valeur JSON minifiée → affichée pretty ; valeur non-JSON avec `language='json'` → language affichée **yaml** (l.222-229 — à documenter, c'est contre-intuitif) ; `language='xml'` conservé.
- Rendu + fallback : forcer l'échec CDN (hook de test) → `<textarea>` présent, `readOnly` suit `editable`, saisie utilisateur → `change` fired + `value` à jour + status « Modified » (l.289-294).
- `setValue` après montage pousse dans le fallback (l.331-333) ; `setEditable` live (l.380-388) ; `format()` met aussi à jour le textarea (l.358).
- `resolveMonacoTheme` (l.90-94) : extraire en module pur et tester (horizon → vs, dark/hcb → vs-dark).
- `download()` : spy sur `URL.createObjectURL`/`revokeObjectURL` + clic (l.398-408).

### P2 — consolidation

**`ext/MassLifecycleHandler.ts` (testable en QUnit dès maintenant, même non câblé — mais voir §2.4.1 : décision garder/câbler d'abord).**
- `resolveSelectedContexts` (l.44-64) : api avec `getSelectedContexts` → priorité ; sinon remontée de la chaîne parent depuis l'event source (arbre stub de 3 niveaux) ; rien → `[]` et toast « No rows selected ».
- `runMassAction` (l.116-162) : 2 ok + 1 reject → `okCount=2, failCount=1`, items typés Success/Error, `api.refresh` appelé, toast récapitulatif ; mode `promote` → `generateConfig` **puis** `deploy` sur le même contexte (ordre vérifiable via sinon `callOrder`) ; échec de generate en promote → deploy non appelé.
- Dialog résultat : 1er appel → `loadFragment` MassResult ; 2e → réutilisation + `setData` (l.95-110).

**`ext/MessageLogHandler.ts`.**
- `getOrCreatePopover` singleton + modèle `message>` branché (l.31-46).
- `reportImportResult` (l.105-157) : 0 skipped → 1 Success ; skipped avec reasons → 1 Warning/raison ; skipped sans reasons → 1 Warning générique ; messages `persistent`. (Si l'export reste mort, supprimer plutôt que tester.)
- `runWithFeedback` (l.172-187) : bouton disabled+busy pendant `work()`, ré-activé dans le `finally` même sur reject, toast du message résolu/erreur. Pur, 10 lignes de test.
- `onShowMessages` : le cast `domRef as unknown as Control` passé à `popover.toggle` (l.72-73) est suspect — un test de fumée avec une vraie vue dira s'il jette.

**`ext/ImportDiagnoseHandler.ts` (si conservé/câblé, sinon supprimer).** Fonction pure idéale : table-driven tests JSON OpenAPI / YAML OpenAPI / WSDL préfixé `wsdl:` / WSDL sans préfixe / EDMX / inconnu ; comptages (paths×methods JSON, fallback regex YAML — attention il sur-compte tout `get:` indenté hors `paths`, cas à documenter l.62-66) ; extraction de noms (title JSON/YAML, `definitions name=`, dernier segment du `Schema Namespace`) ; **tests de parité avec `srv/lib/detect.ts`** sur les cas adverses de la session maniac (spec JSON contenant `<Schema>` dans une string → le front répond aujourd'hui `edmx`… non : `RE_OPENAPI` passe d'abord ; mais un WSDL dont la doc contient `swagger:` → front répond `openapi`, back répond `wsdl`). Ces tests matérialiseront la divergence.

**`ext/fragment/ResponseBodyEditor.ts`.** `findEditor` (l.20-27) : arbre Toolbar/VBox réel → trouve le CodeEditor ; arbre inattendu → `undefined` sans throw ; `onFormat` délègue à `format()` (spy).

**`ext/control/ApiExplorer.ts`.**
- `buildDocument` (l.88-132) : extraire/exporter pour test pur — la spec est injectée via `JSON.stringify(spec)` : tester l'échappement (spec contenant `</script>`, quotes, backslash — **candidat injection HTML si l'échappement JSON ne suffit pas pour `</script>`** : `JSON.stringify` n'échappe pas `</script>` ; un test le prouvera et motivera un `.replace(/</g,'\\u003c')`).
- Rendu : spec vide → EmptyState monté (l.200-218) ; spec non vide → overlay + iframe `srcdoc`, overlay retiré sur `load` (l.250-253) ; re-render → ancien EmptyState détruit (l.194-196) ; `exit` pendant `sap.ui.require` en vol.

**`ext/control/EmptyState.ts`.** `actionText` vide → pas de bouton ; non vide → bouton, press → event `action` (l.77-87) ; re-render détruit l'ancienne IllustratedMessage (l.54-57) ; destroy pendant require en vol (l.66-69).

### P3 — conditionnel au câblage (sinon ne PAS écrire ces tests)

**`ext/control/RuleBuilder.ts`** — uniquement si l'auditeur extensions décide de le brancher à la place du CodeEditor de `ResponseMatchEditor` : `parseRows`/`rowsToJson` (l.157-205) sont purs et riches (extraire en module) : round-trip, JSON invalide → `[]`, **perte silencieuse de données** à documenter : deux rows `queryParam` de même clé s'écrasent (l.192-195), `path` multiple → dernier gagne, et un matchRule avec des clés inconnues est silencieusement jeté au round-trip. Puis tests UI : add/remove row, `change` à chaque édition, fallback textarea.

**Extraction de logique pure (recommandation transverse, effort M)** : créer `webapp/ext/lib/` avec `slugify.ts`, `matchRule.ts` (parseRows/rowsToJson), `monacoTheme.ts`, `swaggerDoc.ts` (buildDocument), `diagnose.ts` — importés par les contrôles/handlers et testés sans bootstrap UI5 lourd. C'est le levier n°1 du ratio valeur/coût des tests unitaires de ce front.

---

## 4. Catalogue OPA5 proposé (par parcours)

Cadre commun : conserver `sap/fe/test/JourneyRunner` + page objects FE (`ListReport`/`ObjectPage`) ; données = seed CSV via cap-server (déterministe : projets `pet-store-demo`, `order-management`, `partner-gateway`… ; 4 rest + 1 soap + 1 odata) ; un HTML de suite par journey ; toujours `Given.iStartMyApp()` / `Given.iTearDownMyApp()`. Pièges FE V4 systématiques : ne jamais matcher par texte de bouton si un ID FE stable existe (`fe::DataFieldForAction::AdminService.generateConfig`…), préférer les APIs `onTable().iCheckRows({...valeurs…})`, et attendre les `$batch` (autoWait d'OPA suffit, sauf debounce custom → `Opa5.waitFor` avec check).

**J1 — Import d'une spec (P1).**
- Pages : `List` + extension du page object avec actions custom `iOpenImportDialog`, `iPasteSpec(name, content)`, `iPressImport`.
- Cas : (a) ouvrir le dialog (press action toolbar `ImportSpec`, `manifest.json:148-153`), Import avec champs vides → toast de validation, dialog ouvert ; (b) coller un petstore minimal (inline dans le journey) → toast « Imported — N operation(s) », dialog fermé, **nouvelle ligne dans la table** (`iCheckRows({ name: 'Pet Store' })`) ; (c) contenu invalide → toast « Import failed: … » (le back rejette), liste inchangée.
- Pièges : `FileUploader` n'est pas pilotable proprement en headless → le chemin upload-multiple reste en QUnit (§3) ; le chemin collé couvre le gros du flux. Le « diagnose » n'a pas d'UI aujourd'hui (cf. §2.4.3) — pas de test tant que rien n'est câblé.

**J2 — GuidedCreate complet (P1).**
- Pages : `List` + actions `iOpenGuidedCreate`, `iEnterProjectName` (EnterText avec `liveChange`), assertions `iSeeSlugPreview(slug, state)`, `iSeeCreateEnabled(bool)`.
- Cas : saisie « My Cool API! » → slug `my-cool-api`, state None, Create actif ; saisie « Pet Store Demo » (collision seed `pet-store-demo`) → state Error + Create désactivé (binding `GuidedCreateDialog.fragment.xml:32`) ; nom unique → Create → toast + ligne en liste ; Cancel → rien créé.
- Pièges : l'unicité est asynchrone (requête `/Projects?$filter=slug eq …`) → assertion avec autoWait, et tolérer l'état transitoire None→Error.

**J3 — Navigation List → Object Page Services renforcée (P1, durcissement du FirstJourney).**
- Remplacer `iPressRow(0)` par `iPressRow({ name: 'Pet Store Demo' })` ; vérifier sur l'OP Service le **contenu** : `iSeeTheOpenApiSourceSection` doit asserter `editor.getValue().length > 0` et `getBinding('value').getPath() === 'spec'` (c'est l'assertion qui détecte les régressions de binding) ; vérifier la table endpoints (`iCheckRows` sur un path du seed).

**J4 — Édition d'une Response (P1).**
- Nouvelles pages : `EndpointObjectPage.js` (entitySet Endpoints), `ResponseObjectPage.js` (entitySet Responses).
- Parcours : Projet → Service → endpoint (press row par `path`) → response (press row par `statusCode`) ; sur l'OP Response : (a) présence du CodeEditor body (`ResponseBodyEditor.fragment.xml`) et du CodeEditor matchRule (`ResponseMatchEditor.fragment.xml:9`) bindés ; (b) actions bound : `Duplicate` → nouvelle ligne dans la table responses de l'endpoint ; `Add error variant` (avec paramètre statusCode → Action Parameter Dialog FE : tester la saisie du paramètre) ; `Toggle template` → champ template inversé ; (c) **moveUp/moveDown** depuis la table responses de l'EndpointOP : sélectionner la ligne 2, Move up, vérifier l'ordre par valeurs de cellules (pas par index).
- Pièges : pas de draft (service non-draft, choix documenté) → l'édition du body passe par les bound actions / PATCH direct ; Monaco CDN → asserter via l'API du contrôle dans `success` plutôt que par frappe clavier dans l'iframe Monaco ; si CDN bloqué en CI, le fallback textarea permet `EnterText` natif — en faire le mode CI nominal.

**J5 — generateConfig + deploy (P1).**
- Page : `ServicesObjectPage` enrichie (`iPressGenerateConfig`, `iPressDeploy`, `iSeeStatus(status)`, `iSeeConfigVersionsCount(n)`).
- Cas : Generate config sur `Pet Store API` → toast/refresh → table ConfigVersions +1 ; Deploy avec `IMPOSTER_EMBEDDED=false` → **vérifier l'état honnête** (le fix `deploy-verify` : le statut ne doit PAS passer « live » si le data-plane ne répond pas) → asserter le statut d'erreur/draft et le message. C'est le test front du bug « faux live » déjà corrigé côté back : il verrouille la non-régression bout-en-bout.
- Pièges : l'action peut être longue → augmenter `OpaBuilder` timeout localement, pas globalement.

**J6 — ApplySpec + ConfirmApply (P2).**
- Sur l'OP Service : modifier la source (via API du contrôle ou fallback), `Apply changes` → dialog `ConfirmApply` avec le **compte d'endpoints du seed** dans le MessageStrip (`ConfirmApply.fragment.xml:5`) ; `Annuler` → endpoints inchangés ; re-Apply → `Remplacer` → toast « OpenAPI applied… » + table endpoints re-dérivée (compte modifié).
- Piège : textes du dialog en **français** alors que le reste de l'app est en anglais — matcher par structure (Dialog state Warning + boutons begin/end), pas par texte, et signaler l'incohérence i18n.

**J7 — Service SOAP / OData (P2, test de non-régression du bug wireProtocol).**
- Seed : `partner-gateway` contient 1 service soap, et il existe 1 service odata. Parcours : OP du service SOAP → asserter `editor.getLanguage()==='xml'` et binding `wsdl` ; éditer → la préview Swagger se met à jour (action `convertWsdlToOpenApi` visible dans le réseau/binding). **Échouera tant que le bug n'est pas corrigé** → à committer en `opaTest.todo`/skip documenté, c'est le garde-fou demandé.

**J8 — Actions de masse (P2 — BLOQUÉ par le câblage, §2.4.1).**
- Pré-requis dev : déclarer `onMassGenerate/onMassDeploy/onMassPromote` dans `controlConfiguration` de la table services de l'OP projet.
- Ensuite : OP projet → sélection multi (2 services) → Mass generate → dialog `MassResult` `2 ok, 0 failed` + liste détaillée ; mélange succès/échec (1 service sans spec → erreur back) → `1 ok, 1 failed`, item Error avec message ; aucune sélection → toast « No rows selected » ; Close ferme le dialog ; second run réutilise le dialog avec données rafraîchies.

**J9 — Message log (P3).** Action `Messages` (`manifest.json:159-163`) → popover s'ouvre (même vide) ; après un import avec skipped (si `reportImportResult` est un jour câblé) → items Success+Warning.

**J10 — États vides + ServicesList (P3).** (a) List Report : filtre sans résultat → noData FE (et si `EmptyState` est branché en noData un jour, l'asserter) ; (b) OP d'un service sans spec (`Inventory API`, source scratch) → `ApiExplorer` affiche l'IllustratedMessage « No API document available » (`ApiExplorer.ts:209-213`) ; (c) route `/Services` : 3 onglets quickVariant Draft/Live/Error avec compteurs (`manifest.json:318-324`), navigation onglet → filtrage correct, press row → `ServicesObjectPage` (route `ServicesListDetail`).

**J11 — RuleBuilder (P3 — IMPOSSIBLE aujourd'hui, §2.4.2).** À n'écrire que si le fragment est branché : add matcher, édition kind/key/value, suppression, et round-trip visible dans `{matchRule}`.

---

## 5. Structure cible & CI

```
app/admin/webapp/test/
  testsuite.qunit.html / .js          # référence TOUTES les pages ci-dessous
  unit/
    unitTests.qunit.html / .js        # + sinon-qunit-bridge
    control/  CodeEditor.qunit.js, MicroCharts.qunit.js, ApiExplorer.qunit.js,
              EmptyState.qunit.js, (RuleBuilder.qunit.js si câblé)
    ext/      ImportHandler.qunit.js, GuidedCreateHandler.qunit.js,
              MassLifecycleHandler.qunit.js, MessageLogHandler.qunit.js,
              ApiSection.qunit.js, ResponseBodyEditor.qunit.js
    lib/      diagnose.qunit.js, slugify.qunit.js, matchRule.qunit.js, swaggerDoc.qunit.js
  integration/
    opaTests.qunit.html               # smoke (FirstJourney durci)
    Import.opa.qunit.html / Journey   # 1 HTML par journey (J1…J10)
    journeys/ …
    pages/    List.js, ObjectPage.js, ServicesObjectPage.js,
              EndpointObjectPage.js, ResponseObjectPage.js, ServicesList.js,
              dialogs/ (ImportDialog.js, GuidedCreateDialog.js, ConfirmApply.js, MassResult.js)
```

CI (`.github/workflows/test.yaml`) :
1. Renommer le script `test:opa` → `test:front` ; le job existant joue déjà toute la testsuite via karma — le garder, mais ajouter `karma-junit-reporter` (artefact) et coverage avec seuil initial bas (p. ex. 40 % sur `ext/`).
2. Épingler UI5 : `karma.conf.js` `ui5.url: 'https://ui5.sap.com/1.147.0'` et `ui5.yaml:17` versionné — supprime le skew §2.5.1.
3. Mode « CDN tiers bloqués » pour les runs front (Monaco/Swagger → fallbacks déterministes) : un flag d'env lu par les contrôles ou un middleware karma qui répond 404 sur jsdelivr/unpkg.
4. Garder le job container (`run-in-container.sh`) comme chemin local/BAS, avec `trap` et port variable.
5. Budget : la suite OPA complète (J1-J10) restera < 5 min avec cap-server in-memory ; si elle dérive, paralléliser par fichier HTML (karma joue chaque page séquentiellement, mais on peut matrixer par journey en CI).

---

## 6. Récapitulatif des constats

| # | Sév. | Constat | Réf. | Reco | Effort |
|---|------|---------|------|------|--------|
| 1 | Critique | `MassLifecycleHandler` (184 l.) + `MassResult.fragment.xml` câblés nulle part ; mass actions intestables | manifest.json:140-208 (aucune entrée) ; MassLifecycleHandler.ts:1-184 | Câbler dans `controlConfiguration` de l'OP projet OU supprimer ; puis QUnit P2 + OPA J8 | S (câblage) / M (tests) |
| 2 | Critique | `RuleBuilder.ts` (387 l.) + fragment jamais montés ; `ResponseMatchEditor` utilise CodeEditor | manifest.json:290-292 ; ResponseMatchEditor.fragment.xml:9 ; RuleBuilder.fragment.xml (0 référence) | Décision brancher/supprimer avant tout test ; si branché : extraire parseRows/rowsToJson + tests | S/M |
| 3 | Critique | `wireProtocol` neutralisé par sa garde en mode `core:require` ; 0 test ; bug SOAP/OData connu non gardé | ApiSection.ts:123-133 ; ApiSection.fragment.xml:9-12 | QUnit fragment-level P1 (binding `wsdl`/`xml`) en `todo` + OPA J7 | M |
| 4 | Majeur | QUnit existant : CodeEditor jamais rendu, MicroCharts assertions vides (sleep 250 ms + getDomRef toujours vrai) | CodeEditor.qunit.js:5-115 ; MicroCharts.qunit.js:9-16 ; StatusMixMicroChart.ts:26-33 | Élaguer get/set, tester rendu/fallback/contenu | M |
| 5 | Majeur | OPA = smoke read-only ; assert.ok(true) ; matchers par texte ; iPressRow(0) ; 4 routes/7 jamais visitées | FirstJourney.js:10-42 ; ServicesObjectPage.js:24,33,45 ; manifest.json:102-121 | Durcir le smoke + catalogue J1-J10, nouveaux page objects | L |
| 6 | Majeur | `diagnose()` jamais importé, jamais testé, duplique et affaiblit `srv/lib/detect.ts` durci | ImportDiagnoseHandler.ts:143 (seule occurrence) ; srv/lib/detect.ts:9-38 | Câbler+tester (parité avec back) ou supprimer | S |
| 7 | Majeur | Exports morts : `reportImportResult`, `runWithFeedback` ; fragments orphelins `MessagePopoverGlobal`, `EmptyState.fragment.xml` | MessageLogHandler.ts:105,172 ; 0 référence externe | Supprimer ou câbler ; ne pas tester du mort | S |
| 8 | Majeur | Skew UI5 : karma non épinglé vs flpSandbox 1.147.0 ; 5 origines CDN requises | karma.conf.js:23 ; flpSandbox.html:58,61 ; ui5.yaml:17 ; CodeEditor.ts:58 ; ApiExplorer.ts:22-24 | Épingler partout + mode CDN-bloqué en test | S |
| 9 | Majeur | Singletons de module → tests order-dependent + dialog détruit/référence conservée | ImportHandler.ts:20 ; GuidedCreateHandler.ts:29 ; ApiSection.ts:63-64,98 | Hook `_resetForTest` ou factory par page | S/handler |
| 10 | Mineur | `test:opa` joue toute la testsuite ; units jouées en CI uniquement via ce job ; pas de JUnit/coverage | package.json(app):31 ; test.yaml:62-63 ; opaTests.qunit.js:24 | Renommer, reporter JUnit + coverage | S |
| 11 | Mineur | Boilerplate OPA : List.js vide ; `iPressSectionIconTabFilterButton` dupliqué, jamais appelé, RegExp non échappée | List.js:4-7 ; ObjectPage.js:6-11 ; ServicesObjectPage.js:11-17 | Supprimer/factoriser | S |
| 12 | Mineur | `unitTests.qunit.js` liste manuelle des fichiers de test ; oubli silencieux possible | unitTests.qunit.js:6-9 | Convention de revue ou Test Starter UI5 | S |
| 13 | Mineur | `run-in-container.sh` : port 4044 dur, pas de trap, orphelins possibles | run-in-container.sh:11,25 | `trap 'kill 0' EXIT` + port variable | S |
| 14 | Mineur | GuidedCreateDialog référence des handlers controller inexistants (double mécanique avec attachPress) ; `binding.create()` non attendu (toast optimiste) | GuidedCreateDialog.fragment.xml:16,33,36 ; GuidedCreateHandler.ts:115-116,163 | Nettoyer le fragment ; gérer `created()` ; tests P1 §3 | S |
| 15 | Mineur | `buildDocument` injecte la spec via `JSON.stringify` sans neutraliser `</script>` → test d'échappement à écrire | ApiExplorer.ts:103 | Test pur + `<` escaping | S |

**Ordre d'attaque recommandé** : (1) décisions de câblage #1/#2/#6/#7 (déblocage du périmètre) ; (2) hooks de testabilité #9 + extraction lib pure ; (3) QUnit P1 (ApiSection, Import, GuidedCreate, CodeEditor rendu) ; (4) OPA J1-J5 + durcissement smoke ; (5) infra #8/#10 ; (6) P2/P3.