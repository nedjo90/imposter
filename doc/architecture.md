# Projet SaaS de mock universel — Design CAP Node.js + Imposter

> **But de ce document** : spécifier l'architecture d'un SaaS de mock d'API (REST + OData + SOAP) avec **GUI 100 % navigateur**, bâti en **SAP CAP Node.js** par-dessus le moteur **Imposter** (`imposter.sh`), hébergé sur **SAP BTP Cloud Foundry**. Objectif produit : **meilleure UX du marché** pour un développeur d'intégration SAP, à **coût de maintenance et d'hébergement minimal**.
>
> **Contexte demandeur** : Necati Han (Creos), intégration SAP CPI (SmartyPro ↔ S/4HANA).
>
> **Contraintes dures, non négociables** : **CAP Node.js** et **Imposter** sont *fixes* — on optimise *autour* d'eux, jamais en les remplaçant.
>
> **Statut de cette révision (2026-06-08)** : version vérifiée. Toutes les affirmations factuelles sur Imposter et CAP ont été recoupées avec les docs officielles (`docs.imposter.sh`, `cap.cloud.sap`) et le code source du CLI Imposter. Les points non confirmés sont marqués **À VÉRIFIER**.
>
> **⚠️ Mise à jour implémentation (2026-06-10)** — ce document reste le *design d'origine* (le « pourquoi »). Le PoC a depuis **divergé** sur des points concrets ; l'état réel fait foi dans **[`state.md`](./state.md)**. En résumé :
> 1. On exécute **Imposter 4.9.2 en JAR + JRE 21 embarqué**, pas le binaire natif 5.x supposé en §3.3/§8.1.
> 2. Le moteur est un **process JVM enfant redémarré explicitement** au deploy et au boot (`srv/lib/engine-controller.ts`), pas le watcher `imposter up --auto-restart`.
> 3. **PostgreSQL ajouté** (`@cap-js/postgres`, profils `production`/`container`) ; **SQLite-fichier** en dev, **SQLite-mémoire** en test.
> 4. Le **« contrat de boot / régénération » de §3.3 est désormais IMPLÉMENTÉ** : `regenerateAllConfigs()` relit la DB (source de vérité) et reconstruit le config-dir au démarrage (+ réconciliation des statuts, résolution des `deploying` orphelins).
> 5. Packaging en **une image Docker unique** (CAP + JRE + jar + UI), construite via **buildah** dans SAP BAS — voir [`../deploy/docker/`](../deploy/docker/).

---

## 0. Résumé exécutif

**Thèse en une phrase :** **CAP est le moteur OData (son seul rôle irremplaçable) + le control plane ; Imposter fait tout le reste (REST, SOAP/WSDL, scripting, chaos, fake-data, record/replay).**

**Le moat (différenciateur marché).** Aucun outil de mock grand public ne couvre *à la fois* **OData**, **SOAP/WSDL brut** et **REST** dans une **GUI navigateur** soignée, et *aucun* n'est **natif SAP BTP**. Microcks (déployé chez l'utilisateur) ne fait **ni WSDL brut ni OData** ; Imposter fait tout sauf l'OData et n'a **pas de GUI** ; Prism est REST-only sans GUI. La combinaison CAP (moteur OData natif) + Imposter (multi-protocole) + une GUI best-in-class est un positionnement **unique**.

**Les 3 contraintes structurantes** : (1) **coût de maintenance minimal** → on délègue au lieu de coder (**front compris** : Fiori Elements annotation-driven, extensions par composant, TypeScript, CLI-first, **jamais de freestyle** — §3.5) ; (2) **UX best-in-class** → « dépose une spec, obtiens un mock live en < 60 s » ; (3) **coût d'hébergement BTP minimal** → un seul MTA, binaire natif Imposter (pas de JVM), single-tenant gratuit avant tout tenant payant.

**Le seul vrai risque technique** est isolé et nommé : exposer un **EDMX uploadé arbitraire** en service OData *live* **sans redéploiement** n'est **pas** une fonctionnalité gratuite de CAP — c'est le « generic provider » custom à prototyper en premier (§3.2, R1/R2).

---

## 1. Problème & positionnement marché

### 1.1 Le besoin

Mocker **REST + OData + SOAP** depuis une **interface web** (upload de spec, liste des services, sandbox try-it, mock fonctionnel), dans un contexte d'intégration SAP CPI (SmartyPro ↔ S/4HANA). **Données jetables** validées : pas de cohérence référentielle requise, données aléatoires conformes au schéma suffisent (besoin = *fidélité de forme + options de requête*, pas l'intégrité métier S/4).

> ⚠️ **Nuance données SOAP** : la génération aléatoire **par champ** (Datafaker) n'existe **que** côté REST/OData (plugin OpenAPI). Les réponses **SOAP** viennent d'**exemples dérivés du XSD + templating `${...}` + scripting** (§4.1) — pas d'auto-fake par champ. Si des payloads SOAP réalistes comptent pour le cas S/4, prévoir un **générateur basé templates/scripts** comme équivalent SOAP du fake-data.

### 1.2 Paysage concurrentiel & le gap

| Outil | REST | OData | SOAP/WSDL | GUI | SaaS multi-tenant | Natif SAP |
|---|:--:|:--:|:--:|:--:|:--:|:--:|
| **Microcks** | ✅ | ❌ | ⚠️ (pas de WSDL brut) | ✅ | ✅ | ❌ |
| **Prism (Stoplight)** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **WireMock / WireMock Cloud** | ✅ | ❌ | ⚠️ (via XML matching) | ✅ (Cloud) | ✅ (Cloud, payant) | ❌ |
| **Mockoon** | ✅ | ❌ | ❌ | ✅ (desktop) | ⚠️ (Cloud) | ❌ |
| **Beeceptor** | ✅ | ❌ | ⚠️ | ✅ | ✅ | ❌ |
| **Imposter (seul)** | ✅ | ❌ | ✅ (WSDL brut) | ❌ | ❌ | ❌ |
| **Ce produit** | ✅ | ✅ | ✅ | ✅ | ⚠️ (Phase 3, HANA) | ✅ |

**Conclusion :** le gap marché est réel et précis — **OData + SOAP brut + SAP-native dans une GUI**. Personne ne l'occupe. C'est ce que le produit doit livrer ; tout le reste est table-stakes.

### 1.3 Pourquoi CAP + Imposter (justification *conditionnelle* du double runtime)

Le seul besoin qu'**Imposter ne couvre pas** est la **sémantique OData** (`$filter / $select / $expand / $top / $skip / $orderby / $count / $search / $value / $batch`, accès par clé). Or **CAP est nativement un serveur OData V4** : son runtime répond à ces options. On **délègue le moteur OData à CAP** au lieu de l'écrire.

> **La justification du second runtime est *strictement conditionnée* par le différenciateur OData.** Tout le reste (REST/SOAP/scripting/chaos/fake-data), Imposter le fait déjà mieux que CAP ne le ferait — le réécrire dans CAP réintroduirait exactement la maintenance qu'on évite. **Si le tier OData était un jour abandonné**, il faudrait ré-évaluer si CAP-comme-control-plane se justifie face à un shell plus léger — **ne pas garder CAP « parce qu'il est là »**.

**Bonne nouvelle de coût** : le second runtime est **moins lourd que craint** — Imposter **5.x est un binaire natif sans dépendance JVM** (~512 Mo, pas de heap JVM), pas un monstre Java.

---

## 2. Principe directeur anti-maintenance

Pour chaque besoin, ordre de préférence **strict** :

1. **Imposter le fait déjà** → déléguer (REST/SOAP, scripting, chaos, fake-data, validation, record/replay, stores).
2. **CAP le fait déjà** → configurer (OData V4, persistance, auth, multitenancy).
3. **Une annotation CDS l'exprime** → annoter (`@UI.*`/`@Common.*` → écran **Fiori Elements généré**, zéro code — §3.5).
4. **Une extension Fiori Elements suffit** → écrire une **extension par composant** (custom control/section/action UI5 **TypeScript**), **jamais** une app freestyle ni du code inline « bourrin ».
5. **Lib établie** → intégrer, mais **enveloppée dans un composant UI5** (cœur `monaco-editor`, web-component `@stoplight/elements`…), jamais en stack parallèle.
6. **Custom** → dernier recours = la dette de maintenance, à minimiser et à **borner/réutiliser** (ex. composants OData génériques, §3.5).

Corollaire 1 : **ne jamais faire faire à CAP le boulot d'Imposter**, et inversement. Deux moteurs, chacun son métier.
Corollaire 2 (front) : **toujours partir de Fiori Elements** ; on ne descend d'un cran (annotation → extension → lib → custom) **que** si le cran supérieur ne sait pas faire — et on **maximise le CLI** (`cds`, `@sap/generator-fiori`, `@ui5/cli`) pour générer plutôt qu'écrire.

---

## 3. Architecture

### 3.1 Les 3 plans + le front

| Plan | Techno | Rôle |
|---|---|---|
| **Control plane** | **CAP** (`@sap/cds`) | projets, configs, versions, orchestration, auth, observabilité |
| **Data plane REST/SOAP/jetable** | **Imposter** (binaire natif, co-conteneur) | sert les mocks REST/SOAP, scripting, chaos, fake-data, stores |
| **Data plane OData** | **CAP lui-même** (runtime OData V4) | EDMX → modèle → query engine OData (voir §3.2 : pattern *generic provider*) |
| **Front** | **Fiori Elements** (annotation-driven) + extensions TS par composant, généré par `@sap/generator-fiori` | annotation-first, **jamais de freestyle**, TypeScript obligatoire, CLI-first (§3.5) |

Le front pilote à 100 % une API CAP qui : reçoit les specs, génère les configs Imposter (`imposter scaffold`), écrit le config dir, pilote le reload, sert l'OData, et **proxifie les endpoints `/system/*`** d'Imposter (status/store/metrics) vers l'UI. L'utilisateur ne voit que le navigateur.

### 3.2 Décision OData : EDMX → service *live* (la question pivot) ⭐

**Ce que CAP donne gratuitement** : l'**adaptateur de protocole OData V4** (parsing d'URL, `$metadata`, négociation de contenu, traduction des options de requête). **Et la conversion EDMX → CSN existe bel et bien en API runtime supportée** : `await cds.import.from.edmx(file)` (et `cds.import(file)`), disponible depuis le toolkit cds 4.3.1 — le CLI `cds import` n'est qu'un **wrapper build-time de cette même API**. **Il n'y a donc PAS d'« étape de conversion manquante ».** ⚠️ Nuance de packaging : `cds.import` vit dans **`@sap/cds-dk`** (dev-kit), pas dans `@sap/cds` (runtime) → voir la décision ci-dessous. ([cds import API](https://cap.cloud.sap/docs/tools/apis/cds-import), [cds serve](https://cap.cloud.sap/docs/node.js/cds-serve))

**Ce qui reste réellement custom** : servir un EDMX *arbitraire* implique (1) **charger** son CSN, (2) le **monter** comme service OData, (3) **honorer les options de requête** (`$filter/$top/$expand`/clé/navigation) sur des données synthétiques. Trois options de montage :

| Option | Description | Verdict |
|---|---|---|
| **A — Redeploy par modèle** | `cds import` + rebuild/redeploy à chaque EDMX | Casse l'UX « instantané » (latence build = minutes). **OK seulement pour un mock OData de démo pré-cuit (build-time), pas pour l'upload utilisateur.** |
| **B — Extension MTX par tenant** | étendre un modèle de base *allowlisté* | **Impossible ici** : domaine mocké arbitraire/inconnu d'avance. |
| **C — Generic provider custom** ⭐ | service CDS générique monté à partir d'un CSN chargé au runtime (`cds.serve(name).from(csn).in(cds.app)`) | **Seul chemin zéro-deploy dynamique. Recommandé.** |

**Mini-spec de l'option C (à valider par prototype, en tout premier)** :

- **Conversion (à l'ingestion, hors hot-path)** : à l'upload, CAP appelle `cds.import.from.edmx(edmx)` → **persiste le CSN** en DB (source de vérité). On garde ainsi `@sap/cds-dk` **hors du chemin runtime** *ou* on l'embarque et on mesure son empreinte contre le budget ~512 Mo (§8.1). **Décision : conversion à l'ingestion + CSN persisté + caché par projet/version.**
- **Exécution — deux modèles, prototyper C2 d'abord** :
  - **C1** : `on(READ)` renvoie des lignes faker brutes → le handler doit **interpréter lui-même** `req.query` (CQN : where/columns/limit/orderBy) → **grosse surface custom**, annule une partie du « OData gratuit ».
  - **C2 ⭐** : **seed un store transitoire** (SQLite/in-memory) à partir du CSN, peuplé de lignes faker → les **handlers génériques standard de CAP exécutent `$filter/$top/$skip/$orderby/$expand`/clé pour de vrai**, gratuitement. La surface custom se réduit à *charger le modèle + semer les données*. **Chemin recommandé ; le prototype R1 doit confirmer que `$expand`/clé/`$filter` passent ainsi.**
- **Multi-tenant / routage** : **un service OData générique monté par projet actif**, keyé par slug, servi sous `/m/<slug>/odata` ; CSN chargé du cache ; **plafond de N modèles montés (éviction LRU + remontage paresseux à l'accès)**. ⚠️ **À valider par le prototype** : monter un service CAP *après* le bootstrap (hot-mount via `cds.serve(...).in(cds.app)`) — si infaisable sans restart, fallback = **un seul service générique multiplexant** qui résout le CSN cible par requête depuis le slug.

Si C s'avère trop coûteux → **fallback option A** (mock OData de démo pré-cuit) + retirer la promesse « instantané » pour l'OData **uploadé** jusqu'en Phase 2.

### 3.3 Mécanisme de reload Imposter sur CF (résolu) ⭐

> **C'était le point ouvert du design. Il est tranché.** Le CLI `imposter up` expose le flag **`--auto-restart` (défaut `true`)** : il **surveille le config dir et redémarre le moteur** à chaque changement de fichier (vérifié dans le code source : `WatchDir(configDir)` → `mockEngine.Restart`). Le **moteur standalone (binaire/Docker brut) ne surveille PAS** les fichiers, et **il n'existe AUCUNE API admin runtime** pour ajouter/modifier des mocks à chaud (seuls `/system/status`, `/system/store`, `/system/metrics` existent). ([imposter up](https://docs.imposter.sh/run_imposter_cli/))

**Pattern retenu (le moins coûteux, zéro custom de reload) :** **co-localiser CAP + le CLI Imposter dans UN seul conteneur**. L'entrypoint supervise (a) l'app CAP et (b) `imposter up /srv/imposter-config -t native` comme processus enfant.

- CAP **écrit/remplace** les fichiers sous `/srv/imposter-config/<slug>/` → le watcher du CLI redémarre le moteur natif **en place** : **pas de `cf restart`, pas de pull d'image, pas de reschedule Diego**.
- **Latence perçue : ~1–4 s** (boot natif rapide), masquée par un état UI déterministe « Application des changements… ».
- **Écueils à coder** :
  1. **FS CF éphémère et non partagé** → la **source de vérité** est la **DB CAP** (ou BTP Object Store) ; l'entrypoint **régénère** le config dir au (re)démarrage.
  2. **Écritures atomiques** (temp + `rename`) pour ne pas déclencher le watcher sur un fichier à moitié écrit.
  3. **Debounce ~300–500 ms** pour collapser un save multi-fichiers en un seul restart.
  4. Le restart **réinitialise les stores in-memory** → backend **Redis** (`IMPOSTER_STORE_DRIVER=store-redis` — **À VÉRIFIER** : chaîne exacte du driver ; le driver DynamoDB documenté est `store-dynamodb`) pour les mocks stateful.

**Superviseur (un conteneur, deux process)** : un petit **entrypoint Node** lance Imposter en process enfant, le **redémarre avec back-off** en cas de crash, **propage `SIGTERM`/`SIGINT`** aux deux, et **fait échouer le health-check CF** si l'un des deux est down (gérer le *reaping* PID 1). Critère : *crash d'Imposter → CAP renvoie 503 sur les routes de mock puis s'auto-répare*.

**Contrat de boot / régénération** : l'unité persistée est la **config Imposter canonique** (YAML + fichiers de réponse) par slug, en DB/Object Store ; au (re)démarrage, l'entrypoint **écrit tous les slugs actifs** vers `/srv/imposter-config/<slug>/` (écritures atomiques) **avant** de lancer `imposter up`. *Une config corrompue ne bloque pas les autres → log + skip.* Critère : *boot à froid avec K mocks persistés → les K répondent 200 en < T s* (§11).

**Rayon d'impact du reload (multi-tenant)** : sur l'instance partagée, chaque save redémarre le moteur → requêtes in-flight des autres tenants tombées, stores in-memory réinitialisés. **Position assumée** : *tier gratuit* → SLO « fenêtre de reload < 4 s, in-flight pouvant tomber », Redis rendant le reset invisible pour les mocks stateful ; *tier payant* → **sharder les tenants sur un petit pool d'instances Imposter**. Critère : *un reload du tenant A ne renvoie pas d'erreur au tenant B au-delà de la fenêtre bornée*.

**Fallback** (si CAP et Imposter doivent rester deux apps CF distinctes) : config persistée en DB/blob, pull au boot, **`cf push --strategy rolling`** déclenché via l'API CF sur changement (zéro-downtime mais **10–40 s**, reset stores). À documenter comme fallback, **pas** comme défaut.

### 3.4 Topologie multi-tenant & exposition

**UN Imposter partagé**, configs namespacées par prefix de chemin (`/m/<slug>/...`), **pas un Imposter par projet** (multiplierait le quota mémoire CF).

**Exposition** : l'**URL de mock est publique mais servie via la route CAP/approuter** (`https://<app>/m/<slug>/...`), **pas** via Imposter en direct. **Imposter n'a aucune route publique** : son endpoint CF et ses `/system/*` ne sont atteints **que** par CAP. Les routes de mock public peuvent être servies en accès anonyme contrôlé (§7.1) tandis que le control-plane reste sous XSUAA.

**Isolation des `/system/*`** : sur une instance partagée, `/system/store` et `/system/metrics` renvoient l'état **global** (tous tenants). CAP **DOIT scoper** : lectures `/system/store` filtrées au namespace du tenant ; `/system/metrics` (Prometheus, global) non exposé tel quel ou parsé+filtré par CAP ; `/system/status` réservé admin. Ces endpoints ne sont **jamais** joignables hors CAP.

**Latence premier mock** : dans le modèle co-conteneur (§3.3) le process Imposter est **toujours chaud** → la latence du premier mock = **une fenêtre de reload** (~1–4 s : écriture config + debounce + restart), **pas un cold-start**. (Pas de pool de slots pré-montés dans le design single-instance ; un pool n'apparaît qu'au tier payant sharded.)

### 3.5 Stack front-end : Fiori Elements annotation-first, extensions par composant, TypeScript

**Décision verrouillée avant le MVP — doctrine front non négociable (5 règles) :**

1. **Toujours partir d'une app Fiori Elements** (List Report / Object Page / Analytical List Page) **générée** par `@sap/generator-fiori`, **pilotée par les annotations CDS** (`@UI.*`, `@Common.*`, `@Capabilities.*`, `@Common.ValueList`…) sur le modèle CAP. Le CRUD du control-plane (projets, services, configs, versions) est **100 % annotation-driven** : **zéro écran codé à la main**.
2. **Jamais de freestyle (« free »).** On ne crée **aucune** app SAPUI5 freestyle. Si une annotation ne sait pas exprimer un besoin → on écrit une **extension Fiori Elements** (Building Block, custom column, custom section, custom action, custom page, controller extension) **dans l'app FE**, **pas** une app à part ni du rendu maison.
3. **Chaque extension = un composant réutilisable.** Toute extension est un **custom control / composant UI5 isolé** (un répertoire, une classe, instanciable et testable seul), **jamais** du code inline « bourrin » dans un contrôleur. Un éditeur riche (Monaco, rule builder, try-it…) = **un composant UI5**.
4. **TypeScript obligatoire**, partout : modèle typé via **`@cap-js/cds-typer`**, extensions et contrôles UI5 via le **template `ts` du générateur Fiori** + **`@sapui5/types`**. **Aucun `.js` écrit à la main.**
5. **CLI d'abord, code en dernier.** On maximise `cds` / `@sap/cds-dk` (`cds add`, `cds-typer`, services), **`@sap/generator-fiori`** (génération **et ré-génération** d'apps/pages), **`@ui5/cli`** (build/serve/middleware). **Objectif : minimiser le code écrit** — tout ce qui est exprimable en annotation ou générable par CLI **doit** l'être ; on ne tape du TypeScript que pour le strict résidu non générable, et **toujours sous forme de composant**.

**Conséquence sur les éditeurs riches** (Monaco, rule builder, try-it, charts) : ils ne disparaissent pas, ils **deviennent des extensions Fiori Elements**. Chacun est un **custom control UI5 en TypeScript** enveloppant une lib **non-React** (le cœur `monaco-editor`, le **web-component** `@stoplight/elements`, un VizFrame `sap.viz`…). On **abandonne tout le stack React** (`@ui5/webcomponents-react`, `@monaco-editor/react`, `react-querybuilder`, `graphiql`, `@xyflow/react`) : il violait la doctrine (freestyle + double toolchain).

| Surface | Mécanisme (annotation-first) | Notes |
|---|---|---|
| Shell / navigation | **Managed approuter** + launchpad/FLP standard | natif, zéro code |
| Listes projets/services | **List Report généré** — `@UI.LineItem`/`@UI.SelectionFields` | tri/filtre/pagination **serveur** OData natifs, zéro code |
| Écrans détail | **Object Page générée** — `@UI.Facets`/`@UI.FieldGroup` | zéro code |
| Formulaires (sécurité, chaos, CORS, passthrough, env) | `@UI.FieldGroup` + types CDS (`@assert`, `@Common.ValueList`) | annotation-driven |
| Actions (deploy, fork, reload…) | **bound/unbound actions CAP** + `@UI.DataFieldForAction` | logique en handler CAP, bouton **généré** |
| Éditeur de réponse + escape hatch YAML + **diff de versions** | **Extension = custom control TS** enveloppant le cœur `monaco-editor` (diff editor inclus) | composant en custom section Object Page ; remplace `jsondiffpatch`/`diff` |
| Rule builder (matching) | **Extension = custom control TS** (REST + SOAP/XPath) | composant **unique** ; pas de lib React |
| Try-it REST/OData | **Extension** enveloppant le **web-component `@stoplight/elements`** (`<elements-api>`) ; `/_spec` Imposter gardé **interne** | web-component → embarquable en UI5 sans React |
| Try-it SOAP | enveloppe XML pré-remplie éditable dans le **composant Monaco** (dérivée WSDL/XSD) | form typé différé |
| Charts / observabilité | **`sap.viz` VizFrame** (ou cartes `sap.ui.integration`) alimentées **SSE/polling** de `/system/metrics` | natif SAPUI5, pas `-react-charts` |
| Pipeline canvas (pt 7, v3) | **Extension custom control** ou escape hatch YAML Monaco | différé |
| Stores explorer (pt 11, v3) | **Extension** (web-component GraphQL) ou escape hatch | différé |
| Notifications / busy / dialogs | API standard FE (`MessageToast`, busy, `sap.m.Dialog`) | natif |

**Pourquoi ce renversement vs l'ancienne décision React** : le control-plane est un **modèle fixe et vôtre** = **cas d'usage canonique** de Fiori Elements annotation-driven. La « génération annotation-driven qu'on perdait » devient le **chemin par défaut, gratuit**. L'objection d'antan (« un second interpréteur de métadonnées à maintenir ») **tombe** : Fiori Elements **EST** cet interpréteur, **maintenu par SAP** — on le *consomme*, on ne le construit pas. Les éditeurs riches ne justifient plus un stack React entier : enveloppés en **un composant UI5 chacun**, ils cohabitent avec FE sans freestyle. Bénéfice net : **moins de code custom** (CRUD généré), **un seul design system natif**, **typage de bout en bout**, dette portée par le **générateur/CLI** plutôt que par du code main.

**Scaffolding & auth** : `@sap/generator-fiori` (template **TypeScript**, déploiement **managed approuter**) ; auth **approuter + XSUAA** ; profils CAP commutés (`mocked` en dev, `xsuaa` en prod) → **zéro code spécifique à l'environnement**.

---

## 4. Capacités des moteurs (vérité vérifiée)

### 4.1 Ce qu'Imposter fait (et qu'on délègue)

Toutes les lignes ci-dessous sont **confirmées** sur `docs.imposter.sh`, sauf mention contraire.

| Capacité | Détail vérifié | Source |
|---|---|---|
| **SOAP/WSDL** | Mocks SOAP depuis **WSDL 1.x et 2.0** ; réponses dérivées du **XSD** ; matching sur URI/method/**SOAPAction**/type XML du body. *SOAP 1.1 vs 1.2 non nommé littéralement (inféré du binding WSDL) — **À VÉRIFIER** avec un WSDL `soap12` réel.* | [soap_plugin](https://docs.imposter.sh/soap_plugin/) |
| **Scaffold** | `imposter scaffold` génère la config depuis **OpenAPI/Swagger ET WSDL** (et Protobuf). | [scaffold](https://docs.imposter.sh/scaffold/) |
| **Record/replay** | `imposter proxy` enregistre les échanges au format Imposter (réponse + `*-config.yaml`). | [proxy](https://docs.imposter.sh/proxy_endpoint/) |
| **Templating** | Placeholders `${...}` (ex. `${context.request.pathParams.x}`, `${random.uuid()}`, `${stores.x.y}`) + requêtes **JsonPath**. **Pas FreeMarker.** | [templates](https://docs.imposter.sh/templates/) |
| **Scripting** | **JavaScript et Groovy.** ⚠️ Moteur JS par défaut = **GraalVM/Graal.js (ECMAScript 2022)** depuis Imposter v4 ; **Nashorn est legacy/opt-in**. → Monaco et les snippets ciblent **ES2022**. | [scripting](https://docs.imposter.sh/scripting/), [modern_js](https://docs.imposter.sh/scripting_modern_js/) |
| **Fake-data** | Plugin **Datafaker** (add-on à installer, ou distribution « all »). **Deux mécanismes** : (1) **auto-fake schéma-driven** (`x-fake-data` + mapping par nom de champ) = **plugin OpenAPI uniquement** ; (2) placeholders de template **`${fake.*}`** = disponibles dans les réponses de **tout plugin, SOAP inclus**. → Donc *pas d'auto-fake SOAP depuis le XSD*, mais fake-data **utilisable manuellement** dans les templates SOAP. | [fake_data](https://docs.imposter.sh/fake_data/) |
| **Chaos — latence** | `delay` exact (`{exact: 1000}`) ou plage (`{min, max}`). | [performance_simulation](https://docs.imposter.sh/performance_simulation/) |
| **Chaos — panne** | `fail: EmptyResponse \| CloseConnection`. | [failure_simulation](https://docs.imposter.sh/failure_simulation/) |
| **Limitation** | Imposter nomme la feature « Rate Limiting », mais le **mécanisme est la concurrence** : `concurrency` (`threshold` + `response`, ex. 429) limite le **nombre de requêtes simultanées in-flight**, **PAS** un débit req/s. → UI : « **Max requêtes simultanées** » pour lever l'ambiguïté avec un vrai throttle temporel. | [rate_limiting](https://docs.imposter.sh/rate_limiting/) |
| **Sécurité** | `security: Deny/Permit` + `conditions` sur headers/query/form (opérateurs EqualTo/Exists/Matches…). | [security](https://docs.imposter.sh/security/) |
| **Capture & stores** | `capture` (path/query/header/body via JsonPath/XPath) → stores nommés ; **API `/system/store`** ; backends **in-memory / Redis / DynamoDB**. | [stores](https://docs.imposter.sh/stores/), [data_capture](https://docs.imposter.sh/data_capture/) |
| **Stores GraphQL** | Endpoint **`/system/store/graphql`** pour **interroger l'état des stores** (≠ mocking d'API GraphQL). ⚠️ **Add-on** (`store-graphql`). | [stores_graphql](https://docs.imposter.sh/stores_graphql/) |
| **Steps / interceptors** | `steps` (`script` / `remote` HTTP, chaînables) ; `interceptors` (middleware, `continue`/short-circuit, capture). | [steps](https://docs.imposter.sh/steps/), [interceptors](https://docs.imposter.sh/interceptors/) |
| **Hybride** | `upstreams` + `passthrough` par resource ; mock et passthrough **mixables** dans une même config. | [upstream_passthrough](https://docs.imposter.sh/upstream_passthrough/) |
| **Validation** | Validation native requête OpenAPI (params/headers/body, 400, modes fail/log/ignore). | [openapi_validation](https://docs.imposter.sh/openapi_validation/) |
| **Try-it intégré** | Le plugin OpenAPI **sert déjà un sandbox Swagger-UI à `/_spec`** → à proxifier/iframer. | [openapi_plugin](https://docs.imposter.sh/openapi_plugin/) |
| **Observabilité** | **Prometheus `/system/metrics`** ; `IMPOSTER_LOG_SUMMARY=true` (résumé JSON par requête) ; `/system/status`. | [metrics](https://docs.imposter.sh/metrics_logs_telemetry/) |
| **Packaging** | `imposter bundle` (Docker/Lambda). **Imposter 5.x = binaire NATIF, sans JVM** (le JAR ne concerne que 4.x). | [run CLI](https://docs.imposter.sh/run_imposter_cli/), [JAR 4.x](https://docs.imposter.sh/run_imposter_jar/) |

### 4.2 Ce que CAP fait nativement (et qu'on configure)

| Capacité | Détail | Source |
|---|---|---|
| **OData V4** | Répond nativement à `$filter / $select / $expand / $top / $skip / $orderby / $count / $search / $value / $batch`, accès par clé, `$apply` (groupby/aggregate). **Limites Node.js** : `$compute` = sous-ensemble limité ; les *atomicity-groups* `$batch` parallèles entrent en tension avec le `multipart/mixed` séquentiel. | [protocols/odata](https://cap.cloud.sap/docs/guides/protocols/odata) |
| **OData V2** | ⚠️ **Non natif** : requiert le plugin communautaire **`@cap-js-community/odata-v2-adapter`** si les consommateurs SAP (S/4, anciens contrôles Fiori, certains flux CPI) exigent V2. **À VÉRIFIER** pour SmartyPro↔S/4. | [odata-v2-adapter](https://github.com/cap-js-community/odata-v2-adapter) |
| **Import de modèle** | `cds import` ingère **EDMX/OData et OpenAPI** → CSN. ⚠️ **Pas de WSDL** → le SOAP est **100 % Imposter**, sans fallback CAP. **Build-time** (cf. §3.2). | [cds import](https://cap.cloud.sap/docs/tools/apis/cds-import) |
| **Persistance** | SQLite (`better-sqlite3`) en dev/MVP ; **HANA Cloud** ; PostgreSQL (`@cap-js/postgres`). ⚠️ **Multitenancy/extensibilité NON supportées sur PostgreSQL** — seulement **HANA + SQLite**. | [databases/postgres](https://cap.cloud.sap/docs/guides/databases/postgres) |
| **Auth & multitenancy** | `@sap/xssec` + **XSUAA** ; mock-auth en dev ; multitenancy via **`@sap/cds-mtxs`** (tourne en local sur SQLite pour le dev ; mais le **multitenant productif** — provisioning via Service Manager, schema evolution, extensibilité — est de facto **HANA** → différé au tier payant). | [multitenancy](https://cap.cloud.sap/docs/guides/multitenancy/) |
| **Temps réel** | ⚠️ **`cds.ws` n'est pas du core** : plugin communautaire `@cap-js-community/websocket`. Le flux log/métriques étant **unidirectionnel** → préférer **SSE / polling**. | [plugins](https://cap.cloud.sap/docs/plugins/) |
| **Déploiement** | MTA via `mbt` + `cf` CLI, ou `cds up`. Test local hybride via `cds bind` / `--profile hybrid`. | [deployment](https://cap.cloud.sap/docs/guides/deployment/) |

### 4.3 Add-ons à bundler + self-test

L'image Imposter doit être la distribution **« all »** (ou installer explicitement) pour embarquer **`fake-data`** et **`store-graphql`** ; sinon `x-fake-data`, `${fake.*}` et `/system/store/graphql` **échouent silencieusement**. → **Self-test au démarrage** (rendre une valeur fake + hit `/system/store/graphql`) : en cas d'échec (fake non rendu **ou** `/system/store/graphql` en 404), le **conteneur échoue son health-check et ne sert aucun trafic** — une image trimmée ne peut donc jamais atteindre la prod silencieusement (ferme **R11**). **Pinner la version d'Imposter** + smoke test de reload en CI.

---

## 5. Les 17 points fonctionnels (mappés, corrigés)

> Format : rôle → qui fait quoi (déléguer / configurer / intégrer / custom) → notes. Les corrections vs la version précédente sont en **gras**.

| # | Point | Délégation | Custom / libs | Note |
|---|---|---|---|---|
| 0 | Socle SaaS | CAP : auth/rôles, persistance | — | **MVP single-tenant** (SQLite/PostgreSQL) ; `@sap/cds-mtxs` + **HANA** différés au tier payant (§6) |
| 1 | Création du mock (upload/URL/record/scratch) | Imposter : `scaffold` (OpenAPI+WSDL), `proxy` (record) | CAP : réception/stockage ; `multer` ; `@readme/openapi-parser` | On ne parse jamais le WSDL nous-mêmes |
| 2 | Vue projet / arbre des services | — | **Fiori Elements** : List Report + Object Page **générés** depuis annotations CDS ; `slugify` | Control-plane **annotation-driven, zéro écran codé** (modèle fixe, §3.5) |
| 3 | Éditeur de réponse | Imposter : exécution (templating `${...}`, scripts **GraalVM/ES2022**) | **Extension FE = custom control TS** sur cœur `monaco-editor` ; `ajv` ; `fast-xml-parser` | Toggle « View/Edit YAML » round-trip vers la config Imposter |
| 4 | Request matching — rule builder | Imposter : évaluation (opérateurs, allOf/anyOf, JsonPath/XPath body) | **Extension FE = custom control TS** (composant) | **Builder unique REST + SOAP**, pas de lib React |
| 5 | Fake Data Studio | Imposter : `fake-data` (Datafaker) + `x-fake-data` | `@faker-js/faker` (**preview only**) ; presets SAP | Auto-fake **REST/OData** ; SOAP via templates `${fake.*}` manuels |
| 6 | Sécurité du mock | Imposter : `security: Deny/Permit` | Form ; secrets via **`cds.env`/user-provided service** | ⚠️ **Pas BTP Credential Store** (pas de plan gratuit) |
| 7 | Pipeline interceptors/steps/capture | Imposter : exécution (`steps`/`interceptors`) | **Escape hatch YAML** (canvas = extension custom control, différé v3) | **v3 seulement si demande** |
| 8 | Hybrid / passthrough | Imposter : `upstreams` + `passthrough` | CAP : résolution cibles via **BTP Destination service** | Toggle « Mock \| Passthrough vers S/4 » — différenciateur |
| 9 | Validation OpenAPI | Imposter : validation native (toggle) | `@stoplight/spectral-core` (lint, **optionnel/différé**) | — |
| 10 | Chaos panel | Imposter : `delay`, `fail`, **`concurrency`** | Sliders → config ; profils en CDS | « **Max requêtes simultanées** » (concurrence, pas débit req/s) |
| 11 | State / Stores explorer | Imposter : `/system/store` + `/system/store/graphql` | **Extension FE** (web-component GraphQL) ; proxy CAP | **Add-on** `store-graphql` à bundler ; **v3** |
| 12 | CORS | Imposter : bloc `cors` ; CAP : son propre CORS | Form | — |
| 13 | API Explorer / try-it + export | REST/OData → **extension FE** sur web-component `@stoplight/elements` (surface unique) ; `/_spec` **interne** ; SOAP → enveloppe XML dans composant Monaco | Export `.http`/curl ; `openapi-to-postmanv2` | 2 tranches : **13a** REST/OData (Ph.0), **13b** SOAP (Ph.1) |
| 14 | Observabilité (live log + métriques) | Imposter : `IMPOSTER_LOG_SUMMARY` + `/system/metrics` | **SSE/polling** → **`sap.viz` VizFrame** (ou cartes `sap.ui.integration`) | ⚠️ **Pas de WS** en MVP/v2 ; pas de Grafana embarqué |
| 15 | **OData Layer** ⭐ | CAP : adaptateur OData V4 | **Generic provider custom** + conversion EDMX→CSN runtime (§3.2) | ⚠️ **Pas « gratuit »** : plus gros custom du produit |
| 16 | Run & Deploy | Imposter : `bundle` (natif) ; CAP/BTP : `cds up` / `mbt`+`cf` | Form env → manifest | Co-conteneur CAP+Imposter ; reload `--auto-restart` |
| 17 | Versioning & collaboration | CAP : aspects `managed`/temporal CDS | **Diff via composant Monaco** (extension) ; `isomorphic-git` (**v3+**) | Abandonner `jsondiffpatch`/`diff` côté UI |

---

## 6. Refonte de l'outillage (keep / replace / drop)

| Lib / outil | Décision | Raison |
|---|---|---|
| `@sap/cds`, `@sap/xssec` | **KEEP** | socle CAP + auth |
| `@sap/cds-mtxs` | **DEFER** | impose HANA ; MVP single-tenant |
| `@sap/generator-fiori` | **ADD (front)** | génération **et ré-génération** d'apps/pages Fiori Elements (template **TS**) — CLI-first (§3.5) |
| `@cap-js/cds-typer` | **ADD** | typage **TypeScript** du modèle CDS de bout en bout |
| `@sapui5/types` + `@ui5/cli` | **ADD** | types UI5 + build/serve/middleware des extensions |
| `@ui5/webcomponents-react` (+ `-charts`) | **DROP** | viole la doctrine front (freestyle React, double toolchain) → Fiori Elements + extensions UI5 TS ; charts via `sap.viz` (§3.5) |
| `@monaco-editor/react` | **REPLACE → `monaco-editor` (cœur)** | enveloppé en **composant UI5 TS**, sans binding React ; diff editor inclus |
| `react-querybuilder` | **DROP** | remplacé par une **extension rule builder UI5 TS** (composant), REST+SOAP unique |
| `multer`, `slugify`, `ajv`, `fast-xml-parser`, `jsonpath-plus` | **KEEP** | upload, slugs partageables, validation, XML, JsonPath |
| `@faker-js/faker` | **KEEP (preview only)** | aperçu UI ; vérité = Datafaker côté Imposter |
| `@stoplight/elements` | **KEEP (web-component)** | embarqué via `<elements-api>` dans une **extension FE**, pas le binding React ; try-it REST/OData |
| `@readme/openapi-parser` | **KEEP** | seul parseur OpenAPI conservé |
| `mbt` + `cf` CLI | **KEEP** | toolchain de déploiement CAP→CF |
| `randexp` | **KEEP (wrappé, pinné)** | minuscule, dormant — patterns SAP regex→échantillon |
| `@apidevtools/swagger-parser` | **DROP** | doublon de `@readme/openapi-parser` |
| `jsondiffpatch` **et** `diff` | **DROP** | l'éditeur diff Monaco couvre le versioning |
| `reactflow` / `@xyflow/react` | **DROP** | React → canvas = **extension UI5** (custom control) ou escape hatch YAML ; **différer v3** |
| `graphiql` | **DROP** | React → stores explorer = **extension UI5** (web-component GraphQL) ; **v3** |
| `@projectstorm/react-diagrams` | **DROP** | doublon de canvas |
| `swagger-ui-dist` | **DROP** | `@stoplight/elements` (try-it) + le `/_spec` interne d'Imposter suffisent |
| `xpath` + `@xmldom/xmldom` | **DROP sauf si** XPath rule-testing requis | sinon `fast-xml-parser` ; CVE historiques xmldom |
| `cds.ws` / `socket.io` | **DROP (MVP/v2)** | flux unidirectionnel → SSE/polling |
| `prom-client` / Grafana embarqué | **DROP (MVP/v2)** | scraper directement `/system/metrics` |
| `@stoplight/spectral-core` | **DEFER** | lint de spec ; validation native Imposter suffit |
| `isomorphic-git` | **DEFER (v3+)** | aspects `managed`/temporal CDS couvrent le versioning |
| `@sap/cf-tools` | **DROP sauf si** orchestration CF programmatique | inutile avec `--auto-restart` |
| BTP Credential Store | **DROP (MVP)** | pas de plan gratuit |
| `@cap-js-community/odata-v2-adapter` | **CONDITIONNEL** | si consommateurs SAP exigent OData V2 (**À VÉRIFIER**) |
| Backend store **Redis** (Imposter) | **KEEP (si stateful)** | survie des stores aux restarts (§3.3) ; driver `store-redis` **À VÉRIFIER** |

---

## 7. Blueprint UX

### 7.1 North-star — premier run en < 60 s

> *« Dépose un fichier, obtiens une URL de mock live + try-it, en moins de 60 secondes. »*

Une seule **drop zone** (« Mock anything »), **sans setup projet**. **Auto-détection** par sniff de contenu : `wsdl:definitions` = SOAP, `edmx:Edmx` = OData, clé `openapi/swagger` = REST. Branche : REST/SOAP → `imposter scaffold` ; OData → import EDMX (générique, §3.2). **Trace de progression déterministe** (Parsing → Scaffolding → Démarrage → Live) pour que l'attente (~1–4 s, = une fenêtre de reload, Imposter étant déjà chaud) paraisse intentionnelle. Écran de succès = **URL de mock (servie via CAP, pas Imposter en direct) + Copier + Partager + try-it pré-rempli** sur la première opération.

> **Sur l'« anonyme sans signup »** : un vrai mock anonyme exige une **route CAP non authentifiée dédiée** (hors XSUAA) + **TTL/garbage-collection** + un **handler de réclamation** (lier le mock au compte au login). Non trivial : pour le MVP, retenir le plus simple — **lien magique / auth légère**, ou **route anon + TTL** assumée. Ne pas promettre le « zéro friction total » tant que ce flux n'est pas spécifié.

### 7.2 Parcours cœur (différenciants marché)

- **J1 — Spec → mock en un drop** (bat Imposter CLI-only et Microcks no-WSDL/no-OData).
- **J2 — Try-it adaptatif en un clic** : REST/OData via **Stoplight Elements** (`/_spec` reste interne) ; SOAP via **enveloppe XML pré-remplie éditable dans Monaco** (dérivée du WSDL/XSD) ; « Copier en curl / `.http` / Postman » partout. *Personne ne fait REST + OData + SOAP aussi bien dans un navigateur.*
- **J3 — Live request log permanent** : panneau bas streamant chaque hit depuis `IMPOSTER_LOG_SUMMARY` via **SSE**. ⚠️ Le résumé de log ne suffit pas forcément au **rejeu** (corps de requête) : pour « rejouer / épingler », **capturer la requête via un `interceptor` Imposter** dans un store (Redis) indexé par id de requête. *(Champs exacts de `LOG_SUMMARY` **À VÉRIFIER**.)* *Le « network tab » du mock.*
- **J4 — Toggle passthrough S/4** : par opération « Mock \| Passthrough vers destination » (BTP Destination service). **Préconditions** : destination configurée (+ Cloud Connector pour un S/4 on-prem) → toggle **désactivé tant qu'aucune destination n'est liée**, avec un sélecteur de destination. *Hybride sans redeploy.*
- **J5 — Chaos en sliders** : latence (exact / min-max), panne (`EmptyResponse`/`CloseConnection`), **« Max requêtes simultanées »**.
- **J6 — Presets fake-data SAP** : champs `bukrs / werks / matnr / lifnr / IBAN` → générateurs via `x-fake-data` (**REST/OData**) ; équivalent SOAP via presets de template `${fake.*}`.
- **J7 — URL de mock partageable + « Fork this mock »** : slug stable, copie de config en un clic.

### 7.3 Principes UX + barre qualité

**Principes** : (a) **divulgation progressive** (URL + try-it + log par défaut ; rule-builder/scripts/chaos derrière « Advanced ») ; (b) **defaults forts** (scaffold + fake-data ON pour OpenAPI, codes 200 sensés, CORS ouvert en contexte mock) ; (c) **no-code-first + escape hatch code** (chaque éditeur visuel — chacun un **composant UI5/extension FE** — a un toggle « View/Edit YAML » via le composant Monaco, round-trip vers la config Imposter exacte) ; (d) **feedback live honnête** (état déterministe « Application… », jamais de faux « instantané ») ; (e) **un objet, une URL** (slug stable partageable dès la seconde un).

**Barre qualité produit (acceptation, pas optionnel)** : (1) **succès partiel gracieux** sur import (« 18/20 opérations importées, 2 non supportées — voici lesquelles et pourquoi ; le mock est live pour le reste ») → construire un **corpus de test** de vrais WSDL/EDMX S/4 ; (2) **empty states** comme nudges d'onboarding ; (3) **WCAG AA** de base sur les éditeurs custom ; (4) fonctionnel en **largeur de sidebar IDE**.

**Différenciants, classés** : 1) try-it adaptatif REST/OData/SOAP ; 2) live log permanent click-to-replay ; 3) toggle passthrough S/4 ; 4) OData-from-EDMX avec `$filter/$top/$expand` réels ; 5) presets fake-data SAP (REST/OData ; SOAP via templates) ; 6) URLs partageables/forkables **+ export/import du mock en fichier** (parité Mockoon, handover Git/collègue).

**À NE PAS construire** : canvas pipeline (→ YAML escape hatch), explorer GraphQL (jusqu'à demande), Grafana embarqué, cohérence référentielle OData, parseur WSDL/OpenAPI ou moteur OData maison, exposition publique `workers.dev` (réseau contraint — cf. solution mock SmartyPro en ligne déjà documentée).

---

## 8. Coût & ops BTP

### 8.1 Recette la moins chère viable

1. **Compte PAYG (Pay-As-You-Go) avec plans Free Tier** — **PAS** le trial 90 jours qui **s'auto-supprime** (compte entier). Garder l'IaC (MTA + manifests) en Git pour reconstruire n'importe quel compte. ([trial vs free tier](https://help.sap.com/docs/btp/sap-business-technology-platform/trial-accounts-and-free-tier))
2. **UN seul MTA**, deux processus : co-conteneur **CAP + CLI Imposter `native`** (entrypoint supervisé, §3.3). Imposter natif → pas de fusion Node+JVM problématique.
3. **DB MVP = SQLite** (ou PostgreSQL gratuit), **single-tenant** → on **drop `@sap/cds-mtxs`** et on **élimine le poste HANA** (le seul gros coût). HANA + MTX **uniquement** au tier payant multi-tenant.
4. **Plans gratuits** : XSUAA + Destination + Connectivity. **Pas** de Credential Store (secrets via `cds.env`/user-provided service). **Pas** de HANA tant qu'aucun tenant payant.
5. **Mémoire** : CAP ~512 Mo + Imposter ~512 Mo (binaire natif, pas de heap JVM). 1 instance chacun ; stopper les apps de démo au repos.
6. **Imposter interne uniquement** (pas de route publique), instance partagée **toujours chaude** (co-conteneur, §3.4).
7. **Observabilité** : `cf logs` / Application Logging + scrape `/system/metrics` ; **pas** de Grafana embarqué.

### 8.2 Minimiser la maintenance

- `cds up` pour le happy-path (wrap `cds build` + `mbt build` + `cf deploy`).
- `cds bind` / `--profile hybrid` pour tester localement contre les services cloud **sans redéploiement complet**.
- Auth **profile-switched** (`mocked`/`xsuaa`) → zéro code spécifique env.
- Image Imposter **« all »** (fake-data + store-graphql bundlés) + **self-test au démarrage** (§4.3).
- **Version Imposter pinnée** + **smoke test de reload en CI** (éditer une config, asserter le restart via `/system/status`).

### 8.3 Tiers

| Tier | DB | Tenancy | Coût | Services |
|---|---|---|---|---|
| **Gratuit / perso** | SQLite (ou PostgreSQL free) | single-tenant | ~0 € (free plans) | XSUAA/Destination/Connectivity gratuits |
| **Payant / équipe** | **HANA Cloud** | multi-tenant (`@sap/cds-mtxs`) | HANA = poste dominant | + Object Store, + Redis (stores) |

> **Migration tier** : PostgreSQL **ne supporte pas MTX** → passer au multi-tenant impose une **migration vers HANA** (pas un simple ajout de `cds-mtxs`). **Stateful en tier gratuit** : sans Redis, les mocks utilisant `capture`/stores **perdent leur état à chaque reload** (acceptable pour les mocks stateless, majoritaires) ; prévoir un fallback store (DB CAP) si le stateful est requis hors tier payant.

**À VÉRIFIER** : taux €/capacity-unit exacts (estimateur Discovery Center, pages JS-rendered) ; GB free réel du plan CF dans la région ; plancher RAM réel d'Imposter natif via un spike.

---

## 9. Roadmap (objectif UX par phase)

> Le découpage précédent était **à l'envers** : il parquait le différenciateur (OData) en v3 et livrait un « Microcks en moins bien » en MVP. On **remonte le moat** et les features « qui rendent l'outil vivant », on diffère le custom coûteux à faible wow.

| Phase | Objectif UX | Contenu |
|---|---|---|
| **0 — MVP** | *« Dépose une spec REST/SOAP, obtiens un mock live + try-it + live log, en < 60 s. »* | pt 0 (**single-tenant**), 1 (scaffold), 2 (liste), **13a** (try-it REST/OData via Stoplight), 14-lite (log SSE). **+ UN mock OData de démo pré-cuit** (déployé au build, **pas** d'upload EDMX utilisateur) pour montrer le moat. ⚠️ L'**upload EDMX utilisateur est exclu du « < 60 s »** jusqu'à la Phase 2. |
| **1 — v2 « make it real »** | *« Façonne n'importe quelle réponse et casse-la à volonté. »* | pt 3 (Monaco), 4 (rule builder REST+SOAP + YAML), 10 (chaos), **13b** (try-it SOAP via enveloppe Monaco), 5 (presets fake-data REST/OData), 9 (validation), 6/12 (sécurité/CORS). |
| **2 — v3 « le moat »** | *« Mock SAP pour de vrai. »* | pt 15 **OData-from-EDMX first-class** (generic provider, uploads arbitraires), 8 (passthrough S/4), hybride record-to-mock (proxy). |
| **3 — v4 « team & scale »** | *« Partage, versionne, fais tourner une équipe. »* | pt 17 (versioning/diff Monaco), URLs partageables/forkables **+ export/import fichier**, **multitenancy + HANA**, 11 (stores explorer) et 7 (pipeline-as-YAML) **si demande**. |

> **Garde-fou critique** : la tranche OData « arbitraire live » (generic provider) est le **plus gros risque technique** (§3.2). La **prototyper AVANT le scope-lock** (validation `$expand`/clé/navigation sur vrai EDMX S/4), même si la feature complète n'arrive qu'en Phase 2.

---

## 10. Risques résiduels & points encore ouverts

| # | Risque | Sévérité | Statut / mitigation |
|---|---|---|---|
| R1 | **Generic provider OData** : faisabilité du **montage runtime** d'un service CAP par slug et de l'exécution réelle de `$filter/$expand`/clé (via C2 : seed in-memory + handlers standard, §3.2). | **MOYENNE** (était HAUTE) | **VALIDÉ par prototype** (`poc/srv/lib/edmx.ts` + `odata-mock.ts`, test `odata-provider.test.ts`) : `cds.import` (cds-dk) convertit l'EDMX → CSN ; **stripper `@cds.external` + `@cds.persistence.skip`** rend les entités persistables ; deploy in-memory + le **moteur CAP exécute réellement `$filter/$top/$skip/$orderby/clé`** sur données synthétiques (4 tests verts). **Finding (prototype) sur le montage HTTP** : `cds.serve(name).from(model).in(cds.app)` **après le bootstrap** route bien les requêtes vers le service, **mais l'adaptateur OData n'est pas initialisé** (`$metadata` → `metadataCache` undefined) → **le hot-mount post-bootstrap n'est PAS viable**. ⇒ retenir le **fallback du design** : monter le(s) service(s) générique(s) **au bootstrap** (ou un **service unique multiplexant** qui résout le CSN cible par slug), pas à chaud. Reste : ce montage-au-boot + `$expand`/navigation + corpus EDMX S/4 réels. |
| R2 | **Packaging du generic provider** : la conversion EDMX→CSN **est** supportée (`cds.import.from.edmx`), mais elle vit dans `@sap/cds-dk` (≠ runtime). | MOYENNE | **Décidé** (§3.2) : conversion **à l'ingestion** + CSN persisté → `cds-dk` hors hot-path. |
| R3 | **Fidélité EDMX→CDS** : associations, types complexes, function/action imports, containment → certains constructs S/4 peuvent échouer. | MOYENNE | Corpus de test EDMX réels ; succès partiel gracieux. |
| R4 | **Reload = restart de process** : drop in-flight + reset stores in-memory ; sur instance partagée, affecte brièvement tous les tenants. | MOYENNE | **Position assumée (§3.3)** : gratuit = SLO « reload < 4 s » + Redis ; payant = pool sharded. Critère : un reload du tenant A n'erreure pas le tenant B hors fenêtre. |
| R5 | **Latence premier mock** : dans le modèle co-conteneur, Imposter est toujours chaud → latence = **une fenêtre de reload** (~1–4 s), pas un cold-start (§3.4). | BASSE | Trace de progression déterministe ; budget reload mesuré (§11). |
| R6 | **OData V2** : si les consommateurs SAP exigent V2 → `@cap-js-community/odata-v2-adapter`. | MOYENNE | **À VÉRIFIER** auprès du demandeur ; scoper le claim à V4 d'ici là. |
| R7 | **FS CF éphémère** : config écrite seulement sur disque local, perdue à tout restart plateforme. | HAUTE (si non traité) | DB/Object Store = source de vérité ; régénération au boot. |
| R8 | **Dépendance au flag `--auto-restart`** vérifié via code source. | BASSE | Pinner la version CLI ; smoke test reload en CI. |
| R9 | **Deux runtimes** : versionner/scaler/sécuriser deux apps + proxy `/system/*` = charge ops pour un mainteneur solo. | MOYENNE | Imposter interne only ; un seul MTA ; version pin ; un seul pane d'observabilité. |
| R10 | **SOAP 1.1 vs 1.2** : la doc nomme WSDL 1.x/2.0 mais pas littéralement SOAP 1.1/1.2. | BASSE | **À VÉRIFIER** avec un WSDL `soap12` réel en MVP ; fallback script-driven. |
| R11 | **Add-ons omis** : image trimmée → `x-fake-data` et `/system/store/graphql` échouent silencieusement. | MOYENNE | Image « all » + self-test au démarrage. |
| R12 | **Coûts BTP exacts** non vérifiables ici (estimateur JS-rendered ; tarifs trimestriels). | BASSE | **À VÉRIFIER** : €/CU, GB free, plancher RAM Imposter natif, via spike. |
| R13 | **Compétence front** : le demandeur est dev backend (CPI), pas UI5/Fiori. | **BASSE** | **Atténué par la doctrine §3.5** : control-plane **généré** par Fiori Elements depuis annotations (≈ pas de code) ; `@sap/generator-fiori`/`cds`/`@ui5/cli` font le gros ; le résidu = quelques **composants TS isolés**. Fiori Elements annotation-driven sur **modèle fixe** = chemin SAP supporté, proche du métier CAP du demandeur. **Risque inverse** (courbe extensions FE/TS) borné car chaque extension est un composant indépendant. |
| R14 | **Rejeu du live log** : `IMPOSTER_LOG_SUMMARY` peut ne pas porter le corps de requête → rejeu/épinglage incomplet. | BASSE | Capturer via `interceptor` dans Redis (id de requête) ; champs `LOG_SUMMARY` **À VÉRIFIER**. |
| R15 | **Données SOAP** : pas d'auto-fake par champ (Datafaker = OpenAPI) → réponses SOAP = exemples XSD + templates `${...}`. | BASSE | Assumé pour MVP ; générateur template/script SOAP si réalisme S/4 requis. |
| R16 | **Isolation `/system/*`** sur instance Imposter partagée : `/system/store` et `/system/metrics` sont globaux (tous tenants). | MOYENNE | CAP filtre par namespace de tenant ; endpoints jamais exposés hors CAP (§3.4). |

---

## 11. Critères d'acceptation MVP (testables)

Chaque critère est rattaché à un risque ou un parcours.

- **First-run** : drop d'une spec REST/SOAP → URL de mock + try-it pré-rempli en **< 60 s** (OData *uploadé* hors périmètre MVP). *(§7.1)*
- **Boot à froid** : avec 50 mocks persistés, les 50 répondent `200` en **< T s** (T fixé au spike) ; une config corrompue est *loggée + skippée*, les 49 autres montent. *(R7, §3.3)*
- **Reload** : éditer une config → `/system/status` reflète le changement en **< 4 s** ; un reload du tenant A ne renvoie pas d'erreur au tenant B au-delà de la fenêtre. *(R4)*
- **Generic provider OData** : sur le corpus EDMX S/4, le service passe la **matrice de capacité** pour `$filter / $top / $skip / $orderby / clé / $expand` (1 niveau). *(R1, §3.2)*
- **Import partiel** : un WSDL de 20 opérations dont 2 non supportées → **18 mocks live + rapport structuré** des 2 écartées (raison par opération). *(R3, §7.3)*
- **Self-test add-ons** : image sans `fake-data`/`store-graphql` → **health-check rouge**, aucun trafic servi. *(R11)*
- **Superviseur** : kill du process Imposter → CAP renvoie 503 sur les routes de mock puis s'auto-répare ; `SIGTERM` arrête proprement les deux. *(§3.3)*

---

## Annexes (à produire)

- **Matrice de capacité OData** : options supportées par CAP Node.js × constructs EDMX testés (pass/fail), tenue à jour depuis le corpus.
- **Corpus de test EDMX/WSDL** : vrais artefacts S/4 / SmartyPro pour valider scaffold, generic provider et succès partiel.
- **Contrat du proxy `/system/*`** : mapping CAP ↔ `/system/status` / `/system/store` / `/system/store/graphql` / `/system/metrics`.
