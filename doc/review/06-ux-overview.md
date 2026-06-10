<!-- Dossier de review Imposter Lab — pièce 06. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 06 — UX globale & refonte de l'Overview**
> Contre-expertise adversariale sur les assertions porteuses : **1 confirmé, 6 nuancés, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/ux-overview.verdicts.md`.

---

# Audit UX — Page Overview & expérience globale (Imposter Lab POC)

> Audit en lecture seule du 2026-06-10, branche `feat/ui-ux-elevation`. Tous les constats sont étayés par des références fichier:ligne effectivement lues. Sévérités : [Critique] bloque un job utilisateur de base · [Majeur] dégrade fortement l'expérience ou la confiance · [Mineur] irritant ou dette.

---

## 1. Personas / jobs-to-be-done

| Persona | Job principal | Questions auxquelles l'UI doit répondre en < 10 s |
|---|---|---|
| **P1 — Dev consommateur de mock** (n'édite rien, appelle le mock depuis son code/Postman) | « Quelle URL j'appelle ? Est-ce up ? Quels endpoints existent ? » | URL complète du mock, statut live/down du moteur ET du service, catalogue des endpoints servis (méthode + chemin), clé API requise ou non |
| **P2 — Intégrateur créateur de mock** (importe une spec, ajuste, déploie) | « Importer → vérifier → déployer → partager l'URL » | File des drafts à déployer, déployabilité, résultat du deploy (et POURQUOI ça a échoué), URL à partager |
| **P3 — Mainteneur du parc** (revient le lundi matin) | « Qu'est-ce qui a changé ? Qu'est-ce qui est cassé ? » | Erreurs à corriger avec cause, dernières modifications/versions de config, santé du moteur, mix du parc (live/draft/error, REST/SOAP/OData) |

---

## 2. Audit du parcours actuel contre ces jobs

### 2.1 Par où entre l'utilisateur ? — Il n'y a pas de point d'entrée

- **[Critique] Aucune route d'accueil.** En prod CF, l'unique app expose `/admin-ui` et `/overview-ui` en statique (`srv/server.ts:101-105`), mais **rien ne redirige `/`** vers l'une ou l'autre (le bootstrap n'ajoute que `/healthz` et `/m`, `srv/server.ts:93-120`). L'approuter local route tout vers srv sans `welcomeFile` (`app/router/xs-app.json:1-10`). L'utilisateur doit connaître par cœur `/overview-ui/index.html`. Même le script dev ouvre l'admin, pas l'overview (`package.json:31` `watch-admin`). **Reco** : redirection `/` → `/overview-ui/` dans `cds.on('bootstrap')` + script `watch-overview`. **Effort S.**
- **[Majeur] Les deux apps s'ignorent mutuellement.** Aucune référence à `overview` dans tout `app/admin/webapp` (grep négatif), aucun lien vers l'admin dans `app/overview/webapp` (Component.ts = 11 lignes, sous-classe vide de `sap/ovp/app/Component`, `app/overview/webapp/Component.ts:1-11`). Pas de `sap.app.crossNavigation`, pas de `SemanticObject`, pas de `DataFieldForIntentBasedNavigation` ni `DataFieldWithUrl` **nulle part dans le dépôt** (grep négatif sur `app/` et `srv/`). Le seul FLP sandbox existant est un artefact de test OPA (`app/admin/webapp/test/flpSandbox.html`). **Reco** : voir §4 (stratégie de navigation). **Effort M.**

### 2.2 L'Overview « Control Room » est une impasse

- **[Critique] Les 4 cards sont en lecture seule, sans navigation ni action.** Le manifest OVP (`app/overview/webapp/manifest.json:81-143`) déclare 4 cards `sap.ovp.cards.list/table` (drafts, errors, projects, versions). Aucune `UI.Identification` à intent, aucune action, aucune URL : cliquer une ligne ne mène nulle part. La spec U54 elle-même promettait « files d'attente d'action CLIQUABLES », deploy inline, multi-select « Déployer la sélection », card Quick create/Import, aperçu YAML (`doc/ui-ux-proposals.md:1646-1647`) — **rien de tout cela n'existe** dans `app/overview/` (seuls fichiers fonctionnels : manifest, Component vide, i18n, annotations). Le « hub d'action » n'est qu'une vitrine. Pour P2/P3, l'overview montre le travail à faire mais oblige à rebasculer manuellement vers `/admin-ui` et à re-filtrer à la main — pire qu'inutile, frustrant. **Reco** : §4. **Effort M-L.**
- **[Majeur] U55 (empty states des cards) est marqué « livré » mais n'existe pas.** `doc/ui-ux-status.md:93-94` liste U54 **et U55** dans « Items livrés (vert + testé + déployé) ». Or grep `IllustratedMessage|EmptyState|noData` dans `app/overview/webapp` et `dist` = **0 résultat**. Les cards afficheront le « No data » générique, à l'exact opposé de la spec U55 (`doc/ui-ux-proposals.md:1653-1663`). Le document de suivi surdéclare. **Reco** : corriger `ui-ux-status.md` (U54 = squelette ~30 %, U55 = non fait) et re-planifier. **Effort S (doc) + S (impl).**
- **[Majeur] La card « Latest config versions » est illisible hors contexte** : colonnes `revision`/`note`/`createdAt` sans le **nom du service** (`app/overview/annotations.cds:95-99`). « Revision 3 — generated (12 endpoints) » de quel mock ? Inutilisable pour P3. **Reco** : ajouter `{ Value: service.name }` au `LineItem #OVPVersion`. **Effort S.**
- **[Mineur] Réglages OVP douteux** : `listFlavor: "bar"` sur les 3 cards liste sans `DataPoint` numérique annoté (`manifest.json:91,107,123`) — le flavor bar attend une valeur à barrer ; `globalFilterEntityType: "Services"` (`manifest.json:78`) ne filtrera jamais les cards Projects/ConfigVersions (entités différentes) ; `archeType: "analytical"` (`manifest.json:147`) pour un hub censé être « zéro analytique ». Aucun test front (unit/OPA) ne couvre l'app overview (aucun dossier `test/` sous `app/overview`, contrairement à admin). **Reco** : passer en `listFlavor: standard`, retirer ou cibler le global filter, ajouter un smoke OPA. **Effort S.**
- **[Mineur] Statut `deploying` invisible dans toutes les vues filtrées.** L'enum a 4 valeurs (`db/schema.cds:67`), mais l'OVP ne filtre que `draft` et `error` (`app/overview/annotations.cds:14-23,40-49`) et les onglets du List Report Services ne couvrent que Draft/Live/Erreur (`app/annotations.cds:125-136`). Un service bloqué en `deploying` (crash mi-deploy avant réconciliation) n'apparaît dans aucune file. **Reco** : inclure `deploying` dans la file « erreurs/à surveiller » ou ajouter un onglet. **Effort S.**

### 2.3 Le moteur Imposter est totalement invisible — alors que le backend sait presque tout

C'est le cœur de la plainte utilisateur (« Imposter a des endpoints comme ses catalogues qu'on ne peut même pas voir ») et elle est fondée :

- **[Critique] Aucune surface UI/OData n'expose l'état du moteur.** `EngineController` connaît l'URL, le port, le statut de readiness (`srv/lib/engine-controller.ts:62-151`), mais `AdminService` n'expose **aucune** entité/fonction `EngineStatus` (`srv/admin-service.cds:15-91` : seulement les 5 entités + actions d'import). `/healthz` retourne l'URL du data-plane et le flag embedded **sans sonder le moteur** (`srv/server.ts:94-96`). Si la JVM meurt, `/m` sert des 502 (`srv/lib/imposter-proxy.ts:60-65`) et rien dans l'UI ne le dit : P1 ne peut pas répondre à « est-ce up ? ».
- **[Majeur] Les endpoints système d'Imposter sont structurellement inaccessibles.** Documentés dans `doc/imposter-reference.md:117-118` (`GET /system/status`, `/system/metrics` Prometheus, `/system/store/...`, `/_spec`), ils vivent à la **racine** du data-plane. Or le proxy public conserve le préfixe `/m` (`srv/lib/imposter-proxy.ts:38` : `req.originalUrl`) et le port moteur 8082 n'est pas routé (`deploy/controlplane/manifest.yml:33`). Donc `/system/*` et `/_spec` ne sont joignables par personne. Nuance importante : les configs générées utilisent `plugin: rest` (`srv/lib/model-to-imposter.ts:73`, `srv/lib/openapi-to-imposter.ts:250`) et `plugin: soap` — jamais `openapi` — donc le sandbox `/_spec` serait vide de toute façon : le « catalogue » doit être construit côté control-plane (les données existent : entité `Endpoints` exposée, `srv/admin-service.cds:32`). **Reco** : §4, cards « État moteur » et « Catalogue ». **Effort M.**
- **[Majeur] En cas de crash du moteur, rien ne le relance ni ne le signale.** `EngineController` n'attache **aucun handler `exit`/`close`** au child process (`srv/lib/engine-controller.ts:93-104` ; grep `exit|close` ne touche qu'un commentaire ligne 20). Pendant ce temps, un superviseur complet avec back-off et state-machine existe — `srv/lib/supervisor.ts` (`ImposterSupervisor`) — mais n'est importé **que par les tests** (`test/supervisor.test.ts`, `test/supervisor.deep.test.ts`, `test/demoniac.*`) : code mort en prod, testé à 18 tests « deep ». Sur-investissement de test sur du code non branché, sous-investissement sur le vrai contrôleur. **Reco** : brancher la logique de supervision dans `EngineController` (ou supprimer `supervisor.ts`), et exposer l'état via `EngineStatus`. **Effort M.**

### 2.4 L'URL d'appel du mock n'est affichée nulle part (job P1 n°1)

- **[Critique] `/m/<slug>` n'apparaît dans aucun écran.** L'URL réelle d'un mock est `https://<host>/m/<serviceSlug>` où le slug dérive du **nom du service** au moment du deploy (`srv/admin-service.ts:23-25,342,383`). Grep `mockUrl|liveUrl|/m/` dans `app/` = 0 résultat hors imports `sap/m/...`. Pire, le champ `basePath` montré dans le form Service (`app/annotations.cds:148`) est trompeur : à l'import il est persisté comme `/${slug-projet}` **sans** le préfixe `/m` (`srv/admin-service.ts:652,714`), alors que la config servie utilise `/m/${serviceSlug(name)}` (`srv/admin-service.ts:383-384`) — deux slugs qui divergent dès qu'un nom est en collision (`uniqueSlug` → `slug-2` côté projet, désambiguïsation indépendante côté deploy `srv/admin-service.ts:441-448`). L'utilisateur ne peut **pas** déduire l'URL à appeler sans lire le code serveur. **Reco** : champ virtuel `mockUrl` (calculé en `after('READ')` comme les autres virtuels, patron `app/annotations.cds:171-181`), affiché en header de Service OP (`DataFieldWithUrl` + bouton copier) et dans les cards. **Effort S.**

### 2.5 L'échec de deploy n'a pas de cause persistée

- **[Majeur] `verifyAndMark` ne stocke que `live|error`** (`srv/admin-service.ts:417`), la raison part dans un `req.info` éphémère (`srv/admin-service.ts:395-397`) et dans les logs (`:474`). Conséquence directe pour P3 : la card « Errors to fix » et l'onglet Erreur peuvent dire *qu'un* mock est cassé, jamais *pourquoi* — alors que `deploy-verify.ts` produit des raisons précises (`srv/lib/deploy-verify.ts:48,71,74`). **Reco** : champ `lastError : String` (ou entité `DeployLog`) alimenté par `verifyAndMark`, affiché en MessageStrip sur la Service OP (complète U19) et en colonne de la card erreurs. **Effort S (champ) / M (journal).**

---

## 3. Irritants UX transverses (app admin)

- **[Majeur] i18n incohérente FR/EN, libellés en dur partout.** `i18n.properties` admin ne contient que 2 clés (`app/admin/webapp/i18n/i18n.properties:6-9`). Tous les labels d'annotations sont des littéraux : onglets `'Draft'/'Live'/'Erreur'` (EN+FR mélangés, `app/annotations.cds:126-134`), facets `'Identité'/'Corps'/'Matching'/'Chaos'` vs `'General'` (`app/annotations.cds:268-271 vs 138`), `'Latence (ms)'` (`:283`). Fragments : `ConfirmApply` 100 % FR (`ext/fragment/ConfirmApply.fragment.xml:2-16`), `ResponseBodyEditor` « Corps de la réponse » (`:7`), `ResponseMatchEditor` FR (`:7`), mais `ImportDialog`/`GuidedCreateDialog`/`EmptyState` 100 % EN. Les messages serveur sont EN en dur (`srv/admin-service.ts:339,494` ; déjà signalé dans `doc/ui-ux-proposals.md:1740`). U53 est resté en bas de pile — il devrait monter. **Reco** : choisir UNE langue par défaut + externaliser (annotations `{i18n>...}` via `@i18n`). **Effort M.**
- **[Majeur] Code mort et features « livrées » non câblées dans `ext/`** (typique de code généré) :
  - `MassLifecycleHandler.ts` (184 l.) + `MassResult.fragment.xml` : référencés uniquement l'un par l'autre, retirés du manifest (confirmé : aucune action `Mass*` dans `app/admin/webapp/manifest.json:147-163`) — déjà signalé « à supprimer » dans `doc/ui-ux-status.md:31`, toujours là.
  - `RuleBuilder.ts` (387 l.) + `RuleBuilder.fragment.xml` : le fragment n'est référencé nulle part (le manifest branche `ResponseMatchEditor` sur `FieldGroup#Matching`, `manifest.json:290-292`) — contrôle entier mort.
  - `ImportDiagnoseHandler.ts` (148 l.) : testé côté Node (`test/diagnose-import.test.ts:4`) mais **jamais importé par l'UI** — la détection live promise par U42 n'arrive jamais à l'écran.
  - `MessageLogHandler.reportImportResult` (U41) et `runWithFeedback` (U44) : exportés (`ext/MessageLogHandler.ts:105,172`), **appelés par personne** (grep négatif). `ImportHandler` continue d'utiliser des `MessageToast` jetables (`ext/ImportHandler.ts:53,57,74`).
  - Or `doc/ui-ux-status.md:93-94` liste U41, U42, U44 (et U55) comme « livrés + testés + déployés ». **Reco** : supprimer les 5 fichiers morts OU les câbler réellement ; corriger le statut. **Effort S (purge) / M (câblage).**
- **[Majeur] L'upload de fichier importe immédiatement à la sélection**, sans passer par le bouton « Import » du dialog (`ext/ImportHandler.ts:94-97` : `attachChange` → `importFiles` direct). Geste destructeur de cohérence du dialog (le bouton ne vaut que pour le collage) et aucune confirmation. De plus les échecs multi-fichiers sont comptés sans raison (`:70-74`). **Reco** : différer l'import au clic « Import », brancher `reportImportResult`. **Effort S.**
- **[Mineur] Le dialog d'import sous-vend le WSDL** : libellés « OpenAPI / Swagger / EDMX » (`ext/fragment/ImportDialog.fragment.xml:9,21`) alors que `importSpec` accepte le WSDL (`srv/admin-service.ts:684`) et que le SOAP est annoncé « complet ». **Effort S.**
- **[Mineur] Le bouton « Messages » (U43) n'existe que sur le List Report Projects** (`manifest.json:159-163`) — pas sur les Object Pages où échouent deploy/applySpec, là où le journal serait utile. **Effort S.**
- **[Mineur] Le List Report Services autonome n'affiche ni ne filtre le projet parent** : `LineItem` sans colonne projet (`app/annotations.cds:107-123`), `SelectionFields` sans `project` (`:90`). Sur un parc multi-projets, l'écran « tous les services » perd son sens. **Effort S.**
- **[Mineur] N+1 systématique dans les `after('READ')`** : 3 SELECT par ligne Service (`srv/admin-service.ts:298-304`), 2+ par ligne Projet (`:266-273`). L'OVP charge 3 cards Services/Projects en parallèle → des dizaines de requêtes par affichage du hub. Acceptable en POC SQLite, à surveiller avant PostgreSQL. **Effort M.**
- **Rappel (connu)** : bug ouvert `wireProtocol` SOAP/OData dans `ApiSection.ts:123-156` (rewiring garde `WeakSet` + `this` module) — confirmé présent, non réaudité ici.

---

## 4. Refonte de l'Overview en VRAI point d'entrée

**Stratégie de navigation (pré-requis transverse)** : sans FLP, les intents n'existent pas. Deux options : (a) **quick win** — navigation par URL (`DataFieldWithUrl` / liens `linklist` vers `/admin-ui/index.html#/Services({ID})`, routes déjà déclarées `app/admin/webapp/manifest.json:113-121`), effort **S-M**, à fiabiliser car le support `DataFieldWithUrl` dans les line items OVP V4 est à vérifier ; (b) **cible** — un FLP sandbox commun (cdm) hébergeant overview + admin avec `crossNavigation.inbounds` et de vrais intents, effort **M-L**. Recommandation : (a) tout de suite, (b) si le POC devient produit.

Cards cibles (OVP/FE natif au maximum) :

| # | Card | Job | Source de données | Backend à ajouter ? | Annotation FE | Navigation cible | Effort |
|---|---|---|---|---|---|---|---|
| 1 | **État du moteur** (KPI : up/down, version 4.9.2, uptime, n mocks servis) | P1, P3 | Nouvelle entité/fonction `EngineStatus` (lecture de `getEngine()` + probe `waitReady`-like ; tout existe dans `engine-controller.ts:62-151`) | **Oui (S)** : projection `@readonly` singleton ou fonction unbound | `UI.DataPoint`/`HeaderInfo` ; card list 1 ligne ou custom card | `/healthz` (lien) | **M** |
| 2 | **Parc de mocks** (donut statut + donut protocole) | P3 | Vue CDS agrégée `ServiceStats` (`SELECT status, count(*) … group by`) — préférer une vraie vue aux virtuels non filtrables (leçon U13, `doc/ui-ux-status.md:99`) | **Oui (S)** : vue CDS | `UI.Chart` + card `charts.analytical` (ou 2 cards list avec compteurs) | List Report Services pré-filtré (URL) | **M** |
| 3 | **Drafts à déployer** (existant, à rendre actionnable) | P2 | `Services` filtré `draft` (existant, `overview/annotations.cds:14-37`) | Non | + `UI.Identification` nav (option a) ; à terme action deploy inline (spec U54) | Service OP admin | **S→M** |
| 4 | **Erreurs à corriger + cause** | P3 | `Services` filtré `error` + **nouveau champ `lastError`** (§2.5) ; inclure `deploying` ancien | **Oui (S)** : persister la raison dans `verifyAndMark` (`admin-service.ts:417`) | colonne `lastError` dans `LineItem #OVPError` | Service OP admin | **S** |
| 5 | **Catalogue des endpoints servis** (méthode, chemin, service, **URL live copiable**) | P1 | Entité `Endpoints` (déjà exposée) + virtuel `mockUrl` sur Services (§2.4) | **Oui (S)** : virtuel `mockUrl` | `UI.LineItem #OVPCatalog` sur Endpoints (ou List Report dédié lié depuis la card) | Endpoint OP admin | **M** |
| 6 | **Quick actions** (Importer une spec, Nouveau projet, Ouvrir l'admin) | P2 | Statique | Non | card `sap.ovp.cards.linklist` (statique, URLs — fonctionne sans FLP) | `/admin-ui` (dialogs import/create à l'arrivée) | **S** |
| 7 | **Dernières versions de config** (existant, + nom du service) | P3 | `ConfigVersions` + `service.name` | Non | corriger `LineItem #OVPVersion` (`overview/annotations.cds:95-99`) | Service OP, facet Versions | **S** |
| 8 | **Redirection `/` → overview** + lien retour overview↔admin | tous | — | **Oui (S)** : redirect dans `server.ts` | — | — | **S** |

---

## 5. Liste priorisée des changements UX

| Prio | Besoin servi | Quoi / Où | Effort |
|---|---|---|---|
| 1 | P1 « quelle URL j'appelle ? » | Virtuel `mockUrl` (srv/admin-service.ts after-READ + app/annotations.cds header Service OP + cards) ; corriger l'ambiguïté `basePath` (`admin-service.ts:652` vs `:383`) | **S** |
| 2 | P3 « pourquoi c'est cassé ? » | Persister `lastError` dans `verifyAndMark` (`admin-service.ts:417`) ; MessageStrip Service OP + colonne card erreurs | **S** |
| 3 | tous « par où j'entre ? » | Redirect `/` → `/overview-ui/` (`srv/server.ts:93`) ; liens croisés overview↔admin | **S** |
| 4 | P2/P3 « agir depuis le hub » | Navigation des cards OVP vers l'admin (option URL d'abord) — débloque réellement U54 | **M** |
| 5 | P1/P3 « le moteur est-il up ? » | `EngineStatus` (fonction/entité) + card État moteur ; brancher la supervision crash (fusion `supervisor.ts`→`engine-controller.ts` ou suppression) | **M** |
| 6 | P1 « quels endpoints existent ? » | Card/List Report Catalogue endpoints (entité `Endpoints` + `mockUrl`) | **M** |
| 7 | confiance / dette | Purge du code mort `ext/` (MassLifecycleHandler, MassResult, RuleBuilder×2, ImportDiagnoseHandler ou câblage) + mise à jour honnête de `ui-ux-status.md:93-94` | **S** |
| 8 | P2 feedback d'import | Câbler `reportImportResult`/`runWithFeedback` (U41/U44), import fichiers au clic et non à la sélection (`ImportHandler.ts:94-97`), mention WSDL dans le dialog | **S** |
| 9 | cohérence | i18n : une langue, externalisation des libellés annotations + fragments (U53) | **M** |
| 10 | P3 | U55 empty states des cards hub (réellement, cette fois) ; statut `deploying` visible ; `service.name` dans card versions | **S** |

### Croisement avec `doc/ui-ux-proposals.md` (43 restants annoncés)

- **À requalifier** : **U54** — marqué livré (`ui-ux-status.md:93`) mais seul le squelette lecture-seule existe ; le cœur de sa spec (files cliquables, deploy inline, quick create, aperçu YAML — `ui-ux-proposals.md:1646-1647`) reste à faire → re-ouvrir en « U54-b : rendre le hub actionnable ». **U55** : marqué livré, non fait → ré-ouvrir. **U41/U42/U44** : marqués livrés, code présent mais non câblé → ré-ouvrir en « câblage ».
- **Obsolètes / à fermer** : **U06** (mass actions) — explicitement retiré (`ui-ux-status.md:30-31`), supprimer les fichiers résiduels ; **U33** (chart analytique List Report) — mieux servi par la card KPI du hub (§4 card 2), fermer au profit de celle-ci ; **U24** (FCL) — gros refactor à faible valeur tant que les jobs P1/P3 ci-dessus ne sont pas couverts, geler.
- **À maintenir tels quels** : U53 (i18n — à remonter en priorité), U23 (side content YAML), U46/U49 (polish éditeurs), U13 (documenté non supporté, fermer).
- **Hors catalogue (nouveaux, issus de cet audit)** : `mockUrl`, `lastError`, `EngineStatus`, catalogue endpoints, redirect `/`, supervision crash moteur — aucun n'est couvert par les 55 propositions, qui sont restées « élévation de l'existant » et n'adressent jamais la visibilité du moteur ni l'URL publique des mocks (la spec U54 affirme même « Aucun nouveau backend », `ui-ux-proposals.md:1649` — c'est précisément la limite qui a produit un hub vitrine).