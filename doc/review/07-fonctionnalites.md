<!-- Dossier de review Imposter Lab — pièce 07. Source : audit automatisé multi-agents (2026-06-10), vérifié par contre-expertise adversariale. -->

> **Pièce 07 — Fonctionnalités négligées ou ambiguës**
> Contre-expertise adversariale sur les assertions porteuses : **2 confirmés, 5 nuancés, 0 réfuté** (aucun constat de ce dossier n'a été factuellement réfuté ; « nuancé » = vrai avec une précision/atténuation, détaillée en annexe).
> Annexe verdicts : `annexes/features-gap.verdicts.md`.

---

# Audit — Fonctionnalités essentielles négligées ou ambiguës (Imposter Lab / poc)

> Dimension : **fonctionnalités essentielles manquantes, à moitié câblées ou ambiguës**.
> Lecture seule. Chaque constat est référencé fichier:ligne réellement lu.
> Périmètre couvert : `srv/admin-service.cds`, `srv/admin-service.ts` (tous les handlers), `db/schema.cds`, `app/annotations.cds`, `app/admin/webapp/manifest.json`, i18n, `srv/lib/{engine-controller,supervisor,deploy-verify,config-writer}.ts`, `doc/state.md`, `doc/architecture.md`, `doc/legacy-handoff.md`, plus les handlers/fragments UI nécessaires à l'analyse.

## 1. Constat majeur : le protocole OData n'a aucun chemin de service réel

Le projet expose fièrement « REST / OData / SOAP » (`doc/state.md:9`, `app/annotations.cds:267-269` comptent `odataCount`), mais **OData est une coquille vide côté exécution** :

- `buildServiceConfig` (`srv/admin-service.ts:48-57`) ne connaît que deux branches : `soap+wsdl` → `buildSoapConfig`, **sinon** `buildConfigFromModel` (REST). Il n'existe **aucune branche `odata`**.
- Pour un service `odata`, l'import (`onImportEdmx`, `srv/admin-service.ts:693-735`) ne crée **aucun Endpoint** (il ne persiste que `edmx` + `csn`). Donc à `deploy`, `readEndpoints` renvoie `[]`, `buildConfigFromModel` produit une config REST **vide** (`srv/lib/model-to-imposter.ts:73`, `resources: []`), et `probeTarget` (`srv/admin-service.ts:81-92`) sonde `basePath + ''` — la racine. Le service peut donc être marqué `live` alors qu'il ne sert **rien**.
- Le « provider OData générique » censé être la capacité-pivot (R1) — `srv/lib/odata-mock.ts` — **n'est référencé nulle part au runtime** : `grep` sur `srv/` et `app/` (hors le fichier lui-même) ne renvoie **aucune** importation. Son propre en-tête (`srv/lib/odata-mock.ts:1-6`) le décrit comme pivotal mais le handoff confirme que le hot-mount HTTP « does NOT work » (`doc/legacy-handoff.md:78`).
- Le seed marque pourtant un service `odata` comme `live` (`db/data/imposter.lab-Services.csv` ligne `…223,odata,live`).

**Sévérité : Critique.** Une des trois fonctionnalités centrales annoncées est non fonctionnelle, mais l'UI et le statut prétendent le contraire. **Reco** : soit câbler `odata-mock.ts` (mount au boot, cf. la note R1), soit retirer OData de l'UI/du discours jusqu'à implémentation, soit au minimum empêcher un service odata sans endpoint d'être marqué `live` (faire échouer le probe). **Effort : L.**

## 2. Cycle de vie incomplet : on déploie mais on ne peut ni undeploy, ni arrêter, ni supprimer proprement

- **Pas d'action `undeploy` / `stop`.** Les actions sur `Services` se limitent à `generateConfig`, `deploy`, `applySpec`, `applyWsdl` (`srv/admin-service.cds:21-30`). Aucun moyen depuis l'UI de repasser un mock `live` → arrêté, ni de retirer sa config du moteur.
- **Suppression non cascadée vers le plan de données.** `removeServiceConfig` existe (`srv/lib/config-writer.ts:62-65`) mais **n'est appelée nulle part** (`grep` : seules références = sa définition + un test). Il n'y a **aucun handler `on/before('DELETE', Services)`** (`grep` sur `admin-service.ts` = 0). Donc supprimer un Service via Fiori efface les lignes DB mais **laisse sa config sur disque** et son **mock live orphelin** servi par le moteur jusqu'au prochain reboot. À noter : `regenerateConfigDir` (`srv/lib/config-writer.ts:72-90`) fait un `rm` global du dir au boot, ce qui « nettoie » indirectement — mais uniquement au redémarrage, pas à la suppression.
- **Pas de redémarrage manuel du moteur** exposé : `EngineController.reload()/stop()` (`srv/lib/engine-controller.ts:114-125`) ne sont accessibles que via `deploy` et les signaux process.

**Sévérité : Majeur.** Un control-plane qui déploie mais ne sait pas dé-déployer/supprimer laisse fatalement des mocks fantômes. **Reco** : ajouter `Services.undeploy()` (retire la config + reload), brancher un handler `before('DELETE', Services)` qui appelle `removeServiceConfig` + reload. **Effort : M.**

## 3. `ConfigVersions` : un historique en lecture seule sans aucune valeur d'usage

`ConfigVersions` est `@readonly` (`srv/admin-service.cds:47-48`) avec Insert/Update/Delete interdits (`app/annotations.cds:315-319`) et affiché en LineItem (`app/annotations.cds:309-313`). Mais :

- **Aucune action `restore`/`rollback`** vers une révision (aucune dans le `.cds`).
- **Aucun `diff`** entre révisions.
- **Aucun téléchargement** du `configYaml` : le champ `configYaml` n'est référencé dans **aucun** fichier UI (`grep configYaml app/admin/webapp` = 0).

Donc l'utilisateur voit une liste « Revision / Note / Created » purement décorative. `generateConfig` empile des snapshots (`srv/admin-service.ts:353-358`) que personne ne peut consulter ni réutiliser.

**Sévérité : Majeur.** Feature à moitié faite, typique : la table existe et se remplit, mais le `LargeString` qui en fait l'intérêt est inaccessible. **Reco** : exposer au minimum un téléchargement du YAML d'une révision, puis `restore(revision)`. **Effort : M** (download S, restore M).

## 4. Asymétrie import/export totale : on importe, on n'exporte jamais

4 entrées d'import (`importOpenApi/importEdmx/importWsdl/importSpec`, `srv/admin-service.cds:63-90`) mais **aucune action d'export** : pas d'export de la config Imposter générée, pas d'export de la spec retravaillée, pas d'export d'un projet complet pour partage. `grep` sur `export.*config|download|exportConfig` côté srv/UI ne renvoie que `CodeEditor.ts` et `imposter-yaml.ts` (non liés à un export utilisateur). C'est explicitement prévu dans le design (`doc/architecture.md:315` « URLs partageables/forkables + export/import du mock en fichier », `:363`) mais non implémenté. À noter que `fork` (`srv/admin-service.ts:542-609`) ne couvre que la copie **intra-instance** (même base), pas le partage inter-collègues.

**Sévérité : Majeur.** **Reco** : action `exportProject`/`exportConfig` renvoyant un bundle (YAML + specs) téléchargeable. **Effort : M.**

## 5. Pas de validation / dry-run / try-it / log d'accès exposés à l'UI

- **Aucun dry-run avant deploy** : `onDeploy` écrit directement le config-dir puis reload (`srv/admin-service.ts:384-390`). Aucune validation préalable n'est offerte.
- **Aucun try-it** depuis l'UI : le design en fait pourtant le différenciateur n°1 (`doc/architecture.md:302,315`), mais `grep` `try-it|/_spec|stoplight` côté `srv/` ne renvoie aucun endpoint. Le proxy `/m/**` (`srv/server.ts:109-119`) permet d'atteindre un mock manuellement, mais il n'y a pas de surface « tester cet endpoint » intégrée.
- **Aucun log de requêtes** exposé (le « live request log » du design, `doc/architecture.md:303`) : `grep` `LOG_SUMMARY|requestLog|sse|EventSource` côté srv = 0.
- **Aucun health-check du moteur exposé à l'UI** : `/healthz` existe (`srv/server.ts:94-95`) mais c'est la liveness du control-plane ; l'UI n'a pas de vue « moteur up/down ». Si le jar est down, l'utilisateur ne voit qu'un `deploy` qui bascule les services en `error` sans diagnostic clair (le `503` `data_plane_not_ready` de `srv/server.ts:113-116` n'est rendu que sur un appel `/m/**` direct).

**Sévérité : Majeur** (try-it/validation) / **Mineur** (health UI). **Reco** : action `validateConfig()` (dry-run sur le YAML), composant try-it (déjà conçu), endpoint statut moteur consommé par l'OVP. **Effort : L.**

## 6. Redondance des 4 entrées d'import — surface ambiguë, et 3 inutilisées par l'UI

Le `.cds` expose `importOpenApi`, `importEdmx`, `importWsdl` **et** `importSpec` (le sniffer) (`srv/admin-service.cds:63-90`). Or l'UI **n'appelle que `importSpec`** (`app/admin/webapp/ext/ImportHandler.ts:33`), qui re-dispatche en interne via `this.send(...)` (`srv/admin-service.ts:683-685`). Les 3 actions typées ne sont donc qu'un détail d'implémentation **exposé publiquement** dans le service OData, sans consommateur UI. Pour un utilisateur explorant l'API, c'est une surface ambiguë (« lequel j'appelle ? »).

De plus `applySpec` vs `applyWsdl` (`srv/admin-service.cds:27-29`) auraient pu être un seul `applySource(content)` sniffé comme `importSpec` ; le front choisit déjà la bonne action selon `protocol` (`app/admin/webapp/ext/fragment/ApiSection.ts:193-198`), ce qui duplique la logique de détection côté client.

**Sévérité : Mineur.** **Reco** : rendre `importOpenApi/Edmx/Wsdl` internes (non exposés) ou les documenter comme « avancé/typed », garder `importSpec` comme entrée canonique ; envisager un `applySource` unique. **Effort : S.**

## 7. Code mort / handlers UI orphelins (sur-ingénierie générée)

- **`MassLifecycleHandler.ts`** (184 lignes, `app/admin/webapp/ext/MassLifecycleHandler.ts`) **n'est référencé dans aucun manifest** (`grep MassLifecycle manifest.json` = 0). Il n'est cité que par `fragment/MassResult.fragment.xml`, lui-même **non référencé dans le manifest** non plus. Le commentaire des annotations confirme l'abandon : « The duplicate set used to come from the custom MassLifecycleHandler toolbar actions in the manifest, which were removed » (`app/annotations.cds:118-120`). C'est donc du code mort vivant.
- **`ImportDiagnoseHandler.ts`** (148 lignes, `app/admin/webapp/ext/ImportDiagnoseHandler.ts`) **n'est référencé nulle part** (`grep` = 0 hors le fichier).
- **`removeServiceConfig`** et **`debounce`** (`srv/lib/config-writer.ts:62-65,96-105`) ne sont utilisés **que par leurs tests** (`test/config-writer.test.ts`) — jamais en production.
- **`ImposterSupervisor`** (`srv/lib/supervisor.ts`, 104 lignes) est entièrement testé (`supervisor.test.ts`, `supervisor.deep.test.ts`) mais **jamais instancié au runtime** (`grep` : aucune référence hors tests). Le handoff l'admet : « Currently unused at runtime (kept for the co-container pattern) » (`doc/legacy-handoff.md:80`). La supervision réelle est en fait dans `EngineController` (`srv/lib/engine-controller.ts`), un second mécanisme — d'où une **duplication conceptuelle** (back-off/restart dans `supervisor.ts` vs `reload/start` dans `engine-controller.ts`).

**Sévérité : Mineur** (mais ~436 lignes de code + tests à maintenir pour rien). **Reco** : supprimer les 2 handlers UI orphelins + le fragment MassResult ; décider entre `ImposterSupervisor` et `EngineController` (un seul mécanisme de supervision) ; supprimer `debounce`/`removeServiceConfig` ou les brancher (cf. constat 2 pour `removeServiceConfig`). **Effort : S.**

## 8. Sémantique `generateConfig` vs `deploy` floue + libellés incohérents

- **`generateConfig`** snapshot un `ConfigVersion` mais **n'écrit pas** le config-dir et **ne change pas** le statut (`srv/admin-service.ts:335-363` : il fait juste un INSERT + relit le service). **`deploy`** écrit le dir, reload, vérifie, et fixe `live/error` (`srv/admin-service.ts:372-402`). La différence (« je prépare un snapshot » vs « je rends live ») n'est **pas** explicitée à l'utilisateur : les deux boutons sont côte à côte avec les libellés « Generate config » / « Deploy » (`app/annotations.cds:121-122,330-331`). Le concept « config générée mais pas déployée » n'a **aucune matérialisation visible** (pas de badge « N révisions non déployées », `currentRevision` est calculé mais pas comparé à la révision déployée).
- L'exemple « Configure » cité par le demandeur : il n'apparaît tel quel **nulle part** ; le libellé réel est « Generate config ». Mais le risque est le même : un utilisateur lira « Generate config » sans comprendre que ça ne déploie rien.
- **i18n quasi vide** : `app/admin/webapp/i18n/i18n.properties` ne contient que `appTitle`/`appDescription`. **Tous** les libellés d'action et de colonne sont **codés en dur** dans les annotations (`app/annotations.cds`), ce qui empêche la traduction et mélange les langues : « Erreur » (`app/annotations.cds:134`), « Identité/Corps/Latence » (`:268-283`) côtoient « Generate config », « Deploy », « Status », « Coverage » en anglais. Incohérence FR/EN assumée nulle part.

**Sévérité : Majeur** (sémantique deploy/generate) / **Mineur** (i18n). **Reco** : clarifier l'UI (badge « non déployé », ou fusionner generate dans deploy avec un toggle « snapshot only ») ; externaliser tous les libellés en i18n et trancher la langue. **Effort : M.**

## 9. Concurrence / multi-utilisateur / permissions / audit absents

- **Auth binaire** : tout `authenticated-user` (`srv/admin-service.cds:15`). Pas de rôles : tout utilisateur authentifié peut tout faire (importer, déployer, forker, supprimer). Aucun `@restrict` par action.
- **Concurrence sur `deploy`** : deux utilisateurs déployant le même service écrivent le même config-dir et déclenchent deux `reload()` (restart JVM) concurrents (`srv/admin-service.ts:380-390` + `srv/lib/engine-controller.ts:120-125`) — aucun verrou. `deploying` est posé en DB mais n'empêche pas un second `deploy` de démarrer.
- **Pas d'ETag/draft** (choix documenté, `srv/admin-service.cds:8-14`) : édition concurrente des Endpoints/Responses en last-write-wins silencieux.
- **Audit trail** limité aux champs `managed` (createdBy/modifiedBy) ; aucune trace des actions (qui a déployé/forké/supprimé quoi).

**Sévérité : Mineur** (acceptable pour un PoC, mais à signaler). **Reco** : au minimum un garde-fou de concurrence sur `deploy` (rejeter si déjà `deploying`), et une réflexion rôles avant prod. **Effort : M.**

## 10. Slug de service non unique (déjà connu, rappel)

`serviceSlug` dérive du nom non unique (`srv/admin-service.ts:24-26`), désambiguïsé seulement au boot (`srv/admin-service.ts:440-448`) — mais **pas** lors d'un `deploy` à chaud : `onDeploy` recalcule `serviceSlug(service.name)` (`srv/admin-service.ts:383`) sans table de collision, donc deux services homonymes déployés à chaud **écrasent** le même dir/basePath. Déjà listé comme point ouvert (`doc/state.md:106`).

**Sévérité : Majeur.** **Reco** : slug unique persisté par service (colonne dédiée). **Effort : M.**

---

## Tableau de synthèse

| Fonctionnalité | État | Preuve | Besoin utilisateur | Proposition | Prio | Effort |
|---|---|---|---|---|---|---|
| Serveur OData (mock EDMX) | **Absente** (coquille) | `srv/admin-service.ts:48-57` (pas de branche odata) ; `odata-mock.ts` non importé ; `legacy-handoff.md:78` | Servir un mock OData réel | Câbler odata-mock au boot, ou bloquer le `live` sans endpoint | P1 | L |
| Undeploy / stop mock | **Absente** | `srv/admin-service.cds:21-30` (pas d'action) | Retirer un mock live | Action `undeploy()` + reload | P1 | M |
| Suppression cascade plan-données | **Absente** | `removeServiceConfig` jamais appelée `config-writer.ts:62` ; pas de handler DELETE | Supprimer Service = supprimer config + mock | `before('DELETE', Services)` → removeServiceConfig + reload | P1 | M |
| Restore / diff / download ConfigVersions | **À moitié faite** | `@readonly` `admin-service.cds:47` ; `configYaml` jamais consommé en UI | Revenir à / inspecter une révision | Download YAML puis `restore(revision)` | P2 | M |
| Export config/spec/projet | **Absente** | aucune action export ; conçu `architecture.md:315,363` | Partager un mock avec un collègue | `exportProject()` bundle téléchargeable | P2 | M |
| Validation / dry-run avant deploy | **Absente** | `onDeploy` écrit direct `admin-service.ts:384` | Vérifier avant de casser le live | `validateConfig()` | P2 | M |
| Try-it intégré | **Absente** | conçu `architecture.md:302,315` ; rien en srv | Tester un endpoint depuis l'UI | Composant try-it (déjà conçu) | P2 | L |
| Log d'accès / requêtes reçues | **Absente** | conçu `architecture.md:303` ; rien en srv | Voir/rejouer les hits | SSE depuis LOG_SUMMARY | P3 | L |
| Health moteur exposé à l'UI | **Absente** | `/healthz` = control-plane only `server.ts:94` | Savoir si le moteur est down | Statut moteur dans l'OVP | P3 | S |
| 4 entrées d'import redondantes | **Ambiguë** | `admin-service.cds:63-90` ; UI n'appelle que `importSpec` `ImportHandler.ts:33` | Surface API claire | Rendre les 3 typées internes | P3 | S |
| `applySpec`/`applyWsdl` dupliqués | **Ambiguë** | `admin-service.cds:27-29` ; détection client `ApiSection.ts:193` | Une seule action « apply » | `applySource(content)` sniffé | P3 | S |
| Handlers UI orphelins (MassLifecycle, ImportDiagnose) | **Code mort** | non référencés en manifest ; `annotations.cds:118-120` | — | Supprimer (~330 lignes) | P3 | S |
| `ImposterSupervisor` non utilisé | **Code mort** | `legacy-handoff.md:80` ; aucune instanciation runtime | — | Choisir Supervisor XOR EngineController | P3 | S |
| Sémantique generate vs deploy | **Ambiguë** | `admin-service.ts:335-363` vs `372-402` ; boutons côte à côte `annotations.cds:121-122` | Comprendre « préparé » vs « live » | Badge « non déployé » / fusion | P2 | M |
| i18n / langue | **À moitié faite** | i18n quasi vide ; libellés en dur FR+EN `annotations.cds:134,268` | UI cohérente/traduisible | Externaliser libellés, trancher langue | P3 | M |
| Concurrence deploy / verrou | **Absente** | pas de verrou `admin-service.ts:380` | Éviter 2 deploys concurrents | Rejeter si `deploying` | P3 | M |
| Permissions / rôles | **Absente** | `requires:'authenticated-user'` `admin-service.cds:15` | Qui peut déployer/supprimer | `@restrict` par action | P3 | M |
| Slug service unique | **À moitié faite** | `admin-service.ts:383` recalc sans collision à chaud ; `state.md:106` | Pas d'écrasement de mock | Colonne slug unique persistée | P2 | M |
