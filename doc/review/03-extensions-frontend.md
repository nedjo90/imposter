<!-- Dossier de review Imposter Lab — pièce 03. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 03 — Extensions Fiori Elements (garder / remplacer / supprimer)**
> Contre-expertise adversariale sur les assertions porteuses : **3 confirmés, 4 nuancés, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/front-extensions.verdicts.md`.

---

# Audit — Extensions Fiori Elements (app/admin)

**Périmètre lu intégralement** : `manifest.json`, `Component.ts`, les 5 handlers `ext/*.ts`, les 6 contrôles `ext/control/*.ts`, les 12 fragments XML + 3 modules TS de fragments, `app/annotations.cds`, `app/admin/annotations.cds`, `app/services.cds`, `i18n/i18n.properties`, plus recoupements avec `srv/lib/detect.ts`, `srv/admin-service.cds`, `srv/admin-service.ts` et les diffs non committés (`git diff`).

**Synthèse** : sur ~2 714 LOC d'extensions, **~890 LOC (≈33 %) sont du code mort ou orphelin** (jamais référencé par le manifest, les annotations ou un autre module). Le procès en sur-production d'extensions custom est largement fondé : 2 contrôles entiers, 1 handler entier, 3 fragments et les 2/3 d'un autre handler ne sont câblés nulle part. S'y ajoutent une faille XSS dans `ApiExplorer`, un bug d'architecture qui rend le re-câblage SOAP/OData inopérant, et une i18n réduite à 2 clés.

---

## 1. Constats par artefact (verdicts)

### 1.1 `ext/MassLifecycleHandler.ts` (184 LOC) + `ext/fragment/MassResult.fragment.xml` (25 LOC) — **SUPPRIMER** — [Majeur]

- **Preuve de mort** : `onMassGenerate` / `onMassDeploy` / `onMassPromote` ne sont référencés dans **aucun** fichier (grep exhaustif sur `*.ts/*.xml/*.json/*.cds`). Le manifest ne déclare aucune action custom sur la table services de l'ObjectPage (manifest.json:201-208 : seulement `tableSettings`).
- **Aveu écrit** : `app/annotations.cds:117-120` documente explicitement le retrait : *« The duplicate set used to come from the custom MassLifecycleHandler toolbar actions in the manifest, which were removed because they did not reliably resolve the selection »*. Le remplacement natif est **déjà en place** : `UI.DataFieldForAction` sur `AdminService.generateConfig`/`deploy` (annotations.cds:121-122), que FE V4 exécute nativement en multi-sélection (strict handling inclus), avec `Core.OperationAvailable` + `Common.SideEffects` (annotations.cds:347-356) — c'est l'état de l'art.
- Seul `onCloseMassResult` (ligne 182) est référencé… par `MassResult.fragment.xml:22`, un dialogue que seul ce code mort peut ouvrir. Le module illustre en prime l'anti-pattern `resolveSelectedContexts` (lignes 44-64) : remontée duck-typée de l'arbre de contrôles sur 10 niveaux au lieu de l'API documentée `extensionAPI.getSelectedContexts(tableId)`.
- **Reco** : supprimer les deux fichiers. La sortie agrégée (n ok / n failed) est couverte par la gestion de messages FE native. **Effort S**.

### 1.2 `ext/control/RuleBuilder.ts` (387 LOC) + `ext/fragment/RuleBuilder.fragment.xml` (11 LOC) — **SUPPRIMER (ou décider et câbler)** — [Majeur]

- Le fragment `RuleBuilder.fragment.xml` n'est référencé **nulle part** : le manifest câble `FieldGroup#Matching` sur `ResponseMatchEditor` (manifest.json:290-292), qui utilise `CodeEditor`, pas `RuleBuilder` (ResponseMatchEditor.fragment.xml:9-12). Grep : la seule occurrence de `<ce:RuleBuilder>` est dans son propre fragment orphelin. Aucun test front ne le couvre (aucune mention sous `webapp/test/`).
- 387 LOC dont ~100 de typings duck-typés maison (`IVBox`, `IHBox`, `ISelect`… lignes 23-86) pour re-déclarer des contrôles sap.m standard, plus un fallback `<textarea>` « si sap.m est indisponible » (lignes 362-375) — sap.m est une dépendance dure du manifest (manifest.json:50) : ce fallback est mort par construction.
- **Reco** : feature à moitié finie typique. Soit on assume l'éditeur visuel de `matchRule` et on remplace `ResponseMatchEditor` par ce fragment (M), soit — recommandé pour un POC — on supprime : `matchRule` est déjà annoté `@UI.MultiLineText` (annotations.cds:293), le champ natif suffit. **Effort S (suppression)**.

### 1.3 `ext/ImportDiagnoseHandler.ts` (148 LOC) — **SUPPRIMER** — [Majeur]

- L'export `diagnose()` n'est consommé par **aucun code UI** : unique consommateur = `test/diagnose-import.test.ts:4` (test Node back-end !). Le dialogue d'import affiche « Spec / EDMX (auto-detected) » (ImportDialog.fragment.xml:21-22) mais la détection/suggestion de nom côté client n'est jamais branchée — la détection réelle est faite côté serveur par `importSpec`.
- C'est un **duplicat affaibli** de `srv/lib/detect.ts:9` (`detectSpecKind`) — celui-là même qui a été durci lors de la session adversariale (ordre de détection JSON-d'abord, fenêtre de 4000 chars, détecteur anti-faux-positifs, detect.ts:13-18). La copie front teste `RE_OPENAPI` en premier sur tout le contenu (ImportDiagnoseHandler.ts:25-36) et ré-introduit les faux positifs corrigés côté serveur.
- **Reco** : supprimer le fichier et re-pointer `test/diagnose-import.test.ts` sur `srv/lib/detect.ts` (ou supprimer ce test s'il duplique `maniac.deep.test.ts`). Une seule source de vérité pour la détection. **Effort S**.

### 1.4 `ext/MessageLogHandler.ts` (187 LOC) + `ext/fragment/MessagePopoverGlobal.fragment.xml` (13 LOC) — **REMPLACER PAR NATIF / SUPPRIMER aux 2/3** — [Majeur]

- 2 des 3 exports sont morts : `reportImportResult` (lignes 105-157) et `runWithFeedback` (lignes 172-187) ne sont importés nulle part (grep exhaustif). Les commentaires « U41 » / « U44 » trahissent des propositions UI-UX implémentées puis jamais branchées.
- `MessagePopoverGlobal.fragment.xml` n'est **jamais chargé** : `getOrCreatePopover()` reconstruit le même MessagePopover par code (lignes 31-46). Fragment mort.
- `onShowMessages` (seul export câblé, manifest.json:159-163) contient un anti-pattern net : `p.toggle(domRef as unknown as Control)` (ligne 73) — un `Element` DOM casté en `Control`, ancré sur la racine de la vue (positionnement aléatoire du popover). Le commentaire lignes 66-71 admet lui-même le bricolage.
- **Natif** : sap.fe V4 affiche déjà les messages transitoires du backend (req.info/warn/error des actions CAP) via son Message Handling intégré (dialogues/strips automatiques) ; un bouton « Messages » global est un doublon partiel.
- **Reco** : supprimer `reportImportResult`, `runWithFeedback` et le fragment ; si le bouton « Messages » reste souhaité, le réduire à ~20 lignes en l'ancrant sur le contrôle source de l'événement (signature `(this, event)`). **Effort S**.

### 1.5 `ext/control/CodeEditor.ts` (423 LOC) — **REMPLACER PAR NATIF** — [Majeur]

- Réinvente un contrôle **livré avec SAPUI5** : `sap.ui.codeeditor.CodeEditor` (Ace), présent dans la distribution 1.147 utilisée (index.html:15), qui couvre value binding two-way, `type` json/xml/yaml, `editable`, `height`, et le thème suivant la theme UI5 — soit l'essentiel des 423 lignes, y compris les blocs « U45 thème » (lignes 89-106, 362-375) et le fallback `<textarea>` (lignes 281-297).
- Charge Monaco **depuis un CDN tiers à l'exécution** : `https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2` (ligne 58). Pour une app déployée sur CF/BTP : dépendance réseau externe non vendorisée, surface supply-chain, CSP, comportement offline (le fallback textarea devient alors l'UX réelle derrière un proxy d'entreprise).
- Effet de bord discutable : `prepared()` (lignes 222-229) re-formate **toute** valeur JSON-parsable en pretty-print ; combiné au binding two-way, ouvrir un body minifié et taper un caractère persiste le body reformaté. Et un body non-JSON avec `language=json` est silencieusement étiqueté « yaml » (ligne 227).
- **Reco** : migrer les 4 usages (`ApiSection`, `ResponseBodyEditor`, `ResponseMatchEditor`, `ImportDialog`) vers `sap.ui.codeeditor.CodeEditor` ; les plus-values réelles (Ctrl+S → save, barre Ln/Col, `format()`) tiennent en ~40 lignes autour du contrôle standard. **Effort M**.

### 1.6 `ext/control/ApiExplorer.ts` (270 LOC) — **GARDER l'idée, corriger d'urgence** — [Critique (sécurité) + Mineur]

- L'embed Swagger UI n'a **aucun équivalent natif** Fiori Elements : le verdict GARDER est mérité sur le principe.
- **Faille XSS** : la spec (contenu importé, potentiellement tiers) est injectée dans un `<script>` via `var raw = ${JSON.stringify(spec)}` (ligne 103) dans un iframe `srcdoc` **same-origin et sans attribut `sandbox`** (lignes 241-256). `JSON.stringify` n'échappe pas la séquence `</script>` : une spec contenant `</script><script>…` exécute du code arbitraire avec l'origine de l'app admin (session, OData AdminService). Ironique au vu du durcissement back-end de la session « maniac ».
  **Reco** : `spec.replace(/</g, "\\u003c")` après stringify **et** `iframe.setAttribute("sandbox", "allow-scripts")` (origine opaque). **Effort S**.
- CDN runtime également ici : unpkg.com pour swagger-ui-dist et js-yaml (lignes 22-24). À vendoriser. [Majeur, S]
- Over-engineering : spinner maison avec keyframes injectées dans le `<head>` du document hôte (lignes 134-158, 221-238) au lieu de `setBusy(true)` / `sap.m.BusyIndicator` ; montage du contrôle `EmptyState` via `placeAt` dans son propre DOM (lignes 200-218). **Effort S** pour dégraisser.

### 1.7 `ext/control/EmptyState.ts` (125 LOC) + `ext/fragment/EmptyState.fragment.xml` (16 LOC) — **SUPPRIMER** — [Majeur]

- 125 LOC pour envelopper `sap.m.IllustratedMessage` dans un contrôle custom qui le re-crée en `sap.ui.require` asynchrone + `placeAt` (lignes 50-94) — alors qu'un `<IllustratedMessage>` se déclare en 5 lignes de XML, et que les tables FE V4 affichent **nativement** un IllustratedMessage en noData.
- Le fragment `EmptyState.fragment.xml` n'est référencé nulle part (grep) et son handler `action=".onEmptyStateAction"` (ligne 15) ne correspond à aucune méthode existante : fragment mort + handler fantôme.
- Seul usage réel : interne à `ApiExplorer` (ApiExplorer.ts:203-217). **Reco** : supprimer fragment + contrôle ; dans ApiExplorer, instancier directement `sap.m.IllustratedMessage`. **Effort S**.

### 1.8 `ext/control/StatusMixMicroChart.ts` (107 LOC) + `StatusMixColumn.fragment.xml` (10 LOC) — **SUPPRIMER (redondant)** — [Majeur]

- La colonne custom « Status mix » (manifest.json:166-172) affiche un Harvey-Ball `live/total`… alors que la même LineItem contient **déjà** la colonne native `DataPoint #Health` = `healthText` (« 2/3 live ») avec `healthCriticality` (annotations.cds:16-20, 40 ; calcul srv/admin-service.ts:277-282). Information dupliquée dans la même table.
- Les propriétés `draft`/`error` du contrôle ne servent qu'au tooltip (lignes 44-46) : 2 des 4 propriétés (et 2 des 7 champs virtuels ajoutés dans annotations.cds:68-71) sont quasi inutiles.
- Le fallback « librairie microchart indisponible » (lignes 80-86) est mort : `sap.suite.ui.microchart` est une dépendance dure du manifest (manifest.json:53).
- **Natif** : si un micro-chart en colonne est vraiment voulu, FE V4 le rend par annotations (`UI.DataFieldForAnnotation` → `UI.Chart` micro-chart, ex. type Harvey) sans une ligne de TS. **Reco** : supprimer contrôle + fragment + colonne manifest ; garder la colonne Health native. **Effort S**.

### 1.9 `ext/control/ProtocolMixMicroChart.ts` (121 LOC) + `ProtocolMixColumn.fragment.xml` (9 LOC) — **REMPLACER PAR NATIF / SIMPLIFIER** — [Mineur]

- `InteractiveDonutChart` est un contrôle d'interaction (filtres/cartes) qui rend ses segments en liste avec légende — inadapté à une cellule de 7rem (manifest.json:173-179) ; `selectionEnabled:false` (ligne 80) avoue qu'on détourne le contrôle.
- Même fallback mort que ci-dessus (lignes 97-102), même pattern `placeAt`-dans-cellule par require asynchrone — coûteux sur une table (un mount différé par ligne).
- **Reco** : remplacer par une colonne texte annotée (« 2 REST · 1 SOAP ») calculée comme les autres champs virtuels, ou un micro-chart natif par annotation `UI.Chart` (StackedBar). **Effort S**.

### 1.10 `ext/GuidedCreateHandler.ts` (170 LOC) + `GuidedCreateDialog.fragment.xml` (39 LOC) — **SIMPLIFIER** — [Majeur]

- Handlers déclaratifs fantômes : le fragment déclare `liveChange=".onNameLiveChange"` (ligne 16), `press=".onConfirmCreate"` (ligne 33), `press=".onCancelCreate"` (ligne 36) — **aucune** de ces méthodes n'existe (UI5 loggue des erreurs de résolution) ; le câblage réel est refait par code (GuidedCreateHandler.ts:121-139). Double câblage dont une moitié est morte, plus du code mort assumé (lignes 115-116 : `void nameInput; // accessed via model binding…`).
- Création non attendue : `binding.create({...})` sur un list binding détaché, puis toast « created » + close + refresh **sans attendre** `context.created()` (lignes 162-166) — si le POST échoue (course sur l'unicité du slug), l'UI a déjà annoncé le succès. C'est exactement le « faux live » corrigé côté Deploy, reproduit côté création.
- Logique métier côté client : `slugify` (lignes 39-44) et le check d'unicité par requête filtrée (lignes 52-74) devraient être un calcul serveur (hook CAP `before CREATE`) + contrainte unique, les erreurs remontant via le message handling FE natif.
- **Reco** : garder un petit dialogue (FE V4 sans draft n'offre pas de dialogue de création custom équivalent), mais : supprimer les attributs fantômes, dériver/valider le slug côté CAP, `await ctx.created()` avant le toast. **Effort M**.

### 1.11 `ext/ImportHandler.ts` (101 LOC) + `ImportDialog.fragment.xml` (33 LOC) — **GARDER, simplifier** — [Mineur]

- Verdict GARDER mérité : upload multi-fichiers → action unbound `importSpec` n'a pas d'équivalent natif FE.
- À noter : `action.execute()` déprécié (ligne 36 ; remplacer par `invoke()` — 5 occurrences au total dans le périmètre : ApiSection.ts:108, 200 ; MassLifecycleHandler.ts:70, 75) ; import séquentiel fichier-par-fichier sans indicateur de progression ; le dialogue se ferme même si 100 % des fichiers ont échoué (lignes 74-76) ; embarquer Monaco (CDN) pour un champ « coller votre spec » est disproportionné — un `TextArea` suffit. **Effort S**.

### 1.12 `ext/fragment/ApiSection.ts` (204 LOC) + `ApiSection.fragment.xml` (45 LOC) + `ConfirmApply.fragment.xml` (20 LOC) — **GARDER, refondre le câblage protocole** — [Critique (bug) + Mineur]

**Diagnostic précis du bug wireProtocol SOAP/OData** :
1. Le mécanisme : un `<Text visible="false">` porte un binding `text="{ path: 'protocol', formatter: 'ApiSection.wireProtocol' }"` résolu par `core:require` (ApiSection.fragment.xml:9-12). Le « formatter » est en réalité une procédure à effets de bord qui re-binde l'éditeur sur `{wsdl}`/`{edmx}` et alimente la préview Swagger via `convertWsdlToOpenApi` (ApiSection.ts:123-156).
2. La cause : invoqué via `core:require`, le formatter ne reçoit pas le contrôle comme `this` (le propre commentaire du code, lignes 124-127, constate « the formatter's `this` can be the module namespace »). Le garde ajouté dans le **diff non committé** — `typeof self.getBindingContext !== "function" … return ""` (lignes 128-129) — a transformé le crash initial (visible au diff : avant, `this.getBindingContext()` jetait) en **no-op silencieux** : pour un service SOAP/OData, l'éditeur reste bindé sur `{spec}` (vide) et la préview Swagger ne reflète jamais le WSDL. Le bug est « corrigé de ne plus crasher », pas corrigé.
3. Bugs latents même si `this` était le contrôle : (a) le `WeakSet wired` (ligne 98) est keyé sur le contrôle, que FE **réutilise** entre instances de Service — naviguer du service SOAP A au SOAP B saute le re-câblage et laisse la préview de A ; (b) la closure du listener `change` capture le `context` de A (lignes 144-148) ; (c) `convertTimer`/`pending`/`confirmDialog` sont des singletons de module partagés.
4. **Reco de refonte** : sortir la logique d'un formatter. Options : (i) trois fragments/sections conditionnés par `protocol` via `UI.Hidden`/visible-binding, l'éditeur de chacun bindé statiquement sur spec/wsdl/edmx ; (ii) un controller extension d'Object Page (`override onPageReady` / `routing.onAfterBinding`) qui fait le câblage avec un vrai accès contexte. **Effort M**.

Autres points : `ConfirmApply` (fragment + 3 handlers + état module `pending`, ApiSection.ts:63-64, 158-204) remplaçable par `MessageBox.confirm` (~10 lignes) ; le SegmentedButton affiche « OpenAPI source » même pour SOAP/OData (fragment:19) ; pour OData, `explorer.setSpec("")` (ligne 153) affiche un empty state qui invite à « uploader une spec OpenAPI » — message faux pour un service EDMX ; le titre de section « API — source & Swagger » est en dur dans le manifest (manifest.json:240).

### 1.13 `ext/fragment/ResponseBodyEditor.ts` (32 LOC) / `ResponseMatchEditor.fragment.xml` (14 LOC) — **SIMPLIFIER** — [Mineur]

- `findEditor` re-duplique le parent-walk fragile (ResponseBodyEditor.ts:20-27 ; 3e implémentation du même pattern avec ApiSection.ts:33-40 et 73-96). Donner un `id` au CodeEditor et le résoudre via `Fragment.byId`/`extensionAPI.byId`.
- `ResponseMatchEditor` n'apporte que la coloration JSON par rapport au champ natif `matchRule` déjà annoté `@UI.MultiLineText` (annotations.cds:293) — à réévaluer après la décision RuleBuilder.

---

## 2. Constats transverses

- **[Majeur] i18n inexistante** : `i18n.properties` = 2 clés (appTitle/appDescription, lignes 6-9). Tous les autres textes sont en dur, en **mélange FR/EN incohérent** : `ConfirmApply.fragment.xml:2-17` tout en français (« Appliquer la spec ? », « Annuler »), `GuidedCreateDialog` tout en anglais, `ResponseBodyEditor.fragment.xml:7+10` mixte dans la même toolbar (« Corps de la réponse » / « Format body »), labels CDS mixtes (« Erreur » annotations.cds:134, « Identité »/« Corps »/« Latence » annotations.cds:268-283 vs « Name »/« Status » partout ailleurs), textes d'actions en dur dans le manifest (manifest.json:152, 157, 162 — FE accepte `{i18n>…}` ici). Le modèle `@i18n` est déclaré (manifest.json:76-79) mais aucune annotation ne l'utilise. **Reco** : passe i18n unique (S/M selon langue cible).
- **[Mineur] TypeScript laxiste** : 25 occurrences de `as unknown as` dans `ext/` (10 dans ApiSection.ts, 5 dans RuleBuilder.ts, 4 dans MessageLogHandler.ts…), concentrées précisément dans les modules qui contournent l'API `extensionAPI` par des parent-walks duck-typés. La suppression du code mort en élimine ~la moitié mécaniquement.
- **[Mineur] Dialogues** : les singletons module (`dialog` dans GuidedCreate/Import) sont acceptables (chargés via `extensionAPI.loadFragment`, donc rattachés à la vue), mais `Fragment.load` de ConfirmApply (ApiSection.ts:168-176) n'est rattaché à rien — destroy manuel correct, fuite seulement si navigation pendant l'ouverture.

## 3. Manifest & annotations

- **[Majeur] Target `ServicesList` inatteignable** : la 2e List Report (manifest.json:297-331, routes :113-121) avec ses tabs `quickVariantSelection` Draft/Live/Error n'est accessible par **aucune** navigation (grep : aucun `navTo`/lien vers `#/Services` ; l'app standalone démarre sur `List`). Feature U03 à moitié finie : soit ajouter un point d'entrée, soit supprimer routes + target + les 3 `SelectionVariant` (annotations.cds:125-136). **Effort S**.
- **[Majeur] `InlineCreationRows` sur service non-draft** : manifest.json:231 (endpoints) et :271 (responses) demandent un mode de création documenté par SAP comme **réservé aux apps draft** ; or le service est explicitement non-draft (srv/admin-service.cds:8-14). À vérifier en runtime, mais c'est au mieux un fallback silencieux, au pire une table sans création inline. **Effort S** (passer à `Inline`/`NewPage`).
- **[Mineur] Bonnes pratiques présentes** (à mettre au crédit) : `variantManagement: Page` + `initialLoad` (manifest.json:131-132), export/p13n activés (:144-145), Side Effects sur deploy/generateConfig (annotations.cds:350-355), `Core.OperationAvailable` (U20), QuickViewFacets (annotations.cds:336-343), pas de FCL — cohérent avec une hiérarchie à 4 niveaux en fullscreen.
- **[Mineur] Vestiges générateur** : `app/admin/annotations.cds` ne contient qu'un `using` (1 ligne) et `app/services.cds` ne fait que l'importer — les vraies annotations sont dans `app/annotations.cds`. Chaîne d'indirection inutile, à fusionner. **Effort S**.

## 4. Tableau récapitulatif

| Artefact | LOC | Verdict | Remplacement natif | Effort |
|---|---|---|---|---|
| MassLifecycleHandler.ts + MassResult.fragment.xml | 209 | SUPPRIMER (mort) | `UI.DataFieldForAction` multi-sélection natif — déjà en place (annotations.cds:121-122) | S |
| RuleBuilder.ts + RuleBuilder.fragment.xml | 398 | SUPPRIMER (orphelin) | champ natif `@UI.MultiLineText` sur matchRule | S |
| ImportDiagnoseHandler.ts | 148 | SUPPRIMER (doublon) | `srv/lib/detect.ts` (source unique) | S |
| MessageLogHandler.ts + MessagePopoverGlobal.fragment.xml | 200 | SUPPRIMER 2/3 | Message Handling sap.fe natif | S |
| EmptyState.ts + EmptyState.fragment.xml | 141 | SUPPRIMER | `sap.m.IllustratedMessage` direct + noData natif FE | S |
| StatusMixMicroChart.ts + StatusMixColumn.fragment.xml | 117 | SUPPRIMER (redondant) | colonne `DataPoint #Health` native déjà présente | S |
| ProtocolMixMicroChart.ts + ProtocolMixColumn.fragment.xml | 130 | REMPLACER | colonne texte annotée ou `UI.Chart` micro-chart natif | S |
| CodeEditor.ts | 423 | REMPLACER PAR NATIF | `sap.ui.codeeditor.CodeEditor` (Ace, livré avec SAPUI5) | M |
| ApiExplorer.ts | 270 | GARDER + corriger XSS/CDN | aucun (Swagger UI sans équivalent FE) | S (fix) / M (vendoring) |
| ApiSection.ts + fragment + ConfirmApply | 269 | GARDER + REFONDRE câblage protocole | ConfirmApply → `MessageBox.confirm` ; wiring → controller extension ou fragments conditionnels | M |
| GuidedCreateHandler.ts + GuidedCreateDialog | 209 | SIMPLIFIER | slug/unicité côté CAP + messages FE ; `await created()` | M |
| ImportHandler.ts + ImportDialog | 134 | GARDER | aucun (upload → action unbound) ; TextArea au lieu de Monaco | S |
| ResponseBodyEditor.ts + fragment | 52 | SIMPLIFIER | dépend de la décision CodeEditor | S |
| ResponseMatchEditor.fragment.xml | 14 | SIMPLIFIER/SUPPRIMER | champ natif MultiLineText | S |
| Component.ts | 20 | GARDER | — | — |

**Gain net estimé** : ~890 LOC supprimables immédiatement sans perte fonctionnelle, ~400 LOC supplémentaires remplaçables par du natif (CodeEditor) ; 2 correctifs prioritaires (XSS ApiExplorer, refonte wireProtocol).