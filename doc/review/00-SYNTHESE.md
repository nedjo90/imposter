# Dossier de review & refinement — Imposter Lab (POC)

> **Pièce 00 — Synthèse exécutive.** Revue critique de `poc/` réalisée le 2026-06-10 sur la branche
> `feat/ui-ux-elevation`. Méthode : 8 audits parallèles en lecture seule (architecture backend, tests
> backend, extensions Fiori, tests front QUnit/OPA, E2E, UX/Overview, fonctionnalités, hygiène),
> chacun suivi d'une **contre-expertise adversariale** (56 assertions porteuses attaquées). Vérité-terrain
> des tests établie par exécution réelle des suites.
>
> **Contrainte respectée :** aucune modification de code. La stack (CAP Node.js, Fiori Elements V4,
> moteur Imposter, déploiement CF) n'est **jamais** remise en cause ; seul l'outillage de **test** peut
> être enrichi. Ce dossier ne contient aucun développement : il alimente une future session de dev.

## 0. Comment lire ce dossier

| Pièce | Sujet | Pour qui |
|---|---|---|
| **00** (ce fichier) | Synthèse, thèse centrale, plan priorisé | décideur / lead |
| **01** | Architecture & qualité backend | dev backend |
| **02** | Tests backend (théâtre de test, doublons, catalogue) | dev backend / QA |
| **03** | Extensions Fiori : garder / remplacer / supprimer | dev front |
| **04** | Tests front QUnit + OPA (catalogue large) | dev front / QA |
| **05** | Stratégie E2E (un test = front + back + moteur) | QA / lead |
| **06** | UX globale & refonte de l'Overview | UX / dev front |
| **07** | Fonctionnalités négligées / ambiguës | PO / lead |
| **08** | Hygiène du dépôt & réorganisation | dev / lead |
| **09** | Plan d'action consolidé et priorisé | tous |
| `annexes/` | Verdicts adversariaux détaillés + vérité-terrain des tests | traçabilité |

**Calibration de confiance.** Sur 56 assertions porteuses contre-expertisées, **0 a été réfutée**.
Le reste se partage entre *confirmées* (preuve revérifiée intacte) et *nuancées* (l'assertion tient mais
avec une précision : un garde-fou UI atténue, un document sur-déclare, l'effet est plus localisé qu'annoncé).
Les nuances sont intégrées ci-dessous et détaillées dans `annexes/*.verdicts.md`.

---

## 1. La thèse centrale : un control-plane en trompe-l'œil

Le code est **propre ligne à ligne** (zéro `any` côté srv, JSDoc soignée, durcissements sécurité de la
session « maniac » bien réels, 690 tests backend verts + 32 tests moteur verts, déterministes). Le problème
n'est pas la qualité d'écriture — c'est que **l'UI et le modèle de données promettent un éditeur de mocks
complet, alors qu'un seul chemin est réellement câblé de bout en bout : OpenAPI → REST → première réponse de
chaque endpoint.** Tout le reste est décoratif ou en impasse. Quatre preuves convergentes, vérifiées par
lecture directe **et** par contre-expertise :

1. **Le matching / la priorité / le templating des réponses ne sont jamais déployés.**
   Le schéma persiste `matchRule`, `priority`, `isTemplate` (`db/schema.cds:48-52`) et l'UI expose 5 actions
   dédiées (`moveUp`, `moveDown`, `duplicate`, `addErrorVariant`, `toggleTemplate`). Mais le générateur de
   config ne lit que la **première** réponse (`srv/lib/model-to-imposter.ts:51`) et `readEndpoints` ne
   sélectionne même pas ces colonnes, sans tri (`srv/admin-service.ts:328`). *Nuance retenue :* ces actions
   modifient bien la base et l'affichage Fiori — elles ne sont pas inertes côté données ; elles sont
   **sans effet sur le mock servi**. Un utilisateur qui ajoute une variante d'erreur 500 ne l'obtiendra
   jamais du moteur.

2. **OData/EDMX est une coquille.** `buildServiceConfig` n'a aucune branche `odata`
   (`srv/admin-service.ts:48-57`) ; le provider générique `srv/lib/odata-mock.ts` n'est importé **par aucun
   code de production** (uniquement par des tests). Un service OData importé n'a aucun endpoint → deploy =
   config REST vide → probe racine. *Nuance :* le deploy ne crashe pas, il aboutit honnêtement à
   `status='error'`, et l'UI bloque en amont (`deployable=false`, `admin-service.ts:306-309`). Le fond — un
   des trois protocoles annoncés est non fonctionnel — est confirmé.

3. **SOAP déploie le WSDL, pas les réponses éditées.** La branche SOAP régénère des enveloppes stub depuis
   le seul WSDL (`srv/lib/wsdl-to-imposter.ts:91-95`) ; les bodies édités dans l'UI n'atteignent jamais le
   config-dir, et l'`apiKey` est ignorée pour SOAP.

4. **ConfigVersions est un versionnage en écriture seule.** `configYaml` est écrit par `generateConfig`
   (`admin-service.ts:356`) et **relu nulle part** — ni restore, ni diff, ni téléchargement.

À cela s'ajoute une asymétrie révélatrice : **4 entrées d'import, 0 export** (pas de partage de mock entre
collègues, pourtant pilier du design d'origine), **pas d'undeploy/stop**, **pas de suppression cascadée**
(supprimer un Service laisse sa config et son mock orphelins sur le moteur), et **le moteur Imposter est
totalement invisible dans l'UI** (ni statut up/down, ni URL d'appel `/m/<slug>`, ni catalogue d'endpoints).

> **Décision de fond attendue de la prochaine session** (transverse à tout le dossier) : pour chaque feature
> décorative — matching/priorité/template, OData, versions — **trancher entre _implémenter_ et _retirer_**.
> Le pire état est l'actuel : une UI qui promet ce que le moteur ne tient pas.

---

## 2. Le procès des extensions Fiori : largement fondé

L'intuition de l'utilisateur (« l'IA a abusé d'extensions que Fiori Elements gère déjà ») est **confirmée
chiffres en main** : sur ~2 714 LOC d'extensions, **~890 LOC (≈33 %) sont du code mort ou orphelin**, jamais
référencé par le manifest ou les annotations. Détail complet en pièce 03 ; l'essentiel :

| Artefact | LOC | Verdict | Pourquoi |
|---|---|---|---|
| `MassLifecycleHandler` + `MassResult` | 209 | **SUPPRIMER** | mort ; le natif `UI.DataFieldForAction` multi-sélection est déjà en place (`app/annotations.cds:121-122`) — l'aveu est écrit dans les annotations |
| `RuleBuilder` (+ fragment) | 398 | **SUPPRIMER** | monté nulle part ; édite `matchRule` qui est de toute façon décoratif (cf. §1.1) |
| `ImportDiagnoseHandler` | 148 | **SUPPRIMER** | jamais importé par l'UI ; duplique en plus faible `srv/lib/detect.ts` (déjà durci) |
| `MessageLogHandler` (2/3) | ~120 | **SUPPRIMER** | 2 exports sur 3 morts + 1 fragment orphelin ; le Message Handling sap.fe est natif |
| `EmptyState` (+ fragment) | 141 | **SUPPRIMER** | 125 lignes pour envelopper `sap.m.IllustratedMessage`, que les tables FE V4 affichent nativement en no-data |
| `StatusMixMicroChart` (+ colonne) | 117 | **SUPPRIMER** | redondant avec la colonne native `DataPoint #Health` déjà présente dans la même table |
| `ProtocolMixMicroChart` (+ colonne) | 130 | **REMPLACER** | `InteractiveDonutChart` détourné dans une cellule 7rem ; colonne texte ou micro-chart natif par annotation |
| `CodeEditor` | 423 | **REMPLACER PAR NATIF** | réinvente `sap.ui.codeeditor.CodeEditor` livré avec SAPUI5 ; charge Monaco depuis un **CDN tiers** (risque supply-chain / offline) |

**Deux correctifs prioritaires** émergent de cette pièce, indépendamment du ménage :
- **[Critique — sécurité] XSS dans `ApiExplorer`** (`ext/control/ApiExplorer.ts:103`) : la spec importée
  est injectée dans un `<script>` d'un iframe `srcdoc` **same-origin sans `sandbox`** ; `JSON.stringify`
  n'échappe pas `</script>`. Une spec piégée exécute du code avec la session de l'admin. Fix S.
- **[Critique — bug] le re-câblage `wireProtocol` SOAP/OData est neutralisé** (`ext/fragment/ApiSection.ts:123-156`).
  La garde ajoutée a transformé un crash en **no-op silencieux** : pour SOAP/OData l'éditeur reste bindé sur
  `{spec}` (vide) et la préview Swagger ne reflète jamais le WSDL/EDMX. Le bug est « corrigé de ne plus
  crasher », pas corrigé. Refonte en controller-extension ou fragments conditionnels (effort M).

S'y ajoute une dette transverse : **i18n quasi inexistante** (2 clés) avec un **mélange FR/EN incohérent**
en dur partout (libellés d'annotations, fragments, messages serveur).

---

## 3. La vérité sur les tests

> Détail en pièces 02 (back), 04 (front), 05 (E2E) ; chiffres en `annexes/test-run-verite-terrain.md`.

**Ce qui est bon, et qu'il faut créditer :** la suite backend est très au-dessus de la moyenne du code
généré par IA — fuzz seedé (PRNG `mulberry32`, seed dans chaque message), invariants de propriété, stub
data-plane honnête, tests moteur LIVE contre le vrai jar. **690 tests verts en ~35 s, déterministes** (0
flaky sur 2 runs + 34 relances), **32 tests moteur verts**. L'infra front (karma + vrai CAP in-memory +
runner puppeteer) est saine et astucieuse.

**Ce qui ne va pas — et qui est la vraie demande de l'utilisateur :**

1. **Une suite qui donne une fausse confiance.** 690 tests verts, et la moitié du modèle de données
   (`priority`, `matchRule`, `isTemplate`, réponses 2..n) n'atteint jamais la config générée — **sans qu'un
   seul test ne le voie**, parce que chaque couche est testée isolément contre son propre comportement. Il
   manque LE test qui a de la valeur : *« un endpoint à 2 réponses + une variante d'erreur produit une
   config à 2 candidates, et moveUp change la réponse servie »*. À écrire **en premier**, pour documenter
   le no-op et forcer la décision.
2. **La suite teste massivement du code que le produit n'exécute pas** : `supervisor.ts` (code mort, 15+
   tests) pendant que le vrai contrôleur de production `engine-controller.ts` (161 l.) n'a **aucun test
   unitaire** ; `odata-mock.ts` (~40 tests qui exercent surtout le moteur SQL de `@cap-js/sqlite`, pas
   Imposter Lab). `server.ts` (122 l.) : **zéro test direct**. `deploy-verify.ts` : aucun test unitaire dédié.
3. **Du théâtre de test ponctuel** : réplique inline d'une fonction au lieu de l'importer
   (`regression-guards.deep.test.ts:140-160`, tautologique par construction), invariant « rien ne s'échappe »
   incapable de détecter une fuite (`demoniac.back.test.ts:157-162`), triples échappatoires
   (`expect(rejected || imported===0 || imported===-1)`). ~60 tests sont des doublons quasi mot pour mot.
4. **Chiffre vitrine faux** : `doc/ui-ux-status.md` annonce « 376 tests » à une ligne et « 714 » à une autre ;
   le réel est ~690 + 32. À corriger.
5. **Smells d'infra réels** : `--test-force-exit` **masque** des fuites de handles CDS (prouvé :
   `AdminService.test.ts` sans le flag ne se termine jamais ; `MaxListenersExceededWarning` à l'appui) ; des
   tests **écrivent dans l'arbre du repo** (`.imposter-config/` pollué, faute d'un config-dir temporaire) ;
   le harness moteur a ses chemins **hardcodés sur `/tmp`** alors que le repo bundle `.imposter-runtime/` →
   `test:engine` passe au vert **en skippant tout** sur un clone frais.

**Le trou béant (E2E)** : *aucun test ne traverse UI → CAP → config-writer → moteur Imposter → réponse mockée.*
La promesse produit centrale — « j'édite une réponse, je déploie, le mock sert mon body » — n'est vérifiée
par rien. Le seul script qui exerce la chaîne complète (`deploy/smoke.sh`) n'est lancé **par personne**
automatiquement, et `test:engine` (vrai moteur) **n'est dans aucun pipeline**.

**Recommandation E2E ferme : wdi5** (pas Playwright brut) — il réutilise le modèle de sélecteurs par
`controlType` déjà employé en OPA et pilote un vrai navigateur, donc peut, dans le **même** test, agir sur
l'UI puis `curl` le moteur. 5-6 scénarios golden (REST, SOAP, OData, erreurs propres, versioning) ferment
le trou. Le corpus `test/sample` (1,1 Go, 10 215 specs — **jamais lu**, conformément à la consigne) alimente
une stratégie à 3 étages : smoke (~10 fixtures légères committées), nightly (~100 specs seedées stratifiées
par taille), sweep hebdo complet hors UI ; critères automatisables : jamais de 500, soit `ImportResult`
cohérent soit 4xx propre, pas de crash moteur au deploy.

---

## 4. L'Overview, un point d'entrée à reconstruire

La plainte de l'utilisateur est fondée. L'Overview (OVP) actuelle est une **vitrine en lecture seule** :
4 cards sans navigation ni action (cliquer une ligne ne mène nulle part — **aucun** `crossNavigation`,
`SemanticObject` ni `DataFieldWithUrl` dans tout le dépôt), les deux apps (overview/admin) s'ignorent
mutuellement, et **rien ne redirige `/`** vers un point d'entrée. Pire pour les jobs réels :

- **P1 — le dev qui consomme le mock** ne peut nulle part lire **l'URL à appeler** (`/m/<slug>` n'apparaît
  dans aucun écran) ni savoir **si le moteur est up**.
- **P3 — le mainteneur** voit qu'un mock est en erreur mais **jamais pourquoi** (la cause part dans un
  `req.info` éphémère, rien n'est persisté).
- Le **catalogue d'endpoints** servis par le moteur — la donnée que l'utilisateur réclame — n'est exposé
  nulle part, alors que l'entité `Endpoints` existe déjà.

La pièce 06 propose une refonte concrète en **8 cards** (état moteur, parc de mocks, drafts actionnables,
erreurs + cause, catalogue d'endpoints avec URL copiable, quick actions, versions avec nom de service,
redirection `/`), avec pour chacune la source de données, le minimum backend à ajouter (`mockUrl` virtuel,
`lastError` persisté, fonction `EngineStatus`), l'annotation FE native et la cible de navigation. Elle
signale aussi que `doc/ui-ux-status.md` **sur-déclare** (U41/U42/U44/U54/U55 marqués « livrés + testés +
déployés » alors que le code est mort, non câblé, ou réduit à un squelette lecture-seule).

---

## 5. Hygiène : 5 risques à traiter avant tout commit

Bonne nouvelle : les suspects classiques (build, DB, runtime, secret) **ne sont pas trackés**. Mais (pièce 08) :

1. **[Critique] Code de production non committé** : `srv/lib/engine-controller.ts` et `deploy-verify.ts`
   sont importés par `server.ts`/`admin-service.ts` mais **non suivis** — toute la feature « moteur embarqué »
   et ses garde-fous adversariaux vivent uniquement dans le working tree. Un `git checkout` malheureux les efface.
2. **[Critique] Les règles d'ignore qui protègent 1,35 Go** (`.imposter-runtime/`, `test/sample/`) vivent
   dans un `.gitignore` **non committé** → committer le `.gitignore` **en premier**.
3. **[Critique] Le secret `deploy/.imposter_api_key`** est hors git ✔ mais **expédié dans le droplet CF**
   (non exclu du `.cfignore`). À ajouter aux trois ignores (git/cf/docker).
4. **[Critique] Le contexte Docker ingère les 1,1 Go de `test/sample`** (`.dockerignore` non committé ne
   l'exclut pas) et copie tout `/app` dans l'image runtime finale.
5. **[Majeur] 5 chemins de déploiement coexistent**, 3 morts ou condamnés (`controlplane-lite/` à supprimer
   tout de suite, `mta.yaml`/`xs-security.json`/`app/router/` boilerplate jamais utilisé, CI `cf.yaml`/`release.yaml`
   fantômes — le dépôt n'a aucun remote). Plan de commit en 7 étapes + arborescence cible en pièce 08.

> Seule exception explicite à préserver : `test/sample/` n'est **pas** à supprimer en tant que matière —
> c'est le corpus que l'utilisateur destine à la batterie de tests (cf. pièce 05, exploitation 3 étages).
> Il doit simplement sortir du dépôt versionné / du contexte Docker, son chemin documenté.

---

## 6. Top 10 des actions à plus fort ratio valeur/effort

Extrait du plan complet (pièce 09). « Effort » : S < 0,5j · M ~1-2j · L > 2j.

| # | Action | Pièce | Sév. | Effort |
|---|---|---|---|---|
| 1 | Committer `.gitignore`/`.cfignore`/`.dockerignore` puis le code de prod non suivi (`engine-controller`, `deploy-verify`) | 08 | Critique | S |
| 2 | Corriger l'XSS `ApiExplorer` (échappement `</script>` + `sandbox`) | 03 | Critique | S |
| 3 | Écrire le test « 2 réponses + variante → config à 2 candidates » : matérialiser le no-op matching/priorité | 02 | Critique | S |
| 4 | **Trancher** matching/priorité/template : implémenter (resources multiples + matchers Imposter + `orderBy priority`) ou retirer actions+colonnes+UI | 01/07 | Critique | S (retrait) / L (impl) |
| 5 | **Trancher** OData : câbler `odata-mock` au boot, ou retirer OData de l'UI/du discours | 01/07 | Critique | S (retrait) / L (impl) |
| 6 | Purger ~890 LOC d'extensions mortes (Mass*, RuleBuilder, ImportDiagnose, MessageLog 2/3, EmptyState, StatusMix) | 03 | Majeur | S |
| 7 | Exposer l'URL du mock (`mockUrl` virtuel) + la cause d'erreur (`lastError` persisté) | 06 | Critique (UX) | S |
| 8 | Brancher `test:engine` + `smoke.sh` dans la CI ; corriger les chemins runtime hardcodés `/tmp` | 02/05 | Majeur | S |
| 9 | Refondre le câblage `wireProtocol` (controller-extension ou fragments conditionnels) + OPA J7 de non-régression | 03/04 | Critique (bug) | M |
| 10 | Redirection `/` → overview + navigation cards→admin + refonte des cards en hub actionnable | 06 | Critique (UX) | M |

---

*Pièces détaillées : 01 à 08. Plan d'action complet et séquencé : 09. Traçabilité (verdicts adversariaux,
vérité-terrain des tests) : `annexes/`.*
