<!-- Dossier de review Imposter Lab — pièce 02. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 02 — Qualité réelle des tests backend**
> Contre-expertise adversariale sur les assertions porteuses : **5 confirmés, 2 nuancés, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/tests-backend.verdicts.md`.

---

# Audit — Qualité réelle des tests backend (POC Imposter Lab)

Périmètre lu intégralement : 35 fichiers `test/*.test.ts` + 3 helpers (`dataplane-stub.ts`, `monkey-lib.ts`, `demoniac-lib.ts`), `test/engine/**` (harness + 6 suites + fixtures), `test/http/AdminService.http`, scripts `test`/`test:engine` de `package.json`, et les sources `srv/lib/*.ts`, `srv/admin-service.ts`, `srv/server.ts` pour la matrice de couverture.

## 0. Verdict global (nuancé, puis impitoyable)

D'abord l'honnêteté : **cette suite est bien au-dessus de la moyenne du code généré par IA**. Les batteries fuzz seedées (`monkey-lib.ts` PRNG mulberry32, seed dans chaque message d'assertion), les invariants de propriété (déterminisme, pas de traversal, statuts finis), le stub data-plane honnête (`dataplane-stub.ts`) et les tests engine LIVE contre le vrai jar sont du vrai travail. Plusieurs « gaps » suggérés en entrée d'audit sont en réalité couverts : les actions Responses (duplicate/addErrorVariant/toggleTemplate/moveUp/moveDown) le sont dans `test/AdminService.ux.test.ts:41-92` et `test/AdminService.validation.deep.test.ts:153-211`, `fork` dans `AdminService.test.ts:86-100` + `AdminService.deep.test.ts:30-41`, `applySpec/applyWsdl` dans 4 fichiers, le supervisor en crash/maxRestarts dans `supervisor.deep.test.ts`, la concurrence-ish via `demoniac.front`.

Maintenant l'impitoyable. Les trois problèmes structurants :

1. **La suite teste massivement du code que le produit n'exécute pas** (supervisor mort, prototype OData non câblé) pendant que le code qui tourne vraiment en production (`engine-controller.ts`, `server.ts`, `deploy-verify.ts` en unitaire) est quasi nu.
2. **Aucun test ne couvre la sémantique end-to-end de la feature « variantes de réponse »** — qui est, vérification source à l'appui, un no-op au déploiement (cf. C3). 700 tests verts, et la moitié du modèle de données (`priority`, `matchRule`, `isTemplate`, réponses 2..n) n'atteint jamais la config Imposter générée. C'est la définition même d'une suite qui donne une fausse confiance.
3. **Le chiffre vitrine est faux et l'organisation illisible** : `doc/ui-ux-status.md:4` annonce « 376 tests verts » alors que le même fichier dit « **714 tests** (687 + 27 engine) » à la ligne 22. Le décompte réel (statique) est ~690 tests `test/*.test.ts` + ~33 engine, dont **310 sont des itérations seedées de ~18 fonctions de scénario** (60 monkey.back + 140 demoniac.back + 40 monkey.front + 70 demoniac.front) et au moins ~60 sont des doublons quasi mot pour mot.

---

## 1. Test theater — assertions tautologiques ou incapables d'échouer

### [Majeur] Réplique inline au lieu de la source — `test/regression-guards.deep.test.ts:140-160`
Les 4 tests `BUG-criticality-*` testent une **copie locale** de `statusCriticalityOf` (lignes 142-144 : « Replica of the private statusCriticalityOf from admin-service.ts »). Le commentaire « If the source mapping changes the tests fail immediately, which is the point » est **factuellement faux** : si `srv/admin-service.ts:96-98` régresse, ces 4 tests restent verts puisqu'ils n'importent rien de la source. Atténuation honnête : les tests handler-level `BUG-criticality-live-read`/`draft-read` (lignes 332-354) couvrent réellement le mapping via HTTP — les 4 tests unitaires sont donc à la fois tautologiques ET redondants.
**Recommandation** : supprimer les 4 tests lignes 146-160, ou exporter `statusCriticalityOf` et tester la vraie fonction. **Effort : S**

### [Majeur] Invariant « rien ne s'échappe » qui ne peut pas détecter une fuite — `test/demoniac.back.test.ts:157-162`
Le cas `cw` affirme `for (const f of onDisk) assert.ok(isUnder(root, f), 'FILE ESCAPED ROOT')` où `onDisk = await walkFiles(root)`. Or `walkFiles` (demoniac-lib.ts:69-87) construit chaque chemin par `join(d, name)` en partant de `root` : **par construction tout résultat est sous root**. Un fichier réellement écrit hors de root (le bug que l'invariant prétend chasser) ne serait jamais listé, donc jamais détecté. Comparer avec `maniac.deep.test.ts:126` qui fait le bon contrôle (`assert.rejects(stat(join(tmpdir(), 'PWNED')))`). En prime, ligne 161 : le commentaire « a clearly-safe slug must have produced its dir » est suivi de… `break;` sans aucune assertion.
**Recommandation** : remplacer par un `stat` négatif sur des cibles hors-root connues (`../escape`, `/abs/p`) comme dans maniac E2, et ajouter l'assertion manquante sur le slug sûr. **Effort : S**

### [Mineur] Disjonction toujours vraie — `test/demoniac.back.test.ts:64`
`assert.ok(children[0].killed || sup.state === 'stopped', …)` : la ligne 59 vient d'asserter `sup.state === 'stopped'`, donc le second membre est toujours vrai ; l'assertion ne peut pas échouer. **Recommandation** : asserter `children.at(-1).killed === true` seul. **Effort : S**

### [Mineur] Tests d'auth qui avouent ne rien tester — `test/AdminService.validation.deep.test.ts:213-250`
Les tests 15 et 16 documentent eux-mêmes (lignes 216-220, 229-231) que l'auth dummy « ne peut pas » produire de 401, puis assertent `status < 500` et un 200 avec credentials. Ce sont des contrôles positifs sans valeur de régression : aucune régression d'autorisation ne les ferait échouer. **Recommandation** : supprimer le test 16 ; remplacer le 15 par un test avec `auth: 'mocked'` + utilisateur sans rôle, ou ne rien garder. **Effort : S**

### [Mineur] Triple échappatoire — `test/AdminService.import.deep.test.ts:222-234`
Test [9] : `expect(rejected || imported === 0 || imported === -1)` où `imported = res.imported ?? -1`. Le test passe si le serveur rejette, OU importe 0, OU renvoie n'importe quoi sans champ `imported`. Le seul échec possible est un 2xx avec `imported ≥ 1` ; un 200 silencieux avec une réponse malformée passe. Idem `validation.deep:184-192` (test 12) : l'assertion principale est conditionnelle (`if (res.status < 300)`). **Recommandation** : figer le contrat (le handler rejette 400 → asserter 400 exactement). **Effort : S**

### [Mineur] Code mort dans un test — `test/deploy.deep.test.ts:95-101`
`const svc = await GET(...)` jamais utilisé puis `void svc;` — reste de refactoring. **Effort : S**

---

## 2. La suite teste du code mort / un prototype non câblé

### [Critique] `srv/lib/supervisor.ts` est du code mort — testé par 15+ tests dans 3 fichiers
`grep` exhaustif : `ImposterSupervisor` n'est importé par **aucun** fichier de `srv/`, `app/` ou `deploy/` — uniquement par `test/supervisor.test.ts` (4 tests), `test/supervisor.deep.test.ts` (11 tests supervisor) et `test/demoniac.back.test.ts` (op `sup`, ~1/9 de 140 runs). Le vrai gestionnaire du data-plane en production est `EngineController` (`srv/server.ts:38-40` → `srv/lib/engine-controller.ts`), qui lui n'a **aucun test unitaire** : seulement 3 tests engine-gated dans `test/engine/embedded-reload.test.ts` qui s'auto-skippent sans jar. Détail piquant : `EngineController` n'a **pas** de redémarrage sur crash (un child JVM qui meurt reste mort jusqu'au prochain deploy) — la logique de restart/back-off soigneusement testée vit dans la classe que personne n'instancie.
**Recommandation** : décision produit — (a) brancher `ImposterSupervisor` dans `EngineController` (et garder les tests), ou (b) supprimer `supervisor.ts` + `supervisor.test.ts` + la section supervisor de `supervisor.deep.test.ts` + l'op `sup` de demoniac, et écrire des tests unitaires d'`EngineController` (fake spawn/fetch injectés — le pattern existe déjà). **Effort : M**

### [Critique] `srv/lib/odata-mock.ts` n'est référencé par aucun code de production — ~40 tests dessus, qui testent surtout le framework CAP
`createMockStore`/`synthesizeRows` ne sont importés par aucun fichier hors tests (grep : seuls `odata-provider.test.ts`, `odata-mock.deep.test.ts`, `odata-query.deep.test.ts`, `edmx.deep.test.ts`, `demoniac.back.test.ts` les utilisent). C'est le prototype R1 de `doc/architecture.md:373`, qui conclut lui-même que le hot-mount HTTP « n'est PAS viable » — et le fallback (montage au boot) **n'est pas implémenté**. Conséquence produit : un service `protocol='odata'` importé n'a aucun endpoint, et son deploy passe par `buildConfigFromModel` (`srv/admin-service.ts:53-56`) → config REST avec 0 resources. Pire pour la valeur des tests : `odata-query.deep.test.ts` (17 tests) et la moitié d'`odata-mock.deep.test.ts` construisent eux-mêmes des requêtes `cds.ql` (`SELECT.from(entity).where({ tag: { like: 'tag-%' } })`, lignes 93-95, 113-115…) : aucune URL OData n'est parsée, aucun code produit n'est dans la boucle hormis `importEdmx` + le seed — **ces tests vérifient le moteur SQL de `@cap-js/sqlite`**, pas Imposter Lab. Les intitulés « $filter startswith » sont trompeurs.
**Recommandation** : décision produit sur le provider OData. Si gelé : réduire à ~6 tests de caractérisation (importEdmx + synthesizeRows) et marquer le reste comme spike supprimé. Si câblé : tester via HTTP OData réel, pas via cds.ql. **Effort : M (tri) / L (câblage)**

### [Mineur] `debounce` et `removeServiceConfig` (config-writer.ts) sans usage production
Testés (`config-writer.test.ts:49-67`) mais jamais appelés par `srv/` (grep vide). La suppression d'un Service ne nettoie d'ailleurs jamais son dossier config — comportement non testé car non implémenté. **Effort : S**

---

## 3. Le trou béant : la sémantique end-to-end des variantes de réponse

### [Critique] `priority`, `matchRule`, `isTemplate` et les réponses 2..n n'atteignent JAMAIS la config déployée — et aucun test ne le voit
Lecture croisée des sources :
- `srv/lib/model-to-imposter.ts:51` : `const resp = endpoint.responses?.[0];` — **seule la première réponse** d'un endpoint est émise dans la config Imposter. `matchRule` et `isTemplate` ne figurent même pas dans le type `ResponseRow` (lignes 9-15).
- `srv/admin-service.ts:326-331` : `readEndpoints` sélectionne les réponses **sans `orderBy`** (ordre d'insertion DB) et sans la colonne `matchRule`.

Donc : `moveUp`/`moveDown` (U30) modifient un champ `priority` que le pipeline de déploiement **ne lit jamais** ; `addErrorVariant` crée une ligne avec `matchRule` (forceError) qui **n'est jamais émise** ; dupliquer une réponse ne change rien au mock servi. La feature est cosmétique de bout en bout. Les ~700 tests ne le détectent pas parce que chaque couche est testée isolément contre son propre comportement : `ux.test` vérifie que la ligne DB bouge, `transform.test`/`model-to-imposter.deep` vérifient `responses[0]`, et `demoniac.front:128-132` va jusqu'à entériner le vide (« U30 is intentionally a naive ±1 shift — priorities need NOT be distinct »). Il manque LE test qui aurait de la valeur : *« un endpoint avec une variante d'erreur + forceError produit une config à 2 réponses candidates, et le moveUp change la réponse servie »*.
**Recommandation** : écrire d'abord le test end-to-end (deploy d'un endpoint à 2 réponses → assert sur le YAML généré) en l'état — il documentera le no-op — puis décider : implémenter (resources multiples + `requestParams`/Imposter conditions, orderBy priority dans `readEndpoints`) ou retirer les actions de l'UI. **Effort : test S, fix L**

### [Majeur] `fork` perd silencieusement `spec`, `csn`, `wsdl`, `apiKey`, `fail`, `priority` — non testé
`srv/admin-service.ts:553-557` : les colonnes copiées des Services sont `ID, name, protocol, source, sourceUri, basePath` — un projet SOAP forké perd son WSDL (et `buildServiceConfig` retombera en REST), un projet OpenAPI forké perd son spec, la clé d'API saute. Lignes 567-576 : les Responses copiées omettent `fail` et `priority`. Les deux tests de fork existants (`AdminService.test.ts:86-100`, `AdminService.deep.test.ts:30-41`) n'utilisent que des services REST construits à la main, sans spec ni apiKey — ils ne peuvent pas voir la perte. Autre cas non testé : `fork` avec un `targetSlug` déjà pris (violation `@assert.unique` → probable 500 brut).
**Recommandation** : test P1 « fork d'un projet importé WSDL puis deploy de la copie » (échouera) + test du slug dupliqué. **Effort : S (tests), M (fix)**

### [Majeur] L'apiKey est ignorée pour les services SOAP — non testé
`srv/admin-service.ts:53-56` : la branche SOAP appelle `buildSoapConfig(slug, service.wsdl)` sans transmettre `service.apiKey` ; aucun bloc `security` n'est généré (contrairement au REST, `model-to-imposter.ts:74-80`). Aucun test ne pose d'apiKey sur un service SOAP. **Effort : S**

---

## 4. Doublons — cartographie des suites qui re-testent la même chose

| Doublon | Fichiers | Détail |
|---|---|---|
| Supervisor | `supervisor.test.ts` (4) ⊂ `supervisor.deep.test.ts` (11) | les 4 cas (start/crash+maxRestarts/stop SIGTERM/onState) sont intégralement re-testés dans le deep |
| Proxy | `imposter-proxy.test.ts` (5) ≈ `lib-extra.deep.test.ts:137-286` (7) | GET path, POST body, X-Api-Key présent/absent, 502 : 5/5 re-testés. L'en-tête de lib-extra (« All tests are NEW — they do not duplicate existing suites », ligne 3) est faux |
| config-writer | `config-writer.test.ts` ≈ `lib-extra.deep.test.ts:364-449` ≈ `supervisor.deep.test.ts:321-423` | le test « NUL byte isole le service en échec » existe **verbatim** dans `config-writer.test.ts:69-87` ET `supervisor.deep.test.ts:373-393` ; le « stale wipe » dans 2 fichiers |
| detect | `detect.test.ts` (7) + `lib-extra.deep §1` (14) + `maniac F1-F3` + ops fuzz | ~25 cas nommés + fuzz pour 28 lignes de logique (`detect.ts:9-37`) — le module le plus sur-testé du repo |
| WSDL/SOAP service | `AdminService.soap.test.ts` ≈ `AdminService.import.deep.test.ts` [4],[7],[8],[11],[15] | importWsdl, applyWsdl bank→pet, convertWsdlToOpenApi, rejet WSDL vide : chacun testé 2× au même niveau HTTP |
| buildSoapConfig | `wsdl-to-imposter.test.ts` (14) ≈ `wsdl.deep.test.ts` tests 20-25 | plugin soap, wsdlFile défaut, 1 resource/op, namespace SOAP 1.1 re-testés |
| chaos/security YAML | `transform.test.ts:214-257` ≈ `model-to-imposter.deep.test.ts:104-231` ≈ `regression-guards.deep.test.ts:59-132` | `delay:{exact}` / omission à 0 / forme simple requestHeaders testés 3× |
| error-templates | `error-templates.test.ts` ⊂ `lib-extra.deep §3` + ops `errtpl` monkey/demoniac | |
| uniqueSlug -2 | `AdminService.deep.test.ts:17-28` = `AdminService.import.deep.test.ts:237-248` | quasi identiques |
| applySpec | `AdminService.test.ts:255-286` + `AdminService.deep.test.ts:43-62` + `demoniac.front` applyGuard | 3 niveaux, dont 2 redondants |

**[Majeur]** Au total ~60 tests redondants. Coût réel : temps d'exécution (6 fichiers AdminService.* bootent chacun un serveur CAP complet — 11 `cds.test()` au total, séquentiels) et bruit lors d'une régression (10 tests rouges pour 1 cause). **Recommandation** : plan de fusion §7. **Effort : M**

---

## 5. Smells d'infrastructure

### [Majeur] `--test-force-exit` masque des fuites de handles ; 11 boots CAP séquentiels — `package.json:29-30`
`dataplane-stub.ts:29-44` crée un serveur singleton jamais fermé (`server.unref()` + pas de `stop` appelé) ; les serveurs `cds.test()` (11 fichiers) ne sont pas arrêtés ; sans `--test-force-exit` le process pendrait. C'est un choix assumé mais il masquerait aussi un vrai handle leak du produit. `--test-concurrency=1` est nécessaire pour deux raisons documentées : (a) les fichiers se partagent `process.env.IMPOSTER_URL`/`IMPOSTER_CONFIG_DIR` mutés à chaud (`deploy.deep.test.ts:126-138` fait `delete process.env.IMPOSTER_URL` en plein test), (b) la race du jar partagé (ci-dessous). `supervisor.deep.test.ts:115-158` monkey-patche `global.setTimeout` — fragile dès que la concurrence remonte.
**Recommandation** : un helper de boot partagé par domaine (4 boots au lieu de 11), inject d'IMPOSTER_URL par paramètre plutôt que par env muté, fermer le stub dans un `after` global. **Effort : M**

### [Majeur] Harness engine : runtime hardcodé sur `/tmp` alors que le repo bundle `.imposter-runtime/` — skip silencieux à 100 %
`test/engine/harness.ts:24-25` et `srv/lib/engine-controller.ts:43-44` : défauts `'/tmp/jdk-21.0.11+10-jre/bin/java'` et `'/tmp/imposter-4.9.2.jar'`. Or le repo contient `.imposter-runtime/imposter.jar` + `.imposter-runtime/jre/` (vérifié par ls). Sur un clone frais ou en CI, `npm run test:engine` **passe au vert en skippant tout** (`rest.test.ts:10-11` enregistre un unique test `{skip:true}`). Les « 27 engine LIVE » de `doc/ui-ux-status.md:4` ne sont reproductibles que sur la machine d'origine.
**Recommandation** : faire pointer les défauts sur `.imposter-runtime/` (jar + jre du repo), et faire échouer (pas skipper) `test:engine` si le runtime est absent — le skip silencieux est acceptable dans `npm test`, pas dans la commande dédiée. **Effort : S**

### [Majeur] Race condition du jar isolé « réparée » par la sérialisation au lieu d'être corrigée — `harness.ts:48-54`
`isolatedJar()` copie le jar vers un dossier fixe partagé `/tmp/imposter-engine-jar` avec `if (!existsSync(dest)) copyFileSync(...)` : deux process de test parallèles peuvent lire un jar à moitié copié. `doc/ui-ux-status.md:44-46` confirme l'historique : « `test:engine` tournait sans `--test-concurrency=1` → 14/27 faux [échecs] » — le symptôme a été traité (sérialisation) mais pas la cause. **Recommandation** : copie atomique (tmp + rename) ou dossier par PID. **Effort : S**

### [Majeur] Des tests écrivent dans l'arbre du repo — pollution prouvée
`srv/admin-service.ts:21` : `CONFIG_ROOT` par défaut = `<repo>/.imposter-config`. Or `AdminService.ux.test.ts`, `regression-guards.deep.test.ts`, `AdminService.deep.test.ts`, `AdminService.soap.test.ts`, `AdminService.import.deep.test.ts`, `AdminService.validation.deep.test.ts` ne fixent **pas** `IMPOSTER_CONFIG_DIR` (contrairement à `AdminService.test.ts:9-10`, `deploy.deep:15`, `monkey.front:14`, `demoniac.front:13`, `deploy.reload:20-21`). Tout deploy déclenché par ces fichiers écrit dans le repo. Preuve sur disque : `.imposter-config/golive-svc/`, `deploy-crit-svc/`, `genconf-crit-svc/`, `liveread-svc/` correspondent exactement aux seeds `GoLive` (`ux.test:124`), `Deploy-Crit`, `GenConf-Crit`, `LiveRead` (`regression-guards:277-341`). **Recommandation** : mkdtemp + `IMPOSTER_CONFIG_DIR` dans un helper commun importé en tête de chaque fichier cds.test ; ajouter `.imposter-config/` au nettoyage. **Effort : S**

### [Mineur] Fixtures éclatées et couplage aux artefacts de déploiement
`wsdl-to-openapi.test.ts:9` lit `deploy/imposter/config/petservice.wsdl` — un test unitaire dépend d'un artefact de déploiement CF ; modifier le déploiement casse le test. Trois familles de WSDL pet co-existent (`test/engine/fixtures/mocks/pet.wsdl`, `deploy/imposter/config/petservice.wsdl`) et les suites AdminService lisent `test/engine/fixtures/mocks/bank.wsdl` (couplage unit ↔ engine, `AdminService.soap.test.ts:13`). **Recommandation** : dossier unique `test/fixtures/` ; `deploy/` n'est pas un répertoire de fixtures. **Effort : S**

### [Mineur] Tests front dans la batterie backend
`deploy.wiring.test.ts` (regex sur `manifest.json` + `app/annotations.cds`, dont un `slice(indexOf('annotate AdminService.Services'))` fragile ligne 37) et `diagnose-import.test.ts` (importe `app/admin/webapp/ext/ImportDiagnoseHandler.js`) sont des tests front statiques exécutés par `npm test` backend. Utiles, mais mal rangés et nommés. **Effort : S**

### [Mineur] `test/http/AdminService.http` — scaffold mort
24 requêtes manuelles au format REST-client avec des données générées (`name-20584369`…), jamais exécutées par aucun runner, partiellement obsolètes vis-à-vis des actions actuelles. **Recommandation** : le déplacer en doc ou le supprimer. **Effort : S**

---

## 6. Matrice de couverture réelle (module → tests → trous)

| Module (lignes) | Couvert par | Trous réels |
|---|---|---|
| `config-writer.ts` (105) | config-writer.test, lib-extra §4, supervisor.deep §2, maniac E1-E3, demoniac cw | sur-couvert (3× doublons) ; échec de `rename` ; `removeServiceConfig` jamais appelé en prod |
| `deploy-verify.ts` (79) | **aucun test unitaire dédié** ; indirect via deploy.deep (HTTP+stub) et engine/embedded-reload (gated) | le paramètre injectable `fetchImpl` (ligne 18) n'est utilisé par **aucun** test ; retries/delay, timeout/abort, `expectedStatus=404` (un mock modélisant 404 passe `ok` ligne 69 avant le check 404 ligne 70 — comportement jamais fixé), jointure d'URL avec slash final |
| `detect.ts` (37) | detect.test (7), lib-extra §1 (14), maniac F (3), ops fuzz | rien — sur-testé ~25 cas pour 28 lignes |
| `edmx.ts` (68) | edmx.deep (16), odata-provider, monkey op | échec `cds.import` (XML invalide) testé seulement via le 400 du handler ; namespace exotique |
| `engine-controller.ts` (161) | **uniquement** engine/embedded-reload.test (3 tests, auto-skip sans jar) | **le module de prod le moins testé** : `waitReady` timeout→false, `reload()` (kill+respawn, sleep 250), crash child post-ready (pas de restart — comportement non documenté par un test), `ensurePlaceholder`, `isolateJar`, port occupé, `IMPOSTER_JAVA_OPTS` |
| `error-templates.ts` (56) | error-templates.test (4), lib-extra §3 (7 exhaustifs), ops fuzz | rien |
| `imposter-proxy.ts` (68) | imposter-proxy.test (5), lib-extra §2 (7, 5 doublons) | headers hop-by-hop, upstream lent (timeout?), corps binaire, cible https réelle |
| `imposter-yaml.ts` (13) | imposter-yaml.deep (8) + partout | 2 wrappers d'une lib — 8 tests dédiés, c'est trop |
| `model-to-imposter.ts` (82) | transform.test, model-to-imposter.deep (31), regression-guards, maniac B2, monkey | **`responses[0]` only / matchRule / isTemplate jamais challengés** (cf. §3) |
| `odata-mock.ts` (105) | odata-provider (6), odata-mock.deep (17), odata-query.deep (17), demoniac synth | module **hors production** ; les tests exercent surtout cds.ql/SQLite |
| `openapi-to-imposter.ts` (262) | transform.test, openapi-to-imposter.deep (24), maniac A/B1/C1, monkey | `$ref` documenté comme non résolu (deep:87) mais pas de décision ; `allOf/oneOf`, `parameters`, headers de réponse |
| `supervisor.ts` (104) | supervisor.test (4), supervisor.deep (11), demoniac sup | **code mort** (cf. §2) |
| `wsdl-to-imposter.ts` (104) | wsdl-to-imposter.test (14), wsdl.deep 20-25, regression-guards, maniac D1 | apiKey ignorée (cf. §3) |
| `wsdl-to-openapi.ts` (134) | wsdl-to-openapi.test (6), wsdl.deep 1-19, regression-guards, maniac G1, demoniac | bon |
| `admin-service.ts` (814) | 6 fichiers AdminService.*, deploy.deep/reload, regression-guards §CDS, monkey/demoniac.front | fork à trous (§3), 2 deploys concurrents même service, deploy d'un service `odata` (config vide), champs micro-chart `live/draft/error/total/restCount/soapCount/odataCount` (`admin-service.ts:267-283`) jamais assertés, `uniqueSlug` sous concurrence (TOCTOU SELECT-puis-INSERT lignes 800-805), fallback >1000 |
| `server.ts` (122) | **zéro test direct** | `/healthz`, `/m` sans `IMPOSTER_URL` → 503 (lignes 116-124), `SERVE_UI_DIST`, `DEPLOY_IN_MEMORY`, orchestration boot (regenerate→start→reconcile, gestion d'erreur) — `deploy.reload.test.ts` appelle les méthodes du service directement, pas le câblage boot |

---

## 7. (a) Convention cible de nommage / organisation

```
test/
  unit/<module>.test.ts          # pur, sans cds.test ni réseau (1 fichier = 1 module srv/lib)
  service/admin.<domaine>.test.ts # cds.test, par domaine fonctionnel :
                                  #   admin.import.test.ts  (importSpec/OpenApi/Edmx/Wsdl + détection)
                                  #   admin.lifecycle.test.ts (generateConfig/deploy/reload/reconcile/ConfigVersions)
                                  #   admin.responses.test.ts (duplicate/variant/toggle/move + criticités)
                                  #   admin.validation.test.ts (404/400, contrats d'erreur)
  property/fuzz.<surface>.test.ts # batteries seedées (ex-monkey/demoniac/maniac), nom = surface :
                                  #   fuzz.converters.test.ts · fuzz.odata-api.test.ts · fuzz.stateful.test.ts
  security/guards.test.ts         # ex-maniac : traversal/DoS/NaN/collision (régression sécurité)
  engine/<sujet>.live.test.ts     # gated jar ; suffixe .live explicite
  fixtures/                       # unique (absorbe engine/fixtures/mocks ; deploy/ n'est plus une source)
  helpers/                        # dataplane-stub, fuzz-lib (fusion monkey-lib+demoniac-lib), cds-boot.ts
```
Règles : tout fichier `cds.test` importe `helpers/cds-boot.ts` (mkdtemp + IMPOSTER_CONFIG_DIR + stub + auth) ; suffixe `.live` = peut skipper, le reste ne skippe jamais ; un doublon assumé doit citer son test maître en commentaire, sinon il est supprimé.

**Plan de migration** (ordre sûr, ~1 session chacune) : 1) helper de boot + fix pollution repo (S) ; 2) fusion des doublons purs : supervisor.test→deep, imposter-proxy→lib-extra éclaté en unit/, config-writer 3→1, detect 3→1, error-templates 2→1, imposter-yaml→unit/ (M) ; 3) fusion AdminService.soap dans admin.import + admin.lifecycle ; AdminService.deep réparti (S) ; 4) renommages mécaniques + maj des deux scripts npm (S) ; 5) tri odata-* selon décision produit (M).

## 7. (b) Catalogue de tests backend à écrire

### admin-service.ts — lifecycle / deploy
- **P1** deploy d'un endpoint à 2 réponses (200 + variante 500/matchRule) → le YAML généré contient les 2 candidates et la règle forceError *(échouera : documente le no-op §3 et force la décision)*
- **P1** moveUp puis deploy → la réponse servie change *(échouera, même décision)*
- **P1** deux `deploy` simultanés (`Promise.all`) sur le même service → état final `live` unique, pas de config corrompue, pas de 500
- **P1** deploy d'un service `protocol='odata'` importé par EDMX → comportement défini (aujourd'hui : config REST 0 resource + probe sur basePath nu)
- **P2** delete d'un Service déployé → le dossier config est retiré (appeler enfin `removeServiceConfig`) ou comportement documenté
- **P2** `readEndpoints` retourne les réponses triées par `priority` (après fix)
- **P3** generateConfig pendant un deploy en cours (status `deploying`)

### admin-service.ts — fork
- **P1** fork d'un projet importé WSDL → la copie garde `wsdl` et son deploy produit `plugin: soap` *(échouera : admin-service.ts:553-557)*
- **P1** fork garde `spec`, `csn`, `apiKey`, et les Responses gardent `fail`+`priority` *(échouera : lignes 567-576)*
- **P1** fork avec `targetSlug` existant → 4xx propre, pas 500
- **P3** fork d'un projet vide (0 service)

### admin-service.ts — divers
- **P2** création concurrente de 5 projets de même nom (`Promise.all`) → slugs tous distincts, pas de 500 (TOCTOU `uniqueSlug`)
- **P2** `afterReadProjects` : asserter `live/draft/error/total`, `restCount/soapCount/odataCount` (jamais couverts)
- **P3** `uniqueSlug` au-delà de 1000 collisions → fallback timestamp

### deploy-verify.ts (unitaire, via `fetchImpl` injecté — enfin utilisé)
- **P1** 2 échecs puis succès → `ok:true` (compte exact des retries, respect de `delayMs`)
- **P1** fetch qui pend > `timeoutMs` → abort → `reason` « unreachable »
- **P1** table de vérité : 404→ko, 405→ok, 503→ko, 503+`expectedStatus:503`→ok, 200→ok
- **P2** `expectedStatus:404` (mock modélisant un 404) → fixer le contrat
- **P2** baseUrl avec slash final + probePath sans slash → URL correcte

### engine-controller.ts (unitaire, fake spawn + fake fetch)
- **P1** `waitReady` rend `false` après timeout (et deploy marque alors `error`)
- **P1** child qui exit immédiatement → `start()` rend `false`, pas de hang
- **P1** `reload()` : SIGTERM envoyé, nouveau spawn, `ensurePlaceholder` réécrit `__system`
- **P2** crash du child après ready → documenter l'absence de restart (ou brancher le supervisor et tester le restart)
- **P2** `isolateJar` : copie atomique, pas de re-copie si présente
- **P3** parsing `IMPOSTER_JAVA_OPTS` multi-options

### server.ts (via cds.test)
- **P1** `GET /m/...` sans `IMPOSTER_URL` → 503 `data_plane_not_ready`
- **P2** `GET /healthz` → 200 + `{status, dataPlane, embedded}`
- **P3** `SERVE_UI_DIST=true` → statiques montés ; `DEPLOY_IN_MEMORY=true` → schéma déployé

### wsdl-to-imposter.ts / model-to-imposter.ts
- **P1** service SOAP avec `apiKey` → bloc `security` dans la config *(échouera : admin-service.ts:53-56)*
- **P2** `buildConfigFromModel` avec plusieurs réponses → contrat explicite (aujourd'hui `[0]`)

### openapi-to-imposter.ts
- **P2** `$ref` interne vers `components/schemas` → résolu ou skip motivé (décision)
- **P3** `allOf`/`oneOf`, `headers` de réponse

### imposter-proxy.ts
- **P2** upstream qui ne répond jamais → timeout/502 (aujourd'hui : pend ?)
- **P3** corps binaire (gzip) byte-perfect ; en-têtes hop-by-hop

### Hygiène (préalables)
- **P1** fix pollution `.imposter-config` (helper boot) + fix défauts runtime `.imposter-runtime/` + `test:engine` qui échoue si jar absent
- **P2** corriger les 3 tautologies (§1) ; supprimer supervisor.test.ts ; corriger le headline « 376 tests » de `doc/ui-ux-status.md:4`