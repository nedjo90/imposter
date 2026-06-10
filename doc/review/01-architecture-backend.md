<!-- Dossier de review Imposter Lab — pièce 01. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 01 — Architecture & qualité du code backend**
> Contre-expertise adversariale sur les assertions porteuses : **6 confirmés, 1 nuancé, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/arch-backend.verdicts.md`.

---

# Audit backend — Imposter Lab PoC (architecture & qualité du code)

Périmètre lu intégralement : `srv/server.ts`, `srv/admin-service.cds`, `srv/admin-service.ts` (814 l.), les 15 fichiers `srv/lib/*.ts`, `db/schema.cds`, `repro-engine.mts`, plus vérifications croisées (greps d'usage, `app/annotations.cds`, `deploy/controlplane/manifest.yml`, `.profile`, implémentation de `cds.emit('served')` dans `node_modules/@sap/cds/lib/index.js`). Aucun fichier modifié, aucun contenu lu sous `test/sample`.

## Synthèse

Le code est globalement propre ligne à ligne (zéro `any`, JSDoc soignée, gestion d'erreurs `req.reject` cohérente, durcissements de la session « maniac » bien présents). Le problème est ailleurs : **plusieurs features visibles dans l'UI et le modèle de données sont décoratives** — elles persistent des données que la génération de config ignore totalement (matchRule/priority/isTemplate, bodies SOAP, CSN OData). Le contrôle-plane donne l'illusion d'un éditeur de mocks complet alors que seul le chemin « OpenAPI → REST, première réponse de chaque endpoint » est réellement câblé de bout en bout. S'y ajoutent une course au boot sur la topologie CF réelle, un moteur embarqué sans supervision, et un slug de service non persisté qui rend les URLs publiques instables.

---

## 1. Découpage des responsabilités (Q1)

**[Majeur] `srv/admin-service.ts` est un god-file en devenir** — `admin-service.ts:125-807`. 814 lignes, une seule classe qui cumule : décorateurs d'affichage after-READ (4 handlers, ~150 l.), 5 actions Responses, deploy/generate/verify/reconcile, 2 apply*, fork, 4 imports, 1 convertisseur, utilitaires slug. Aucune fonction n'est individuellement monstrueuse (`onFork` ~68 l., `onImportOpenApi` ~60 l.) mais le fichier mélange trois préoccupations orthogonales : présentation (criticalités/compteurs), orchestration d'import, et cycle de vie du déploiement.
*Recommandation* : éclater en `handlers/read-decorators.ts`, `handlers/response-actions.ts`, `handlers/imports.ts`, `handlers/deploy.ts`, la classe ne gardant que le câblage. Effort **M**.

**[Mineur] Constante dupliquée `CONFIG_ROOT`** — `srv/server.ts:27` et `srv/admin-service.ts:21` calculent indépendamment le même chemin ; une divergence (env lu à des moments différents) casserait silencieusement le deploy. Extraire dans `lib/engine-controller.ts` ou un `lib/paths.ts`. Effort **S**.

**[Mineur] Reliquats `void Endpoints; void ConfigVersions;`** — `admin-service.ts:163-164`. `Endpoints` est en réalité utilisé ligne 161 ; ces deux lignes sont du bruit hérité d'un état antérieur. Effort **S**.

## 2. Features à moitié finies (les constats les plus lourds)

**[Critique] Tout le système de matching/priorité/template des Responses est décoratif.** Le schéma persiste `matchRule`, `priority`, `isTemplate` (`db/schema.cds:48-52`), l'UI expose 5 actions dédiées (`admin-service.cds:34-45` ; handlers `admin-service.ts:195-252`), mais :
- `readEndpoints` ne sélectionne que `statusCode, contentType, body, delayMs, fail` — ni `matchRule`, ni `priority`, ni `isTemplate` — et sans `orderBy` (`admin-service.ts:320-328`) ;
- `buildConfigFromModel` n'utilise que `responses[0]` (`model-to-imposter.ts:51`) et son `ResponseRow` ne connaît même pas ces colonnes (`model-to-imposter.ts:9-15`) ;
- grep confirme : zéro référence à `matchRule|priority|isTemplate` dans `srv/lib/` hors `error-templates.ts:54` (qui ne fait que générer un squelette JSON).
Conséquence : `moveUp`/`moveDown`/`toggleTemplate`/`addErrorVariant` modifient la DB sans **aucun** effet sur le mock déployé ; un utilisateur qui ajoute une variante 500 avec `?forceError=500` ne l'obtiendra jamais. Au passage `onMove` ne borne ni ne ré-séquence rien : priorités négatives et ex æquo possibles (`admin-service.ts:236-243`).
*Recommandation* : trancher — soit implémenter (sélectionner toutes les réponses, `orderBy priority`, traduire `matchRule` en matchers Imposter `queryParams`/`requestHeaders`, `isTemplate` → `template: true`), soit retirer actions + colonnes + UI. Effort **M** (implémentation) / **S** (suppression).

**[Critique] L'import EDMX/OData est une impasse fonctionnelle.** `onImportEdmx` persiste le CSN « que le generic provider lit au serve time » (`admin-service.ts:689-692`), mais `createMockStore` (`odata-mock.ts:85`) n'est référencé **que** par des tests (`test/odata-provider.test.ts`, `test/odata-mock.deep.test.ts`, `test/demoniac.back.test.ts`) — aucun code de `srv/server.ts` ni d'ailleurs ne sert jamais ce store. De plus `buildServiceConfig` n'a pas de branche `odata` (`admin-service.ts:53-57`) : un service OData (zéro endpoint créé à l'import, `admin-service.ts:705-720`) tombe dans `buildConfigFromModel` avec une liste vide → config REST sans `resources` → probe 404 → **statut `error` garanti à chaque deploy**. Le protocole `odata` n'apparaît dans le runtime que pour un compteur d'affichage (`admin-service.ts:269`).
*Recommandation* : soit monter réellement le provider (route `/od/:slug` + `createMockStore` au boot/deploy, avec invalidation), soit dégrader honnêtement l'UI (import EDMX = visualisation seule, deploy désactivé). Effort **L** (provider) / **S** (dégrader).
*Résolu (Vague 2.2)* : le provider est **monté** — `onDeploy`/`mountOdataServices` construisent un store via `createMockStore` et exposent le service sous `/od/<slug>` (`srv/lib/odata-mount.ts`, câblé dans `srv/server.ts`) ; `$metadata` + GET de collection servis, invalidation sur deploy/suppression, et `verifyOdataRoute` rend le `live` honnête. `odata-mock.ts` n'est plus du code mort (importé par `server.ts`/`admin-service.ts` et couvert par `test/odata-mount.test.ts`).

**[Critique] SOAP : les réponses éditées ne sont jamais déployées, et le mock n'est pas joignable par le point d'entrée public.** Deux problèmes cumulés :
1. `buildSoapConfig(slug, service.wsdl)` régénère des enveloppes stub `<opResponse/>` depuis le seul WSDL (`wsdl-to-imposter.ts:91-95`) ; le paramètre `endpoints` est ignoré dans la branche SOAP (`admin-service.ts:53-55`). Les bodies de réponse édités dans l'UI (la raison d'être du produit) n'atteignent jamais le config-dir pour un service SOAP.
2. Le basePath SOAP vient du `<soap:address>` du WSDL (ex. `/soap/bank`, vérifié par `test/AdminService.soap.test.ts:31`), donc **hors** du préfixe `/m` — or l'unique proxy public est monté sur `/m` (`server.ts:109`) et le port moteur n'est pas routé (« not routed », `deploy/controlplane/manifest.yml`). `verifyAndMark` sonde le moteur en direct (`IMPOSTER_URL` + `info.path`) et marque `live` un mock que le consommateur externe ne peut pas atteindre — exactement la classe de bug « faux live » déjà corrigée pour REST.
*Recommandation* : générer les fichiers réponse SOAP depuis les rows Responses ; préfixer/réécrire le path SOAP sous `/m/<slug>` (ou élargir le proxy avec une table de routage slug→path et la documenter). Effort **M**.

**[Majeur] `fork` perd les documents source et les attributs chaos.** `onFork` copie les services avec `columns('ID','name','protocol','source','sourceUri','basePath')` (`admin-service.ts:553-557`) : `spec`, `wsdl`, `edmx`, `csn`, `apiKey` sont perdus. Un fork de service SOAP a `protocol='soap'` mais `wsdl=null` → `buildServiceConfig` bascule en REST (`admin-service.ts:53`) : le fork déployé ne ressemble plus à l'original. Les réponses copiées omettent `fail` et `priority` (`admin-service.ts:567-576`) ; idem `onDuplicate` qui omet `fail` (`admin-service.ts:201-210`).
*Recommandation* : copier toutes les colonnes (ou `SELECT *` épuré des clés) et ajouter un test de parité fork↔source. Effort **S**.

**[Majeur] `ConfigVersions` est un versionnage écriture seule.** `configYaml` n'est écrit qu'à `generateConfig` (`admin-service.ts:353-358`) et n'est **jamais relu** (grep : unique occurrence). `deploy` ne snapshotte pas et reconstruit sa propre config (`admin-service.ts:384`) : la config réellement déployée peut ne correspondre à aucune révision. Pas de rollback, pas de diff.
*Recommandation* : snapshotter dans `deploy` (et marquer la révision déployée), ou assumer « audit visuel seul » dans la doc du service. Effort **S**.

## 3. Duplication entre convertisseurs (Q2)

**[Majeur] Deux générateurs de config Imposter parallèles, dont un à moitié mort en production.** `openapiToImposter` produit `{config, files, endpoints, report}` (`openapi-to-imposter.ts:224-262`), mais les deux seuls appels runtime (`admin-service.ts:497, 631`) ne consomment que `endpoints` et `report` — `config` et `files` du chemin spec-direct ne sont jamais écrits en production : la config canonique est toujours reconstruite depuis la DB par `model-to-imposter.ts`. Le pipeline réel est donc spec → endpoints(DB) → config, et la moitié « config » du transform spec-direct n'existe que pour les tests golden.
Duplication concrète à factoriser :
- `extOf` ×2 : `model-to-imposter.ts:24-28` vs `openapi-to-imposter.ts:28-33` (divergence : `html` géré d'un seul côté) ;
- `fileSlug` ×3 avec **sémantiques différentes** : `model-to-imposter.ts:30-32` (naïf), `openapi-to-imposter.ts:39-45` et `wsdl-to-imposter.ts:46-52` (durcis anti-traversal, copiés-collés à l'identique) ;
- dérivation WSDL→endpoints dupliquée intégralement entre `onApplyWsdl` (`admin-service.ts:524-533`) et `onImportWsdl` (`admin-service.ts:750-764`) ;
- boilerplate « INSERT projet puis double re-SELECT project/service » ×3 (`admin-service.ts:660-674`, `722-734`, `775-782`) ; recalcul `statusCriticality` + re-SELECT ×5.
*Recommandation* : un module `lib/transform-common.ts` (fileSlug durci unique, extOf, dérivation WSDL→endpoints) ; réduire `openapiToImposter` à spec→endpoints+report (ou documenter que config/files sont des artefacts de test). Effort **M**.

## 4. Gestion d'erreurs (Q3)

Globalement **cohérente** : validations d'entrée systématiques par `req.reject(400|404)` (25 occurrences, mêmes formulations), pas de mélange `throw`/`req.error`. Points résiduels :
- **[Mineur]** `edmxToCsn(...).catch(() => null)` avale la cause réelle ; l'utilisateur reçoit « EDMX conversion failed » sans détail (`admin-service.ts:699-700`). Logger l'erreur au minimum. Effort **S**.
- **[Mineur]** `onImportWsdl`/`onApplyWsdl` n'encapsulent pas `parseWsdl` dans un try/catch (contrairement à `loadSpec` lignes 488-493) : un XML pathologique qui fait jeter fast-xml-parser ressort en 500 brut (`admin-service.ts:522, 746`). Effort **S**.
- **[Mineur]** `onConvertWsdlToOpenApi` retourne `'{}'` pour un wsdl absent au lieu d'un 400, et un faux document « Invalid WSDL » en cas d'erreur (`admin-service.ts:786-794`) — contrat silencieux acceptable pour une preview, à documenter côté UI. Effort **S**.
- **[Mineur]** `error-templates.ts` n'est utilisé que par `addErrorVariant` (usage conforme à son intention) ; mais `ERROR_CODES` (`error-templates.ts:18`) n'est consommé par aucun code de prod (tests uniquement) — la liste du dropdown vit donc en double côté front. Effort **S**.

## 5. supervisor / engine-controller / imposter-proxy (Q4)

**[Majeur] `EngineController` n'a aucune supervision du child — et la classe qui sait le faire est du code mort.** `spawnChild` n'attache ni `on('exit')` ni `on('error')` (`engine-controller.ts:93-104`) :
- crash JVM (OOM avec `-Xmx512m`, kill CF) → `IMPOSTER_URL` reste positionné, le proxy `/m` répond 502, tous les statuts `live` deviennent mensongers, aucun redémarrage ;
- un échec de `spawn` (EACCES, ENOMEM) émet `error` sans listener → exception non interceptée susceptible d'abattre le contrôle-plane entier.
Pendant ce temps, `supervisor.ts` (104 l., restart avec back-off, états, spawner injectable, couvert par `test/supervisor*.test.ts`) **n'est importé par aucun code de production** (grep : tests uniquement). C'est l'over-engineering inversé typique : l'abstraction testée existe, le code réel ne s'en sert pas.
*Recommandation* : brancher la logique de supervision dans `EngineController` (ou composer les deux), sinon supprimer `supervisor.ts`. Effort **M**.

**[Majeur] `reload()` est une course non protégée.** `stop()` envoie SIGTERM sans attendre la sortie, `reload()` dort 250 ms fixes puis respawn sur le **même port** (`engine-controller.ts:114-125`). Si la JVM met >250 ms à libérer le port, le nouveau child échoue à binder et `waitReady` consomme ses 30 s → service marqué `error` alors que la config est bonne. Deux `deploy` concurrents (aucun mutex, `admin-service.ts:390`) peuvent spawner deux JVM : l'une devient orpheline (zombie détenant le port). Pas non plus d'escalade SIGKILL.
*Recommandation* : attendre l'événement `exit` avant respawn, sérialiser les reloads (file/mutex de promesses), escalade SIGKILL après timeout. Effort **M**.

- **[Mineur]** `isolateJar` ne recopie jamais le jar si `dest` existe (`engine-controller.ts:58`) : une montée de version d'`imposter.jar` est silencieusement ignorée tant que `/tmp` survit. Effort **S**.
- **[Mineur]** Chemins par défaut en dur d'une machine de dev : `/tmp/jdk-21.0.11+10-jre/bin/java`, `/tmp/imposter-4.9.2.jar` (`engine-controller.ts:43-44`) alors que le dépôt embarque `.imposter-runtime/{jre,imposter.jar}` ; le fallback devrait viser `.imposter-runtime/`. Effort **S**.
- **[Mineur]** `imposter-proxy.ts` : pas de timeout upstream (moteur suspendu = client suspendu indéfiniment), pas de `proxyReq.destroy()` sur abort client, headers hop-by-hop (`connection`, `transfer-encoding`) relayés tels quels (`imposter-proxy.ts:42-67`). Effort **S**.
- **[Mineur]** Handler SIGTERM : `process.exit(0)` immédiat après le `kill` du child (`server.ts:70-75`) — pas d'arrêt gracieux CAP ni d'attente de terminaison JVM. Effort **S**.
- **[Mineur]** La communication contrôleur→reste du monde passe par la mutation de `process.env.IMPOSTER_URL` (`engine-controller.ts:110`) — canal global implicite, fragile en tests parallèles. Effort **S**.

## 6. Code mort, abstractions inutiles, commentaires obsolètes (Q5)

Vérifié par grep (production hors tests) :
- **[Majeur]** `supervisor.ts` entier : jamais importé hors tests (voir §5).
- **[Majeur]** `createMockStore`/`odata-mock.ts` : jamais utilisé au runtime (voir §2) ; au passage il fuit une connexion `cds.connect.to('mockstore-N')` et un fichier temp par appel (`odata-mock.ts:86-96`), jamais libérés.
- **[Mineur]** `removeServiceConfig` (`config-writer.ts:63-65`) : jamais appelé en prod — alors qu'il **devrait** l'être au DELETE d'un service / renommage (voir §7) ; en plus il n'utilise pas `resolveWithin` (voir §9).
- **[Mineur]** `debounce` (`config-writer.ts:96-105`) : « le debounce du design » n'est branché nulle part (il n'existe aucun watcher) ; utilisé seulement par son test. Supprimer ou implémenter le watcher.
- **[Mineur]** `GeneratedFile` (`wsdl-to-imposter.ts:14`) : alias re-export consommé par personne ; `BuildSoapOptions.wsdlFileName` (`wsdl-to-imposter.ts:31-34`) : option exercée uniquement par les tests.
- **[Mineur]** Commentaire mensonger : « the generic provider reads it at serve time » (`admin-service.ts:690-692`) — rien ne le lit. Commentaire faux sur la visibilité de `deploying` (voir §8).
- **[Mineur]** `repro-engine.mts` à la racine : artefact de debug de la séquence deploy/reload (il rejoue start → write → reload → probe avec les vrais modules). Son contenu est désormais couvert par `test/engine/embedded-reload.test.ts` (mêmes étapes, assertions en plus). **Raison d'être : script de reproduction du bug « reload ne resservait pas la config » pendant le pivot embarqué ; il aurait dû être supprimé une fois le test écrit.** À supprimer ou déplacer sous `test/engine/` en le convertissant. Effort **S**.

## 7. Cohérence slug / config-dir

**[Majeur] Le slug de service n'est pas persisté : URLs instables et collisions runtime.** `serviceSlug(service.name)` est recalculé à chaque deploy (`admin-service.ts:342, 384`) alors que `Services` n'a pas de colonne slug (`db/schema.cds:15-30`, seuls les Projects en ont une) :
1. deux services homonymes (projets différents) écrasent silencieusement le même répertoire au deploy runtime — la désambiguïsation `-2` n'existe **que** dans le chemin boot (`admin-service.ts:440-448`), pas dans `onDeploy` ;
2. au boot, l'attribution `slug` vs `slug-2` dépend de l'ordre du `SELECT` non trié (`admin-service.ts:433-435`) : les URLs publiques de deux services homonymes peuvent **permuter d'un redémarrage à l'autre** ;
3. renommer un service change son slug : l'ancien répertoire config continue d'être servi jusqu'au prochain boot (rien n'appelle `removeServiceConfig`).
*Recommandation* : colonne `Services.slug` unique, calculée à la création, utilisée partout ; nettoyage du config-dir au rename/delete. Effort **M**.

## 8. Transactions & atomicité (Q7)

**[Majeur] Le commentaire fondateur de `onDeploy` repose sur un modèle transactionnel faux, et les effets de bord vivent dans la transaction ouverte.** Les requêtes `cds.ql` d'un handler s'exécutent dans la transaction managée de la requête (commit à la fin de l'action). Donc :
- le `UPDATE status='deploying'` (`admin-service.ts:380`) n'est **pas** visible d'une lecture concurrente avant commit, contrairement à ce que promet le commentaire lignes 378-379 ; et au commit, il a déjà été écrasé par `live|error` ;
- un crash mi-deploy **rollback** la transaction : le statut revient à sa valeur d'avant, il ne reste jamais « stuck in deploying » — la moitié de la justification de `reconcileDeployed` (`admin-service.ts:467-469`) traite un état quasi impossible ;
- surtout : écriture FS (`writeServiceConfig`), restart JVM (`reload()`, jusqu'à 30 s de `waitReady`) et probes HTTP s'exécutent **dans** la transaction ouverte (`admin-service.ts:385-396`) — verrou d'écriture SQLite/transaction Postgres tenu pendant des secondes, et si l'UPDATE final échoue, rollback DB mais config-dir écrit et moteur redémarré : états divergents sans compensation.
*Recommandation* : deploy en deux phases — transaction courte qui commit `deploying`, puis travail FS/moteur/verify hors transaction (tx dédiée pour le verdict final). Corriger les commentaires. Effort **M**.

- **[Mineur]** `uniqueSlug` : TOCTOU entre le SELECT de vérification et l'INSERT (`admin-service.ts:797-806`) — deux imports concurrents du même nom finissent en 500 brut via `@assert.unique` ; et jusqu'à 999 SELECTs en boucle. Effort **S**.
- **[Mineur]** `importOpenApi` persiste `basePath: '/'+slug` (`admin-service.ts:652`) alors que le mock est servi sous `/m/<slug>` (`admin-service.ts:631`) — donnée trompeuse affichée à l'utilisateur ; `applySpec` ne la met pas à jour. Effort **S**.
- **[Mineur]** `applySpec`/`applyWsdl` laissent le statut `live` alors que la config déployée est désormais périmée — pas de notion de staleness (`admin-service.ts:507, 535`). Effort **S**.

**[Majeur] Course au boot sur la topologie CF réelle : la régénération s'exécute avant le déploiement du schéma in-memory.** `cds.emit('served')` exécute les listeners **séquentiellement dans l'ordre d'enregistrement** (`node_modules/@sap/cds/lib/index.js:25-31`, chaîne de promesses `reduce`). `server.ts` enregistre le handler moteur (qui appelle `regenerateAllConfigs()` → `SELECT from Services`) ligne 30, **avant** le handler `DEPLOY_IN_MEMORY` (`deploy('*')`, lignes 80-91) qui crée le schéma. Or le manifest CF de prod active précisément `CDS_ENV: cf-poc` (sqlite `:memory:`) + `DEPLOY_IN_MEMORY: "true"` (`deploy/controlplane/manifest.yml`). Au boot CF : `regenerateAllConfigs` échoue (« no such table »), l'erreur est avalée en log (`server.ts:48-52`), `deployed=[]` — la promesse « container disposable, config-dir reconstruit depuis la DB » (`server.ts:40-42`) est inopérante sur l'environnement pour lequel elle a été conçue.
*Recommandation* : déplacer le bloc `DEPLOY_IN_MEMORY` avant l'enregistrement du handler moteur, ou fusionner les deux dans un seul handler ordonné (deploy → regenerate → start). Effort **S**.

## 9. Sécurité résiduelle (Q8)

- **[Majeur]** `removeServiceConfig` fait `rm(join(rootDir, slug), {recursive, force})` **sans** `resolveWithin` (`config-writer.ts:63-65`) — contrairement à `writeServiceConfig` juste au-dessus. Un slug contenant `../` y provoquerait une suppression récursive hors du config-dir. Atténuation actuelle : la fonction est morte et les slugs passent par `slugify(strict)` ; mais c'est exactement le genre de sink qu'un futur appel (delete service, cf. §7) réactiverait. Ajouter le garde avant tout branchement. Effort **S**.
- **[Mineur]** `regenerateConfigDir` fait `rm -rf` du `rootDir` sans garde-fou (`config-writer.ts:76`) : `IMPOSTER_CONFIG_DIR` mal configuré (`/`, `$HOME`) → destruction récursive au boot. Exiger un marqueur (ex. fichier `.imposter-config-root`) ou refuser les chemins trop courts. Effort **S**.
- **[Mineur]** Contenu non borné : les actions `LargeString` (`spec`, `wsdl`, `edmx`, `content`) n'ont aucune limite applicative ; `detectSpecKind` ne lit que 4000 chars (`detect.ts:10`) mais `parseWsdl`/`loadSpec`/`cds.import` parsent le document entier. La seule protection est la limite du body-parser CAP — à fixer explicitement et à documenter. Noter que `yaml` v2 limite les alias (anti billion-laughs) et que les regex des parsers (`detect.ts:17,22,30`, `wsdl-to-openapi.ts:55`) sont linéaires — **pas de ReDoS identifié**. Injection YAML : `toImposterYaml` passe par `YAML.stringify` (quoting correct) — pas de concaténation de YAML brut trouvée. Effort **S**.
- **[Mineur]** `/healthz` expose l'URL interne du data-plane (`server.ts:95`) ; faible, mais inutile publiquement. Effort **S**.
- **[Mineur]** `edmx.ts` laisse un répertoire temp par import (`mkdtemp` sans nettoyage, `edmx.ts:50-54`). Effort **S**.

## 10. Typage (Q6)

**[Majeur] cds-typer est configuré mais inutilisé : 60 casts `as` et des interfaces manuelles qui divergent déjà.** Le projet a tout en place — `@cds-models/AdminService` généré, imports map `#cds-models/*` (`package.json`), `CDS_TYPESCRIPT=true` — mais **aucun** fichier de `srv/` n'importe `#cds-models` (grep). À la place : interfaces manuelles `ServiceRow` (`admin-service.ts:36-45`), `ResponseData`/`EndpointData`/`ResponseRow` (`admin-service.ts:100-123`) et ~60 casts `as`. La divergence est déjà observable : `onDuplicate` perd `fail` parce que sa copie manuelle des champs ne le liste pas (`admin-service.ts:201-210`). Les casts structurels anonymes de `probeTarget` (`admin-service.ts:81-84`) signalent qu'une union discriminée `ImposterConfig | SoapConfig` propre manque dans `types.ts`.
*Recommandation* : migrer les handlers vers les types `#cds-models` (au moins pour `req.data` et les rows), ajouter le discriminant sur l'union de configs. Effort **M**.
Point positif : zéro `any` dans tout `srv/`, et `types.ts` est cohérent et minimal pour le pipeline de transform.

## 11. Performance

**[Majeur] N+1 systématique dans les after-READ.** `afterReadProjects` : 2 requêtes par ligne (`admin-service.ts:266-273`) ; `afterReadServices` : 3 par ligne (`admin-service.ts:298-304`) ; `afterReadEndpoints` : 1 par ligne, et compte en rapatriant **toutes** les lignes pour faire `.length` au lieu d'un COUNT (`admin-service.ts:175`). Ces handlers tournent sur *chaque* READ, y compris value-helps et `$select` partiels. Sur une List Report paginée à 30 lignes : ~90 requêtes.
*Recommandation* : requêtes agrégées groupées (`GROUP BY project_ID` / `service_ID`) en une passe par handler, et court-circuit quand les colonnes calculées ne sont pas demandées. Effort **M**.

---

## Refactorisations proposées (ordre valeur/effort décroissant)

1. **Corriger l'ordre des listeners `served`** (fusionner deploy-in-memory + régénération + start dans un seul handler). Motivation : restaure la promesse « container disposable » sur CF. Fichiers : `srv/server.ts`. Risque : faible. **S**
2. **Trancher matchRule/priority/isTemplate** : soit câbler (readEndpoints complet + orderBy + matchers Imposter), soit supprimer colonnes/actions/UI. Motivation : supprimer une UI mensongère, plus gros écart promesse/réalité. Fichiers : `srv/admin-service.ts`, `srv/lib/model-to-imposter.ts`, `db/schema.cds`, `srv/admin-service.cds`, annotations front. Risque : moyen (migration de données si suppression). **M**
3. **Persister `Services.slug`** + nettoyage config-dir au rename/delete (brancher `removeServiceConfig` après ajout du garde `resolveWithin`). Motivation : URLs stables, plus d'écrasement silencieux. Fichiers : `db/schema.cds`, `srv/admin-service.ts`, `srv/lib/config-writer.ts`. Risque : moyen (migration). **M**
4. **Superviser le moteur embarqué** : handlers `exit`/`error`, mutex de reload, attente de sortie + SIGKILL — en réutilisant `ImposterSupervisor` (sinon le supprimer). Motivation : fin des zombies/statuts mensongers après crash JVM. Fichiers : `srv/lib/engine-controller.ts`, `srv/lib/supervisor.ts`, `srv/server.ts`. Risque : moyen (timing tests engine). **M**
5. **SOAP réel** : générer les réponses depuis la DB et servir sous `/m/<slug>`. Motivation : l'édition SOAP devient effective et le mock devient publiquement joignable. Fichiers : `srv/lib/wsdl-to-imposter.ts`, `srv/admin-service.ts`, `srv/server.ts`. Risque : moyen (compat WSDL/clients SOAP). **M**
6. **Fork/duplicate complets** (toutes colonnes) + test de parité. Fichiers : `srv/admin-service.ts`. Risque : faible. **S**
7. **Purge du code mort** : `debounce`, `GeneratedFile`, `ERROR_CODES` (ou le sourcer depuis le CDS), `repro-engine.mts`, lignes `void`, commentaires faux (deploying, generic provider). Fichiers : `srv/lib/config-writer.ts`, `srv/lib/wsdl-to-imposter.ts`, `srv/lib/error-templates.ts`, racine. Risque : nul. **S**
8. **Agréger les compteurs after-READ** (GROUP BY, COUNT). Fichiers : `srv/admin-service.ts`. Risque : faible (tests UX existants). **M**
9. **Deploy en deux phases hors transaction** + commentaires corrigés. Fichiers : `srv/admin-service.ts`. Risque : moyen (sémantique des erreurs OData). **M**
10. **Factoriser le pipeline convertisseurs** (`fileSlug`/`extOf` uniques, dérivation WSDL→endpoints partagée, boilerplate import). Fichiers : `srv/lib/*`, `srv/admin-service.ts`. Risque : faible (golden tests en garde). **M**
11. **Adopter `#cds-models`** dans les handlers, union discriminée des configs. Fichiers : `srv/admin-service.ts`, `srv/lib/types.ts`. Risque : faible. **M**
12. **Décision OData** : retirer le deploy pour `protocol=odata` (S, honnêteté immédiate) ou implémenter le generic provider routé (L). Fichiers : `srv/server.ts`, `srv/admin-service.ts`, `srv/lib/odata-mock.ts`. Risque : élevé côté L (multi-stores, cycle de vie). **S/L**