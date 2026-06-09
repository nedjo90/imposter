# Imposter Lab — Propositions d'innovation pour faire exceller l'application

> **Objet** : blueprint d'innovation pour porter Imposter Lab au rang de meilleur outil de mock d'API du marché pour l'intégration SAP — **REST + OData + SOAP, GUI navigateur, SAP-natif**. **Les 60 propositions sont entièrement spécifiées en mini-spec actionnable** (modèle CDS, backend CAP, extensions Fiori Elements nommées, parcours, critères d'acceptation, lots, risques). À transmettre tel quel aux agents de dev.
>
> **Principe produit** : un **mock pur et autonome** — il reproduit fidèlement la *forme* et le *comportement* des API SAP **sans jamais appeler de système ou service externe**. Tout est local au mock (données synthétiques, templating, scripting, validation de contrat entre artefacts).
>
> **Contraintes dures** : backend **SAP CAP Node.js** (fixe) · data-plane **Imposter** (fixe) · front **Fiori Elements annotation-driven + extensions UI5 par composant, TypeScript** (doctrine §3.5 de `SAAS-CAP-DESIGN.md`, zéro React, zéro freestyle) · **déléguer** à Imposter/CAP plutôt que réinventer · hébergement **BTP Cloud Foundry**, coût minimal.
>
> **Généré** le 2026-06-09 par idéation multi-agents (8 lentilles) → consolidation → panel de critiques (doctrine, marché, faisabilité, complétude) → scoring → élaboration des mini-specs. *Voir aussi la synthèse 1 page : `PROPOSITIONS-SYNTHESE.md`.*

---

## 0. Comment lire ce document (pour les agents de dev)

- **Chaque proposition `Pxx` a une mini-spec complète en §3**, regroupée par thème. L'**index §2.4** donne la vue priorisée et scorée avec lien direct vers chaque mini-spec.
- **Scoring** (moyenne de 3 critiques : doctrine, marché, faisabilité, 1–5) : `I` impact pour un dev d'intégration SAP · `D` différenciation vs Microcks/Prism/WireMock/Mockoon · `F` faisabilité sur CAP+Imposter+FE. **Composite = I×2 + D×2 + F** (max 25) — tri uniquement, pas une vérité absolue.
- **⭐ = top 8 recommandé** (plus haut composite) : point de départ.
- **Tout est conforme à la doctrine** : le « comment » de chaque mini-spec nomme le mécanisme natif délégué — **ne réimplémentez jamais ce qu'Imposter ou CAP fait déjà**.
- **Fichiers de référence** : `db/schema.cds`, `srv/admin-service.cds`, `srv/lib/*.ts` (model-to-imposter, openapi-to-imposter, edmx, odata-mock, imposter-proxy, supervisor), `app/admin/webapp/ext/*` (ImportHandler, control/CodeEditor, control/ApiExplorer, fragment/ApiSection).
- **§4 « Fondations transverses »** = chantiers d'architecture/ops **sans lesquels le moat s'effondre à l'échelle**. À planifier en parallèle, pas après. **§5** = mapping roadmap P0→P4.

---

## 1. Synthèse exécutive — la thèse en 4 paris

Le moat est connu : **aucun outil grand public ne couvre à la fois OData + SOAP brut + REST dans une GUI soignée, et aucun n'est natif SAP BTP**. Le produit se concentre sur ce qu'un mock fait de mieux : *reproduire fidèlement la forme et le comportement* des API SAP, localement, sans dépendance externe. Quatre paris structurants se dégagent.

### Pari 1 — Rendre l'OData live *réel, stateful et bi-version* (le moat technique)
`P01` `P02` `P10` — Le generic provider OData est déjà dé-risqué au niveau CQN. Le porter en service multiplexeur **monté au boot** (le hot-mount HTTP post-bootstrap est prouvé KO), **lecture-écriture** (CRUD/`$expand`/clé natifs CAP), peuplé d'un **seed référentiellement cohérent** (faker + résolution des associations), et servi en **V2 *et* V4** : la capacité que Microcks, Prism et Imposter ne savent pas faire. **Aussi le plus gros pari technique** (faisabilité 3) — à prototyper avant scope-lock.

### Pari 2 — La surface de démo qui vend en 60 secondes
`P21` `P33` `P54` — Try-it adaptatif REST/OData/SOAP + live log permanent rejouable d'un clic, rule builder universel avec test live, le tout fondé sur un **ledger d'événements first-class** (`RequestEvents`) qui devient aussi le socle de l'observabilité. C'est ce qu'on montre en premier, et tout est local au mock.

### Pari 3 — Les niches SAP à fort moat que la concurrence ignore
`P34` `P44` `P67` `P68` `P74` `P69` `P08` — Génération auto de faults SOAP depuis le WSDL, webhooks/Event Mesh/CloudEvents *simulés*, OAuth2/JWT/mTLS **mockés** (le mock joue le serveur d'auth), partenaire IDoc/EDI, GraphQL, import d'un package iFlow *exporté*. Chacune parle *exactement* le langage d'une intégration SAP moderne, et reste entièrement reproduite côté mock.

### Pari 4 — Exploiter *tout* Imposter dans une GUI (le différenciateur à coût quasi nul)
`P28` `P29` `P31` `P32` `P35` `P36` `P37` — Steps/interceptors, stores stateful, scripting GraalVM, templating, chaos avancé, sécurité/CORS : des capacités **déjà présentes dans le moteur**, qu'aucune autre GUI n'expose. Les transformer en extensions Fiori Elements, c'est un moat fonctionnel obtenu *sans écrire de moteur* — exactement la doctrine anti-maintenance.

> **Garde-fou** : ces paris reposent tous sur des **fondations transverses** (persistance durable du store, scale-out mono-instance, coffre de secrets, tests UI5 des custom controls, SRE du data-plane). Elles ne sont pas optionnelles — voir **§4**.

---

## 2. Priorisation & index

### 2.1 Top 12 (par composite)

| # | Proposition | Catégorie | I | D | F | Comp. | Taille | Phase |
|---|---|---|:-:|:-:|:-:|:-:|---|---|
| [`P01`](#P01) | Generic OData provider first-class : multiplexeur monté au boot (R1 résolu) + CRUD stateful + V2 | Moat OData/SAP | 5 | 5 | 3 | **23** | L | 2 |
| [`P21`](#P21) | Try-It adaptatif universel REST/OData/SOAP + live log permanent click-to-replay | DX / UX | 5 | 5 | 2.7 | **22.7** | XL | 1 |
| [`P33`](#P33) | Rule Builder universel REST/OData/SOAP — matcher visuel (jsonPath/xPath/query/header) avec test live | Imposter | 4.3 | 5 | 3 | **21.6** | L | 1 |
| [`P34`](#P34) | SOAP Fault Forge — génération auto de faults SOAP + try-it SOAP depuis le WSDL | Imposter | 4 | 5 | 3.3 | **21.3** | L | 1 |
| [`P44`](#P44) | Webhook & Callback Simulator — le mock rappelle votre iFlow (async, OData change events, SOAP one-way) | Test / CI / Chaos | 4.3 | 5 | 2.7 | **21.3** | L | 3 |
| [`P02`](#P02) | $expand profond et navigation : associations réelles inférées depuis l'EDMX | Moat OData/SAP | 4 | 5 | 3 | **21** | L | 2 |
| [`P10`](#P10) | Console OData live : try-it adaptatif qui construit $filter/$expand/$batch visuellement | Moat OData/SAP | 4.3 | 4.7 | 3 | **21** | L | 2 |
| [`P54`](#P54) | RequestEvents — le ledger d'événements first-class (la fondation observabilité) | Observabilité | 5 | 4 | 3 | **21** | L | transverse |
| [`P04`](#P04) | Presets fake-data SAP métier (BUKRS/WERKS/MATNR/LIFNR/IBAN/EAN) + Value Help OData | Moat OData/SAP | 4 | 4.3 | 4 | **20.6** | M | 1 |
| [`P06`](#P06) | Scénarios d'intégration end-to-end CPI : le 'banc CPI' multi-service stateful rejouable | Moat OData/SAP | 4.3 | 5 | 2 | **20.6** | XL | 3 |
| [`P45`](#P45) | Assertion Studio — constructeur d'assertions de contrat sans code, REST + OData + SOAP | Test / CI / Chaos | 4 | 4.7 | 3 | **20.4** | L | 2 |
| [`P58`](#P58) | Drift & anomaly radar — alerte quand le trafic dévie du contrat | Observabilité | 4 | 4.7 | 3 | **20.4** | L | 3 |

### 2.2 Quick wins (faisabilité ≥ 4, taille S/M) — fort retour, faible coût

| # | Proposition | I | D | F | Comp. | Taille | Phase |
|---|---|:-:|:-:|:-:|:-:|---|---|
| [`P04`](#P04) | Presets fake-data SAP métier (BUKRS/WERKS/MATNR/LIFNR/IBAN/EAN) + Value Help OData | 4 | 4.3 | 4 | 20.6 | M | 1 |
| [`P22`](#P22) | Mock Packs : export/import en un fichier signé + URLs partageables/forkables | 4 | 4 | 4 | 20 | M | 3 |
| [`P63`](#P63) | Side-effects + Situation Handling : l'UI réagit en temps réel au deploy et aux erreurs | 4 | 4 | 4 | 20 | M | 1 |
| [`P61`](#P61) | Flexible Column Layout : cockpit projet → service → endpoint sans perte de contexte | 4 | 3.7 | 4.3 | 19.7 | M | transverse |
| [`P07`](#P07) | Diff sémantique de contrat OData/EDMX entre deux versions S/4 (impact CPI) | 3.3 | 4.3 | 4 | 19.2 | M | 3 |
| [`P26`](#P26) | Onboarding <60s : empty states actionnables, tours guidés in-app et chrono de promesse | 4 | 3 | 5 | 19 | S | 0 |
| [`P09`](#P09) | Validation de contrat S/4 en aval : le mock REFUSE les payloads non conformes | 4 | 3.3 | 4.3 | 18.9 | S | 1 |
| [`P25`](#P25) | Générateur de snippets clients (axios/fetch/CAP remote service/cURL/.http/Postman) | 3.3 | 4 | 4 | 18.6 | M | 1 |
| [`P51`](#P51) | Audit log immuable de la gouvernance (qui a déployé/forké/promu quoi, quand) | 3 | 3 | 4 | 16 | M | 3 |
| [`P36`](#P36) | CORS Builder + Security Cockpit — pare-feu visuel (CORS, API-key, conditions de sécurité) | 3 | 2.7 | 4 | 15.4 | M | 1 |

### 2.3 Gros paris (XL) — chantiers majeurs à fort moat

| # | Proposition | I | D | F | Comp. | Phase |
|---|---|:-:|:-:|:-:|:-:|---|
| [`P21`](#P21) | Try-It adaptatif universel REST/OData/SOAP + live log permanent click-to-replay | 5 | 5 | 2.7 | 22.7 | 1 |
| [`P06`](#P06) | Scénarios d'intégration end-to-end CPI : le 'banc CPI' multi-service stateful rejouable | 4.3 | 5 | 2 | 20.6 | 3 |
| [`P08`](#P08) | Génération de mock depuis un export iFlow CPI / package Integration Suite | 4 | 5 | 2 | 20 | 3 |
| [`P28`](#P28) | Pipeline Studio — éditeur visuel de steps & interceptors (chaînage script/remote + capture) | 4 | 5 | 2 | 20 | 3 |
| [`P64`](#P64) | Mock Designer canvas — « pipeline-as-diagram » en sap.suite ProcessFlow | 3.7 | 4.7 | 2 | 18.8 | 4 |
| [`P53`](#P53) | Tableau de bord de gouvernance d'organisation (santé, couverture, usage des mocks) | 3.3 | 3.7 | 2.3 | 16.3 | 4 |

### 2.4 Index complet des 60 propositions (cliquable)

Trié par composite décroissant. ⭐ = top recommandé. Cliquez l'identifiant pour aller à sa mini-spec.

| # | Proposition | Catégorie | I | D | F | Comp. | Taille | Phase |
|---|---|---|:-:|:-:|:-:|:-:|---|---|
| [`P01`](#P01) ⭐ | Generic OData provider first-class : multiplexeur monté au boot (R1 résolu) + CRUD stateful + V2 | Moat OData/SAP | 5 | 5 | 3 | 23 | L | 2 |
| [`P21`](#P21) ⭐ | Try-It adaptatif universel REST/OData/SOAP + live log permanent click-to-replay | DX / UX | 5 | 5 | 2.7 | 22.7 | XL | 1 |
| [`P33`](#P33) ⭐ | Rule Builder universel REST/OData/SOAP — matcher visuel (jsonPath/xPath/query/header) avec test live | Imposter | 4.3 | 5 | 3 | 21.6 | L | 1 |
| [`P34`](#P34) ⭐ | SOAP Fault Forge — génération auto de faults SOAP + try-it SOAP depuis le WSDL | Imposter | 4 | 5 | 3.3 | 21.3 | L | 1 |
| [`P44`](#P44) ⭐ | Webhook & Callback Simulator — le mock rappelle votre iFlow (async, OData change events, SOAP one-way) | Test / CI / Chaos | 4.3 | 5 | 2.7 | 21.3 | L | 3 |
| [`P02`](#P02) ⭐ | $expand profond et navigation : associations réelles inférées depuis l'EDMX | Moat OData/SAP | 4 | 5 | 3 | 21 | L | 2 |
| [`P10`](#P10) ⭐ | Console OData live : try-it adaptatif qui construit $filter/$expand/$batch visuellement | Moat OData/SAP | 4.3 | 4.7 | 3 | 21 | L | 2 |
| [`P54`](#P54) ⭐ | RequestEvents — le ledger d'événements first-class (la fondation observabilité) | Observabilité | 5 | 4 | 3 | 21 | L | transverse |
| [`P04`](#P04) | Presets fake-data SAP métier (BUKRS/WERKS/MATNR/LIFNR/IBAN/EAN) + Value Help OData | Moat OData/SAP | 4 | 4.3 | 4 | 20.6 | M | 1 |
| [`P06`](#P06) | Scénarios d'intégration end-to-end CPI : le 'banc CPI' multi-service stateful rejouable | Moat OData/SAP | 4.3 | 5 | 2 | 20.6 | XL | 3 |
| [`P45`](#P45) | Assertion Studio — constructeur d'assertions de contrat sans code, REST + OData + SOAP | Test / CI / Chaos | 4 | 4.7 | 3 | 20.4 | L | 2 |
| [`P58`](#P58) | Drift & anomaly radar — alerte quand le trafic dévie du contrat | Observabilité | 4 | 4.7 | 3 | 20.4 | L | 3 |
| [`P08`](#P08) | Génération de mock depuis un export iFlow CPI / package Integration Suite | Moat OData/SAP | 4 | 5 | 2 | 20 | XL | 3 |
| [`P22`](#P22) | Mock Packs : export/import en un fichier signé + URLs partageables/forkables | DX / UX | 4 | 4 | 4 | 20 | M | 3 |
| [`P28`](#P28) | Pipeline Studio — éditeur visuel de steps & interceptors (chaînage script/remote + capture) | Imposter | 4 | 5 | 2 | 20 | XL | 3 |
| [`P63`](#P63) | Side-effects + Situation Handling : l'UI réagit en temps réel au deploy et aux erreurs | Front FE | 4 | 4 | 4 | 20 | M | 1 |
| [`P55`](#P55) | Traffic Insights — Analytical List Page annotation-driven + micro-charts dans les listes | Observabilité | 4 | 4 | 3.7 | 19.7 | M | 2 |
| [`P61`](#P61) | Flexible Column Layout : cockpit projet → service → endpoint sans perte de contexte | Front FE | 4 | 3.7 | 4.3 | 19.7 | M | transverse |
| [`P29`](#P29) | Stateful Mocks Lab — explorateur de stores + recettes stateful (panier, séquence, compteurs) | Imposter | 4 | 4.3 | 3 | 19.6 | L | 3 |
| [`P42`](#P42) | imposter-lab verify — gate CI as-code + export Postman/Playwright | Test / CI / Chaos | 4 | 4.3 | 3 | 19.6 | M | 3 |
| [`P65`](#P65) | DiffViewer custom control + draft collaboratif — comparer/restaurer des ConfigVersions visuellement | Front FE | 4 | 4 | 3.3 | 19.3 | L | 3 |
| [`P07`](#P07) | Diff sémantique de contrat OData/EDMX entre deux versions S/4 (impact CPI) | Moat OData/SAP | 3.3 | 4.3 | 4 | 19.2 | M | 3 |
| [`P26`](#P26) | Onboarding <60s : empty states actionnables, tours guidés in-app et chrono de promesse | DX / UX | 4 | 3 | 5 | 19 | S | 0 |
| [`P31`](#P31) | Scripting Studio GraalVM — IDE Monaco pour scripts respond() avec snippets ES2022 et dry-run | Imposter | 4 | 4 | 3 | 19 | L | 1 |
| [`P41`](#P41) | Golden Snapshots & Replay — fige les réponses, rejoue le passé, diff de régression visuel | Test / CI / Chaos | 4 | 4 | 3 | 19 | L | 3 |
| [`P48`](#P48) | Environnements (dev/test/prod) avec promotion immuable et gate d'approbation | Collaboration | 4 | 4 | 3 | 19 | L | 3 |
| [`P52`](#P52) | URLs partageables read-only avec aperçu try-it sandboxé + fork-from-link | Collaboration | 4 | 4 | 3 | 19 | L | 3 |
| [`P09`](#P09) | Validation de contrat S/4 en aval : le mock REFUSE les payloads non conformes | Moat OData/SAP | 4 | 3.3 | 4.3 | 18.9 | S | 1 |
| [`P60`](#P60) | Distributed trace stitching — corréler le mock dans une trace CPI de bout en bout | Observabilité | 3.3 | 5 | 2.3 | 18.9 | L | 4 |
| [`P64`](#P64) | Mock Designer canvas — « pipeline-as-diagram » en sap.suite ProcessFlow | Front FE | 3.7 | 4.7 | 2 | 18.8 | XL | 4 |
| [`P25`](#P25) | Générateur de snippets clients (axios/fetch/CAP remote service/cURL/.http/Postman) | DX / UX | 3.3 | 4 | 4 | 18.6 | M | 1 |
| [`P57`](#P57) | Prometheus bridge & BTP cost cockpit — /system/metrics + conso d'hébergement en cartes | Observabilité | 3.7 | 4 | 3 | 18.4 | M | 2 |
| [`P32`](#P32) | Templating Workbench — éditeur ${...} avec aperçu live et palette de presets SAP | Imposter | 3.3 | 4 | 3.7 | 18.3 | M | 1 |
| [`P62`](#P62) | Overview Page « Mock Estate » — cartes Insights pilotées par sap.viz | Front FE | 3.7 | 3.7 | 3 | 17.8 | L | 3 |
| [`P24`](#P24) | Command Palette UI5 (Ctrl-K) — pilote tout le control-plane au clavier | DX / UX | 3 | 4 | 3.7 | 17.7 | M | transverse |
| [`P27`](#P27) | Compagnon CLI npx imposter-lab + intégration BAS/VS Code | DX / UX | 3 | 4 | 3.7 | 17.7 | M | 3 |
| [`P37`](#P37) | Interceptor Mixboard — middlewares globaux réutilisables (log, capture, kill-switch) en glisser-déposer | Imposter | 3 | 4 | 3 | 17 | L | 3 |
| [`P46`](#P46) | RBAC d'équipe XSUAA + draft collaboratif avec verrou de propriétaire | Collaboration | 4 | 3 | 3 | 17 | L | 3 |
| [`P59`](#P59) | Latency heatmap & sequence diagram — visualiser le comportement temporel des chaînes | Observabilité | 3 | 4 | 2.7 | 16.7 | L | 3 |
| [`P40`](#P40) | Chaos Matrix — plan d'expériences latence×panne avec heatmap de résilience | Test / CI / Chaos | 3.3 | 4 | 2 | 16.6 | L | 3 |
| [`P56`](#P56) | KPI Header live — p50/p95/erreur en en-tête d'Object Page | Observabilité | 3 | 3.7 | 3 | 16.4 | M | 2 |
| [`P35`](#P35) | Chaos Director — orchestration de chaos avancé (latence variable, faults probabilistes, rate-limit en sliders) | Imposter | 3 | 3.3 | 3.7 | 16.3 | M | 1 |
| [`P47`](#P47) | Catalogue de mocks publié dans SAP Build Work Zone (cartes sap.ui.integration) | Collaboration | 3 | 4 | 2.3 | 16.3 | L | 4 |
| [`P53`](#P53) | Tableau de bord de gouvernance d'organisation (santé, couverture, usage des mocks) | Collaboration | 3.3 | 3.7 | 2.3 | 16.3 | XL | 4 |
| [`P66`](#P66) | Thème Horizon/dark, mobile & accessibilité WCAG AA — la même app, partout, pour tous | Front FE | 3.3 | 3 | 3.7 | 16.3 | M | transverse |
| [`P51`](#P51) | Audit log immuable de la gouvernance (qui a déployé/forké/promu quoi, quand) | Collaboration | 3 | 3 | 4 | 16 | M | 3 |
| [`P38`](#P38) | Multi-Protocol Onboarding — import gRPC (.proto) et WireMock dans le même drop-anything | Imposter | 2.7 | 3.7 | 3 | 15.8 | L | 4 |
| [`P36`](#P36) | CORS Builder + Security Cockpit — pare-feu visuel (CORS, API-key, conditions de sécurité) | Imposter | 3 | 2.7 | 4 | 15.4 | M | 1 |
| [`P23`](#P23) | Mock anonyme par lien magique avec TTL et auto-expiration | DX / UX | 3 | 3 | 3.3 | 15.3 | M | 3 |
| [`P67`](#P67) | Event Mesh & CloudEvents Simulator — le mock PUBLIE des business events SAP (AsyncAPI-driven) | Niches SAP | 3 | 3 | 3 | 15 | L | 3 |
| [`P68`](#P68) | OAuth2/JWT Identity Mock — token endpoint, JWKS et mTLS pour mocker l auth S/4 de bout en bout | Niches SAP | 3 | 3 | 3 | 15 | L | 2 |
| [`P69`](#P69) | GraphQL Mock first-class — schema SDL -> mock interrogeable + store GraphQL | Niches SAP | 3 | 3 | 3 | 15 | L | 2 |
| [`P70`](#P70) | Self-Host & Offline Mode — export 'docker-compose up' + devcontainer air-gapped (edge SAP on-prem) | Niches SAP | 3 | 3 | 3 | 15 | M | 3 |
| [`P71`](#P71) | PII Guardrails — classification, masquage et retention RGPD transverses sur tout payload stocke | Niches SAP | 3 | 3 | 3 | 15 | M | 3 |
| [`P72`](#P72) | Synthetic Data Foundry — generation de jeux de donnees de masse coherents, exportables (CSV/IDoc/JSON) | Niches SAP | 3 | 3 | 3 | 15 | M | 2 |
| [`P73`](#P73) | Data-Plane Sentinel — watchdog, auto-redeploy et reconciliation control-plane<->Imposter apres restart CF | Niches SAP | 3 | 3 | 3 | 15 | M | 2 |
| [`P74`](#P74) | IDoc & Flat-File Partner Mock — simuler un partenaire IDoc/EDI legacy SAP (XML et largeur fixe) | Niches SAP | 3 | 3 | 3 | 15 | L | 4 |
| [`P75`](#P75) | Locale Forge — reponses localisees pilotees par Accept-Language (SPRAS S/4, formats par pays) | Niches SAP | 3 | 3 | 3 | 15 | M | 2 |
| [`P43`](#P43) | SLA Budgets & Performance Lab — budgets de latence par endpoint et simulation de charge | Test / CI / Chaos | 3 | 3.3 | 2 | 14.6 | L | 4 |
| [`P50`](#P50) | Commentaires et annotations collaboratifs ancrés sur endpoints (draft FE) | Collaboration | 2.7 | 2.7 | 3.3 | 14.1 | M | 3 |

---

## 3. Mini-specs actionnables — les 60 propositions

Regroupées par thème, triées par composite décroissant. Chaque proposition : en-tête (pitch + scores + ce qu'elle délègue + risques) puis la mini-spec complète (modèle CDS · backend CAP · front Fiori Elements · parcours · critères d'acceptation · lots · risques/add-ons).

### 3.1 Moat OData/SAP & intégration S/4/CPI (8)

*Le différenciateur que personne d'autre n'occupe : OData live, SOAP brut, et la *forme* des contrats SAP — reproduits fidèlement côté mock. C'est ici que se gagne le positionnement unique.*

<a id="P01"></a>

#### `P01` — Generic OData provider first-class : multiplexeur monté au boot (R1 résolu) + CRUD stateful + V2 ⭐

> Uploadez n'importe quel EDMX S/4 et obtenez un vrai service OData V4 (et V2) live qui exécute $filter/$top/$expand ET les écritures pour de vrai — sans redéploiement.

**Scores** : impact 5 · différenciation 5 · faisabilité 3 · **composite 23** — **L · plusieurs semaines** — **P2 · le moat**  
**Délègue à** : CAP OData V4 query engine + CRUD/deep insert/ETag/@Capabilities, @cap-js-community/odata-v2-adapter, createMockStore/cds.deploy in-mem, Express bootstrap middleware  
**Risques** : Isolation d'état entre clés d'API ; reset propre des stores ; particularités V2 (datetime, $inlinecount) limitées à la couverture de l'adapter.

##### 1. Pitch
Uploadez n'importe quel EDMX et obtenez un vrai service OData V4 (et V2) *live*, monté dès le boot, qui exécute `$filter/$top/$expand` **et** les écritures (CREATE/UPDATE/DELETE, deep insert, ETag) sans redéploiement. C'est le différenciateur OData rendu réel, stateful et bi-version.

##### 2. Modèle CDS (db/schema.cds — étendre `Services`, aucune nouvelle entité de persistance)
```cds
type OdataVersion : String enum { v2; v4 };
type ResetPolicy  : String enum { perApiKey; ttl; never };

extend entity Services with {
  odataVersion : OdataVersion default #v4;   // sert v2 ET v4 simultanément quand v4 (downgrade adapter)
  writable     : Boolean      default true;  // expose CREATE/UPDATE/DELETE
  resetPolicy  : ResetPolicy  default #perApiKey;
  rowCount     : Integer      default 20;    // lignes seedées / entité (passé à createMockStore)
  odataUrlV4   : String(300) = '/odata/v4/' || slug @Core.Computed;  // virtuel, lecture seule (slug porté par Project)
  odataUrlV2   : String(300) = '/odata/v2/' || slug @Core.Computed;
}
```
`csn` (déjà persisté à l'ingestion via `importEdmx`) reste la source de vérité reconstruite au boot. Réutilise `Projects.slug` pour la route. `ConfigVersions` reste le journal de déploiement (snapshot d'un descripteur de montage, pas de YAML Imposter ici : OData est servi par CAP, pas par le data-plane).

##### 3. Backend CAP (capacité **CAP OData V4 native** déléguée, zéro reimplémentation moteur)
Fichiers : `srv/lib/odata-mock.ts` (existant, à enrichir), nouveau `srv/lib/odata-multiplex.ts`, `srv/server.ts`, `srv/admin-service.{cds,ts}`, `srv/lib/edmx.ts`.

- **`odata-multiplex.ts`** — registre `Map<slug, MockStore>` + montage Express. Sur `cds.on('served')` : charger `SELECT from db.Services where protocol='odata'`, pour chaque slug appeler `createMockStore(JSON.parse(csn), rowCount)` (déjà existant, retourne `{ db, entities }`) et stocker l'entrée. Middleware `app.use('/odata/v4/:slug', handler)` : résout le MockStore, parse `EntitySet + clé + $query`, dispatche via `store.db.run(<CQN>)` — **CAP exécute nativement** `$filter/$top/$skip/$orderby/$expand/$select` et, si `writable`, `INSERT/UPDATE/DELETE` + deep insert + validation de clé + ETag.
- **CRUD stateful** : le `cds.Service` SQLite in-mem vit en mémoire → un consommateur POST un Sales Order puis le relit. Pas de hot-mount HTTP (l'écueil R1 historique) : tout est monté au boot, le registre est rafraîchi à chaud.
- **Isolation par bac à sable** : `resetPolicy=perApiKey` → préfixer/scoper les rows par `X-Api-Key` (colonne technique `__sandbox` ajoutée au seed, filtre injecté dans le CQN) ; `ttl`/`never` = comportement global. Action `resetStore()` purge et re-seed.
- **OData V2** : ajouter `@cap-js-community/odata-v2-adapter` (conditionnel) dans `package.json` ; quand `odataVersion=v4`, l'adapter expose le **même** modèle en `/odata/v2/:slug`. Aucune duplication de store.
- **Rafraîchissement à chaud** : étendre `AdminService.deploy()` (handler `admin-service.ts`) pour reconstruire l'entrée `Map[slug]` depuis le `csn` courant (re-`createMockStore`) sans redémarrer le process. Nouvelle action `resetStore()` bound sur `Services`.

```cds
// srv/admin-service.cds — sur entity Services
action resetStore() returns Services;   // purge + re-seed le MockStore du slug
```
*Imposter délégué : néant pour ce lot — OData est servi par CAP. Le proxy `/m/**` reste pour REST/SOAP. Pas de clés de config Imposter ici.*

##### 4. Front Fiori Elements (annotation-driven + extension composant existante)
- **@UI / @Common (annotation, prioritaire)** : exposer `odataUrlV4`, `odataUrlV2`, `odataVersion` en `@UI.FieldGroup` "OData service" sur l'Object Page Service ; `odataVersion` + `writable` + `resetPolicy` en `@UI.SelectionFields` du List Report Services. `@UI.DataFieldForAction` pour `resetStore`.
- **Réutiliser l'ApiSection existante** : remplacer, quand `protocol=odata`, l'`ApiExplorer` (Swagger UI, inadapté à OData) par un montage du **`$metadata`** live. Custom control TS **`ODataConsole`** (`app/admin/webapp/ext/control/ODataConsole.ts`, même patron que `ApiExplorer.ts`/`CodeEditor.ts`) : charge `/odata/v4/:slug/$metadata` via `sap.ui.model.odata.v4.ODataMetaModel`, liste les EntitySets et rend les résultats dans une `sap.m.Table` liée à un `sap.ui.model.odata.v4.ODataModel` pointant le multiplexeur. **100% UI5 natif, zéro lib externe, zéro React.**
- Réutiliser `CodeEditor` (Monaco) pour afficher le `csn`/EDMX en lecture seule dans le Splitter de l'ApiSection. Pas de nouveau handler d'import : `ImportHandler.ts` (drop-anything EDMX) alimente déjà `importEdmx`.

##### 5. Parcours
1. Import "drop anything" d'un EDMX → `importEdmx` crée Project+Service(`protocol=odata`, `csn` persisté).
2. Au boot (ou à la fin de l'import + `deploy()`), le multiplexeur monte `/odata/v4/<slug>` et `/odata/v2/<slug>`.
3. L'utilisateur ouvre l'Object Page Service → l'`ODataConsole` affiche les EntitySets depuis `$metadata`.
4. Il lance `GET …/Orders?$filter=...&$top=5&$expand=Items` → vraies données filtrées.
5. Il `POST` un Order via la console/un client externe → relecture par clé renvoie l'entité créée (stateful).
6. `resetStore()` ou nouveau scope `X-Api-Key` → bac à sable propre.

##### 6. Critères d'acceptation (testables — étendre `odata-provider.test.ts`)
- Au boot, chaque `Service(protocol=odata)` ayant un `csn` répond `200` sur `GET /odata/v4/<slug>/$metadata`.
- `GET …/<EntitySet>?$filter=<champ> eq '<val>'&$top=2&$orderby=<champ> desc` renvoie un sous-ensemble trié correct (délégation CAP vérifiée).
- `GET …/<Entity>(<clé>)?$expand=<nav>` renvoie l'entité + sa navigation.
- `writable=true` : `POST` puis `GET` par clé renvoie l'entité créée (`201` → `200`, persistance in-mem) ; `PUT`/`DELETE`/ETag honorés.
- Le **même** modèle répond en `/odata/v2/<slug>` (`@odata.metadata` V2, `$inlinecount`) via l'adapter.
- `deploy()` après mutation du `csn` reconstruit le store sans redémarrage (route répond au nouveau schéma).
- `resetStore()`/nouvelle `X-Api-Key` : isolation prouvée (les écritures d'un sandbox invisibles à l'autre).

##### 7. Lots S/M/L + phase (taille globale **L**, **phase 2**)
- **S** — Multiplexeur lecture seule : `odata-multiplex.ts` + `Map<slug,MockStore>` au `served`, route `GET /odata/v4/:slug/**`, `$metadata`, champs `@UI` + `ODataConsole`.
- **M** — CRUD stateful (`writable`), `deploy()` rafraîchit la Map à chaud, action `resetStore()`, isolation `perApiKey`, tests CRUD.
- **L** — Adapter V2 (`@cap-js-community/odata-v2-adapter`, montage `/odata/v2/:slug`), `resetPolicy` ttl/never + job de purge, finitions ETag/deep insert.

##### 8. Risques / écueils + add-ons
- **Isolation d'état entre clés** : filtre `__sandbox` injecté dans chaque CQN + `resetStore`; risque de fuite si un chemin oublie l'injection → centraliser dans le dispatcher.
- **Reset propre des stores** : pour `ttl`, job CAP périodique re-`createMockStore`; éviter les fuites de descripteurs SQLite in-mem (fermer/recréer le `cds.Service`).
- **Particularités V2** (datetime `/Date(...)/`, `$inlinecount`, `$format=atom`) limitées à la couverture de l'adapter — documenter le périmètre, tests ciblés sur les types S/4 fréquents.
- **Multiplexage des routes** : parsing robuste EntitySet+clé+query → s'appuyer au maximum sur le routeur OData natif de CAP plutôt qu'un parser maison.
- **Add-ons** : aucun add-on data-plane requis (OData servi par CAP). Dépendance npm `@cap-js-community/odata-v2-adapter` pour le lot L uniquement. Aucune connexion sortante : provider **pur et autonome**, données issues du seed `synthesizeRows` (déterministe).

<a id="P02"></a>

#### `P02` — $expand profond et navigation : associations réelles inférées depuis l'EDMX ⭐

> Vos NavigationProperty S/4 deviennent de vraies associations interrogeables : GET SalesOrder(1)?$expand=Items($expand=Product) marche pour de vrai.

**Scores** : impact 4 · différenciation 5 · faisabilité 3 · **composite 21** — **L · plusieurs semaines** — **P2 · le moat**  
**Délègue à** : CAP OData V4 $expand + associations managed, cds.import (NavigationProperty), createMockStore

##### 1. Pitch
Les `NavigationProperty` d'un EDMX S/4 deviennent de vraies associations CSN interrogeables : `GET SalesOrder(1)?$expand=Items($expand=Product)` et la navigation par clé `/Orders(1)/Items` fonctionnent pour de vrai, servis nativement par le moteur de requêtes CAP, avec des données référentiellement cohérentes (zéro FK orpheline).

##### 2. Modèle de données CDS
Aucune entité de contrôle nouvelle. La cohérence référentielle est un **comportement du provider générique**, pas un modèle persisté — le CSN dérivé de l'EDMX porte déjà tout (associations + clés étrangères). On réutilise tel quel `Services.edmx` / `Services.csn` (`db/schema.cds:24-25`). Optionnellement, pour rendre la richesse visible/diagnosticable dans la GUI sans dupliquer la vérité :

```cds
// db/schema.cds — extension OPTIONNELLE (read-only, dérivée à la lecture, non source de vérité)
extend entity Services with {
  navCount  : Integer;   // nb d'associations détectées dans le CSN (badge UI)
  rowSeed   : Integer default 20;  // lignes/entité synthétisées (déjà le param createMockStore)
}
```

##### 3. Backend CAP
Capacité **DÉLÉGUÉE** : CAP OData V4 exécute `$expand` multi-niveaux, `$count`, navigation par clé via associations *managed* — on ne code aucun interpréteur. Notre seul travail : produire un CSN avec associations + des données FK-cohérentes.

- **`srv/lib/edmx.ts`** — `importEdmx()` : aujourd'hui boucle uniquement sur `@cds.external`/`@cds.persistence.skip` (lignes 56-60). `cds.import` produit déjà les `NavigationProperty` sous forme d'associations dans le CSN, mais souvent **unmanaged** (clause `on`) ou pointant vers des entités externes strippées. Ajouter une passe `normalizeAssociations(csn)` :
  - convertir chaque association vers une entité **présente** en *managed* (`type: 'cds.Association', target, keys:[{ref:[<clé parent>]}]`) afin que CAP génère la FK ;
  - matérialiser le champ FK scalaire correspondant (`<assoc>_<key>`) dans `elements` pour le seeding ;
  - écarter (ou neutraliser) les associations vers des cibles absentes (services externes déjà strippés) au lieu de planter le deploy.
  - exposer `entitiesOf` + nouveau `associationsOf(csn)` (liste `{from,to,fk,parentKey}`).
- **`srv/lib/odata-mock.ts`** — refondre `synthesizeRows` en **`synthesizeGraph(csn)`** :
  1. tri topologique des entités par dépendance (parents avant enfants) à partir de `associationsOf` ;
  2. générer les parents d'abord (clés via `synthValue` existant), puis les enfants en assignant la FK scalaire à une **clé parent valide** par round-robin déterministe (`parentKeys[i % parentKeys.length]`) ;
  3. `createMockStore` insère dans l'ordre topo (respecte les contraintes) au lieu de la boucle `entitiesOf` plate actuelle (lignes 98-104).
  - cycles éventuels : casser l'arête la plus faible et seeder la FK en `null` (association optionnelle).
- **Montage / serving** : le provider est prouvé au niveau CQN mais le **HOT-MOUNT HTTP post-bootstrap est KO** (état connu). Conformément à la doctrine « monter au boot/multiplexant », exposer le store via un service OData V4 *multiplexant* monté sur `cds.on('bootstrap')` (`srv/server.ts:36`), routant `/odata/:slug` vers le `MockStore` du Service (lazy-build au premier hit, cache par `slug`). C'est le pré-requis d'activation de P02 côté HTTP (et le point d'ancrage commun avec P10 ODataConsole).
- **Imposter** : pour les services `protocol=odata`, le data-plane reste le provider CAP ; **aucune clé Imposter générée** ici (Imposter ne fait pas l'OData stateful avec `$expand`). Le proxy `/m/**` (`srv/server.ts:51`) reste pour REST/SOAP.

##### 4. Front Fiori Elements
P02 est principalement back. Côté front, **réutilisation** plutôt qu'ajout :
- **`@UI` annotation** : badge `navCount` + `Criticality` « associations détectées » dans l'Object Page Service (annotation pure, pas de code).
- **custom section existante `ApiSection`** (`app/admin/webapp/ext/fragment/ApiSection` + `ext/control/ApiExplorer.ts`) : pour OData, l'`ApiExplorer` (Swagger UI) est inadapté ; la **vraie** vérification visuelle de `$expand` est assurée par la **custom section OData de P10** (`ext.control.ODataConsole`) qui consomme `$metadata` du même endpoint multiplexant `/odata/:slug`. P02 fournit la donnée cohérente que P10 affiche → dépendance forte P02 ⇄ P10.
- Réutiliser **`CodeEditor.ts`** (Monaco) déjà monté pour visualiser le CSN/edmx généré. **Aucun React/freestyle, aucune lib nouvelle.**

##### 5. Parcours utilisateur
1. L'intégrateur importe un EDMX S/4 (en-tête + postes + produit) via l'action existante « Import spec » (`ImportHandler.ts` → `importEdmx`).
2. `importEdmx` convertit en CSN avec associations *managed* normalisées et persiste (`Services.csn`) ; `navCount` reflète les associations détectées.
3. Au premier appel `/odata/:slug`, le provider multiplexant build le `MockStore` (`synthesizeGraph` → parents puis enfants FK-valides).
4. L'utilisateur lance `GET /odata/:slug/SalesOrders(1)?$expand=Items($expand=Product)` (depuis l'ODataConsole P10 ou un client) → CAP renvoie l'en-tête, ses postes liés et le produit de chaque poste, **cohérents**.
5. Il navigue par clé `/SalesOrders(1)/Items` et confirme l'absence de FK orpheline.

##### 6. Critères d'acceptation testables
- **Étendre `test/odata-provider.test.ts`** avec un EDMX header/items/product (réutiliser le pattern `EDMX_MULTI`, lignes 92-113, augmenté de `NavigationProperty`) :
  - `importEdmx` produit un CSN où l'entité enfant porte une association *managed* + un champ FK scalaire (assert sur `elements`).
  - `synthesizeGraph` : toute FK enfant pointe vers une clé parent **existante** (zéro orpheline) — assert programmatique sur l'ensemble des clés parent.
  - via `createMockStore`, un `SELECT.from(Order).columns('ID', {ref:['items'], expand:['*']})` (CQN `$expand`) renvoie ≥1 enfant par parent seedé ; `$expand` à 2 niveaux (Items→Product) renvoie le produit non-null.
  - navigation par clé `/Orders(1)/Items` (CQN équivalent) retourne uniquement les postes de l'ordre 1.
  - tri topologique correct sur EDMX avec dépendance multi-niveaux ; cas cyclique → pas de crash, FK nullable.
- Non-régression : tous les tests `$filter/$top/$skip/$orderby/key` existants restent verts.

##### 7. Découpage en lots (S/M/L)
- **L0 (S)** — `associationsOf(csn)` + détection/normalisation associations dans `edmx.ts` ; tests d'ingestion. *(roadmap phase 2)*
- **L1 (M)** — `synthesizeGraph` (tri topo + FK round-robin déterministe) + insertion ordonnée dans `createMockStore` ; tests `$expand` au niveau CQN. *(phase 2)*
- **L2 (M)** — service OData V4 multiplexant monté au bootstrap (`/odata/:slug`, cache par slug) débloquant le `$expand` en HTTP réel ; pré-requis partagé avec P10. *(phase 2)*
- Taille globale annoncée : **L / phase 2**.

##### 8. Risques / écueils + add-ons
- **Diff/sémantique OData plus fine que REST** : associations *managed* vs *unmanaged*, cardinalité (`to one` / `to many`), clés composites → la normalisation doit gérer `keys[]` multi-colonnes, pas seulement une clé simple.
- **Associations vers entités externes strippées** (le `@cds.external` retiré globalement) → cibles absentes : il faut les écarter proprement sinon `cds.deploy` casse.
- **Cycles** dans le graphe d'entités (auto-référence, M:N) → casser l'arête + FK nullable.
- **Volumétrie** : `rowsPerEntity`/`rowSeed` à borner pour ne pas exploser le store in-mem SQLite ; round-robin garde un fan-out maîtrisé.
- **Blocage connu** : le **HOT-MOUNT HTTP post-bootstrap KO** — sans le service multiplexant monté au boot (L2), P02 reste prouvé seulement au niveau CQN/tests, pas exploitable côté GUI.
- **Add-ons** : aucun service BTP ni add-on Imposter requis (100 % CAP OData V4 natif + `cds.import` EDMX→CSN, déjà en place). `@sap/cds-dk` reste une dépendance d'ingestion hors hot-path.

<a id="P10"></a>

#### `P10` — Console OData live : try-it adaptatif qui construit $filter/$expand/$batch visuellement ⭐

> Un explorateur OData intégré qui propose les EntitySets, compose $filter/$select/$expand par clics et lance la vraie requête contre votre mock — résultat en table.

**Scores** : impact 4.3 · différenciation 4.7 · faisabilité 3 · **composite 21** — **L · plusieurs semaines** — **P2 · le moat**  
**Délègue à** : CAP OData V4 + $metadata, sap.ui.model.odata.v4.ODataMetaModel/ODataModel (UI5 natif), provider multiplexant

##### 1. Pitch
Pour un Service `protocol=odata`, une section dédiée lit le `$metadata` du mock, liste les EntitySets et offre un query-builder guidé (clics → `$select`/`$filter`/`$expand`/`$top`/`$skip`) qui assemble l'URL OData et l'exécute en live contre le provider mock — résultat rendu dans une `sap.m.Table` dérivée du metadata. C'est le try-it adaptatif OData (différenciateur n°1), 100% UI5 natif, sans lib externe ni React.

##### 2. Modèle de données CDS
**Aucune entité métier nouvelle n'est requise** : la console est un client en lecture seule du provider mock. On réutilise tel quel `Services(protocol=odata, edmx, csn, basePath)` de `db/schema.cds`. On peut optionnellement persister des requêtes favorites :

```cds
// db/schema.cds — extension OPTIONNELLE (lot M, non bloquante)
entity SavedQueries : cuid, managed {
  service     : Association to Services @mandatory;
  label       : String(120);
  entitySet   : String(120);
  queryString : String(2000);   // "$filter=...&$expand=...&$top=20"
}
// puis: Services { ... savedQueries : Composition of many SavedQueries on savedQueries.service = $self; }
```
Côté `AdminService.cds`, exposer `entity SavedQueries as projection on db.SavedQueries;` (CRUD natif FE, zéro handler). Le cœur de P10 ne dépend PAS de cette entité.

##### 3. Backend CAP
**Pré-requis bloquant (le vrai travail backend) : monter le provider OData mock en HTTP.** L'état actuel le confirme — `srv/server.ts` ne monte que `app.use('/m', …)` (proxy Imposter) ; `createMockStore` (`srv/lib/odata-mock.ts`) prouve le CQN mais le "HOT-MOUNT HTTP post-bootstrap KO". P10 a besoin d'un vrai endpoint OData V4 interrogeable par le navigateur.

- **Nouveau fichier `srv/lib/mock-odata-router.ts`** : un multiplexeur monté au `bootstrap` (`cds.on('bootstrap')` dans `srv/server.ts`), `app.use('/odata/:slug', …)`. Au boot (ou lazy au 1er hit, avec cache LRU par slug) il :
  1. charge `Services.csn` (déjà persisté à l'ingestion par `importEdmx` → `edmx.ts edmxToCsn`),
  2. appelle `createMockStore(csn)` de `srv/lib/odata-mock.ts` pour seed in-mem,
  3. expose ce CSN comme un service OData V4 servi par CAP (réutiliser `cds.serve`/un `ApplicationService` instancié sur le model chargé, branché sur le `db` du mockStore). CAP exécute alors `$filter/$select/$expand/$top/$skip/$orderby/$count/$metadata` **pour de vrai**, sans interpréteur maison.
- **DÉLÉGATION** : `$metadata` + exécution des query-options = **CAP OData V4 natif** ; seed synthétique = `createMockStore`/`synthesizeRows` existants. Aucune config Imposter générée par P10 (la console parle au plan CAP, pas au data-plane Imposter — c'est un try-it de design-time, distinct du runtime `/m/**`).
- **Fichiers concernés** : `srv/server.ts` (montage), nouveau `srv/lib/mock-odata-router.ts`, réutilisation de `srv/lib/odata-mock.ts` et `srv/lib/edmx.ts`. Cache et invalidation sur `applySpec`/ré-import (drop du store du slug).
- CORS/same-origin : le router étant servi par le même hôte CAP, l'`ODataModel` UI5 y accède sans CORS.

##### 4. Front Fiori Elements
- **Type EXACT = custom control TypeScript** : `imposter.lab.admin.ext.control.ODataConsole` (fichier `app/admin/webapp/ext/control/ODataConsole.ts`), **+ custom section** déclarée dans `manifest.json`.
- **Pattern réutilisé** : exactement la mécanique d'`ApiSection` (section custom dans `ServicesObjectPage` → `sections`) + `ApiExplorer.ts` (control wrappant une lib). Mais ici **pas d'iframe ni de lib externe** : tout en UI5 natif.
- **Implémentation du control** :
  - charge le metadata via `sap.ui.model.odata.v4.ODataMetaModel` sur un `sap.ui.model.odata.v4.ODataModel` pointant `/odata/{slug}` ;
  - construit dynamiquement le builder : `sap.m.Select` (EntitySet) + `MultiComboBox` (`$select`), lignes de conditions `$filter` (champ/opérateur `eq`/`ne`/`gt`/`contains`…/valeur), `MultiComboBox` des NavigationProperty (`$expand`), `StepInput` (`$top`/`$skip`) ;
  - assemble la query, l'affiche en lecture seule (réutiliser le **`CodeEditor` existant** en `editable=false` pour montrer l'URL/réponse JSON prettifiée), exécute via `ODataModel.bindList` et rend une **`sap.m.Table` générée** depuis les `EntityType` properties.
- **Manifest** : nouvelle section `ODataConsole` dans `ServicesObjectPage.content.body.sections`, `template: imposter.lab.admin.ext.fragment.ODataConsole`. **Visibilité conditionnelle `protocol=odata`** via un fragment-wrapper dont la `visible="{= ${protocol} === 'odata'}"`, symétrique de la section `ApiSection` (orientée REST/Swagger). Idéalement, masquer `ApiSection` quand `odata` et vice-versa.
- **Zéro React / zéro freestyle / zéro lib interdite** (pas de `react-querybuilder`) — conforme doctrine §3.5, niveau 4 (extension FE composant) + niveau 5 (control natif).

##### 5. Parcours utilisateur
1. L'utilisateur importe un EDMX (`Import spec` → sniff `importSpec`/`importEdmx`), créant un Service `protocol=odata` avec `csn` persisté.
2. Il ouvre l'Object Page du Service ; la section **OData Console** s'affiche (la section Swagger est masquée car non pertinente en OData).
3. Le control charge `$metadata` et peuple la liste des EntitySets.
4. Il choisit un EntitySet (ex. `SalesOrders`), coche des colonnes (`$select`), ajoute une condition `$filter` (`Status eq 'open'`), une navigation `$expand` (`Items`), règle `$top=20`.
5. La query OData s'assemble en live et s'affiche (CodeEditor read-only).
6. Il clique **Run** : l'`ODataModel` exécute contre `/odata/{slug}` ; la `sap.m.Table` se remplit avec des données synthétiques cohérentes.
7. (Optionnel, lot M) **Save** la requête en `SavedQueries` pour la rejouer/partager.

##### 6. Critères d'acceptation testables
- AC1 : `GET /odata/{slug}/$metadata` renvoie un EDMX V4 valide reflétant le CSN du Service (test d'intégration node, étend la logique d'`odata-provider.test.ts`).
- AC2 : `GET /odata/{slug}/<EntitySet>?$filter=…&$top=5&$select=…&$orderby=…` renvoie un résultat **réellement filtré/projeté/trié** (exécuté par CAP, pas mocké), borné à 5 lignes.
- AC3 : `$expand=<Nav>` retourne les enfants (sous réserve d'associations dans le CSN ; pleinement réaliste si P02 est livré — sinon dégradation propre sans 500).
- AC4 : la section n'apparaît QUE si `protocol=odata` ; en REST la console est absente et Swagger présent.
- AC5 : le query-builder produit une URL OData syntaxiquement correcte pour chaque combinaison d'options (test unitaire de l'assembleur dans `ODataConsole.ts`).
- AC6 : la `sap.m.Table` colonne-pour-colonne correspond aux properties de l'EntityType sélectionné.
- AC7 : ré-import/`applySpec` invalide le store en cache et la console reflète le nouveau metadata.

##### 7. Découpage en lots
- **Lot S** — Front pur sur metadata déjà servi : control `ODataConsole.ts` (lecture `$metadata`, EntitySet + `$select` + `$top`/`$skip`, table générée), section conditionnelle dans `manifest.json`. *Phase 2.*
- **Lot M** — `$filter` builder (opérateurs `eq/ne/gt/ge/lt/le/contains/startswith`), `$orderby`, affichage URL via CodeEditor read-only, `SavedQueries` (entité + CRUD FE). *Phase 2.*
- **Lot L (bloquant amont)** — `srv/lib/mock-odata-router.ts` : montage HTTP `/odata/:slug` du provider multiplexant + cache/invalidation (résout le "HOT-MOUNT KO" connu). `$expand` réel dépend de P02 (associations EDMX→CSN). *Phase 2.* **À planifier en premier** car S/M en dépendent côté exécution live.

##### 8. Risques / écueils + add-ons
- **Écueil n°1 (connu, doit être résolu) : HOT-MOUNT HTTP post-bootstrap KO.** Le provider OData mock n'est pas encore exposé en HTTP. Mitigation : monter le multiplexeur **au `bootstrap`** (comme `/m`), pas après `served` ; servir chaque slug via un `ApplicationService` CAP instancié sur le CSN chargé + `db` du `createMockStore`, avec cache LRU et seed lazy.
- **`$expand` profond** : sans P02 (NavigationProperty→associations managed dans `edmx.ts`/`synthesizeGraph`), `$expand` est limité/orphelin. Borner l'UI aux navigations réellement présentes dans le CSN ; dégrader proprement (pas de 500).
- **Volumétrie** : seed synthétique par défaut 20 lignes/entité (`createMockStore`), forcer `$top` borné côté UI pour éviter les payloads massifs.
- **Cohérence avec ApiSection** : éviter deux sections concurrentes — basculer Swagger (REST) ↔ OData Console (OData) par `visible` annotation-driven sur `protocol`.
- **Add-ons** : **aucun add-on Imposter** (try-it design-time côté CAP, indépendant du runtime Imposter). **Aucun service BTP nouveau** : CAP OData V4 + SQLite in-mem suffisent ; en prod, le store mock reste éphémère (pas de persistance HANA requise pour la console).

<a id="P04"></a>

#### `P04` — Presets fake-data SAP métier (BUKRS/WERKS/MATNR/LIFNR/IBAN/EAN) + Value Help OData

> Vos colonnes ne sont plus 'name-1' mais des vrais codes SAP : société 1000, division WH01, matériel FG-00012345, fournisseur 0000100023 — avec un value help SAP-natif.

**Scores** : impact 4 · différenciation 4.3 · faisabilité 4 · **composite 20.6** — **M · 1–2 semaines** — **P1 · make it real**  
**Délègue à** : Imposter Datafaker ${fake.*}, createMockStore/synthesizeRows, @Common.ValueList natif FE, seed db/data CSV

##### 1. Pitch
Remplacer les valeurs synthétiques génériques (`name-1`, `WERKS-3`) du provider OData et des bodies REST par de **vrais codes SAP au bon format** (société `1000`, division `WH01`, matériel `FG-00012345`, fournisseur `0000100023`, IBAN valide), pilotés par un mapping champ→preset éditable et un **value help OData natif** (`@Common.ValueList`) alimenté par des entités de référence seedées en CSV — value help et générateur partageant la même source de vérité.

##### 2. Modèle de données CDS (à ajouter/étendre dans `db/schema.cds`)
Réutilise intégralement `Responses`/`Endpoints`/`Services`. On ajoute uniquement un champ JSON de mapping + des entités de référence seedées.

```cds
// --- ÉTENDRE: porteur du mapping champ->preset, éditable par réponse ---
extend entity Responses with {
  // JSON: { "Bukrs":"BUKRS", "Lifnr":"LIFNR", "iban":"IBAN" } ; champ -> presetCode
  fieldPresets : LargeString;
}
// (option, niveau service pour l'OData synthétique global) :
extend entity Services with { fieldPresets : LargeString; }

// --- AJOUTER: catalogue des presets disponibles (seedé CSV, read-only) ---
entity SapPresets : cuid {            // ex: BUKRS, WERKS, MATNR, LIFNR, KUNNR, IBAN, EAN, LAND1, WAERS
  code        : String(20) @assert.unique;  // 'BUKRS'
  label       : String(120);                // 'Société (Company Code)'
  fakeExpr    : String(120);                // expr Imposter Datafaker p.ex. '${fake.Finance.iban}' ou ''
  pattern     : String(120);                // longueur/zéros de tête, ex '\\d{4}', '0{6}\\d{4}'
  hasValueSet : Boolean default false;      // true => relié à une entité de référence ci-dessous
}

// --- AJOUTER: entités de référence métier (value help), seedées db/data CSV ---
entity SapBukrs : { key Bukrs : String(4); Butxt : String(40); Land1 : String(3); Waers : String(5); }
entity SapWerks : { key Werks : String(4); Name1 : String(40); }
entity SapMatnr : { key Matnr : String(18); Maktx : String(40); Meins : String(3); }
entity SapLifnr : { key Lifnr : String(10); Name1 : String(40); Land1 : String(3); }
entity SapIban  : { key Iban  : String(34); Bankl : String(15); Land1 : String(3); }
```
Aucune action nouvelle au niveau modèle métier : la cohérence est un **comportement du provider** (cf. §3).

##### 3. Backend CAP (handlers / délégation Imposter)
Deux chemins de génération, une seule table de presets.

- **Nouveau `srv/lib/sap-presets.ts`** : registre + heuristique.
  - `presetFor(fieldName, type) -> SapPreset | undefined` : matche sur nom de champ (regex insensible casse : `bukrs|companycode`, `werks|plant`, `matnr|material`, `lifnr|vendor|supplier`, `kunnr|customer`, `iban`, `ean|gtin`, `land1|country`, `waers|currency`).
  - `formatPreset(code, i) -> string` : valeur déterministe au bon format (longueur fixe + zéros de tête : `String(i+1).padStart(4,'0')` pour BUKRS, `FG-` + pad(8) pour MATNR, génération IBAN avec clé MOD-97 valide, EAN-13 avec check digit).
  - `datafakerExprFor(code) -> string | undefined` : renvoie l'expression Imposter native quand elle existe (`${fake.Finance.iban}`, `${random.uuid}`…).
- **Étendre `srv/lib/odata-mock.ts`** : dans `synthValue` (ligne 38) / `synthesizeRows` (ligne 66), **consulter `presetFor(name, el.type)` AVANT le fallback générique** (la priorité passe avant le `switch` actuel). Si un preset existe et possède une `hasValueSet`, piocher round-robin dans les valeurs de référence chargées ; sinon `formatPreset`. Le mapping explicite `Services.fieldPresets` surcharge l'heuristique.
- **Étendre `srv/lib/model-to-imposter.ts`** : dans `buildConfigFromModel` (ligne 41), quand un champ du body a un preset Datafaker, **émettre le body avec `isTemplate=true` et les expressions `${fake.*}`** dans `files[]` (Imposter génère au runtime, coût zéro côté CAP). On lit `Responses.fieldPresets` pour décider du remplacement champ par champ.
- **Délégation** :
  - Génération de valeurs REST/OpenAPI → **Datafaker natif Imposter** `${fake.*}` (clé de config : `response.template: true` + body templaté ; aucune logique runtime CAP).
  - Exécution `$filter/$top/$orderby` du value-set OData → **CAP OData V4** déjà en place via `createMockStore`.
- **Pas d'action requise** ; en option `Services.previewPresets()` (bound) qui renvoie 3 lignes d'aperçu pour le designer.

##### 4. Front Fiori Elements
Priorité annotation, extension minimale — aucune lib externe, zéro React.

- **`@Common.ValueList` (annotation pure, dans `app/admin/annotations.cds`)** sur les champs porteurs de codes SAP dans le designer de réponses / rule builder :
  ```cds
  annotate AdminService.Responses with @(Common.ValueList #presetCode: {
    CollectionPath: 'SapPresets',
    Parameters: [
      { $Type:'Common.ValueListParameterInOut', LocalDataProperty: ..., ValueListProperty:'code' },
      { $Type:'Common.ValueListParameterDisplayOnly', ValueListProperty:'label' }]
  });
  ```
  Idem pour les value sets métier (`SapBukrs` avec `Butxt` en description, etc.) afin d'obtenir la recherche typée avec libellés au lieu de deviner un format.
- **Mapping champ→preset = table annotation-driven** : exposer `fieldPresets` via une projection éclatée (ou facet `@UI.LineItem` lignes `{champ, presetCode}`) éditable. **PAS de custom control** : on reste sur `@UI.LineItem` + `ValueList`. Réutilise le pattern d'édition de l'`ApiSection` existante.
- **Réutilisation** : la prévisualisation du body templaté s'affiche dans le **`CodeEditor` (Monaco) existant** (`app/admin/webapp/ext/control/CodeEditor.ts`) de l'`ApiSection.fragment.xml`, déjà capable de prettifier le JSON ; aucun nouveau composant TS n'est strictement nécessaire.
- **Seed** : `SapPresets`, `SapBukrs`, `SapWerks`, `SapMatnr`, `SapLifnr`, `SapIban` livrés en **`db/data/*.csv`** (même pattern que `imposter.lab-Services.csv` / démo SmartyPro).

##### 5. Parcours utilisateur
1. L'utilisateur ouvre une `Service` OData (Object Page) ou édite une `Response` REST.
2. Dans la table de mapping, il choisit un champ (`Bukrs`) ; le **value help** propose les presets SAP avec libellé.
3. Il sélectionne `BUKRS` → la ligne `{ "Bukrs":"BUKRS" }` est persistée dans `fieldPresets`.
4. Il déclenche `generateConfig` puis `deploy` (actions existantes) — le provider OData synthétise désormais `1000/1010/…` et le body REST reçoit `${fake.*}` ou la valeur formatée.
5. Il appelle le mock via le proxy `/m/**` (ou l'`ApiExplorer`/console) et constate des codes SAP réalistes.
6. Sur un champ OData de référence, le **value help OData natif** propose `1000 — Société France` lors des `$filter`.

##### 6. Critères d'acceptation testables
- `presetFor('Bukrs','cds.String')` renvoie le preset BUKRS ; `presetFor('comment','cds.String')` renvoie `undefined` (fallback générique inchangé).
- `formatPreset('BUKRS', 0) === '1000'` ; `formatPreset('MATNR',11)` a longueur 18 ; un IBAN généré **passe la validation MOD-97** ; un EAN a un **check digit valide**.
- Test étendu sur `odata-provider.test.ts` : pour un EDMX exposant un champ `Bukrs`, `createMockStore` puis `GET ...?$filter=Bukrs eq '1000'` retourne ≥1 ligne (valeurs au format, pas `Bukrs-1`).
- `buildConfigFromModel` avec `fieldPresets={iban:'IBAN'}` produit une `Response` `isTemplate=true` contenant `${fake.Finance.iban}` (assertion sur le YAML/fichier généré).
- Le `@Common.ValueList` rend une liste filtrable depuis le CSV (les entités `SapBukrs`/`SapPresets` exposent ≥10 lignes seedées).
- Un mapping vide laisse le comportement actuel **strictement identique** (non-régression du provider générique).

##### 7. Découpage en lots
- **Lot 1 (S) — phase 1** : `srv/lib/sap-presets.ts` (registre + `formatPreset` + IBAN/EAN valides) + branchement dans `synthValue`/`synthesizeRows` (`odata-mock.ts`). Tests unitaires format. **Cœur de valeur, livrable seul.**
- **Lot 2 (S→M) — phase 1** : émission `${fake.*}`/`isTemplate` dans `model-to-imposter.ts` + champ `fieldPresets` sur `Responses`/`Services` + heuristique de mapping auto.
- **Lot 3 (M) — phase 1** : entités de référence `Sap*` + seed `db/data` CSV + `@Common.ValueList` (annotations) + table de mapping annotation-driven.
- Globalement **taille M, phase 1** (cohérent avec le `size:"M"/phase:"1"` de la proposition).

##### 8. Risques / écueils + add-ons requis
- **Couverture Datafaker** : tous les codes SAP n'ont pas d'équivalent `${fake.*}` (BUKRS/WERKS/MATNR sont propriétaires) → fallback sur `formatPreset` côté CAP pour l'OData, et listes contrôlées (templating `${stores.*}` ou valeur fixe) côté REST. Borner le set de presets exposés.
- **Validité réelle** : IBAN (MOD-97) et EAN-13 (check digit) doivent être *vraiment* valides sinon les validations aval cassent — tests dédiés obligatoires.
- **Cohérence value-help ↔ données générées** : la même source (`Sap*` + `SapPresets.fakeExpr`) doit alimenter générateur ET value list, sinon dérive ; piocher les valeurs synthétiques **dans** le value set quand `hasValueSet=true`.
- **Heuristique de nommage** : faux positifs/négatifs sur les noms de champs S/4 → mapping explicite `fieldPresets` éditable qui **surcharge** toujours l'heuristique.
- **Add-ons** : aucun service BTP nouveau ; côté Imposter, seulement la capacité **Datafaker `${fake.*}` + templating** (déjà disponible, `response.template`). Persistance des `Sap*` : SQLite/HANA existant (read-only seedé).

<a id="P06"></a>

#### `P06` — Scénarios d'intégration end-to-end CPI : le 'banc CPI' multi-service stateful rejouable

> Reproduisez un flux iFlow complet — inbound REST SmartyPro -> acknowledgment -> callback S/4 OData — en un seul scénario stateful rejouable.

**Scores** : impact 4.3 · différenciation 5 · faisabilité 2 · **composite 20.6** — **XL · chantier majeur** — **P3 · team & scale**  
**Délègue à** : Imposter steps (remote/script) + interceptors + capture/stores partagés, CAP composition + bound action, sap.m.Timeline  
**Risques** : Ordonnancement et isolation d'état entre runs concurrents ; reset propre des stores entre exécutions.

##### 1. Pitch
Reproduisez un flux d'intégration complet — inbound REST SmartyPro -> acknowledgment -> callback vers un service OData mocké — en un seul **scénario stateful rejouable**, 100 % autonome, sans aucun système externe. Le banc enchaîne plusieurs Services mockés, propage une corrélation (`correlationId`) entre appels, et produit un Run horodaté avec timeline et assertions.

##### 2. Modèle CDS (db/schema.cds)
Réutilise `Projects`/`Services`/`Endpoints`/`Responses`/`ConfigVersions`. Ajoute la composition Scenarios sous `Projects` (un banc orchestre les Services d'un même projet).

```cds
entity Scenarios : cuid, managed {
  project      : Association to Projects;
  name         : String(120);
  description   : String;
  status       : String enum { draft; ready; running } default 'draft';
  resetPolicy  : String enum { perRun; never } default 'perRun'; // reset des stores
  steps        : Composition of many ScenarioSteps on steps.scenario = $self;
  runs         : Composition of many ScenarioRuns  on runs.scenario  = $self;
}
entity ScenarioSteps : cuid {
  scenario     : Association to Scenarios;
  seq          : Integer;                       // ordre d'exécution
  label        : String(120);
  type         : String enum { request; script; remote; wait };
  targetService: Association to Services;        // service mocké ciblé (interne)
  method       : String(8);                      // GET/POST/PUT/DELETE
  path         : String(400);                    // ${vars} autorisés
  requestBody  : LargeString;                     // templaté ${captures.*}
  reqHeaders   : LargeString;                      // JSON
  delayMs      : Integer default 0;               // pour type=wait
  callbackUrl  : String(400);                     // URL fournie par l'utilisateur (consommateur sous test) — type=remote
  captures     : LargeString;                      // JSON: [{name, from:'body|header|status', expr:jsonPath/xPath}]
  assertions   : LargeString;                      // JSON: [{kind:'jsonPath|xPath|status|latency', op, expected}]
}
entity ScenarioRuns : cuid, managed {
  scenario     : Association to Scenarios;
  startedAt    : Timestamp;
  finishedAt   : Timestamp;
  passed       : Boolean;
  totalMs      : Integer;
  results      : Composition of many StepResults on results.run = $self;
}
entity StepResults : cuid {
  run          : Association to ScenarioRuns;
  seq          : Integer; label : String(120);
  passed       : Boolean; latencyMs : Integer;
  statusCode   : Integer;
  capturedVars : LargeString;   // JSON snapshot du store après step
  actualBody   : LargeString;
  assertLog    : LargeString;   // JSON: [{kind, expected, actual, ok}]
}
```

AdminService (srv/admin-service.cds) — actions **bound** :
```cds
extend service AdminService with {
  entity Scenarios as projection on db.Scenarios actions {
    action compileScenario() returns { revision: Integer };   // -> ConfigVersions
    action runScenario()     returns ScenarioRuns;
    action resetStores()     returns { ok: Boolean };
  };
  entity ScenarioRuns as projection on db.ScenarioRuns;
}
```

##### 3. Backend CAP
- **`srv/lib/scenario-to-imposter.ts`** (NOUVEAU) : `compileScenario(scenario, services)` -> bloc Imposter `steps` (remote/script) + `interceptors` (phases `REQUEST_RECEIVED`/`RESPONSE_SENT`) + `capture` vers **stores nommés** (`store.<scenarioId>`). Émet le templating `${stores.<id>.<var>}` pour propager `correlationId`. Snapshot via `buildConfigFromModel`/`config-writer.ts` en `ConfigVersions(revision, configYaml, note)`.
- **Handler `runScenario`** (`srv/admin-service.ts`) : orchestrateur **côté CAP** — pour chaque `ScenarioStep` trié par `seq`, émet la requête au service mocké via le **proxy `/m/**`** existant (`srv/lib/imposter-proxy.ts`, gate `X-Api-Key`), applique le templating des `${captures.*}` depuis un store de run en mémoire, exécute les `captures` (jsonPath via `cds`/lib JSON, xPath pour SOAP), évalue les `assertions`, persiste `StepResults`. `type=remote` -> POST vers `callbackUrl` (URL fournie par l'utilisateur = le consommateur sous test) via Imposter **step remote** ou émission HTTP sortante bornée ; `type=wait` -> `delayMs`.
- **Capacité Imposter DÉLÉGUÉE** : `steps` (remote/script GraalVM `respond()`), `interceptors`, `capture`, `stores` partagés (in-mem), `templating ${...}`. La corrélation/état inter-appels est portée par les stores Imposter ; CAP n'orchestre que le séquencement du rejeu.
- **Clés config Imposter** : `steps[].type: remote|script`, `steps[].url`, `capture.<name>.{store,expression,phase}`, `interceptors[].{phase,condition,continue}`, `stores`, `system.stores` (in-mem ; option `redis` hors-périmètre).
- **`srv/server.ts`** : `resetStores` réinitialise le store nommé du scénario entre runs (`resetPolicy=perRun`). Flux **SSE local** `GET /admin/scenariostream/:runId` pour pousser l'avancement step-by-step à la timeline (CAP SSE, pas de WebSocket).
- Fichiers : `srv/lib/scenario-to-imposter.ts`, extension `srv/lib/config-writer.ts`, handlers `srv/admin-service.ts`, SSE dans `srv/server.ts`.

##### 4. Front Fiori Elements
- **Object Page Scenarios** (annotation-driven) : `@UI.HeaderInfo`, `@UI.Facets` -> FieldGroup (name/description/status/resetPolicy) + Facet table `ScenarioSteps` (`@UI.LineItem` : seq, label, type, targetService, method, path) avec `@Common.ValueList` sur `targetService` (Services du projet) et `@Common.ValueList` sur `method`.
- **Custom action FE** `@UI.DataFieldForAction` : `runScenario`, `compileScenario`, `resetStores` (manifest `controlConfiguration` ... `actions`). Aucune logique inline.
- **Custom section « Flow »** (Facet -> fragment, type *custom section*) montant un **custom control TS `JourneyTimeline.ts`** (NOUVEAU, `app/admin/webapp/ext/control/JourneyTimeline.ts`, extends `sap.ui.core.Control`, **enveloppe `sap.m.Timeline`/`sap.m.TimelineItem`**) : un nœud par `StepResult` (icône pass/fail `Criticality`, latence, vars capturées au clic). Réutilisable par d'autres bancs.
- **Custom section « Run detail »** : Building Block `sap.fe.macros.Table` sur `StepResults` (`@UI.LineItem` + `@UI.Criticality` sur `passed`). Réutilise le **CodeEditor** (`ext/control/CodeEditor.ts`, Monaco) pour afficher `requestBody`/`actualBody` prettifiés en lecture seule. Réutilise l'**ApiSection** pour éditer un step ciblant un service donné.
- List Report Scenarios : `@UI.SelectionFields(status)`, `@UI.LineItem` (name, status, dernier run).
- ZÉRO React/freestyle : tout en annotations + extensions par composant UI5/TS.

##### 5. Parcours
1. Sur un Projet, créer un Scenario `name="SmartyPro inbound E2E"`.
2. Ajouter `ScenarioSteps` : (a) `request` POST sur le service inbound SmartyPro mocké `/connection-authorizations` -> capture `correlationId` du body ; (b) `wait` 200 ms ; (c) `remote` POST vers `callbackUrl` (endpoint du consommateur sous test) avec body templaté `${captures.correlationId}` ; (d) `request` GET sur le service OData mocké pour relire l'acknowledgment corrélé ; assertions jsonPath + status + latence.
3. `compileScenario` -> génère/snapshot la config Imposter (`ConfigVersions`), déploie.
4. `runScenario` -> orchestrateur rejoue la chaîne via `/m/**`, la **timeline** se remplit en live (SSE).
5. Consulter le `ScenarioRun` : pass/fail global, par step, vars capturées, diff body. Rejouer / forker.

##### 6. Critères d'acceptation testables
- C1 : créer un Scenario à ≥ 3 steps multi-services, `compileScenario` produit un `ConfigVersions.revision` valide (config Imposter parseable).
- C2 : un `correlationId` capturé au step 1 est **réinjecté** (templating) et **retrouvé identique** dans la réponse du step final (corrélation prouvée).
- C3 : `runScenario` persiste 1 `ScenarioRun` + N `StepResults` ; `passed` global = AND des steps ; `totalMs` cohérent.
- C4 : une assertion volontairement fausse fait passer le step et le run à `passed=false` avec `assertLog.actual` renseigné.
- C5 : avec `resetPolicy=perRun`, deux runs successifs sont **isolés** (store réinitialisé ; pas de fuite de `correlationId` du run précédent).
- C6 : step `type=remote` POST bien sur la `callbackUrl` configurée par l'utilisateur, jamais ailleurs ; échec réseau -> step `passed=false`, run continue/échoue proprement.
- C7 : la JourneyTimeline affiche un nœud coloré par step et ouvre les vars capturées au clic (test OPA5 du custom control).
- C8 : flux SSE pousse l'avancement sans bloquer le data-plane (run asynchrone).

##### 7. Lots S/M/L + phase
- **Lot S** (phase 3) : entités CDS (`Scenarios`/`ScenarioSteps`/`ScenarioRuns`/`StepResults`) + Object Page annotation-driven + action `runScenario` séquentielle simple via `/m/**` (captures jsonPath + assertions status/jsonPath), sans stores Imposter (corrélation en mémoire CAP).
- **Lot M** (phase 3) : `scenario-to-imposter.ts` (compile vers steps/interceptors/capture + stores nommés Imposter) + `compileScenario`/`ConfigVersions` + `resetStores`/`resetPolicy` + assertions latence/xPath SOAP.
- **Lot L** (phase 3) : custom control `JourneyTimeline.ts` + SSE live `/admin/scenariostream` + step `remote` (callback vers URL utilisateur) + `wait` + isolation concurrente des runs (store par run) + fork de scénario.

##### 8. Risques / écueils + add-ons Imposter requis
- **Ordonnancement & isolation d'état entre runs concurrents** : un store **nommé par run** (`store.<runId>`), `resetPolicy=perRun` ; sérialiser ou clé de run dans toutes les écritures de capture.
- **Reset propre des stores entre exécutions** : action `resetStores` + purge au `compileScenario`/début de run.
- **Templating manquant / capture vide** : valider que chaque `${captures.x}` référencé existe avant émission ; step échoue explicitement sinon (assertLog clair).
- **Step remote sortant** : cible **uniquement** la `callbackUrl` saisie (consommateur sous test) ; borner/valider l'URL (allowlist de schéma/host) pour éviter tout SSRF ; egress sortant à autoriser sur l'hébergement CF.
- **SSE derrière l'App Router** : vérifier buffering/keep-alive ; tronquer les gros bodies dans la timeline.
- **Add-ons Imposter requis** : `steps` (remote/script GraalVM) + `interceptors` (REQUEST_RECEIVED/RESPONSE_SENT) + `capture` + `stores` in-mem partagés + `templating ${stores.*}` ; aucun store distribué requis pour le périmètre.

Fichiers cités : `/home/user/projects/imposter-lab/poc/db/schema.cds`, `/home/user/projects/imposter-lab/poc/srv/admin-service.cds`, `/home/user/projects/imposter-lab/poc/srv/admin-service.ts`, `/home/user/projects/imposter-lab/poc/srv/server.ts`, `/home/user/projects/imposter-lab/poc/srv/lib/scenario-to-imposter.ts` (nouveau), `/home/user/projects/imposter-lab/poc/srv/lib/config-writer.ts`, `/home/user/projects/imposter-lab/poc/srv/lib/imposter-proxy.ts`, `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/control/JourneyTimeline.ts` (nouveau), `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/control/CodeEditor.ts`.

<a id="P08"></a>

#### `P08` — Génération de mock depuis un export iFlow CPI / package Integration Suite

> Déposez l'export d'un iFlow CPI (.zip) et Imposter Lab génère les mocks des endpoints qu'il appelle ET expose, pré-câblés en scénario.

**Scores** : impact 4 · différenciation 5 · faisabilité 2 · **composite 20** — **XL · chantier majeur** — **P3 · team & scale**  
**Délègue à** : Imposter soap (wsdlFile) + openapi plugins, importEdmx/importOpenApi existant, CAP composition (Project+Services+Scenario)

##### 1. Pitch
Déposez l'archive d'export d'un iFlow (`.zip` / package Integration Suite) et Imposter Lab reconstitue tout son environnement mocké : le endpoint inbound exposé + chaque receiver (OData/SOAP/REST) deviennent des Services live, pré-câblés en un Scenario rejouable, le tout 100 % déterministe et self-contained.

##### 2. Modèle CDS (pseudo-CDS)
On réutilise `Projects → Services → Endpoints → Responses → ConfigVersions`. On introduit les `Scenarios` (socle P06) car ils n'existent pas encore au schéma, et un journal d'import diagnostique.

```cds
// db/schema.cds — extensions
entity Services { // étendre l'existant
  + iflowRole : IflowRole;          // inbound | receiver | unknown
  + adapterType : String(40);       // HTTPS, SOAP, OData, ProcessDirect, IDoc...
}
type IflowRole : String enum { inbound; receiver; unknown }

// Le "monde" d'un iFlow : une chaîne pré-câblée inbound -> receivers (matérialise P06)
entity Scenarios : cuid, managed {
  project : Association to Projects @mandatory;
  name    : String(120) @mandatory;
  source  : String(40) default 'iflow';   // provenance
  steps   : Composition of many ScenarioSteps on steps.scenario = $self;
}
entity ScenarioSteps : cuid {
  scenario    : Association to Scenarios @mandatory;
  seq         : Integer;
  kind        : String enum { remote; script };   // mappe Imposter steps
  service     : Association to Services;           // service mocké ciblé
  method      : String(10);
  path        : String(400);
  requestBody : LargeString;
  captures    : LargeString;   // JSON: {var -> jsonPath/xPath} -> stores Imposter
  assertions  : LargeString;   // JSON (réutilisé par P45 si présent)
}

// Diagnostic d'import (artefacts reconnus / ignorés)
entity IFlowImports : cuid, managed {
  project   : Association to Projects;
  fileName  : String(260);
  contracts : Integer;     // # de contrats matérialisés
  skipped   : Integer;     // # d'artefacts non exploitables
  log       : LargeString; // JSON: [{artifact, kind, action, note}]
}
```

```cds
// srv/admin-service.cds — extensions
type IFlowImportResult { projectId: UUID; scenarioId: UUID; services: many UUID; contracts: Integer; skipped: Integer; report: LargeString; }
// action non bornée (entrée "drop", comme importSpec)
action importIFlow(name: String, archive: LargeString /* base64 du .zip */) returns IFlowImportResult;
// projections
entity Scenarios as projection on db.Scenarios actions { action runScenario() returns Scenarios; };
@readonly entity IFlowImports as projection on db.IFlowImports;
```

##### 3. Backend CAP
- **`srv/lib/iflow-import.ts` (nouveau)** : `parseIFlowArchive(buffer): IFlowModel`.
  - Dézippe (lib `jszip`, déjà-pure JS) ; localise `src/main/resources/scenarioflows/integrationflow/*.iflw` (XML BPMN2) + `META-INF/MANIFEST.MF`.
  - Parse le `.iflw` (XML → namespaces, `xpath`/`fast-xml-parser`) : extrait les **participants** (`ifl:type` Sender/Receiver) et les **MessageFlows** (propriétés `ComponentType` = HTTPS/SOAP/OData/ProcessDirect, `address`, `wsdlURL`, `resourceName`).
  - Résout les artefacts embarqués référencés : `src/main/resources/wsdl/*.wsdl`, `*.edmx`/`$metadata`, `*.json`/`*.yaml` OpenAPI, XSD. Renvoie `{ inbound[], receivers[]: {role, adapterType, contractKind: openapi|edmx|wsdl, content, basePath} }`.
- **Handler `importIFlow`** (`srv/admin-handlers` / on-`importIFlow`) :
  1. `parseIFlowArchive` → liste de contrats.
  2. Crée le `Project` (slug dérivé du nom iFlow).
  3. Pour chaque contrat : route vers le **pipeline d'import existant** — `edmxToCsn`+`createMockStore` via `importEdmx` pour OData, `openapiToImposter` via `importOpenApi` pour REST, et un `Service{protocol:soap, source:wsdl, sourceUri:<wsdl embarqué>}` pour SOAP (le moteur Imposter génère XML+faults depuis `wsdlFile`). Tague `iflowRole`/`adapterType`.
  4. Crée un `Scenario` "monde de l'iFlow" : `ScenarioSteps` reliant inbound → chaque receiver (seq, méthode, path dérivés du flux), captures de corrélation pré-remplies.
  5. `generateConfig()` + `deploy()` par service (réutilise `config-writer.ts`/`model-to-imposter.ts`).
  6. Persiste `IFlowImports` (rapport).
- **Capacités DÉLÉGUÉES** :
  - Imposter **plugin soap** (`wsdlFile` → XML auto + `withSoapFault`) ; **plugin openapi** (validation + exemples) ; provider **OData CAP** (`createMockStore`, `$filter/$expand` natifs).
  - `runScenario` → compile `ScenarioSteps` en **Imposter steps `remote`** (la cible est uniquement un Service mocké local via `/m/**`, jamais un système externe) + **capture** vers **stores** nommés pour la corrélation.
- **Clés config Imposter** émises : `plugin`, `specFile`/`wsdlFile`, `resources[].steps[{type:remote,url,capture}]`, `system.stores`, `interceptors` (phase RESPONSE_SENT). Aucune clé `upstreams`/passthrough (périmètre : pas de sortie réelle).
- **Fichiers `srv/lib/*`** : `iflow-import.ts` (nouveau) ; réutilise `edmx.ts`, `openapi-to-imposter.ts`, `model-to-imposter.ts`, `config-writer.ts`, `imposter-yaml.ts` ; +`scenario-to-imposter.ts` (nouveau, compile les steps).

##### 4. Front Fiori Elements
- **Custom action List Report** (Projects) "Import iFlow" — `@UI.DataFieldForAction`, déclarée en `controlConfiguration.actions` du manifest. **Réutiliser `ImportHandler.ts`** : ajouter une branche `importIFlow` au dialog `FileUploader` existant (accepter `.zip`, `fileType="zip"`, lecture `readAsArrayBuffer` → base64). Pas de nouveau composant si extension suffit ; sinon dériver `IFlowImportHandler.ts` (même pattern ExtensionAPI).
- **Nouvelle app FE List Report + Object Page `Scenarios`** (annotation-driven) : `@UI.LineItem` (name, source, nb steps), Object Page avec **custom section "Flux"** = custom control TS `imposter.lab.admin.ext.control.JourneyTimeline` enveloppant `sap.m.Timeline` (étapes inbound→receivers, vars capturées). Custom action **"Run scenario"** (`runScenario`).
- **Object Page Service** : custom section **"Import iFlow"** affichant le rapport `IFlowImports` (table annotation-driven `@UI.LineItem` log) ; les artefacts WSDL/OpenAPI s'inspectent via l'**`ApiSection`/`CodeEditor`/`ApiExplorer` existants** (déjà montés). Colonne `iflowRole`/`adapterType` en `@UI.LineItem` sur Services + `@UI.SelectionFields`.
- Zéro React/freestyle ; tout en composants UI5/FE.

##### 5. Parcours
1. Projects → "Import iFlow" → upload `.zip`.
2. Backend dézippe, identifie 1 inbound + N receivers, matérialise Project + Services + Scenario, déploie.
3. La GUI ouvre l'Object Page Scenario : timeline inbound→receivers + rapport d'import (artefacts reconnus/ignorés).
4. Le dev inspecte chaque Service (CodeEditor/ApiExplorer), ajuste Responses/chaos.
5. "Run scenario" → exécution stateful via `/m/**` (corrélation par store) → timeline pass/fail.
6. Le dev teste son iFlow en isolation contre cet environnement 100 % mocké.

##### 6. Critères d'acceptation testables
- Un `.zip` d'iFlow réel avec ≥1 receiver OData + ≥1 receiver SOAP produit 1 Project, ≥3 Services (inbound + receivers) au bon `protocol`/`iflowRole`, et 1 Scenario non vide.
- Le Service OData issu d'un EDMX embarqué répond à `GET …?$filter=…&$top=2` (provider CAP) ; le Service SOAP répond une enveloppe XML valide + un fault depuis le WSDL.
- `importIFlow` est idempotent sur le slug (re-import → nouveau slug suffixé, pas de doublon silencieux).
- `IFlowImports.log` liste chaque artefact avec `action ∈ {materialized, skipped}` et un motif pour les skips ; `contracts + skipped` = nb d'artefacts détectés.
- `runScenario` propage une variable capturée (ex. `orderId`) de l'inbound vers un receiver et la timeline marque chaque step pass/fail.
- Archive corrompue / sans `.iflw` → erreur CAP 400 explicite, aucun Project partiel persisté (transaction).

##### 7. Lots S/M/L + phase
- **S** : `iflow-import.ts` minimal (dézip + parse `.iflw` + extraction WSDL/EDMX/OpenAPI), action `importIFlow` créant Project+Services via pipeline existant, branche `FileUploader` `.zip`. *(Phase 3)*
- **M** : entités/projections `Scenarios`+`ScenarioSteps`+`IFlowImports`, génération du Scenario pré-câblé, app FE Scenarios + section rapport, `iflowRole`/`adapterType` en annotations. *(Phase 3)*
- **L** : `scenario-to-imposter.ts` (steps remote + capture/stores), `runScenario` stateful, `JourneyTimeline` control, corrélation multi-receivers, couverture adaptateurs élargie (ProcessDirect, IDoc→SOAP). *(Phase 3)*

##### 8. Risques / écueils + add-ons Imposter requis
- **Hétérogénéité des `.iflw`** (versions Integration Suite, conventions de nommage des MessageFlows) → parser tolérant + `unknown`/`skipped` tracé plutôt qu'échec global ; suite de fixtures d'archives variées.
- **Adaptateurs sans contrat embarqué** (URL seule, pas de WSDL/EDMX) → matérialiser un Service squelette (endpoint deviné depuis l'`address`) éditable, marqué `skipped:partial` — pas d'invention de schéma.
- **Corrélation inbound→receiver** parfois implicite dans le mapping iFlow → captures par défaut éditables ; ne pas sur-promettre l'auto-câblage.
- **Sécurité** : traiter l'archive comme non fiable (zip-slip, bombes zip) → limiter taille/profondeur, normaliser les chemins. Aucune ressource réseau résolue depuis l'archive (les `wsdlURL`/`address` externes sont **ignorées en tant que cibles** et seulement reconstituées comme `basePath` local).
- **Add-ons Imposter requis** : plugin **soap** (`wsdlFile`), plugin **openapi**, **steps `remote`** (cible locale `/m/**` uniquement), **capture** + **stores** (corrélation Scenario), **interceptors** RESPONSE_SENT. Côté CAP : provider OData (`createMockStore`) + `cds.import` EDMX→CSN. Dépendance npm : `jszip` + parseur XML (`fast-xml-parser`).

<a id="P07"></a>

#### `P07` — Diff sémantique de contrat OData/EDMX entre deux versions S/4 (impact CPI)

> Comparez l'EDMX d'aujourd'hui à celui de la prochaine montée de version S/4 et voyez exactement quelles propriétés cassent vos iFlows.

**Scores** : impact 3.3 · différenciation 4.3 · faisabilité 4 · **composite 19.2** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : cds.import/CSN (modèle), ConfigVersions snapshots, FE annotation Criticality + sap.m custom control

##### 1. Pitch
Comparez le CSN d'aujourd'hui à celui de la prochaine montée de version (deux EDMX importés ou deux snapshots) et obtenez une matrice d'impact orientée consommateur : exactement quelles propriétés/clés/associations cassent les mappings, classées breaking vs additif. Outil de gouvernance, pas un simple diff texte.

##### 2. Modèle CDS (pseudo-CDS, db/schema.cds)
Réutilise `Services` (porte `edmx`/`csn`) et `ConfigVersions` (snapshots immuables). On persiste les snapshots de modèle comparables et le rapport.
```cds
// Étendre Services : action bornée + composition rapports
extend entity Services with {
  modelSnaps : Composition of many ModelSnapshots on modelSnaps.service = $self;
  diffs      : Composition of many DiffReports    on diffs.service      = $self;
}
// Snapshot de modèle figé (le CSN comparé), libellé par l'utilisateur
entity ModelSnapshots : cuid, managed {
  service : Association to Services @mandatory;
  label   : String(120) @mandatory;   // ex "S/4 2023 FPS1", "candidat upgrade"
  edmx    : LargeString;              // EDMX source (optionnel)
  csn     : LargeString @mandatory;   // CSN figé = base du diff
}
// Rapport de comparaison fromSnap -> toSnap
entity DiffReports : cuid, managed {
  service     : Association to Services @mandatory;
  fromSnap    : Association to ModelSnapshots;
  toSnap      : Association to ModelSnapshots;
  fromLabel   : String(120);
  toLabel     : String(120);
  breaking    : Integer default 0;    // compteurs pour Object Page header
  additive    : Integer default 0;
  totalChanges: Integer default 0;
  entries     : Composition of many DiffEntries on entries.report = $self;
}
// Un changement typé (ligne de la matrice d'impact)
entity DiffEntries : cuid {
  report      : Association to DiffReports @mandatory;
  entityName  : String(200);          // EntitySet/entité concernée
  propertyName: String(200);          // propriété ou NavigationProperty (null = entité)
  changeKind  : ChangeKind;
  detail      : String(1000);         // "type Edm.String->Edm.Int32", "key removed"
  fromValue   : String(400);
  toValue     : String(400);
  severity    : Severity;             // pilote @UI.Criticality (1/2/3)
  impact      : String(1000);         // "tout mapping de X casse"
}
type ChangeKind : String enum {
  propertyRemoved; propertyAdded; typeChanged; nullabilityChanged;
  keyChanged; cardinalityChanged; navRemoved; navAdded; entityRemoved; entityAdded;
}
type Severity : String enum { breaking; additive; info }; // -> Criticality 1/3/5
```
Actions sur `AdminService.Services` :
```cds
// compare deux snapshots déjà figés
action compareSnapshots(fromSnap : UUID, toSnap : UUID) returns DiffReports;
// fige le CSN courant du service en ModelSnapshot
action snapshotModel(label : String) returns ModelSnapshots;
// compare le CSN courant à un EDMX candidat fourni à la volée (sans re-déployer)
action compareToEdmx(label : String, candidateEdmx : LargeString) returns DiffReports;
```

##### 3. Backend CAP
Nouveau `srv/lib/csn-diff.ts` — pur, déterministe, hors hot-path :
- `diffCsn(from: CsnLike, to: CsnLike): DiffEntry[]` réutilise `entitiesOf()` et la forme `CsnDef.elements`/`CsnElement{key,type,notNull}` de `edmx.ts`.
- Algo : (1) set-diff des entités (`entityAdded`/`entityRemoved`) ; (2) par entité commune, set-diff des éléments → `propertyRemoved` (breaking), `propertyAdded` nullable (additive) / non-nullable (breaking, casse un insert) ; (3) comparaison `type` → `typeChanged` (breaking, ex `Edm.String->Edm.Int32`) ; (4) `notNull` divergent → `nullabilityChanged` ; (5) `key` divergent → `keyChanged` (breaking) ; (6) associations/NavigationProperty (cible/cardinalité) → `cardinalityChanged`/`navRemoved`/`navAdded`. Classement `severity` par table de règles dans le module (déterministe).
- `summarize(entries)` → compteurs `breaking/additive/totalChanges`.

Handlers (`srv/admin-service.ts`) :
- `snapshotModel` : lit `Services.csn` courant, INSERT `ModelSnapshots` (deep-write via composition).
- `compareToEdmx` : `importEdmx(candidateEdmx)` (réutilise `edmx.ts`, dépendance ingestion-time `@sap/cds-dk`, jamais sur le hot path) pour obtenir le CSN candidat, fige un `ModelSnapshots` "to", puis appelle `compareSnapshots` en interne.
- `compareSnapshots` : parse les deux `csn`, `diffCsn`, `summarize`, INSERT `DiffReports`+`DiffEntries` (deep-insert CQN), renvoie le report.

Capacité DÉLÉGUÉE : `cds.import` EDMX→CSN (déjà encapsulé dans `edmx.ts`) ; aucune nouvelle config Imposter, aucun appel data-plane — pur control-plane CAP/CQN. La sévérité/impact est calculée par règles statiques (zéro service externe, zéro génération automatique externe).

##### 4. Front Fiori Elements
- **Custom section** "Compatibility" sur l'Object Page `Services` (Facet → fragment), même pattern que `ApiSection.fragment.xml` + `ApiSection.ts`. Fragment XML : un `sap.m.Table` lié à `diffs/entries` avec `ObjectStatus` dont `state` est piloté par `@UI.Criticality` mappé sur `severity` (breaking→Error/1, additive→Success/5, info→None/5).
- **Custom control TS** `imposter.lab.admin.ext.control.DiffMatrix` (extends `sap.ui.core.Control`, render via `sap.m.Table`) : matrice d'impact groupée par `entityName`, colonnes Property / Change / From→To / Impact. Pas de lib externe, pas de React/freestyle.
- **Comparaison de modèle** : réutiliser `CodeEditor.ts` (Monaco) en **mode diff** (`monaco.editor.createDiffEditor`) pour afficher côte-à-côte le CSN/EDMX `from` vs `to` dans la section — extension bornée du composant existant.
- **Custom action** `@UI.DataFieldForAction` "Comparer un EDMX candidat" : ouvre le dialog `ImportDialog.fragment.xml` (FileUploader) géré façon `ImportHandler.ts` → appelle `compareToEdmx`. Action "Figer le modèle" → `snapshotModel`. Sélection de deux snapshots via un Dialog `Select`/`ComboBox` annotation-driven → `compareSnapshots`.
- Annotations : `@UI.LineItem` sur `DiffEntries` (Property/Change/Impact + Criticality), `@UI.HeaderInfo` sur `DiffReports` (badges breaking/additive), `@UI.SelectionFields` (`changeKind`,`severity`) pour filtrer la matrice.

##### 5. Parcours
1. Service OData existant (a un `csn` persisté). 2. "Figer le modèle" → `ModelSnapshots` "version actuelle". 3. Plus tard, "Comparer un EDMX candidat" : upload de l'EDMX de la nouvelle version (ou sélection de deux snapshots figés). 4. CAP convertit + diffe → `DiffReports`. 5. La section "Compatibility" affiche la matrice colorée (breaking en rouge) + le diff CSN Monaco côte-à-côte. 6. L'intégrateur lit la colonne Impact ("propriété X supprimée → tout mapping qui la lit casse") et priorise ses corrections de mapping avant la montée de version.

##### 6. Critères d'acceptation testables
- `diffCsn`: une propriété retirée → `propertyRemoved` severity=breaking ; ajoutée nullable → `propertyAdded` severity=additive ; `Edm.String`→`Edm.Int32` → `typeChanged` breaking ; clé modifiée → `keyChanged` breaking ; `notNull` true→false → `nullabilityChanged` info.
- `compareToEdmx` avec deux EDMX identiques → `totalChanges=0`, `breaking=0`.
- `summarize`: compteurs cohérents avec le nombre d'`entries` par sévérité.
- Object Page : section "Compatibility" affiche N lignes = `totalChanges`, lignes breaking en Criticality Error, badges header corrects.
- Le diff est purement local : aucun appel réseau sortant pendant `compareSnapshots` (assertion sur l'absence d'I/O réseau dans le test).
- Test d'intégration : EDMX en-tête/postes avec une propriété supprimée → report persisté re-lisible en OData (`/admin/Services(ID)/diffs`).

##### 7. Lots S/M/L + phase (taille globale M, phase 3)
- **S** : `csn-diff.ts` (diff éléments/types/clés) + tests unitaires sur CSN fixtures + entité `DiffReports/DiffEntries` + action `compareSnapshots`.
- **M** : `ModelSnapshots` + `snapshotModel`/`compareToEdmx` (via `edmx.ts`) ; custom section "Compatibility" + `DiffMatrix` + Criticality ; diff associations/cardinalités/navigation.
- **L** : mode diff Monaco côté-à-côte ; colonne Impact enrichie (mapping consommateur) ; filtres `@UI.SelectionFields` + groupage par entité ; export du rapport (réutilise un pack JSON si présent).

##### 8. Risques / écueils + add-ons
- **Bruit de namespace** : `cds.import` préfixe les entités par le basename du fichier ; normaliser les noms (strip namespace) avant le set-diff pour éviter de faux `entityRemoved`/`entityAdded`. Réutiliser la logique de `importEdmx(edmx, namespace)`.
- **Associations managed** : la cardinalité S/4 (NavigationProperty) doit être lue depuis les annotations CSN ; couvrir le cas où `edmx.ts` n'expose pas encore les FK — dégrader proprement en `navRemoved/navAdded` sans planter.
- **Faux breaking** : un changement de `type` purement cosmétique (longueur `String(40)`→`String(60)`) doit rester additif ; table de règles paramétrable dans `csn-diff.ts`.
- **Volume d'entries** : pagination FE sur la matrice (modèles S/4 larges) ; grouper par entité.
- **Add-ons requis** : aucun add-on Imposter (diff 100% control-plane CAP). Seule dépendance : `@sap/cds-dk` déjà présent pour `edmx.ts`, utilisé uniquement à l'ingestion. Severité/impact entièrement déterministes (tables de règles statiques).

<a id="P09"></a>

#### `P09` — Validation de contrat S/4 en aval : le mock REFUSE les payloads non conformes

> Activez la validation OpenAPI/EDMX et le mock rejette une requête mal formée exactement comme S/4 — pour tester vos chemins d'erreur CPI.

**Scores** : impact 4 · différenciation 3.3 · faisabilité 4.3 · **composite 18.9** — **S · quelques jours** — **P1 · make it real**  
**Délègue à** : Imposter validation OpenAPI native, CAP @assert/contraintes CSN à l'écriture, FE annotation + live log

##### 1. Pitch
Activer, par service et depuis la GUI, la validation native du contrat (OpenAPI côté Imposter, CSN/`@assert` côté CAP pour l'OData) : le mock cesse de toujours répondre 200 et renvoie un 400/422 réaliste quand le consommateur CPI envoie un payload non conforme — pour tester enfin les chemins d'erreur des iFlows.

##### 2. Modèle de données CDS (db/schema.cds)
Étendre l'entité existante `Services` (cuid, managed) — pas de nouvelle entité de config :
```cds
type ValidationMode  : String enum { off; log; fail };           // nouveau
type ValidationLevel : String enum { all; required; ignore };    // niveau Imposter

entity Services : cuid, managed {
  // ... champs existants (protocol, source, basePath, apiKey, spec, edmx, csn) ...
  validation      : ValidationMode  default #off;   // pilote le bloc validation Imposter (REST/SOAP)
  validationLevel : ValidationLevel default #required;
}
```
Source du « live log » des violations : **pas** d'entité persistée nouvelle si possible — réutiliser le flux SSE log déjà exposé (cf. `/healthz`, proxy `/m/**`), filtré côté front sur les événements de violation. Si une historisation est requise, étendre la composition `Responses` n'est pas adapté ; ajouter alors une entité légère `ConformanceViolations(service, ts, path, method, statusCode, message, kind)` lue/streamée (transient), jamais un store lourd. À cadrer en lot M (cf. §7).

Action bound (srv/admin-service.cds, sur `Services`) : `applyValidation()` régénère le config-dir et redéploie (réutilise le pipeline `generateConfig`/`deploy` existant).

##### 3. Backend CAP (srv/lib/*)
Capacité **déléguée** : `Imposter validation OpenAPI native` (REST/SOAP) + `contraintes CSN/@assert.*` CAP (OData) — **aucune logique de validation écrite à la main**.

- **srv/lib/types.ts** : étendre `ImposterConfig` (l. 66) d'un champ `validation?: { request?: 'fail' | 'log' | 'ignore'; levels?: { ... } }`, sur le même modèle que `security?: ImposterSecurity` (l. 71) déjà présent pour l'apiKey. Map `ValidationMode` → `request` (`off`→absent, `log`→`'log'`, `fail`→`'fail'`).
- **srv/lib/openapi-to-imposter.ts** (`openapiToImposter`, l. 178) : à la construction de `const config: ImposterConfig = { plugin: 'rest', ... }` (l. 202), émettre le bloc `validation` quand `validation !== off`. C'est le porteur principal car la validation Imposter exige un `specFile` (déjà produit par cet import).
- **srv/lib/model-to-imposter.ts** (`buildConfigFromModel`, l. 41) : ajouter le même bloc pour les services « from scratch » disposant d'un spec.
- **srv/lib/config-writer.ts** (`writeServiceConfig`/`regenerateConfigDir`) : inchangé — sérialise le `ImposterConfig` enrichi (le `validation` apparaît dans le YAML généré).
- **OData (protocol `odata`)** : **rien à émettre côté Imposter**. CAP valide nativement à l'INSERT/UPDATE via le CSN persisté (`Services.csn`, produit par `srv/lib/edmx.ts edmxToCsn`) et les `@assert.*` du modèle (`srv/lib/odata-mock.ts createMockStore`). Le mode `fail` est l'état naturel CAP ; le mode `log` se dégrade en handler `before` qui journalise sans bloquer.
- **Clés de config Imposter générées** : `validation.request: fail|log|ignore` + (option) `validation.levels`.

##### 4. Front Fiori Elements (app/admin/webapp)
**100% annotation-driven** pour le réglage, **une seule extension** pour le live log :
- **Annotations (annotations.cds)** : `Services.validation` et `validationLevel` exposés en `@UI.FieldGroup` (facet « Conformance ») et en `@UI.SelectionField` ; `@Common.ValueList`/value help dérivé de l'enum ; `@Common.QuickInfo` sur le sens de `log`/`fail` ; `@UI.Criticality` sur un champ virtuel `conformanceStatus` (vert=conforme, jaune=log, rouge=rejets actifs). **Aucun control custom pour le réglage.**
- **Custom action** : « Apply validation » réutilisant le pattern de **ImportHandler.ts** (bound action → toast), liée à `applyValidation`.
- **Live log des violations** : **custom section** « Conformance » dans l'Object Page Service, réutilisant la structure du **ApiSection** existant (`ext/fragment/ApiSection`). Composant TS = **custom control `ConformanceLog`** (extends `sap.ui.core.Control`, wrappe une `sap.m.Table`/`sap.m.List` alimentée par le flux SSE filtré sur `kind=violation`). Le YAML/exemple de payload rejeté s'affiche en lecture seule via le **CodeEditor (Monaco)** déjà wrappé (`ext/control/CodeEditor.ts`, prettify JSON). Pas de React, pas de freestyle.

##### 5. Parcours utilisateur
1. L'intégrateur importe/ouvre un Service REST (spec OpenAPI déjà sniffée) ou OData (EDMX→CSN).
2. Facet « Conformance » : il bascule `validation` de `off` à `log` (observation) ou `fail` (rejet strict) et choisit `validationLevel`.
3. Il clique **Apply validation** → `applyValidation` régénère le config-dir et redéploie.
4. Il envoie via le try-it / CPI un payload volontairement non conforme (champ manquant, type faux).
5. Le mock renvoie 400/422 ; la section **Conformance** affiche la violation en live (chemin, message, payload).
6. Il ajuste le mode (`log` ↔ `fail`) sans toucher au YAML.

##### 6. Critères d'acceptation testables
- `validation=off` → comportement actuel inchangé (réponses 200).
- `validation=fail` + requête REST non conforme au `specFile` → **400/422** d'Imposter (vérifiable via `/m/**`).
- `validation=log` → réponse normale **+** entrée de violation dans le live log, **aucun** rejet.
- OData : INSERT violant le CSN/`@assert` → erreur CAP standard sans code de validation écrit main.
- Le YAML généré (config-dir) contient `validation.request: fail|log` quand activé, absent sinon.
- Bascule de mode via GUI prise en compte après `applyValidation` sans redémarrage manuel d'Imposter (auto-reload).
- Snapshot test sur `openapiToImposter` et `buildConfigFromModel` : présence/absence du bloc `validation` selon `ValidationMode`.

##### 7. Découpage en lots + phase
- **Lot S (cœur, phase 1)** : enum + champs `Services.validation/validationLevel` ; émission du bloc `validation` dans `openapi-to-imposter.ts` + `model-to-imposter.ts` + `types.ts` ; annotations FieldGroup/SelectionField/ValueList ; action `applyValidation`. (correspond au `size: S` de la proposition).
- **Lot M (live log, phase 1→2)** : custom control `ConformanceLog` branché sur le SSE filtré + aperçu Monaco ; criticality virtuelle.
- **Lot M (OData strict, phase 2)** : dégradation propre `log` côté CAP (handler `before` non bloquant) + alignement `@assert.*`.

##### 8. Risques / écueils + add-ons
- **Risque** : la validation Imposter REST exige un `specFile` valide ; un import partiel/cassé désactive la validation → garder `off` par défaut et signaler l'absence de spec (déjà géré par `ImportReport`).
- **Risque** : pas d'entité `RequestEvents`/log persisté dans le repo aujourd'hui → le « live log » s'appuie d'abord sur le **flux SSE** existant ; n'introduire `ConformanceViolations` qu'en lot M si l'historique est demandé (éviter un store lourd, contrainte coût minimal).
- **Risque** : pour OData, le mode `log` n'est pas natif CAP (CAP rejette par défaut) → handler `before` minimal, borné.
- **Add-ons Imposter** : aucun plugin externe ; uniquement `validation` (OpenAPI/SOAP) + auto-reload (`imposter up --auto-restart`) déjà cités. **Add-ons BTP** : aucun nouveau (reste sur le déploiement CF `deploy/` existant).

Fichiers réels concernés : `db/schema.cds`, `srv/admin-service.cds`, `srv/lib/types.ts`, `srv/lib/openapi-to-imposter.ts`, `srv/lib/model-to-imposter.ts`, `srv/lib/config-writer.ts`, `srv/lib/edmx.ts`, `srv/lib/odata-mock.ts`, `app/admin/webapp/annotations.cds`, `app/admin/webapp/ext/control/CodeEditor.ts`, `app/admin/webapp/ext/fragment/ApiSection`, `app/admin/webapp/ext/ImportHandler.ts`.

### 3.2 DX & north-star UX (7)

*La promesse « dépose une spec, obtiens un mock live en < 60 s » et la surface de démo : try-it adaptatif, live log rejouable, partage/fork.*

<a id="P21"></a>

#### `P21` — Try-It adaptatif universel REST/OData/SOAP + live log permanent click-to-replay ⭐

> Un seul panneau qui se reconfigure selon le protocole et envoie une vraie requête au mock, chaque appel atterrissant dans un journal temps réel rejouable d'un clic.

**Scores** : impact 5 · différenciation 5 · faisabilité 2.7 · **composite 22.7** — **XL · chantier majeur** — **P1 · make it real**  
**Délègue à** : Proxy /m/** + gate X-Api-Key existants, Stoplight Elements web-component, Monaco core, Imposter interceptors + capture/stores + /_wsdl, CAP SSE  
**Risques** : SSE derrière l'App Router BTP : vérifier buffering/keep-alive ; bodies volumineux à tronquer.

##### 1. Pitch
Un panneau unique sur l'Object Page d'un Service qui se reconfigure selon `protocol` (REST/OData/SOAP), envoie une **vraie** requête au mock via le proxy `/m/**` existant, et fait atterrir chaque appel dans un journal temps réel (SSE) où chaque ligne se **rejoue d'un clic**, se **pin**, ou se **transforme en matcher** (pré-remplit un `Responses.matchRule`). Concrétise les différenciateurs n°1 (try-it tri-protocole) et n°2 (live log rejouable).

---

##### 2. Modèle de données CDS (db/schema.cds + admin-service.cds)

```cds
// db/schema.cds — nouvelle entité (ring-buffer d'observabilité, NON managed/cuid pour rester léger)
entity RequestLogs : cuid {
  service     : Association to Services;       // null tolérée (résolution best-effort par slug)
  serviceSlug : String(120);                   // clé d'ingestion (le mock ne connaît que le slug /m/<slug>)
  ts          : Timestamp;                      // REQUEST_RECEIVED
  protocol    : Protocol;
  method      : String(10);
  path        : String(1000);
  status      : Integer;
  latencyMs   : Integer;
  matchedResp : String(200);                    // operationId/resource match côté Imposter
  reqHeaders  : LargeString;                     // JSON tronqué (cap 4 KB)
  reqBody     : LargeString;                     // tronqué (cap 16 KB) + flag truncated
  respBody    : LargeString;                     // tronqué (cap 16 KB)
  truncated   : Boolean default false;
  pinned      : Boolean default false;
}
```

```cds
// srv/admin-service.cds — extensions du service AdminService (/admin)
@readonly entity RequestLogs as projection on db.RequestLogs;

// Ingestion depuis l'interceptor Imposter (NON 'authenticated-user' : gardée par X-Ingest-Key, voir §3)
@(requires:'system-user') action ingestLog(
  serviceSlug: String, ts: Timestamp, protocol: String, method: String, path: String,
  status: Integer, latencyMs: Integer, matchedResp: String,
  reqHeaders: LargeString, reqBody: LargeString, respBody: LargeString
) returns { ok: Boolean };

// Transforme une requête observée en squelette de règle pour un Response donné.
extend service AdminService with {
  // bound action sur Responses : pré-remplit matchRule depuis un RequestLog
  entity Responses actions {
    action matcherFromLog(logId: UUID) returns Responses;
  }
  // utilitaire SOAP : enveloppe squelette dérivée du WSDL pour le pré-remplissage TryIt
  action soapEnvelope(serviceId: UUID, operationId: String) returns { xml: LargeString };
}
```
Note : `RequestLogs` est un **ring-buffer** — `before('CREATE')` tronque les bodies et `after('CREATE')` purge au-delà de N (env `LOG_RING_SIZE`, défaut 500) par service. `/admin/logstream` (SSE) n'est **pas** une entité OData mais un endpoint Express monté en `bootstrap` (§3).

---

##### 3. Backend CAP (srv/server.ts + srv/admin-service.ts + génération config)

**3.1 Endpoint SSE `GET /admin/logstream` (server.ts, monté en `cds.on('bootstrap')` à côté de `/healthz` et `/m`)**
- Réponse `text/event-stream`, `Cache-Control:no-cache`, `Connection:keep-alive`, `X-Accel-Buffering:no` (anti-buffering App Router/approuter).
- Heartbeat `: ping\n\n` toutes les 15 s (keep-alive derrière le BTP App Router).
- Filtre optionnel `?serviceId=` (query). Diffusion via un `EventEmitter` process-local alimenté par `after('CREATE', RequestLogs)`.
- Reconnexion : on émet `id:` + supporte `Last-Event-ID` (rejoue le tail du ring-buffer).

**3.2 Ingestion `action ingestLog` (admin-service.ts, handler `this.on('ingestLog')`)**
- Gardée par un header partagé `X-Ingest-Key` (env `INGEST_KEY`) — l'interceptor Imposter est la seule source légitime ; **pas** XSUAA (le data-plane n'a pas de token utilisateur).
- Résout `service` par `serviceSlug` (best-effort), tronque bodies, `INSERT.into(RequestLogs)`, purge ring-buffer, émet l'event SSE.

**3.3 `matcherFromLog` (bound sur Responses)** — délégation niveau 3 (annotation→matchRule consommé par le générateur existant). Construit un JSON canonique consommable par `model-to-imposter` :
```json
{ "method":"POST", "pathParams":{}, "queryParams":{"$filter":"..."},
  "requestHeaders":{"Content-Type":"application/json"},
  "requestBody":{"jsonPath":"$.Bukrs","value":"1000","operator":"EqualTo"} }
```
Pour SOAP : `requestBody.xPath` + `xmlNamespaces`. Écrit dans `Responses.matchRule` (champ déjà présent au schéma).

**3.4 `soapEnvelope`** — lit `Services.spec`/`sourceUri` (WSDL), génère l'enveloppe SOAP squelette (namespaces + `<soapenv:Body>` de l'opération). Délégué au parsing WSDL existant ; sinon enveloppe minimale générique.

**3.5 Capacité Imposter déléguée + clés de config générées (model-to-imposter.ts / config-writer.ts)**
On ajoute UN **interceptor** au config-dir de chaque service au `deploy`/`generateConfig` (jamais de code main côté data-plane). Clés Imposter générées :
```yaml
interceptors:
  - phases: [REQUEST_RECEIVED, RESPONSE_SENT]
    continue: true                       # middleware non court-circuitant
    steps:
      - type: remote
        url: ${env.CONTROL_PLANE_URL}/admin/ingestLog
        method: POST
        headers:
          X-Ingest-Key: ${env.INGEST_KEY}
          Content-Type: application/json
        # capture délégué : pathParams/queryParams/headers/body + system (latence/status)
        content: |
          { "serviceSlug":"<slug>", "ts":"${datetime.now.iso8601}",
            "protocol":"<protocol>", "method":"${context.request.method}",
            "path":"${context.request.uri}", "status":"${context.response.statusCode}",
            "latencyMs":"${system...}", "matchedResp":"${context.response...}",
            "reqHeaders":"...", "reqBody":"${context.request.body}",
            "respBody":"${context.response.body}" }
```
- **Délégation stricte** : capture/templating/`steps remote` = capacités Imposter natives (cf. capacités listées). Aucune logique d'observabilité écrite à la main dans le data-plane.
- Le **Replay** ne touche PAS l'engine : il ré-émet la requête observée via le proxy `/m/**` existant (gate `X-Api-Key` transparent — déjà géré par `proxyToImposter`).

---

##### 4. Front Fiori Elements (app/admin — extensions TS, zéro React, zéro freestyle)

**4.1 Custom Section "Try It" — Facet → fragment** (même mécanisme que `ApiSection` : `manifest.json` `ServicesObjectPage > content > body > sections > "TryIt": { template: "imposter.lab.admin.ext.fragment.TryIt" }`).
- Fragment `ext/fragment/TryIt.fragment.xml` : `IconTabBar`/`switch` piloté par `{protocol}`.
  - **REST/OData** → custom control **`StoplightApi`** (web-component `<elements-api>`, **PAS** le wrapper React `@stoplight/elements`) ; barre de raccourcis OData (`sap.m.Input` `$filter/$top/$skip/$expand/$orderby`) qui réécrit l'URL.
  - **SOAP** → réutilise le custom control **`CodeEditor`** existant (`language="xml"`), pré-rempli via l'action `soapEnvelope`.
- Handler `ext/fragment/TryIt.ts` (exports `onSend`, `onProtocolChange`) : `Send` → `fetch('/m/<slug>/...')` (proxy existant) → affiche statut/latence/headers/body prettifié dans une `sap.m.Panel`.

**4.2 Custom Control TS `ext/control/StoplightApi.ts`** — wrappe le web-component `<elements-api>` (Stoplight Elements, version web-component CDN), exactement comme `ApiExplorer` wrappe Swagger UI en iframe isolée. Propriété `spec`/`apiDescriptionUrl`, routeur en `hash`. Dégradation gracieuse (message si offline), conforme §3.5 doctrine.

**4.3 Custom Section "Live Log" — Facet → fragment `ext/fragment/LiveLog.fragment.xml`**
- `sap.m.Table` (croissance/virtualisation `growing="true"`) liée à `RequestLogs` (`$filter=service_ID eq <id>`, `$orderby=ts desc`).
- Colonnes : ts, method, path, status (Criticality), latencyMs, matchedResp.
- Par ligne, 3 actions (`sap.m.Button`/`OverflowToolbar`) : **Replay** (ré-émet via `/m/**`), **Pin** (`UPDATE RequestLogs pinned`), **Create matcher** (appelle `Responses.matcherFromLog`, navigue vers le Response).
- Custom Control TS `ext/control/LiveLog.ts` : ouvre l'`EventSource('/admin/logstream?serviceId=...')`, pousse les events en tête du `JSONModel`, gère reconnexion (`onerror` + backoff) et `exit()` (close). **EventSource natif navigateur — pas de WebSocket** (CAP n'a pas de WS core).

**4.4 Annotations (app/annotations.cds)** — `@UI.LineItem`/`@UI.Facets` sur `RequestLogs` pour la table de fond + Criticality status ; nouvelle `UI.ReferenceFacet` "Try It" et "Live Log" dans `AdminService.Services.@UI.Facets`. `@Capabilities` : `RequestLogs` insert-only/readonly côté UI.

---

##### 5. Parcours utilisateur
1. L'utilisateur ouvre un Service (Object Page), section **Try It** : le panneau se monte selon `protocol`.
2. REST/OData → `<elements-api>` + raccourcis OData ; SOAP → éditeur XML pré-rempli (`soapEnvelope`).
3. **Send** → requête réelle via `/m/<slug>` (clé injectée par le proxy) → statut/latence/headers/body affichés.
4. L'interceptor Imposter POST `ingestLog` → ligne SSE → apparaît instantanément dans **Live Log**.
5. Dev CPI reproduisant un bug S/4 : il **Replay** la ligne, **Pin** la requête de référence, puis **Create matcher** → un `Responses.matchRule` est pré-rempli depuis la requête observée.
6. `generateConfig` + `deploy` → le matcher devient une vraie variante de réponse du mock. Boucle **observer→rejouer→transformer-en-règle** bouclée.

---

##### 6. Critères d'acceptation testables
- **CA1** Un `Send` REST renvoie statut/latence/headers/body et crée exactement 1 `RequestLogs` (ingestLog appelé une fois par requête réelle).
- **CA2** Le panneau Try-It se reconfigure : `protocol=odata`→raccourcis `$filter/$top/$expand` actifs ; `=soap`→enveloppe XML pré-remplie depuis WSDL ; `=rest`→`<elements-api>`.
- **CA3** `GET /admin/logstream` répond `text/event-stream`, émet un heartbeat ≤15 s, et pousse une nouvelle ligne <1 s après un `Send` (test SSE Node + interceptor mocké).
- **CA4** Le ring-buffer ne dépasse jamais `LOG_RING_SIZE` par service (insertion N+1 purge la plus ancienne non-pinned).
- **CA5** Bodies tronqués au-delà du cap (16 KB) avec `truncated=true` ; aucun crash sur body binaire/volumineux.
- **CA6** **Replay** d'une ligne ré-émet via `/m/**` et produit une 2ᵉ ligne distincte (re-ingestion).
- **CA7** **Create matcher** écrit un `matchRule` JSON valide consommé sans erreur par `buildConfigFromModel` (round-trip generateConfig OK) ; variante SOAP utilise `xPath`+`xmlNamespaces`.
- **CA8** `ingestLog` rejette toute requête sans `X-Ingest-Key` correct (403) ; `/m/**` reste gaté X-Api-Key.
- **CA9** `StoplightApi`/`LiveLog` dégradent gracieusement hors-ligne (message, pas d'exception) ; `EventSource`/`<elements-api>` fermés sur `exit()` (pas de fuite).
- **CA10** Zéro `.js` écrit main ; aucun import React ; SSE et non WebSocket (revue statique + grep CI).

---

##### 7. Découpage en lots (S/M/L) et phase — **Phase 1**
- **L1 (M)** Schéma `RequestLogs` + ring-buffer (before/after CREATE) + projection readonly + tests unitaires troncature/purge.
- **L2 (M)** Endpoint SSE `/admin/logstream` (server.ts) + EventEmitter + heartbeat + `Last-Event-ID` ; test SSE Node.
- **L3 (M)** Génération interceptor Imposter (model-to-imposter + config-writer) + action `ingestLog` gardée `X-Ingest-Key` ; test d'ingestion.
- **L4 (L)** Custom Control `LiveLog.ts` + fragment + section FE + Replay/Pin/Create-matcher + action `matcherFromLog`.
- **L5 (L)** Custom Control `StoplightApi.ts` (`<elements-api>`) + fragment `TryIt` + raccourcis OData + branche SOAP (réutilise `CodeEditor` + `soapEnvelope`).
- **L6 (S)** Annotations Facets/LineItem `RequestLogs` + Criticality + OPA/integration journey (Send→ligne→Replay→matcher).

Ordre : L1→L2→L3 (chaîne d'observabilité) puis L4→L5 (UX) puis L6.

---

##### 8. Risques / écueils + add-ons requis
- **R1 — SSE derrière le BTP App Router** (cité, principal) : buffering/keep-alive. Mitigation : `X-Accel-Buffering:no`, `flush()` après chaque event, heartbeat 15 s, `Content-Type` sans gzip ; valider en CF dès L2. Fallback dégradé : polling `RequestLogs` `$orderby=ts desc&$top=N` si SSE coupé (même `JSONModel`).
- **R2 — Chaîne d'observabilité 100% neuve** : l'interceptor `remote` doit atteindre le control-plane → nécessite `CONTROL_PLANE_URL` + `INGEST_KEY` injectés au data-plane (variables CF). Add-on config, pas de code.
- **R3 — Bodies volumineux/binaires** : caps stricts + `truncated`, jamais stockés intégralement (ring-buffer borné).
- **R4 — Try-It SOAP dépend du WSDL parsé** : si pas de WSDL, enveloppe générique minimale (dégradation, pas d'échec).
- **R5 — Latence/status réels dans l'interceptor** : vérifier les expressions `${...}` Imposter disponibles en `RESPONSE_SENT` (status) vs `REQUEST_RECEIVED` (ts) ; calculer `latencyMs` côté contrôle si l'expression manque.
- **Add-ons requis** : `<elements-api>` Stoplight Elements **version web-component** (CDN, **interdit** `@stoplight/elements` React) ; aucun add-on serveur (SSE = Express natif, EventEmitter process-local) ; `EventSource` natif navigateur.
- **Conformité doctrine** : backend CAP (handlers + actions), data-plane = interceptor Imposter généré (jamais remplacé), front 100% FE+extensions TS (custom sections/controls réutilisables : `StoplightApi`, `LiveLog`, réutilise `CodeEditor`), délégation stricte (Imposter capture/steps/remote ; proxy `/m/**` et gate X-Api-Key existants), TypeScript partout, SSE et non WebSocket. **Aucun doctrineFlag.**
```

<a id="P22"></a>

#### `P22` — Mock Packs : export/import en un fichier signé + URLs partageables/forkables

> Chaque projet s'exporte en un bundle portable, diffable en Git, et possède une URL stable forkable d'un clic — handover Mockoon-style entre devs CPI.

**Scores** : impact 4 · différenciation 4 · faisabilité 4 · **composite 20** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : CAP CQN deep-read/deep-insert (compositions), action fork existante, buildConfigFromModel, pattern ImportDialog/FileUploader FE

##### 1. Pitch
Chaque projet (Projects → Services → Endpoints → Responses + ConfigVersions + spec/edmx/csn) s'exporte en un bundle JSON canonique, signé SHA-256, diffable en Git et ré-importable n'importe où ; une URL stable par slug permet un fork éditable en un clic — handover Mockoon-style entre dev/test/prod et tenants, sans base partagée.

##### 2. Modèle de données CDS (db/schema.cds)
On étend le modèle existant sans casser l'agrégat plat actuel. Réutilisation directe des compositions `Projects→Services→Endpoints→Responses` et `Services→ConfigVersions`.

```cds
// ÉTENDRE l'entité existante Projects (db/schema.cds)
extend entity Projects with {
  shareSlug : String(60) @assert.unique;  // slug public stable pour /share et /fork (≠ slug interne mutable)
  integrity : String(64);                  // SHA-256 hex du dernier pack exporté (intégrité)
  packMeta  : LargeString;                 // manifest cache (auteur, date, protocoles, nbEndpoints) — affiché avant ré-export
}
```

Pas de nouvelle entité persistante lourde : le pack est un **artefact** (LargeString), pas une table. Côté AdminService (srv/admin-service.cds), on ajoute deux actions bound + une non-bound + le type structuré du manifest :

```cds
service AdminService { ...
  entity Projects as projection on db.Projects actions {
    action fork(targetSlug : String) returns Projects;          // EXISTE
    action exportPack() returns LargeString;                     // AJOUTER — JSON canonique signé
    action importPack(content : LargeString, targetSlug : String) returns ImportResult; // AJOUTER
    function packManifest() returns PackManifest;                // AJOUTER — preview sans payload lourd
  };
  type PackManifest {
    schemaVersion : Integer;  author : String;  exportedAt : Timestamp;
    protocols : array of String;  services : Integer;  endpoints : Integer;
    integrity : String(64);  // doit re-matcher le hash recalculé à l'import
  }
}
```
On réutilise le type `ImportResult` déjà déclaré (`projectId/serviceId/imported/skipped`).

##### 3. Backend CAP (srv/lib/*, srv/admin-service.ts)
Capacité **DÉLÉGUÉE** : aucune capacité Imposter runtime nouvelle — tout est CAP/CQN. Le pack ne contient pas le YAML figé comme source de vérité ; à l'import on **re-dérive** la config via `buildConfigFromModel` (srv/lib/model-to-imposter.ts:41) puis `regenerateConfigDir`/`writeServiceConfig` (srv/lib/config-writer.ts:37,60), garantissant que le pack reste valide même si le générateur évolue.

- **Nouveau fichier `srv/lib/mock-pack.ts`** : 
  - `serializePack(projectAggregate): PackJson` — sérialisation **canonique** (clés triées, UUID strippés/normalisés, `schemaVersion`) à partir du deep-read CQN.
  - `computeIntegrity(packJson): string` — SHA-256 hex (`crypto.createHash('sha256')`) sur le JSON canonique, hors champ `integrity` lui-même.
  - `verifyPack(packJson)` — recalcul + comparaison du hash, garde-fou schemaVersion (rejet/migration).
  - `remapIds(packJson)` — re-génère les `cuid` à l'import et re-mappe les FK (`service_ID`, `endpoint_ID`) pour éviter les collisions inter-tenants.
- **srv/admin-service.ts** :
  - `onExportPack(req)` — réutilise **exactement le pattern deep-read de `onFork`** (admin-service.ts:175-229 : SELECT Projects → Services(`protocol,source,sourceUri,basePath,spec,edmx,csn`) → Endpoints → Responses + SELECT ConfigVersions), passe l'agrégat à `serializePack`, calcule `integrity`, persiste le hash sur `Projects.integrity`, retourne le JSON stringifié. Brancher `this.on('exportPack', Projects, ...)`.
  - `onImportPack(req)` — `verifyPack` → `remapIds` → **deep-insert CQN** `INSERT.into(Projects).entries({ ...services:[{ ...endpoints:[{ ...responses }] }] })` (même mécanique que la fin de `onFork`, admin-service.ts:231) sous `targetSlug`/`shareSlug`, status forcé `draft`, puis `regenerateConfigDir` pour matérialiser le config-dir Imposter. Retourne `ImportResult`.
  - `onPackManifest(req)` — read léger (counts via `SELECT` + `$count`) sans charger les bodies, pour le dialog de preview.
- **Partage d'URL** : pas de route custom — on s'appuie sur le routing Fiori Elements natif `/admin/#/Projects(<shareSlug>)`. Le « share » est une action qui copie ce deep-link dans le presse-papier ; le « fork » réutilise l'action `fork` existante.

Aucune clé de config Imposter nouvelle n'est émise (le pack est purement control-plane).

##### 4. Front Fiori Elements (app/admin/webapp/ext)
Tout en annotation + extensions composant TS, zéro freestyle/React.

- **Custom action (List Report Projects)** — `@UI.DataFieldForAction` sur `exportPack`, plus une action UI déclarée dans `manifest.json` à côté de l'`ImportSpec` existante (manifest.json:124-131, bloc `controlConfiguration → @UI.v1.LineItem → actions`). 
  - **Nouveau composant TS `app/admin/webapp/ext/MockPackHandler.ts`** (jumeau de `ImportHandler.ts`) : `onExportPack` (bind `/Projects(ID)/AdminService.exportPack(...)`, récupère le LargeString, déclenche un download via `Blob`/`URL.createObjectURL` nommé `<slug>.mockpack.json`) ; `onImportPack` ; `onSharePack` (copie le deep-link `shareSlug`).
- **Réutilisation du dialog d'import existant** : `onImportPack` réutilise **`ImportDialog.fragment.xml` + le `FileUploader` `specUploader`** et la fonction `readFileAsText` d'`ImportHandler.ts:22` ; on appelle `importPack` au lieu d'`importSpec`. Aucun nouveau fragment requis (au plus un libellé conditionnel).
- **Preview avant import** : petit fragment `PackManifestDialog.fragment.xml` (SimpleForm annotation-driven liée au retour de `packManifest()`/parsing client) affichant auteur, date, protocoles, nb endpoints, badge intégrité OK/KO avant de confirmer.
- **Object Page Projects** : `@UI.FieldGroup` exposant `shareSlug` + `integrity` (read-only) en en-tête. Pas besoin de `CodeEditor`/`ApiExplorer`/`ApiSection` ici (le pack n'est pas un document à éditer).

##### 5. Parcours utilisateur
1. Dev CPI ouvre le List Report Projects, sélectionne « SmartyPro↔S/4 ».
2. Clique **Export pack** → un `smartypro-s4.mockpack.json` signé est téléchargé.
3. Il `git add` le fichier dans le repo d'intégration ; un collègue voit le diff lisible (clés triées) en PR.
4. Sur un autre tenant/paysage, il clique **Import pack**, dépose le fichier ; le **dialog manifest** affiche auteur/date/protocoles/nb endpoints + badge **Intégrité OK**.
5. Il confirme `targetSlug` → projet + services + endpoints + responses recréés, config Imposter re-dérivée et déployable.
6. Alternative live : il ouvre l'URL `/admin/#/Projects(<shareSlug>)` partagée, clique **Fork** (action existante) → copie éditable instantanée.

##### 6. Critères d'acceptation testables
- `exportPack()` sur un projet à N services / M endpoints renvoie un JSON dont la **re-désérialisation via `importPack` recrée exactement N services et M endpoints** (round-trip idempotent : `imported` = M).
- Le JSON est **canonique** : deux exports successifs du même projet inchangé produisent un **hash SHA-256 identique** (diff Git vide).
- Altérer un octet du body d'une Response dans le fichier → `importPack`/`packManifest` détecte le **mismatch d'intégrité** et rejette (4xx) ou marque le badge KO.
- Import sur un tenant vierge → **aucune collision d'UUID** (re-map) ; les FK Responses→Endpoints→Services restent cohérentes.
- Un `schemaVersion` inconnu/supérieur → rejet explicite (pas de crash).
- Après import, `generateConfig`/`deploy` produit un config-dir valide (réponses servies via `/m/**`).
- L'URL `/admin/#/Projects(<shareSlug>)` est stable et `fork` produit une copie en `status=draft`.

##### 7. Découpage en lots
- **Lot 1 (S)** — `srv/lib/mock-pack.ts` (serialize canonique + SHA-256 + verify) + action `exportPack` réutilisant le deep-read de `onFork` + download Blob front (`MockPackHandler.ts`, action manifest). **Livre la moitié de la valeur (export commitable).**
- **Lot 2 (M)** — `importPack` (deep-insert + remap UUID + re-dérivation config) + réutilisation `ImportDialog`/FileUploader + dialog `packManifest` de preview/intégrité.
- **Lot 3 (S)** — `shareSlug` + URL partageable + bouton **Share** (copie deep-link) ; intégration propre avec l'action `fork` existante.

Taille globale **M**. **Phase 3** de la roadmap (DX & north-star UX) — capitalise sur `fork`, `buildConfigFromModel` et le pattern ImportDialog déjà éprouvés.

##### 8. Risques / écueils + add-ons
- **Canonicalisation** : sérialisation JSON non déterministe (ordre de clés, UUID, timestamps `managed`) casse le diff Git et le hash → imposer un sérialiseur à clés triées et **strip des champs volatils** (`createdAt/modifiedAt/ID`).
- **Versionnement de schéma** : un pack ancien importé après évolution de `db/schema.cds` → `schemaVersion` obligatoire + politique migrate/reject.
- **Volume** : `spec/edmx/csn` (LargeString) gonflent le pack → option d'exclusion ou compression base64 ; `packManifest()` reste léger (counts only).
- **Sécurité** : `integrity` = intégrité, **pas authenticité** (HMAC à clé partagée serait nécessaire pour la signature anti-falsification — réservé à une itération ultérieure, mutualisable avec un futur Audit/Contract). Re-map UUID obligatoire pour éviter écrasement cross-tenant.
- **Add-ons Imposter** : **aucun** (purement control-plane CAP).
- **Services BTP** : aucun nouveau service requis (persistance SQLite/HANA existante). En multitenancy (`@sap/cds-mtxs`), `importPack` doit s'exécuter dans le tenant courant — `shareSlug` reste unique **par tenant**.

<a id="P26"></a>

#### `P26` — Onboarding <60s : empty states actionnables, tours guidés in-app et chrono de promesse

> Une première expérience qui transforme un compte vide en mock live en moins de 60 secondes, guidée et chronométrée.

**Scores** : impact 4 · différenciation 3 · faisabilité 5 · **composite 19** — **S · quelques jours** — **P0 · MVP**  
**Délègue à** : IllustratedMessage FE, FE/UI5 in-app guidance & user assistance, @Common.QuickInfo/Documentation, i18n, status/ConfigVersions/createdAt existants, mock OData démo pré-cuit

##### 1. Pitch
Transformer un control-plane vide en mock live en moins de 60 secondes : empty states actionnables, checklist post-import auto-cochée, chrono de promesse, tours in-app et aides champ contextuelles — le tout déclaratif, zéro backend nouveau.

##### 2. Modèle de données CDS
Aucune nouvelle entité ni table. On réutilise `managed.createdAt` (déjà présent sur `Services` et `ConfigVersions` via `managed`), `Services.status` (`draft|live|error`) et la composition `Services.versions` (`ConfigVersions`) pour calculer l'avancement. Seuls ajouts (virtuels read-only, calculés à la lecture dans `srv/admin-service.ts`, **pas de persistance**):
```cds
// db/schema.cds ou app/annotations.cds (extend projection)
extend projection AdminService.Services with {
  // étape franchie ? (drapeaux pour la checklist FE, dérivés du modèle existant)
  virtual ( case when endpoints.path is not null then true else false end ) as hasEndpoints  : Boolean;
  virtual ( case when status = 'live' then true else false end )            as isDeployed    : Boolean;
  // ms écoulées depuis l'import, pour le chrono <60s (le rendu vif reste front)
  virtual null as elapsedSinceImportMs : Integer;
}
```
`fork`, `importSpec`, `deploy`, `applySpec` existent déjà (`srv/admin-service.cds`). Le seul besoin nouveau est un mock de démo pré-cuit pour le bouton « Try the OData demo » : on ajoute une ligne EDMX/OData dans `db/data/imposter.lab-Projects.csv` + `-Services.csv` (un `Services` `protocol=odata`, `status=live`, slug `odata-demo`), réutilisant le seed CSV déjà en place (`smartyproopenapi` montre le pattern).

##### 3. Backend CAP
Quasi nul (la proposition est déclarative ; `how` = « Zéro backend nouveau »). Délégation: **CAP read-handler** pour les virtuels + **données de seed** pour la démo.
- `srv/admin-service.ts`: handler `after READ Services` calculant `elapsedSinceImportMs = now - createdAt` et `isDeployed`/`hasEndpoints` (lecture du modèle, aucune écriture). Aucune capacité Imposter générée — l'onboarding orchestre des actions déjà câblées (`importSpec`/`deploy`).
- Bouton « Try the OData demo »: réutilise l'action existante `fork(targetSlug)` sur `Projects` pour cloner le projet de démo seedé dans l'espace de l'utilisateur, ou navigue simplement vers le projet seedé (pas de nouvelle action). Pipeline d'import inchangé (`srv/lib/detect.ts`, `edmx.ts`, `model-to-imposter.ts`).
- « Paste an URL to record »: réutilise `importSpec` (le sniff OpenAPI/EDMX de `srv/lib/detect.ts`); le mode record/replay Imposter est hors-scope ici (renvoyer vers `ImportDialog` existant).

##### 4. Front Fiori Elements
Cœur de la proposition. Trois mécaniques, toutes dans `app/admin/webapp/`:
1. **Custom view extension (empty state)** — `ext/view/EmptyProjects.fragment.xml` + petit contrôleur `ext/EmptyProjectsHandler.ts`. Wrap d'un `sap.m.IllustratedMessage` avec 3 boutons. Branché sur le List Report via `controlConfiguration["@com.sap.vocabularies.UI.v1.LineItem"].tableSettings.noDataText` ne suffit pas → utiliser l'extension `views`/custom fragment du List Report (`sap.fe` `controlConfiguration` → `customData`/`noData`). Boutons: « Drop a spec » réutilise **`ImportHandler.onImportSpec`** (déjà livré, `ext/ImportHandler.ts`), « Try the OData demo » → `fork`/navigation, « Paste an URL » → même `ImportDialog.fragment.xml`.
2. **Custom control** `OnboardingChecklist` — `ext/control/OnboardingChecklist.ts` (`extends sap.ui.core.Control`, wrappe `sap.m.List` + `sap.m.ObjectStatus` + `sap.m.ProgressIndicator`). Monté en **custom section** sur l'Object Page `Services` via `manifest.json` (même mécanique que `ApiSection`, `content.body.sections`, ancré `Before`/`anchor: "Endpoints"`). Lit `hasEndpoints`/`isDeployed`/`status` (cases 3 étapes: Review endpoints → Deploy → Try it) et affiche le **chrono** depuis `createdAt` (compteur front via `setInterval`, format « 00:42 / 60s »). Réutilise le binding OData V4 du contexte de page.
3. **Tours in-app + aides champ** — guidance UI5 (service user-assistance) ancrée par `controlId` sur les contrôles FE existants: l'action `ImportSpec`, les `DataFieldForAction` `deploy`/`generateConfig`, la section `ApiSection`. Démarré depuis l'empty state ou un bouton « Tour ». Aides champ via `@Common.QuickInfo`/`@Common.Documentation` dans `app/annotations.cds` sur `Responses.matchRule`, `Responses.fail`, `Responses.delayMs`, `Services.apiKey`. Tous les libellés via `i18n/i18n.properties` (bilingue: ajouter `i18n_fr.properties`).

Aucun React/freestyle: `IllustratedMessage`, `List`, `ProgressIndicator`, `ObjectStatus` sont des contrôles `sap.m`; le seul code custom est borné aux contrôles TS ci-dessus, alignés sur `CodeEditor.ts`/`ApiExplorer.ts`.

##### 5. Parcours utilisateur
1. L'utilisateur ouvre le List Report `Projects` vide → empty state `IllustratedMessage` avec 3 CTA.
2. Il clique « Try the OData demo » → projet de démo seedé apparaît/forké, `status=live` immédiat (chrono démarre).
3. (ou) « Drop a spec » → `ImportDialog` existant → `importSpec` crée Project+Service+Endpoints; navigation vers l'Object Page `Services`.
4. La custom section `OnboardingChecklist` affiche 3 étapes; « Review endpoints » se coche (endpoints présents) et le chrono court.
5. Il clique `Deploy` (action existante) → `status=live`, « Deploy » se coche.
6. Il ouvre `ApiSection` (Swagger try-it) et émet un appel `/m/**` → « Try it » se coche; le chrono fige le temps total (objectif < 60s).
7. Un tour in-app peut guider chaque étape; les aides champ `QuickInfo` s'affichent au survol des colonnes `Responses`.

##### 6. Critères d'acceptation testables
- AC1: Projects vide → `IllustratedMessage` avec exactement 3 boutons fonctionnels (et non la `noDataText` par défaut).
- AC2: « Try the OData demo » produit un service `protocol=odata`, `status=live`, avec endpoints, sans saisie utilisateur.
- AC3: Après import, la section affiche 3 étapes; « Review endpoints » coché ssi `hasEndpoints=true`, « Deploy » coché ssi `status='live'`.
- AC4: Le chrono démarre à l'import (`createdAt`) et s'incrémente en temps réel; passe en `Criticality` rouge au-delà de 60s.
- AC5: Les tours s'ancrent sur les `controlId` réels (ImportSpec/deploy/ApiSection) sans casser si un contrôle est absent (dégradation propre).
- AC6: `matchRule`/`fail`/`delayMs`/`apiKey` exposent un `QuickInfo` non vide, présent en EN et FR (i18n).
- AC7: Aucune nouvelle table en base (vérifier `cds compile` ne crée pas d'entité persistée) ; build TS `@ui5/cli` vert.

##### 7. Découpage en lots
- **Lot 1 (S)** — Empty state `IllustratedMessage` 3 CTA + réutilisation `ImportHandler`/`ImportDialog` + seed du mock OData démo (CSV). Phase **0**.
- **Lot 2 (S)** — Custom control `OnboardingChecklist` (3 étapes + chrono) + virtuels `hasEndpoints`/`isDeployed`/`elapsedSinceImportMs` + read-handler. Phase **0**.
- **Lot 3 (M)** — Tours in-app (guidance UI5 ancrée) + aides champ `@Common.QuickInfo/Documentation` + i18n bilingue (`i18n_fr.properties`). Phase **0/transverse**.

Taille globale **S** (cohérent avec `size: S`, `phase: 0`), faible coût de maintenance car déclaratif.

##### 8. Risques / écueils + add-ons
- **Risque empty-state FE**: le List Report n'expose pas trivialement un fragment custom à la place de `noData` — valider le point d'extension `controlConfiguration`/`views` de `sap.fe.templates.ListReport`; fallback = `IllustratedMessage` dans une custom section d'une page d'accueil ou via `noDataText` enrichi.
- **Risque guidance UI5**: disponibilité/ID stables des contrôles FE générés (les `controlId` `sap.fe` peuvent changer entre versions UI5 `1.147+`) — ancrer par data-attributes stables, dégrader si absent.
- **Risque chrono**: `createdAt` reflète l'import, pas le « début » perçu; documenter la sémantique; éviter tout calcul serveur récurrent (chrono purement front via `setInterval`).
- **Add-ons Imposter**: aucun nouveau (réutilise `/m/**` proxy + `deploy` existants).
- **Services BTP**: aucun nouveau. Reste sur `sap.m`/`sap.fe`/i18n; pour la démo OData, réutiliser le generic OData provider déjà prouvé (`srv/lib/odata-mock.ts`, `edmx.ts`).

<a id="P25"></a>

#### `P25` — Générateur de snippets clients (axios/fetch/CAP remote service/cURL/.http/Postman)

> À côté du try-it, le code client prêt à coller dans 6 formats, dont un remote service CAP clé en main.

**Scores** : impact 3.3 · différenciation 4 · faisabilité 4 · **composite 18.6** — **M · 1–2 semaines** — **P1 · make it real**  
**Délègue à** : CAP remote services / cds.import, données Endpoints/Responses, spec/edmx persistés, proxy /m/**, Monaco aperçu

##### 1. Pitch
À côté du Try-It, le code client prêt à coller dans 6 formats — cURL, fichier `.http`, axios, fetch, collection Postman/Insomnia, et surtout un `service.cds` + handler de **remote service CAP** clé en main — généré en live et déterministe à partir de l'endpoint courant. Le dev passe du mock au code d'intégration en un copier-coller.

##### 2. Modèle CDS (réutilisation maximale, aucune nouvelle entité de données)
On s'appuie sur l'agrégat existant `Services → Endpoints → Responses` + colonnes `spec/edmx/csn/basePath/apiKey`. On ajoute uniquement une **action non-bound** (le snippet est un artefact transient, pas persisté) sur `AdminService` :

```cds
// srv/admin-service.cds — étendre AdminService
type SnippetResult { kind: String; language: String; filename: String; code: LargeString; }

extend service AdminService with {
  // Génère le code client pour un endpoint donné, dans un format donné.
  // kind ∈ curl | http | axios | fetch | postman | capRemote
  action generateSnippet(endpointId: UUID, kind: String,
                         sampleBody: LargeString null) returns SnippetResult;
  // Optionnel (lot L) : bundle tous les endpoints d'un service en une collection Postman.
  action generateSnippetBundle(serviceId: UUID, kind: String) returns SnippetResult;
}
```
- `sampleBody` (optionnel) = le corps couramment composé dans le Try-It, sinon on dérive un exemple depuis la première `Responses.body`/`spec` (template `${...}` rendu en placeholder statique, JAMAIS exécuté).
- `kind=capRemote` lit `Services.spec` (REST) ou `Services.edmx` (OData) pour émettre le `using`/`service` du remote service.

##### 3. Backend CAP
**Handler** : `srv/admin-service.ts` → `on('generateSnippet')`. Charge l'`Endpoints` (deep-read `service` parent + une `Responses` représentative) via CQN, calcule l'URL cible (`<proxy>/m/<basePath><path>` du data-plane), injecte le header `X-Api-Key` si `Services.apiKey` est défini.

**Délégation** (doctrine §3.5, ordre anti-maintenance) :
- **Imposter/data-plane délégué** : l'URL générée pointe sur le **proxy `/m/**`** existant (`srv/lib/imposter-proxy.ts`) — le snippet appelle le mock réel, pas une nouvelle route.
- **CAP délégué** : pour `kind=capRemote`, réutiliser **`cds.import`** sur la `spec`/`edmx` persistée pour produire un CSN/EDMX d'entrée et émettre le squelette `srv/external/<svc>.csn` + `package.json#cds.requires.<svc>` (kind `odata-v4`/`odata-v2` selon `Services.protocol`/`odataVersion`) + un handler `srv.run(SELECT.from(...))`. Aucun appel réseau sortant : on **génère du texte**, on ne connecte rien.

**Fichiers `srv/lib/*`** (nouveau, pur templating, zéro dépendance lourde) :
- `srv/lib/snippet/index.ts` : `buildSnippet(ctx: SnippetContext, kind): SnippetResult` — dispatch.
- `srv/lib/snippet/templates.ts` : un émetteur par format (`curl`, `http`, `axios`, `fetch`, `postman`).
- `srv/lib/snippet/cap-remote.ts` : émetteur `service.cds`/handler depuis `spec`/`edmx` (réutilise `srv/lib/edmx.ts` `edmxToCsn` pour le cas OData → noms d'EntitySets/clés exacts).
- `SnippetContext` est assemblé depuis `Endpoints`/`Responses`/`Services` (réutiliser `srv/lib/types.ts`).

**Clés de config Imposter** : aucune nouvelle clé générée (lecture seule sur le mock déjà déployé via `/m/**`). La justesse vient de `basePath`, `Endpoints.path/method`, `Responses.contentType` et du gate `X-Api-Key` (bloc `security` déjà émis par `model-to-imposter.ts`).

##### 4. Front Fiori Elements
- **Type exact** : *custom control* UI5 en TypeScript, nommé **`imposter.lab.admin.ext.control.SnippetTabs`** (`app/admin/webapp/ext/control/SnippetTabs.ts`), bâti sur **`sap.m.IconTabBar`** + un onglet par format, chaque onglet hébergeant le **`CodeEditor`** existant (`ext/control/CodeEditor.ts`, wrapper Monaco) en read-only avec le bon `language` (`shell`/`http`/`javascript`/`json`/`cds`) et un `sap.m.Button` **Copy** (Clipboard API).
- **Intégration** : *custom section* via fragment **`ext/fragment/SnippetSection.fragment.xml`** sur l'Object Page `Endpoints` (et/ou réutilisée dans la section Try-It de l'Object Page `Services`, à côté du `Splitter` `CodeEditor`/`ApiExplorer` de `ApiSection`). Pas de nouvelle page, pas de Building Block requis.
- **Contrôleur** : `ext/control/SnippetTabs.ts` appelle `generateSnippet` (OData action invoke) au `select` d'onglet (lazy) ; le résultat alimente le `CodeEditor`. Réutilise le pattern d'invocation d'action de `ImportHandler.ts`.
- **Zéro React / zéro freestyle** : seulement contrôles `sap.m` + custom control wrappant Monaco déjà autorisé.

##### 5. Parcours
1. L'utilisateur ouvre l'Object Page d'un `Endpoints` (ou la section Try-It d'un `Services`).
2. Il compose éventuellement un corps de requête dans le Try-It.
3. Il déplie la section **Client snippets** → `IconTabBar` (cURL | .http | axios | fetch | Postman | CAP remote).
4. La sélection d'un onglet déclenche `generateSnippet(endpointId, kind, sampleBody)` ; Monaco affiche le code coloré.
5. **Copy** copie le snippet ; pour `.http`/Postman, un bouton **Download** sauve le fichier (Blob).
6. Pour `CAP remote`, il copie `service.cds` + handler directement utilisable dans un projet CAP consommateur.

##### 6. Critères d'acceptation testables
- AC1 — Pour un endpoint REST `GET /Orders`, `kind=curl` retourne un `curl` exécutable ciblant `<proxy>/m/<basePath>/Orders`, avec `-H "X-Api-Key: …"` ssi `apiKey` est défini.
- AC2 — `kind=http` produit un fichier `.http` (VS Code REST Client) avec verbe, URL, headers et body ; `kind=postman` produit un JSON `v2.1` importable (validé par schéma Postman).
- AC3 — `kind=axios` et `kind=fetch` produisent du code JS valide (parse sans erreur) ; les `${...}` du template sont rendus en valeurs/placeholders statiques, jamais exécutés.
- AC4 — `kind=capRemote` sur un service OData (avec `edmx` persisté) produit un `cds.requires.<svc>` de kind `odata-v4` pointant l'URL du mock + un `service.cds` dont les EntitySets/clés correspondent à `edmxToCsn(edmx)`.
- AC5 — Le snippet généré, exécuté tel quel contre le mock déployé, renvoie la `Responses` attendue (test e2e via le proxy `/m/**`).
- AC6 — Aucun appel réseau sortant, aucune dépendance externe résolue à la génération (test : couper l'egress, la génération reste verte).
- AC7 — Front : la sélection d'onglet n'appelle l'action qu'une fois (lazy + cache mémoire) ; Copy met le presse-papier à jour.

##### 7. Lots S/M/L + phase (proposition globale : taille M, phase 1)
- **Lot S** : action `generateSnippet` + handler + `snippet/templates.ts` pour `curl`/`http`/`fetch`/`axios` ; `SnippetTabs` minimal (3-4 onglets) + Copy.
- **Lot M** : `kind=postman` (collection) ; émetteur `cap-remote.ts` (REST via `spec`, OData via `edmx`) ; intégration dans la section Try-It existante ; injection du `sampleBody` courant.
- **Lot L** : `generateSnippetBundle` (collection Postman multi-endpoints / `.http` multi-requêtes) + Download fichier ; variante Insomnia ; variante OData V2 du remote service.

##### 8. Risques / écueils + add-ons Imposter requis
- **Add-ons Imposter** : **aucun** — pure lecture du modèle + ciblage du proxy `/m/**` déjà en place ; rien à ajouter côté data-plane.
- **Écueil templating** : un `body` `isTemplate=true` contient des `${...}` Imposter (request/datetime/fake) → ne JAMAIS les évaluer ; les remplacer par des placeholders littéraux dans le snippet (sinon faux exemples). Test dédié.
- **Échappement** : guillemets/sauts de ligne dans les bodies → échappement par format (shell vs JSON vs JS). Risque d'injection visuelle, pas de sécurité (pas d'exécution serveur).
- **Fidélité CAP remote** : `cds.import` peut échouer sur EDMX exotiques → fallback sur un squelette minimal + note dans le snippet ; couvert par `edmxToCsn` déjà éprouvé.
- **URL de base** : dépend du `basePath` et de l'hôte du proxy → centraliser la résolution d'URL (une seule fonction) pour cohérence Try-It/snippets ; paramétrer l'hôte par config, pas en dur.
- **Périmètre** : le remote service généré pointe **exclusivement** sur l'URL du mock (le proxy `/m/**`) — c'est du texte autonome, sans aucune connexion à un système tiers.

<a id="P24"></a>

#### `P24` — Command Palette UI5 (Ctrl-K) — pilote tout le control-plane au clavier

> Un Ctrl-K à la VS Code : tape 'deploy smartypro', 'new OData mock', 'try-it' — l'intégrateur ne touche plus la souris.

**Scores** : impact 3 · différenciation 4 · faisabilité 3.7 · **composite 17.7** — **M · 1–2 semaines** — **Transverse**  
**Délègue à** : CAP OData V4 $search/$filter, actions CDS bound existantes (generateConfig/deploy/fork), routing FE, sap.ui.core Control + sap.m.Dialog

##### 1. Pitch
Un overlay « Ctrl-K à la VS Code » monté globalement : l'intégrateur CPI tape `deploy smartypro`, `new OData mock` ou `try-it`, navigue par fuzzy-search sur Projects/Services/Endpoints et déclenche les actions CDS (generateConfig/deploy/fork/applySpec) sans toucher la souris. Effet « wow » inédit dans une app Fiori Elements, zéro entité nouvelle.

##### 2. Modèle de données CDS
Aucune entité métier nouvelle. La palette s'appuie sur l'existant via OData V4 `$search`/`$filter` (`AdminService` : `Projects`, `Services`, `Endpoints`). Deux ajouts MINEURS, optionnels :
```cds
// db/schema.cds — annotations de recherche (sinon $search non garanti côté provider)
annotate db.Services with @cds.search: { name, basePath, protocol };
annotate db.Projects with @cds.search: { name, slug, description };
annotate db.Endpoints with @cds.search: { path, operationId, summary };

// srv/admin-service.cds — (OPTIONNEL, lot L) persistance des dernières commandes/favoris
entity CommandHistory : cuid, managed {
  command   : String;     // ex. "deploy:Services(uuid)"
  label     : String;
  hitCount  : Integer default 0;  // pour le ranking "récents/fréquents"
}
```
Les actions invoquées (`generateConfig`, `deploy`, `fork`, `applySpec`, `importSpec`) existent déjà dans `srv/admin-service.cds` — la palette ne fait que les *binder*. Aucune nouvelle action backend requise en lots S/M.

##### 3. Backend CAP
Quasi tout est délégué au **runtime OData V4 CAP** (le moat « CAP le fait → configurer ») :
- **Recherche** : `$search`/`$filter`/`$top` natifs sur `/admin/Services`, `/Projects`, `/Endpoints` (cf. `srv/admin-service.cds`). Activés par les `@cds.search` ci-dessus. Aucun handler custom.
- **Actions** : bound actions déjà exposées (`AdminService.deploy`, `generateConfig`, `applySpec`, `fork`) — pipeline Imposter inchangé (`srv/lib/config-writer.ts`, `model-to-imposter.ts`, `imposter-proxy.ts`). La palette « Deploy » réutilise telle quelle la chaîne `generateConfig → deploy` qui écrit le config-dir et recharge le moteur.
- **Lot L uniquement** : si `CommandHistory` est retenu, un handler `srv/admin-service.ts` (`@After('READ', 'Services')` ou action `recordCommand`) incrémente `hitCount`. Pas de fichier `srv/lib/*` nouveau — c'est purement contrôle, pas data-plane Imposter.

Aucune clé de config Imposter générée : P24 est de la DX pure côté GUI, transverse au data-plane.

##### 4. Front Fiori Elements
Type EXACT = **custom control** (UI5 TS) + **extension de Component (init)**. Zéro page, zéro route nouvelle, zéro React.
- **Nouveau custom control** : `app/admin/webapp/ext/control/CommandPalette.ts` — `extends sap.ui.core.Control`, wrappe `sap.m.Dialog` + `sap.m.List`/`sap.m.SearchField` (même pattern que `ApiExplorer.ts`/`CodeEditor.ts` : `static metadata`, `renderer apiVersion: 2`, instanciation lib UI5 native). Recherche fuzzy via `oModel.bindList("/Services", null, null, [new Filter(...)])` + `requestContexts()` (`$search` natif). Liste hybride : résultats d'entités + actions statiques (Generate config, Deploy, Try-it, Import spec, Export, Fork).
- **Extension Component** : activer `app/admin/webapp/Component.ts` `init()` (décommenter `super.init()`), y enregistrer le raccourci global `Cmd/Ctrl+K` (listener `keydown` sur `document`, ou `sap.ui.core.ShortcutHelper`/`CommandExecution`) qui instancie/ouvre le `CommandPalette` une fois.
- **Délégation aux actions** : réutiliser les patterns existants — `model.bindContext("AdminService.deploy(...)", ctx).execute()` (cf. `ApiSection.ts onApplySpec`), et **réutiliser `ImportHandler.onImportSpec`** pour l'item « Import spec ». `Try-it` / `Export` naviguent vers l'ObjectPage Service (qui contient déjà `ApiSection` = Swagger UI + `CodeEditor`) via le router FE.
- **Navigation** : `this.getRouter().navTo("ServicesObjectPage", { key, key2 })` (routes déjà déclarées dans `manifest.json`). Résultat utilisateur signalé par `sap.m.MessageToast` (cohérent avec l'existant).
- Fragment optionnel `ext/fragment/CommandPalette.fragment.xml` si on préfère déclaratif au rendu programmatique (au choix, mais control TS suffit).

##### 5. Parcours utilisateur
1. L'utilisateur appuie `Ctrl-K` (ou `Cmd-K`) depuis n'importe quelle page FE.
2. L'overlay `sap.m.Dialog` s'ouvre, focus sur le `SearchField`.
3. Il tape `smartypro` → liste fuzzy de Services/Projects/Endpoints (via `$search`) + actions disponibles.
4. Flèches ↑/↓ pour sélectionner, Entrée pour valider ; ou il tape une macro-commande (`deploy smartypro`, `new OData mock`).
5a. Cible = entité → router `navTo` vers l'ObjectPage correspondante (`ServicesObjectPage`).
5b. Cible = action (Deploy/Generate/Fork/Apply) → `bindContext(...).execute()` sur le contexte sélectionné, spinner bref, puis `MessageToast` succès/erreur.
6. La palette se ferme ; (lot L) la commande est poussée dans `CommandHistory` et remonte dans « récents ».

##### 6. Critères d'acceptation testables
- `Ctrl-K`/`Cmd-K` ouvre la palette depuis List Report ET Object Page ; `Esc` la ferme ; ré-ouverture réutilise la même instance.
- Une requête `smar` retourne le Service SmartyPro en ≤ 1 appel `$search` (vérifiable dans Network : `GET /admin/Services?$search=smar&$top=...`).
- Sélectionner « Deploy <service> » appelle `AdminService.deploy` et le config-dir Imposter est réécrit (status passe à `deployed`, toast affiché).
- « Try-it <service> » navigue vers `ServicesObjectPage` et l'`ApiSection` (Swagger UI) s'affiche.
- « Import spec » ouvre le même dialogue que l'action List Report existante (`ImportHandler.onImportSpec`).
- Navigation 100 % clavier de bout en bout (aucun clic souris) pour deploy + try-it.
- `npm run build`/`ui5 build` et `tsc` passent sans erreur ; lint propre (cohérent avec `ApiExplorer.ts`).

##### 7. Découpage en lots
- **Lot S** — custom control `CommandPalette.ts` (Dialog+List), enregistrement `Ctrl-K` dans `Component.ts init()`, recherche `$search` sur Services + navigation `navTo`. Annotations `@cds.search`. → **Phase transverse, MVP DX.**
- **Lot M** — actions bound (Deploy/Generate/Fork/Apply) + réemploi `ImportHandler`, recherche multi-entités (Projects/Endpoints), ranking récents en mémoire, raccourcis clavier liste. → **Phase transverse.**
- **Lot L** — entité `CommandHistory` (persistance favoris/fréquence), macro-commandes parsées (`deploy <slug>`, `new OData mock`), fuzzy-scoring avancé. → **Phase polish/north-star.**

##### 8. Risques / écueils + add-ons
- **`$search` provider** : SQLite in-mem peut ne pas honorer `$search` sans `@cds.search` → l'ajouter (lot S) ; fallback `$filter contains(...)` si besoin. Vérifier sur SQLite ET HANA.
- **Raccourci global** : `Ctrl-K` peut entrer en conflit avec des raccourcis navigateur/FE ; préférer l'API UI5 (`Shortcut`/`CommandExecution`) à un `keydown` brut, `preventDefault` ciblé, et ne lier qu'une seule instance (garde mémoïsée comme `dialog` dans `ImportHandler.ts`).
- **Cycle de vie FE** : monter le control au niveau Component (pas par page) pour survivre aux navigations ; attention au `flexEnabled: true` (RTA) — ne pas casser l'adaptation.
- **Contexte des bound actions** : « Deploy » sans contexte sélectionné doit être désactivé/guidé (résoudre d'abord la cible), comme `onApplySpec` qui exige `context`.
- **Add-ons** : aucun add-on Imposter (DX control-plane pure). Côté BTP, rien de spécifique au-delà de l'app FE déjà déployée (`deploy/`) ; en prod, `$search` repose sur HANA — valider la perf du search sur gros catalogues. Aucune dépendance lib externe nouvelle (tout en composants `sap.m`/`sap.ui.core` natifs).

<a id="P27"></a>

#### `P27` — Compagnon CLI npx imposter-lab + intégration BAS/VS Code

> Pousser, déployer et tailer les logs d'un mock depuis le terminal ou BAS, sans ouvrir le navigateur.

**Scores** : impact 3 · différenciation 4 · faisabilité 3.7 · **composite 17.7** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : Actions CDS importSpec/deploy existantes, flux SSE log, OData control-plane, BTP auth XSUAA token

##### 1. Pitch
Un CLI Node (`npx imposter-lab`) et une extension BAS/VS Code minimale qui poussent une spec, déploient un service et tailent les logs d'un mock depuis le terminal — pure consommation de l'OData control-plane `/admin`, zéro nouvelle logique métier. Le dev d'intégration CPI mocke sans jamais ouvrir le navigateur.

##### 2. Modèle de données CDS (à étendre — minimal)
Le cœur du CLI ne consomme QUE des actions/entités existantes (`importSpec`, `deploy`, `Projects/Services/Endpoints/ConfigVersions`). Une seule lacune réelle : **il n'existe AUCUN flux de logs** (le `pitch` du JSON le suppose acquis, c'est faux — `srv/lib/supervisor.ts` est inutilisé et aucun endpoint SSE n'existe). On ajoute donc le minimum côté modèle pour le tailing :

```cds
// db/schema.cds — nouvelle entité (anneau d'événements récents, borné)
entity RequestEvents : cuid {              // peuplé par le proxy /m (server.ts)
  service    : Association to Services;
  ts         : Timestamp;
  method     : String(10);
  path       : String(400);
  statusCode : Integer;
  latencyMs  : Integer;
}
// srv/admin-service.cds — action utilitaire (résolution slug → service pour le CLI)
extend service AdminService with {
  // pratique pour `deploy <slug>` / `logs <slug>` sans connaître l'UUID
  function resolveService(slugOrName : String) returns Services;
}
```
Aucune autre entité : `importSpec(name,content)`, `Services.deploy()`, `Services.generateConfig()` couvrent push/deploy.

##### 3. Backend CAP (handlers + délégation)
- **CLI = pur client OData**, il appelle les actions CDS déjà câblées dans `srv/admin-service.ts` (`onImportSpec`, `onDeploy`, `onGenerateConfig`, `onFork`). Aucun handler métier nouveau pour push/deploy.
- **Flux de logs SSE (à créer)** — la brique manquante. Dans `srv/server.ts` (à côté de `/healthz` et `/m`), monter `GET /admin/logstream?service=<slug>` :
  - `Content-Type: text/event-stream`, `cds.on('bootstrap', ...)`.
  - Source : un `EventEmitter` alimenté par l'instrumentation du proxy `proxyToImposter` (`srv/lib/imposter-proxy.ts`) qui, sur `proxyRes`, mesure latence/statut, `INSERT` dans `RequestEvents` et émet l'événement → `res.write('data: ...\n\n')`.
  - Fichier dédié `srv/lib/log-stream.ts` (registre d'abonnés SSE par slug, ring-buffer en mémoire pour le replay des N dernières lignes au `connect`).
- **Délégué Imposter** : option `logs --engine` pour relayer `/system/status` / `/system/metrics` (format Prometheus) d'Imposter via le proxy, plutôt que réinventer un logger.
- **Auth** : `auth: dummy` en dev, `xsuaa` en `[production]` (cf. `package.json` cds.requires + `xs-security.json`). Le CLI s'authentifie par **token client-credentials XSUAA** (binding de la `srv` app, env `VCAP_SERVICES`) ; le SSE et les actions héritent du `@(requires:'authenticated-user')` déjà posé sur `AdminService`.
- **Aucune clé de config Imposter générée** par P27 : la génération reste `model-to-imposter.ts` / `config-writer.ts` inchangés (déclenchés via `deploy()`).

##### 4. Front Fiori Elements
**Aucune modification du front FE** (le JSON dit « Pas de front à modifier » — exact). Deux artefacts hors-coquille, sans React ni freestyle UI5 :
- **Paquet npm `imposter-lab` (CLI)** : projet Node/TS séparé sous `cli/` (binaire `bin/imposter-lab.ts`), réutilisant les types `@cds-models/AdminService` pour typer les payloads d'action. Commandes : `push <fichier>`, `deploy <slug>`, `logs <slug> [--engine]` (consomme le SSE), `open <project>`, `login`/`status`.
- **Extension BAS/VS Code minimale** (`vscode-ext/`, `package.json` `contributes.commands`) wrappant le CLI : commande *« Imposter Lab: Push current file as mock »*, *« Tail logs »* (OutputChannel branché sur le SSE). C'est de l'outillage IDE standard VS Code, hors doctrine Fiori (qui ne concerne que l'app `/admin`).
- Réutilisation : `ImportHandler.ts` / `CodeEditor` / `ApiExplorer` ne sont **pas** touchés.

##### 5. Parcours utilisateur
1. Le dev fait `npx imposter-lab login` → flux device-code/token XSUAA, jeton mis en cache (`~/.imposter-lab/credentials`).
2. Dans BAS, il édite `petstore.yaml`, lance `imposter-lab push petstore.yaml` → appelle `importSpec` → reçoit `{projectId, serviceId, imported}`.
3. `imposter-lab deploy petstore` → action `deploy()` écrit le config-dir, service passe `live`.
4. Il appelle son mock sous `/m/<slug>` (proxy existant) depuis un iFlow CPI ou `curl`.
5. `imposter-lab logs petstore` ouvre le SSE et tail en temps réel chaque requête (méthode, path, statut, latence) ; `--engine` ajoute les métriques moteur.
6. `imposter-lab open petstore` ouvre l'Object Page FE du service dans le navigateur (deep-link) pour l'édition fine.

##### 6. Critères d'acceptation testables
- `imposter-lab push <spec>` crée Project+Service et renvoie le `serviceId` (parité 1:1 avec l'action `importSpec`).
- `imposter-lab deploy <slug>` passe `Services.status` à `live` et écrit le config-dir (vérifiable via `.imposter-config/<slug>/`).
- `logs <slug>` reçoit un event SSE < 1 s après un appel `/m/<slug>/...`, avec statut + latence corrects.
- Sans `login` valide, toute commande renvoie 401 (auth XSUAA appliquée).
- Exit codes non nuls sur échec (spec invalide → 400 propagé, service introuvable → 404).
- L'extension BAS « Push current file » importe le fichier ouvert et affiche le `serviceId` dans une notification.

##### 7. Découpage en lots
- **Lot 1 (S) — CLI socle** : `cli/` + commandes `push`/`deploy`/`open`/`status` (consommation pure des actions OData existantes). Tests d'intégration via `@cap-js/cds-test`.
- **Lot 2 (M) — Logs SSE** : `srv/lib/log-stream.ts` + entité `RequestEvents` + instrumentation `imposter-proxy.ts` + endpoint `/admin/logstream` + commande `logs`. **C'est le vrai effort** (brique inexistante).
- **Lot 3 (M) — Auth XSUAA + publication** : flux token client-credentials/device-code, cache credentials, publication npm.
- **Lot 4 (S) — Extension BAS/VS Code** : wrapper `contributes.commands`, OutputChannel SSE.
- **Roadmap : phase 3** (conforme au JSON `phase:3` ; le Lot 2 SSE peut être avancé car réutilisable par l'observabilité phase 2).

##### 8. Risques / écueils + add-ons
- **Écueil majeur** : le JSON suppose « flux SSE log existant » — **il n'existe pas**. Sans le Lot 2, `logs` est creux. Le ring-buffer doit être borné (multi-instance CF : un événement n'est vu que par l'instance qui l'a servi → router le SSE via sticky session ou agréger par store partagé).
- **SSE derrière l'AppRouter** : `app/router/xs-app.json` doit laisser passer `text/event-stream` sans bufferisation (désactiver le buffering, allonger les timeouts ; CSRF off sur le GET de stream).
- **Auth CLI** : XSUAA client-credentials nécessite un binding/instance dédié et des **scopes** dans `xs-security.json` (actuellement vides) → définir au moins un rôle `Editor`.
- **Add-ons BTP requis** : instance **XSUAA** (token CLI), App Router config SSE ; **rien de neuf côté Imposter** (option `--engine` réutilise `/system/status` + `/system/metrics` déjà exposés).
- **Doctrine** : tout reste backend CAP + délégation ; le CLI/extension sont hors périmètre Fiori (autorisé : la contrainte UI5/FE ne couvre que l'app `/admin`, ici intacte). CLI-first explicitement encouragé par la doctrine.

<a id="P23"></a>

#### `P23` — Mock anonyme par lien magique avec TTL et auto-expiration

> Générer un mock jetable accessible par lien public sans login, qui s'auto-détruit après un délai choisi.

**Scores** : impact 3 · différenciation 3 · faisabilité 3.3 · **composite 15.3** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : Imposter security (apiKey -> bloc security), proxy /m/**, CAP handlers/scheduling, slug stable

##### 1. Pitch
Un dev colle une spec, clique « Generate magic link », et obtient une URL publique jetable (gate transparente par apiKey aléatoire) valable 1h / 24h / 7j, partageable à un partenaire externe sans aucun compte ; à l'échéance, un job CAP purge le projet et révoque la clé.

##### 2. Modèle CDS (étendre l'existant, zéro nouvelle entité de contrôle)
```cds
extend entity Projects with {
  magicToken : String(64)  @assert.unique;  // token de path public, opaque, aléatoire (URL-safe)
  expiresAt  : Timestamp;                    // null = pas de lien actif
  public     : Boolean default false;        // true tant que le lien est vivant
  ttlPreset  : String(8);                    // '1h' | '24h' | '7d' — pour audit/affichage
}
// Action bound sur AdminService.Projects :
//   action createMagicLink(ttl : String) returns { url : String; expiresAt : Timestamp; };
//   action revokeMagicLink()             returns Projects;  // expiration manuelle anticipée
```
- `magicToken` mappe 1:1 vers le `Services.apiKey` déjà existant (jamais exposé au porteur du lien).
- Réutilise `Projects.slug` (stable) pour la résolution de route ; aucune table nouvelle.

##### 3. Backend CAP
**Handler `createMagicLink(ttl)` (srv/admin-service.ts) :**
1. Valide `ttl ∈ {1h,24h,7d}` → calcule `expiresAt = now + ttl`.
2. Génère `magicToken = crypto.randomUUID().replace(/-/g,'') + randomBytes(8).hex` (haute entropie, URL-safe).
3. Pour chaque `Service` du projet sans `apiKey` : génère une `apiKey` aléatoire → déclenche `generateConfig()`/`deploy()` existants pour que le bloc `security` Imposter (apiKey) soit actif.
4. `UPDATE Projects SET magicToken, expiresAt, public=true, ttlPreset`.
5. Retourne `url = ${PUBLIC_BASE_URL}/m/p/<magicToken>/...` (base lue depuis env CF route).

**Résolution publique (srv/lib/imposter-proxy.ts + server.ts) :** ajouter une route `app.use('/m/p/:token', …)` AVANT le `/m` actuel :
- lookup `Projects` par `magicToken`, vérifie `public===true && expiresAt > now` (sinon `404`/`410 Gone`, jamais `401` pour ne pas révéler l'existence).
- réécrit l'URL vers le `basePath` du/des services du projet, et **injecte `X-Api-Key`** (apiKey du service) via `proxyToImposter({ apiKey })` — réutilise exactement le mécanisme existant (`headers['x-api-key']`). Le porteur n'a jamais la clé.

**Job d'expiration (capacité CAP déléguée) :** `cds scheduled`/cron BTP (ou `@sap/cds` event-queue) toutes les ~5 min : `SELECT Projects WHERE expiresAt <= now AND public=true` → DELETE en cascade (compositions) + `revokeMagicLink` (efface `apiKey`, `magicToken`, `public=false`) + redéploie/retire la config Imposter du service (auto-reload Imposter). Idempotent.

**Capacité Imposter déléguée :** `security` apiKey (bloc `security:` généré par `config-writer.ts`/`model-to-imposter.ts`) — la gate reste 100% data-plane ; CAP ne fait que router + injecter la clé. Aucune logique d'auth custom.

**Fichiers touchés :** `db/schema.cds` (extend) ; `srv/admin-service.cds` (2 actions) ; `srv/admin-service.ts` (handlers) ; `srv/lib/imposter-proxy.ts` + `srv/server.ts` (route `/m/p/:token` + lookup) ; nouveau `srv/lib/magic-expiry.ts` (job de purge). Pas de nouveau fichier de génération de config.

##### 4. Front Fiori Elements
- **Custom action** `@UI.DataFieldForAction` « Generate magic link » sur la **List Report** ET l'**Object Page** Projects → ouvre un dialog.
- **Custom control TS** `imposter.lab.admin.ext.control.MagicLinkDialog` (extension PAR COMPOSANT, TS) : `sap.m.Dialog` avec `sap.m.SegmentedButton` (1h / 24h / 7j), bouton « Create », champ résultat read-only + bouton « Copy » (`navigator.clipboard`). Pattern d'extension identique à `ImportHandler.ts` (controller extension qui invoque l'action bound puis affiche le retour).
- **Annotations Object Page** : `@UI.FieldGroup` « Magic link » affichant `public` (avec `@UI.Criticality` : vert=actif, gris=aucun, rouge=expiré), `expiresAt`, `ttlPreset`, et l'URL en `@UI.DataFieldWithUrl` (read-only). Action « Revoke link » visible (`@UI.Hidden : { $edmJson:{ $Not:{ $Path:'public' }}}`) seulement si un lien est actif.
- **Réutilisation** : aucun besoin de `CodeEditor`/`ApiExplorer`/`ApiSection` ici — c'est un flux de partage, pas d'édition. On réutilise le pattern dialog d'`ImportHandler`. Zéro React, zéro freestyle.

##### 5. Parcours
1. Le dev importe/édite un projet (pipeline existant).
2. List Report → « Generate magic link » → choisit 24h → « Create ».
3. CAP génère token + apiKey, déploie le bloc security, renvoie l'URL → copiée au presse-papier.
4. Le partenaire externe ouvre `…/m/p/<token>/<path>` sans login → le proxy injecte `X-Api-Key` → Imposter répond.
5. Object Page montre le badge « Public · expire le … » ; le dev peut « Revoke » à tout moment.
6. À l'échéance, le job purge le projet ; l'URL renvoie `410 Gone`.

##### 6. Critères d'acceptation testables
- `createMagicLink('24h')` retourne une URL contenant un `magicToken` ≥ 40 chars ; `Projects.public=true`, `expiresAt≈now+24h`.
- `GET /m/p/<token>/<endpoint>` sans `X-Api-Key` côté client → `200` (clé injectée par le proxy).
- `GET /m/<basePath>/<endpoint>` (route directe) sans clé → toujours `401` (la gate apiKey reste intacte).
- Un token inexistant ou expiré → `410/404`, et **jamais** la même réponse qu'un token absent vs expiré ne fuit l'apiKey.
- Après dépassement d'`expiresAt`, le job supprime le projet (cascade vérifiée) et `GET /m/p/<token>/…` → `410`.
- `revokeMagicLink()` rend immédiatement l'URL invalide (`public=false`, `apiKey`/`magicToken` effacés).
- Deux liens créés successivement ont des `magicToken` distincts (unicité `@assert.unique`).
- Aucune réponse n'expose `apiKey` ni `magicToken` dans un body côté porteur du lien.

##### 7. Lots S/M/L + phase (proposition globale : taille M, phase 3)
- **S** — `extend Projects` (champs) + action `createMagicLink` + génération token/apiKey + route `/m/p/:token` avec injection `X-Api-Key` + validation `expiresAt`. (cœur démontrable)
- **M** — Job d'expiration (`magic-expiry.ts` + scheduled handler), `revokeMagicLink`, dialog TS `MagicLinkDialog` + custom action FE + Copy, FieldGroup/Criticality Object Page.
- **L** — durcissement : `410 Gone` propre, rate-limit concurrency Imposter sur les liens publics, audit (compteur d'accès via `RequestEvents` si présent), `PUBLIC_BASE_URL` paramétrable par environnement, purge transactionnelle robuste aux runs concurrents.

##### 8. Risques / écueils + add-ons Imposter requis
- **Exposition publique sans login** : la route `/m/p/:token` est ouverte → la gate `apiKey` Imposter (déléguée) reste obligatoire ; le token de path n'a qu'un rôle de routage, jamais d'autorité de stockage. Mitigation : token haute entropie, `410` indifférencié, **rate-limit concurrency** Imposter activé sur les services publics (add-on de config à émettre dans `model-to-imposter.ts`).
- **Énumération de tokens** : entropie ≥ 160 bits + réponses constantes en temps/forme pour token absent vs expiré.
- **Course à l'expiration** : job idempotent + `expiresAt > now` revérifié à chaque requête proxy (double garde temps-réel + batch), pour ne pas dépendre du seul cron.
- **Fuite d'apiKey** : la clé n'apparaît jamais dans l'URL ni les réponses ; injectée server-side uniquement (`proxyToImposter`).
- **Add-ons Imposter requis** : bloc `security` apiKey (déjà supporté) ; **rate-limit / concurrency** par service (déjà dans les capacités Imposter) à câbler pour les liens publics. **Aucun** flux sortant, aucune dépendance externe — mock pur et autonome.

### 3.3 Exposer les capacités Imposter inexploitées (10)

*Imposter sait déjà faire énormément (steps, interceptors, stores, scripting, templating). Chaque feature = une GUI Fiori Elements posée sur une capacité déjà payée — coût de maintenance quasi nul.*

<a id="P33"></a>

#### `P33` — Rule Builder universel REST/OData/SOAP — matcher visuel (jsonPath/xPath/query/header) avec test live ⭐

> Composer 'quand la requête matche X, réponds Y' sans écrire de JSON, pour REST, OData et SOAP, et voir le matcher tester en direct.

**Scores** : impact 4.3 · différenciation 5 · faisabilité 3 · **composite 21.6** — **L · plusieurs semaines** — **P1 · make it real**  
**Délègue à** : Imposter matching (jsonPath/xPath/query/header/body + opérateurs + allOf/anyOf), Building Blocks/sap.ui.layout, proxy /m/** existant

##### 1. Pitch
Composer visuellement "quand la requête matche X, réponds Y" — sans écrire de JSON — pour REST, OData et SOAP, avec un mode "tester" qui envoie un échantillon au mock live et surligne la réponse réellement matchée. On rend exploitable le matching multi-cibles d'Imposter (jsonPath/xPath+namespaces, opérateurs, allOf/anyOf) aujourd'hui réservé au YAML brut.

##### 2. Modèle CDS (réutilise l'existant, zéro entité de contrôle nouvelle)
`Responses.matchRule : LargeString` (JSON) **existe déjà** (schema.cds L49) — on le conserve comme source de vérité. Le builder lit/écrit ce JSON. Forme canonique éditée (interne, non persistée en CDS) :
```
matchRule (JSON) := {
  combine: 'allOf' | 'anyOf',
  conditions: [{
    target: 'pathParam'|'queryParam'|'requestHeader'|'formParam'|'requestBody',
    name: String,                 // nom du param/header, ou expression jsonPath/xPath pour requestBody
    operator: 'EqualTo'|'NotEqualTo'|'Exists'|'NotExists'|'Contains'|'NotContains'|'Matches'|'NotMatches',
    value: String,
    expr: 'jsonPath'|'xPath'      // dérivé du protocole; xPath -> xmlNamespaces
  }],
  xmlNamespaces?: { <prefix>: <uri> }   // SOAP uniquement
}
```
AdminService.cds — ajouter **deux actions bound** sur `Services` (ou non-bound, voir §3) :
```
action testMatch(matchRule : LargeString, sampleRequest : LargeString) returns {
  matched : Boolean; statusCode : Integer; responseId : UUID; body : LargeString; explain : String;
};
// optionnel: validation pure sans I/O
function validateMatchRule(matchRule : LargeString) returns { valid : Boolean; errors : array of String; };
```
Aucune migration de schéma : `matchRule` est déjà `LargeString`.

##### 3. Backend CAP
**Capacité DÉLÉGUÉE (Imposter)** : tout le matching à l'exécution (jsonPath/xPath + xmlNamespaces, opérateurs, allOf/anyOf). CAP ne fait que **traduire** le JSON canonique vers le bloc `matching` d'Imposter et **router** le test via le proxy déjà prouvé.

- **`srv/lib/model-to-imposter.ts` (étendre)** : `buildConfigFromModel` ignore aujourd'hui `matchRule` et n'émet que la 1re réponse. L'étendre pour :
  1. itérer **toutes** les `responses` d'un endpoint (pas seulement `responses[0]`) ;
  2. émettre par réponse un bloc `matchRule` Imposter dérivé du JSON canonique. Mapping cible→clé Imposter : `queryParam`→`queryParams`, `requestHeader`→`requestHeaders`, `pathParam`→`pathParams`, `formParam`→`formParams`, `requestBody`→`requestBody` avec `jsonPath` (REST/OData) ou `xPath` + `xmlNamespaces` (SOAP). Forme étendue `{ value, operator }` ; combiner via `allOf`/`anyOf`. (Respecter le contournement connu côté `security` : forme simple si l'extended NPE — voir types.ts L60-61 — mais `matching` accepte l'extended.)
- **`srv/lib/match-rule.ts` (nouveau, ~80 l.)** : `toImposterMatching(canonical)` + `validateMatchRule(canonical)` (forme, opérateurs autorisés, namespaces requis si xPath). Pur, testable unitairement, zéro I/O.
- **Handler `srv/admin-service.ts` action `testMatch`** : construit un **resource temporaire** Imposter à partir de `matchRule` (sans deploy), OU — plus simple et déterministe — déploie déjà la config courante puis rejoue `sampleRequest` via `proxyToImposter` (srv/lib/imposter-proxy.ts) vers `/m/<basePath>` en injectant `apiKey`. Compare le `responseId` renvoyé via un en-tête de corrélation et renvoie `{matched, statusCode, body, explain}`. `explain` = liste lisible des conditions satisfaites/échouées (calcul local côté CAP à partir du sampleRequest + canonical).
- **Clés config Imposter** : `resources[].response` (multi-réponses) ; `resources[].matchRule|matchRules` avec `queryParams`/`requestHeaders`/`pathParams`/`formParams`/`requestBody{jsonPath|xPath,xmlNamespaces}` ; opérateurs `EqualTo/NotEqualTo/Exists/NotExists/Contains/NotContains/Matches/NotMatches` ; `allOf`/`anyOf`.

##### 4. Front Fiori Elements (FE + extensions composant TS, zéro React/freestyle)
- **Custom control TS `imposter.lab.admin.ext.control.RuleBuilder`** (nouveau ; mêmes conventions que `CodeEditor.ts` : `extends sap.ui.core.Control`, `@namespace`, renderer apiVersion 2, propriétés/évènements typés). Compose **uniquement des contrôles UI5 natifs** : `sap.ui.layout.form.Form`/`SimpleForm` + lignes `sap.m.Select` (target, operator), `sap.m.Input` (name, value), `sap.m.SegmentedButton` (allOf/anyOf), `sap.m.Button` add/remove ligne. Propriété `value:string` (le JSON `matchRule`), évènement `change`. **Adaptatif au protocole** : propriété `protocol` (`rest|odata|soap`) — REST/OData affiche cibles jsonPath + queryParams ; SOAP bascule en xPath + sous-formulaire `xmlNamespaces` (table prefix→uri). Dégradation gracieuse (comme Monaco) : si parse JSON KO, fallback `CodeEditor` en lecture/écriture du JSON brut.
- **Custom section `RuleSection`** sous l'Object Page **Responses** (manifest, même pattern que `ApiSection` : `template: imposter.lab.admin.ext.fragment.RuleSection`, placement After/anchor approprié). Layout `sap.m.VBox` : `RuleBuilder` (haut) + zone "Tester" (bas) = `CodeEditor` (réutilisé, langage `json`/`xml` selon protocole) pour le `sampleRequest` + `sap.m.Button` "Test live" + `sap.m.MessageStrip` résultat.
- **Fragment handler TS `ext/fragment/RuleSection.ts`** (pattern `ApiSection.ts`) : `onTestMatch` lit `RuleBuilder.getValue()` + sample, exécute `bindContext("AdminService.testMatch(...)")` (comme `onApplySpec`), surligne matched (vert/rouge) + affiche `body`/`explain`. `onRuleChange` réécrit `Responses.matchRule` dans le contexte OData V4.
- Réutilisation explicite : **CodeEditor** (sample + fallback JSON), pattern **ApiSection/ImportHandler** (bindContext action, MessageToast), proxy **/m/** (testMatch). Pas de nouveau `ApiExplorer`.

##### 5. Parcours
1. Sur un `Service`, ouvrir une `Response` d'un `Endpoint`. 2. La section "Rule" affiche le `RuleBuilder` adapté au `protocol`. 3. L'utilisateur ajoute des lignes condition (cible/opérateur/valeur), combine en allOf/anyOf ; SOAP → déclare les namespaces. 4. Le JSON `matchRule` se met à jour en direct (édité ou via fallback CodeEditor). 5. Saisir un `sampleRequest` (JSON/XML), cliquer "Test live". 6. CAP déploie/route via `/m/**`, renvoie matched + body + explain ; la section surligne la réponse matchée. 7. Sauvegarder → `generateConfig`/`deploy` régénèrent la config (multi-réponses + matching).

##### 6. Critères d'acceptation testables
- Un `matchRule` à 2 conditions `allOf` (queryParam EqualTo + requestHeader Exists) produit un bloc Imposter `matching` valide via `model-to-imposter` (test unitaire sur la sortie YAML/objet).
- REST : `requestBody` jsonPath `$.order.status EqualTo 'accepted'` matche une requête conforme et **pas** une non-conforme (testMatch → matched true/false).
- SOAP : xPath `//tns:OrderId` + `xmlNamespaces{tns:...}` matche une enveloppe SOAP ; namespace manquant → `validateMatchRule` renvoie une erreur.
- Multi-réponses : 2 `Responses` sur un même endpoint avec règles disjointes → chaque sampleRequest matche la bonne (responseId correct).
- `testMatch` répond < 1 s et surligne visuellement la réponse matchée.
- Round-trip : ouvrir un `matchRule` JSON existant dans le builder, le ré-éditer, resauver → JSON sémantiquement équivalent.
- Dégradation : JSON invalide → bascule CodeEditor sans crash de la section.

##### 7. Lots S/M/L + phase (Phase 1)
- **S** — `srv/lib/match-rule.ts` (canonical↔Imposter + `validateMatchRule`) + extension `model-to-imposter` (multi-réponses + bloc matching) + tests unitaires.
- **M** — Action `testMatch` (handler CAP + proxy `/m/**` + corrélation responseId + `explain`) ; `validateMatchRule` exposé.
- **L** — Custom control `RuleBuilder.ts` (adaptatif protocole + fallback CodeEditor), custom section `RuleSection` + `RuleSection.ts`, wiring manifest, surlignage du résultat de test.

##### 8. Risques/écueils + add-ons Imposter requis
- **Forme étendue `{value,operator}`** : OK pour `matching`, mais NE PAS réutiliser pour `security` (NPE connu 4.9.2 — types.ts). Garder les deux chemins séparés.
- **Corrélation responseId** dans `testMatch` : Imposter n'expose pas nativement "quelle réponse a matché" via le proxy. Add-on requis : **interceptor Imposter** (phase RESPONSE_SENT) injectant un en-tête `X-Imp-Matched` (operationId/index), lu par le handler. À défaut, dériver le match côté CAP en rejouant la logique canonical sur le sample (déterministe, sans I/O) et n'utiliser `/m/**` que pour le body/statut.
- **xPath + namespaces SOAP** : ergonomie non triviale (déclaration des préfixes obligatoire) — UI dédiée + validation bloquante si xPath sans namespace.
- **Cohérence multi-réponses** : ordre d'évaluation des `resources` côté Imposter → documenter "première règle satisfaite gagne" et le refléter dans `explain`.
- **Add-ons Imposter à activer** : matching `requestBody` jsonPath/xPath, `xmlNamespaces`, opérateurs étendus, `allOf`/`anyOf`, (option) interceptor RESPONSE_SENT pour la corrélation. Tout self-contained, aucune dépendance externe.

Fichiers de référence (chemins absolus) :
- `/home/user/projects/imposter-lab/poc/db/schema.cds` (Responses.matchRule L49)
- `/home/user/projects/imposter-lab/poc/srv/lib/model-to-imposter.ts` (à étendre : multi-réponses + bloc matching)
- `/home/user/projects/imposter-lab/poc/srv/lib/imposter-proxy.ts` (proxyToImposter réutilisé par testMatch)
- `/home/user/projects/imposter-lab/poc/srv/admin-service.cds` (ajouter testMatch/validateMatchRule)
- `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/control/CodeEditor.ts` (modèle du nouveau RuleBuilder.ts + réutilisé pour le sample)
- `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/fragment/ApiSection.ts` (modèle du nouveau RuleSection.ts)
- `/home/user/projects/imposter-lab/poc/app/admin/webapp/manifest.json` (wiring custom section, pattern L166-173)
- Nouveaux : `/home/user/projects/imposter-lab/poc/srv/lib/match-rule.ts`, `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/control/RuleBuilder.ts`, `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/fragment/RuleSection.ts`

<a id="P34"></a>

#### `P34` — SOAP Fault Forge — génération auto de faults SOAP + try-it SOAP depuis le WSDL ⭐

> Sur un service SOAP, générer en un clic les faults standard et envoyer une enveloppe d'essai depuis la GUI.

**Scores** : impact 4 · différenciation 5 · faisabilité 3.3 · **composite 21.3** — **L · plusieurs semaines** — **P1 · make it real**  
**Délègue à** : Imposter plugin soap (WSDL/XSD + withSoapFault) + /_wsdl UI v5

##### 1. Pitch
Sur un `Service` `protocol=soap`, générer en un clic les faults SOAP standard à partir des opérations du WSDL, et envoyer une enveloppe SOAP d'essai depuis la GUI (Monaco pré-rempli + bouton Send via le proxy `/m/**`). On expose enfin la capacité SOAP brute d'Imposter (WSDL 1.x/2.0 + XSD → XML + `withSoapFault`) — le cœur du moat, inexistant chez Microcks/Prism.

##### 2. Modèle de données CDS (`db/schema.cds`)
Réutilise intégralement `Services(protocol=soap, source=wsdl, spec/edmx→nouveau champ wsdl)` → `Endpoints(operationId)` → `Responses`. On ÉTEND, sans nouvelle racine.

```cds
// Services : on stocke le WSDL comme source de vérité SOAP (parité avec spec/edmx)
extend entity Services with {
  wsdl       : LargeString;            // le WSDL uploadé (source SOAP)
  soapVersion: String(8) default '1.1'; // 1.1 | 1.2 (négociation envelope/fault)
}

// Responses : marquer une réponse comme fault SOAP + sa nature
extend entity Responses with {
  isSoapFault : Boolean default false;
  faultCode   : String(60);   // p.ex. soap:Client / soap:Server (1.1) | Sender/Receiver (1.2)
  faultString : String(400);  // message lisible
}

// Endpoints : conserver l'enveloppe d'exemple générée depuis le XSD (try-it pré-rempli)
extend entity Endpoints with {
  sampleEnvelope : LargeString; // enveloppe SOAP-request type, dérivée du WSDL/XSD
}
```

`AdminService.Services` (`srv/admin-service.cds`) gagne deux actions bound (à côté de `generateConfig/deploy/applySpec`) :
```cds
action generateSoapFaults() returns Services;            // crée les Responses fault depuis le WSDL
action sampleEnvelope(operationId : String) returns String; // renvoie l'enveloppe d'essai d'une opération
```
Et un import dédié au niveau service (parité avec `importEdmx/importOpenApi`) :
```cds
action importWsdl(name : String, wsdl : LargeString) returns ImportResult;
```

##### 3. Backend CAP
Capacité **DÉLÉGUÉE** : plugin `soap` d'Imposter (WSDL→XML auto, `respond().withSoapFault`, endpoints `/_wsdl`). Le backend ne génère PAS de XML : il configure Imposter et lit le WSDL pour peupler le modèle.

- **Nouveau `srv/lib/wsdl-to-imposter.ts`** : `parseWsdl(wsdl) → { operations[], faults[], targetNamespace, xsdTypes }` (parser XML léger, p.ex. `fast-xml-parser`). Émet la config Imposter SOAP : `{ plugin: 'soap', wsdlFile, resources[] }`. C'est le pendant SOAP de `openapi-to-imposter.ts` / `model-to-imposter.ts`.
- **`srv/lib/types.ts`** : élargir `ImposterConfig.plugin` (`'rest' | 'soap'`) + ajouter `wsdlFile`, `ImposterResponse.soapFault` (`{ faultCode, faultString }`). Aujourd'hui `types.ts:67` ne connaît que `plugin: 'rest'` — c'est le verrou à lever.
- **`srv/lib/config-writer.ts`** : écrire le `.wsdl` dans le config-dir du service (à côté des `responses/`) et référencer `wsdlFile` dans le YAML, comme le fait déjà `deploy/imposter/config/petsoap-config.yaml` + `petservice.wsdl`.
- **`srv/admin-service.ts`** : handlers `on('generateSoapFaults')` (lit `Services.wsdl`, pour chaque operation → `INSERT` une `Response` `isSoapFault=true`, `contentType='application/xml'`, `body` = squelette `<soap:Fault>` templatable, `statusCode=500`), `on('sampleEnvelope')` (renvoie `Endpoints.sampleEnvelope` ou la dérive à la volée), `on('importWsdl')` (parité `importEdmx`: crée Project+Service `protocol=soap, source=wsdl`, peuple `Endpoints` depuis les operations, persiste `sampleEnvelope`). `generateConfig`/`deploy` aiguillent vers `wsdl-to-imposter.ts` quand `protocol=soap`.
- **Try-it** : aucun nouvel endpoint backend — réutilise le **proxy `/m/**`** existant (`srv/lib/imposter-proxy.ts`) qui streame déjà les bodies SOAP POST intacts (commentaire ligne 27-28 « REST POST et SOAP POST forwardés intacts »).

Clés de config Imposter générées : `plugin: soap`, `wsdlFile`, `resources[].operation`, `resources[].response.soapFault: { faultCode, faultString }` (→ `withSoapFault`), `basePath`.

##### 4. Front Fiori Elements
Tout en extensions composant TypeScript, zéro React/freestyle.

- **Custom section** `SoapSection` (nouveau fragment `app/admin/webapp/ext/fragment/SoapSection.fragment.xml` + handler `SoapSection.ts`), calquée 1:1 sur `ApiSection`. Wiring `manifest.json` sous `ServicesObjectPage > content > body > sections`, `placement: After / anchor: Endpoints`, **avec `requestGroupId`/visibilité conditionnelle `protocol === 'soap'`** (l'`ApiSection` actuelle n'a pas de condition de protocole — on ajoute la même condition inverse pour ne pas afficher les deux).
- **Layout** : un `sap.ui.layout.Splitter` `[ SoapTryIt | ApiExplorer ]` :
  - **`ApiExplorer` RÉUTILISÉ** (`ext/control/ApiExplorer.ts`) mais pointé sur l'UI `_wsdl` v5 d'Imposter via `src` iframe (`/m/{slug}/_wsdl`) au lieu de Swagger UI — ajout d'une property `mode: 'openapi' | 'wsdl'` qui, en mode `wsdl`, charge l'iframe sur l'URL `_wsdl` au lieu d'injecter `swagger-ui-dist`.
  - **Nouveau custom control `SoapTryIt`** (`ext/control/SoapTryIt.ts`) : compose un `CodeEditor` (RÉUTILISÉ, `ext/control/CodeEditor.ts`, `language="xml"`) pré-rempli avec `sampleEnvelope` (récupérée via l'action `sampleEnvelope`), un `sap.m.Select` des operations, et un `Button` « Send » → `fetch` POST `/m/{slug}{basePath}` avec `Content-Type: text/xml`/`SOAPAction`, affiche la réponse/fault dans un second `CodeEditor` read-only.
- **Custom action** `generateSoapFaults` via `@UI.DataFieldForAction` sur l'Object Page header de `Services` (bouton « Generate SOAP faults ») — pattern identique au bouton `applySpec` de `ApiSection.fragment.xml`.
- **Import** : réutiliser `ext/ImportHandler.ts` + `ImportDialog.fragment.xml` (FileUploader) en branchant l'action `importWsdl` (le sniff `importSpec` peut aussi détecter `<wsdl:definitions>`/`<definitions>`).

##### 5. Parcours utilisateur
1. L'utilisateur importe un WSDL (drop via le List Report `ImportHandler`, ou `importWsdl`) → un `Project` + `Service` `protocol=soap` est créé, les `Endpoints` (operations) peuplés.
2. Il ouvre l'Object Page du `Service` → la **section SOAP** s'affiche (car `protocol=soap`).
3. Volet droit : la **référence `_wsdl`** d'Imposter (operations, types XSD) dans l'iframe isolée.
4. Il clique **« Generate SOAP faults »** → des `Responses` fault (`isSoapFault`, `faultCode`, `faultString`) sont créées par operation, puis `deploy`.
5. Volet gauche **try-it** : il choisit une operation → l'enveloppe SOAP type se charge dans Monaco ; il l'édite, clique **« Send »**.
6. La requête transite par `/m/{slug}` → Imposter répond avec le XML auto-généré (ou le fault si le matching le déclenche) ; la réponse s'affiche dans le volet résultat.

##### 6. Critères d'acceptation testables
- `importWsdl` sur un WSDL 1.1 et 1.2 crée 1 `Service` `protocol=soap` + N `Endpoints` = nombre d'operations (test type `test/AdminService.test.ts`).
- `wsdl-to-imposter.ts` émet un YAML avec `plugin: 'soap'` + `wsdlFile` référencé, et `config-writer` écrit le `.wsdl` dans le config-dir (test type `test/config-writer.test.ts`).
- `generateSoapFaults()` insère ≥1 `Response` `isSoapFault=true` par operation avec `faultCode` non vide.
- Un POST SOAP via `/m/{slug}` retourne une enveloppe XML valide (`200`) pour le happy path et un `<soap:Fault>` (`500`) quand le fault est déclenché (test type `test/imposter-proxy.test.ts`, body SOAP intact).
- `sampleEnvelope(operationId)` retourne une enveloppe bien formée incluant le `targetNamespace` du WSDL.
- Front : section SOAP visible **uniquement** si `protocol=soap` ; bouton Send poste réellement et affiche réponse/fault (parité comportementale avec `ApiSection`).

##### 7. Découpage en lots
- **Lot 1 (S) — Modèle + import** : extensions `schema.cds`, action `importWsdl`, parser `wsdl-to-imposter.ts` (operations + namespace). Phase **1**.
- **Lot 2 (M) — Génération config + faults backend** : `types.ts` (`plugin:'soap'`), `config-writer` (.wsdl), `generateSoapFaults`/`generateConfig`/`deploy` SOAP, `sampleEnvelope`. Phase **1**.
- **Lot 3 (M) — Front** : `SoapSection` fragment+handler, `SoapTryIt` control, `ApiExplorer` mode `wsdl`, custom action, wiring `manifest.json` + condition `protocol`. Phase **1**.

Taille globale **L**, **roadmap phase 1** (cœur du moat, conforme au `"phase":"1"` de P34).

##### 8. Risques / écueils + add-ons
- **Parsing WSDL/XSD** : WSDL 1.1 vs 2.0, imports XSD externes, namespaces multiples → s'appuyer sur Imposter (`wsdlFile` fait le gros) et garder `wsdl-to-imposter.ts` minimal (operations + sample), ne PAS réimplémenter un générateur XML.
- **SOAP 1.1 vs 1.2** : structure d'enveloppe et de fault différentes (`faultcode/faultstring` vs `Code/Reason`) → champ `soapVersion`, déléguer le rendu à `withSoapFault`.
- **Try-it depuis le navigateur** : en-têtes `SOAPAction`/`Content-Type: text/xml`, CORS sur `/m/**` → activer CORS côté Imposter (capacité native) ou router le POST par le control-plane même origine.
- **Co-existence des sections** : `ApiSection` (REST/Swagger) et `SoapSection` ne doivent pas s'afficher ensemble → ajouter la condition de protocole sur les DEUX sections du `manifest.json`.
- **Add-ons** : plugin `soap` d'Imposter activé dans l'image data-plane (déjà éprouvé via `deploy/imposter/config/petsoap-config.yaml`/`petservice.wsdl`) ; aucune brique BTP nouvelle requise (proxy `/m/**` et déploiement CF existants suffisent).

<a id="P28"></a>

#### `P28` — Pipeline Studio — éditeur visuel de steps & interceptors (chaînage script/remote + capture)

> Construire des mocks multi-étapes (script -> remote -> capture -> respond) comme un workflow visuel, sans toucher au YAML.

**Scores** : impact 4 · différenciation 5 · faisabilité 2 · **composite 20** — **XL · chantier majeur** — **P3 · team & scale**  
**Délègue à** : Imposter steps (script/remote) + interceptors + capture/stores + passthrough, sap.suite.ui.commons ProcessFlow, CodeEditor Monaco existant

##### 1. Pitch
Construire des mocks multi-étapes (script → remote → capture → respond) comme un workflow visuel piloté à la souris, sans jamais éditer de YAML. Chaque nœud d'orchestration Imposter (step, interceptor, capture) devient une carte connectée, éditable au clic, et CAP compile l'ensemble vers la config Imposter native.

##### 2. Modèle CDS (db/schema.cds — extensions, on réutilise Projects/Services/Endpoints/Responses/ConfigVersions)
```cds
extend Services with {
  pipelineEnabled : Boolean default false;        // active le mode pipeline pour le service
}
// Chaîne ordonnée attachée à un Endpoint (granularité opération) ou au Service (global)
entity Steps : cuid {
  endpoint       : Association to Endpoints;       // null = step de service
  service        : Association to Services;
  seq            : Integer;                         // ordre d'exécution
  kind           : String enum { script; remote; }; // script GraalVM | appel HTTP sortant
  inline         : LargeString;                     // corps JS (kind=script)
  file           : String;                          // chemin script (alternative à inline)
  url            : String;                          // cible HTTP (kind=remote) — URL fournie par l'utilisateur (consommateur sous test) OU autre service mock local /m/**
  method         : String enum { GET; POST; PUT; PATCH; DELETE; } default 'POST';
  headers        : LargeString;                     // JSON map (templatable ${...})
  body           : LargeString;                     // payload templaté ${capture.*}/${stores.*}
  continueToNext : Boolean default true;            // poursuivre la chaîne après ce step
  captures       : Composition of many Captures on captures.step = $self;
}
entity Interceptors : cuid {
  service        : Association to Services;
  endpoint       : Association to Endpoints;
  phase          : String enum { REQUEST_RECEIVED; RESPONSE_SENT; } default 'REQUEST_RECEIVED';
  condition      : LargeString;                     // matchRule JSON (réutilise format Responses.matchRule)
  continueFlag   : Boolean default true;            // continue | court-circuit
  seq            : Integer;
  steps          : Composition of many Steps on steps.endpoint = $self.endpoint; // steps associés
}
entity Captures : cuid {
  step           : Association to Steps;
  interceptor    : Association to Interceptors;
  target         : String enum { pathParam; queryParam; header; body; const; }; 
  expression     : String;                          // jsonPath (REST/OData) | xPath (SOAP) | nom param | littéral
  storeName      : String;                          // store nommé Imposter destinataire
  key            : String;                          // clé dans le store
  phase          : String enum { REQUEST_RECEIVED; RESPONSE_SENT; } default 'REQUEST_RECEIVED';
}
```
**AdminService.cds** : exposer `Steps`, `Interceptors`, `Captures` (compositions navigables) ; actions bound :
```cds
action validatePipeline()  returns { ok: Boolean; errors: array of String; };  // sur Services
action applyPipeline()     returns { revision: Integer; };  // regénère config + snapshot ConfigVersions
action runPipelinePreview(sampleRequest: LargeString) returns LargeString; // dry-run via /m/**
```

##### 3. Backend CAP (handlers/actions, délégation Imposter, fichiers srv/lib/*)
- **Capacité DÉLÉGUÉE (100 % data-plane Imposter)** : `steps` (`script` GraalVM ES2022 / `remote` HTTP sortant), `interceptors` (continue/court-circuit), `capture` → `stores` nommés (in-mem/redis), templating `${...}` (`${stores.*}`, `${remote.response.body...}`, `${request.*}`), et le cas échéant `passthrough`/`upstreams` quand l'`url` d'un step `remote` vise une autre URL configurée par l'utilisateur.
- **srv/lib/pipeline-to-imposter.ts** (NOUVEAU) : sérialise Steps/Interceptors/Captures → blocs Imposter `steps:` (`type: script|remote`, `code`/`file`, `url`,`method`,`headers`,`content`, `continue`), `interceptors:` (`phaseTrigger`, `condition`→ matching, `continue`), `capture:` (`expression`/`jsonPath`/`xPath`, `store`, `key`, `phase`). Tri par `seq`.
- **srv/lib/model-to-imposter.ts** (ÉTENDRE) : invoquer `pipeline-to-imposter` quand `Services.pipelineEnabled`, injecter les blocs dans la config par resource/opération ; réutiliser le format `matchRule` existant pour `condition`.
- **srv/lib/config-writer.ts** : inchangé — reçoit la config enrichie.
- **Handlers** : `validatePipeline` = dry-run de sérialisation + checks (seq unique, `url` non vide si `remote`, `inline`/`file` exclusifs, store référencé existant, jsonPath/xPath bien formé) sans rien déployer ; `applyPipeline` = `pipeline-to-imposter` → `generateConfig`/`deploy` existants → snapshot `ConfigVersions(revision, configYaml, note)` ; `runPipelinePreview` = POST l'échantillon via le proxy `/m/**` existant et renvoie la timeline d'exécution (steps déclenchés, valeurs capturées).
- **Garde-fou périmètre** : `url` est traité comme une cible générique fournie par l'utilisateur (le consommateur sous test) ou un autre service mock local `/m/<slug>`. Aucun appel à un système externe. Validation SSRF : allowlist d'hôtes configurable, refus des IP internes non listées.

##### 4. Front Fiori Elements (annotations + extensions, composants TS)
- **Custom control `PipelineCanvas`** — `imposter.lab.admin.ext.control.PipelineCanvas.ts`, extends `sap.ui.core.Control`, **wrappe `sap.suite.ui.commons.ProcessFlow`** (autorisé ; PAS de reactflow/React). Rend Steps + Interceptors en cartes connectées (`ProcessFlowNode`/`ProcessFlowConnection`), affiche les variables capturées propagées (`${stores.*}`, `${remote.response...}`) sur les connexions. Clic sur un nœud → ouvre l'éditeur du step.
- **Custom section** `Pipeline` (Facet → fragment, `manifest` `controlConfiguration` de l'Object Page `Services`/`Endpoints`, `visible` si `pipelineEnabled`) hébergeant `PipelineCanvas` + tables `@UI.LineItem` annotation-driven pour Steps/Interceptors/Captures (édition tabulaire alternative).
- **RÉUTILISATION** : éditeur de nœud = `CodeEditor` existant (`ext/control/CodeEditor.ts`, Monaco) pour `Steps.inline` (JS GraalVM) et `Steps.body` (templating) ; `RuleBuilder` (P33, si présent) pour `Interceptors.condition` (matchRule) ; sinon Monaco JSON. `ApiSection`/`ApiExplorer` non concernés.
- **Annotations** : `@UI.LineItem`/`@UI.FieldGroup` sur Steps (seq, kind, url, method, continueToNext), Captures (target, expression, storeName, key, phase) ; `@Common.ValueList` pour `kind`/`method`/`target`/`phase` (valeurs enum) et liste des stores nommés connus ; `@UI.DataFieldForAction` pour `validatePipeline`/`applyPipeline`/`runPipelinePreview` dans la toolbar de la section.

##### 5. Parcours
1. Ouvrir l'Object Page d'un Service → activer `pipelineEnabled` → la custom section **Pipeline** apparaît.
2. Ajouter un Step `remote` : saisir `url` (endpoint du consommateur sous test ou `/m/<autre-slug>`), méthode, headers/body templatés.
3. Ajouter un Step `script` : éditer le JS dans le CodeEditor (Monaco) — ex. `respond().withData(...)` selon une valeur capturée.
4. Déclarer une Capture sur un step (jsonPath/xPath → store `X`, key `orderId`, phase) ; le canvas montre `${stores.X.orderId}` propagé en aval.
5. Ajouter un Interceptor `REQUEST_RECEIVED` avec `condition` (RuleBuilder) + court-circuit ou continue.
6. `validatePipeline` → erreurs corrigées en place ; `runPipelinePreview` avec un échantillon → timeline des steps + variables.
7. `applyPipeline` → config regénérée, déployée, snapshot `ConfigVersions`.

##### 6. Critères d'acceptation testables
- Une chaîne `script → remote → capture → respond` définie en GUI produit un YAML Imposter valide (`steps`/`interceptors`/`capture`) chargé sans erreur par le data-plane (`/system/status` OK).
- Un Step `remote` POST effectivement vers l'`url` configurée et la réponse capturée (jsonPath) est réinjectée via `${stores.*}` dans le step suivant (vérifié par `runPipelinePreview`).
- Un Interceptor `condition` qui matche court-circuite la chaîne (`continueFlag=false`) → réponse attendue ; sinon poursuite.
- Capture SOAP via xPath + namespaces fonctionne (échantillon SOAP) au même titre que jsonPath REST/OData.
- `validatePipeline` rejette : seq dupliqué, `remote` sans url, `inline`+`file` simultanés, store inexistant, hôte hors allowlist.
- `applyPipeline` incrémente `revision` et persiste le YAML dans `ConfigVersions` ; rollback possible vers une révision antérieure.
- `PipelineCanvas` affiche N steps + interceptors, le clic ouvre le bon éditeur, aucune dépendance React/freestyle (audit du bundle).
- SSRF : une `url` pointant une IP interne non listée est refusée à la validation ET au runtime.

##### 7. Lots S/M/L + phase (proposition globale : XL, phase 3)
- **S** — Modèle CDS (Steps/Interceptors/Captures) + tables `@UI.LineItem` annotation-driven + `pipeline-to-imposter.ts` (steps script/remote) + `applyPipeline`/snapshot ConfigVersions. Édition purement tabulaire, sans canvas.
- **M** — Captures + interceptors (continue/court-circuit) + `validatePipeline` + `runPipelinePreview` via `/m/**` + intégration CodeEditor (inline/body) et RuleBuilder (condition). Allowlist SSRF.
- **L** — Custom control `PipelineCanvas` (ProcessFlow) : cartes connectées, propagation visuelle des variables capturées, édition au clic, mini-map. Phase 3.

##### 8. Risques / écueils + add-ons Imposter requis
- **Périmètre** : le step `remote` cible exclusivement une URL utilisateur (consommateur sous test) ou un autre mock local. Allowlist d'hôtes + refus IP internes (anti-SSRF) côté handler ET config.
- **Ordre/état** : seq déterministe ; isolation des stores entre clés d'API / runs concurrents (politique de reset) pour éviter les fuites d'état d'un preview à l'autre.
- **Boucles** : un step `remote` vers `/m/<self>` peut boucler — détecter et plafonner la profondeur de chaîne.
- **Templating** : valider les expressions `${...}` (stores/remote/request) à `validatePipeline` pour éviter les `undefined` silencieux au runtime.
- **GraalVM** : sandbox du script `inline` (ES2022) — borner timeout/CPU, pas d'accès FS arbitraire.
- **Add-ons Imposter requis** : `steps` (script GraalVM + remote HTTP), `interceptors` (phaseTrigger REQUEST_RECEIVED/RESPONSE_SENT), `capture` (jsonPath/xPath + store/key/phase), `stores` nommés (in-mem, redis optionnel), templating `${...}` ; auto-reload pour appliquer la config sans redéploiement.

<a id="P29"></a>

#### `P29` — Stateful Mocks Lab — explorateur de stores + recettes stateful (panier, séquence, compteurs)

> Voir et piloter l'état vivant d'un mock (panier, statut de commande, compteur) en temps réel, et le rejouer.

**Scores** : impact 4 · différenciation 4.3 · faisabilité 3 · **composite 19.6** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Imposter stores (in-mem/redis) + /system/store API + store GraphQL + capture

##### 1. Pitch
Voir et piloter en direct l'état vivant d'un mock (panier, statut de commande, compteur) via une page Fiori, et injecter des recettes stateful prêtes à l'emploi (séquence S/4 Created→Accepted→Shipped, compteur, panier). On délègue 100 % du stockage et de la mutation d'état au moteur Imposter (stores in-mem/redis + capture) ; CAP ne fait que proxifier `/system/store`.

##### 2. Modèle de données CDS (`db/schema.cds`)
On AJOUTE deux entités et on ÉTEND `Services`. Aucune table SQL pour les valeurs : `StoreEntries` est **non-persistée** (résolue à la volée depuis Imposter).

```cds
// AJOUT — rattachée à un Service, décrit un store nommé Imposter
entity Stores : cuid, managed {
  service   : Association to Services @mandatory;
  name      : String(120) @mandatory;          // nom du store Imposter
  scope     : StoreScope default #request;      // request | session | global
  backend   : StoreBackend default #inmemory;   // inmemory | redis
  preset    : StorePreset;                       // null | counter | statusSeq | cart
  preloadJson : LargeString;                     // seed initial (-> bloc preload Imposter)
}
type StoreScope   : String enum { request; session; global }
type StoreBackend : String enum { inmemory; redis }
type StorePreset  : String enum { counter; statusSeq; cart }

// AJOUT — entité VIRTUELLE (annotation @cds.persistence.skip), peuplée par handler READ
@cds.persistence.skip
entity StoreEntries : cuid {
  store : Association to Stores;
  key   : String(400);
  value : LargeString;        // valeur JSON brute renvoyée par /system/store
}

// EXTENSION de Services (actions, dans admin-service.cds)
extend Services with actions {
  action seedStore(storeName : String, entries : LargeString) returns Services;  // POST /system/store
  action resetStore(storeName : String) returns Services;                        // DELETE /system/store
  action graphqlStore(query : String)  returns LargeString;                      // POST /system/store/graphql
}
```

##### 3. Backend CAP
Nouveau fichier **`srv/lib/store-client.ts`** + handlers dans **`srv/admin-service.ts`** ; génération de config dans **`srv/lib/model-to-imposter.ts`**.

- **Capacité DÉLÉGUÉE (Imposter)** : stores in-mem/redis, API REST `/system/store/{store}`, `/system/store/{store}/{key}`, `/system/store/graphql`, bloc `preload`, et `capture` (REQUEST_RECEIVED) pour les recettes stateful. CAP n'implémente **aucune** logique d'état.
- **`StoreEntries` (READ handler, `srv.on('READ', 'StoreEntries')`)** : appelle `GET /system/store/{name}` via `store-client.ts` (qui réutilise le transport HTTP de `srv/lib/imposter-proxy.ts` vers la même base data-plane), aplatit l'objet en {key,value} ; supporte `$filter store_ID eq …` pour cibler un store.
- **`seedStore`** : `POST /system/store/{name}` (body = `entries` JSON). **`resetStore`** : `DELETE /system/store/{name}`. **`graphqlStore`** : `POST /system/store/graphql` (passthrough).
- **`model-to-imposter.ts`** : pour chaque `Stores`, émettre les clés Imposter générées :
  - `system.stores.{name}` (driver `inmemory`/`redis` selon `backend`) ;
  - bloc `preload: { data: <preloadJson> }` quand seed défini ;
  - pour `preset`, générer les `capture` + `steps`/`response` correspondants sur les endpoints du service :
    - `counter` → `capture: { itemCount: { expression: '${stores.<name>.count}' , store:<name> } }` + script d'incrément ;
    - `statusSeq` → table de transition Created→Accepted→Shipped lue/écrite via `${stores.<name>.status:...}` ;
    - `cart` → capture `requestBody` (jsonPath) add/remove dans le store.
- Réutilise `config-writer.ts` pour réécrire le config-dir, puis `deploy()` existant.

##### 4. Front Fiori Elements (`app/admin/webapp`)
- **Custom page / List Report** sur `AdminService.Stores` (généré via `@sap/generator-fiori`, manifest target supplémentaire). Annotations dans `app/admin/webapp/annotations.cds` :
  - `@UI.LineItem` (name, scope, backend, preset, status), `@UI.SelectionFields: [scope, backend]` ;
  - `@Common.ValueList` / enum pour `scope`/`backend`/`preset` ; `@UI.Criticality` sur l'état.
- **Custom section "Store" sur l'Object Page Stores** affichant les `StoreEntries` (table) + **custom control `StoreInspector`** :
  - NOM TS = **`app/admin/webapp/ext/control/StoreInspector.ts`** — wrappe **Monaco en read-only** en RÉUTILISANT le loader déjà présent dans `ext/control/CodeEditor.ts` (mode JSON, prettify), pour afficher la valeur sélectionnée en arbre JSON. Édition inline d'une entrée → action `seedStore`.
- **Custom action `Seed preset`** (pattern de `ext/ImportHandler.ts` + fragment `ImportDialog`) : NOM TS = **`app/admin/webapp/ext/SeedPresetHandler.ts`** + fragment `ext/fragment/SeedPresetDialog` (Select preset counter/statusSeq/cart + champ seed JSON via `CodeEditor`). Appelle `seedStore`/régénère.
- **Section "Store GraphQL"** (optionnelle) : Splitter façon `ext/fragment/ApiSection.ts` (CodeEditor requête | CodeEditor résultat) appelant `graphqlStore`.
- **Bouton "Reset"** : custom action bound → `resetStore`. ZÉRO React, tout en extension composant TS + annotations.

##### 5. Parcours utilisateur
1. L'intégrateur ouvre un Service mocké, va sur la liste **Stores**, crée un store (ou ouvre celui généré par un preset).
2. Il clique **Seed preset → "Séquence de statut S/4"** : la recette `statusSeq` est générée (capture+store), `generateConfig`+`deploy` rejouent.
3. Il appelle le mock (`POST` order via `/m/**`) ; le statut passe Created→Accepted→Shipped au fil des appels.
4. Il ouvre la section **Store**, voit en temps réel les clés/valeurs ; `StoreInspector` (Monaco) affiche le JSON de l'état.
5. Il édite une entrée inline (override manuel) → `seedStore`, ou clique **Reset** pour repartir à zéro et rejouer le flux idempotent.
6. (option) Il interroge l'état via la section **Store GraphQL**.

##### 6. Critères d'acceptation testables
- Créer un `Stores` puis `seedStore` rend les entrées visibles dans `StoreEntries` (READ proxifié vers `/system/store/{name}`), valeurs identiques à l'API Imposter brute.
- `resetStore` vide le store : `StoreEntries` revient à `[]` (ou au preload).
- Preset `statusSeq` : 3 appels successifs au mock renvoient Created, puis Accepted, puis Shipped (vérifiable via `/m/**` + lecture du store).
- Preset `counter` : N appels → valeur de compteur = N dans le store.
- `StoreInspector` affiche la valeur JSON sélectionnée en read-only (Monaco), prettifiée, sans erreur sur valeurs non-JSON.
- `graphqlStore` renvoie un résultat non vide pour une requête valide sur un store peuplé.
- La config générée contient bien `system.stores.<name>` + `preload` (snapshot `ConfigVersions` vérifiable).

##### 7. Découpage en lots
- **S** — Backend store-client + READ `StoreEntries` + actions `seedStore`/`resetStore` (proxy pur, réutilise `imposter-proxy.ts`). + List Report Stores annotation-driven.
- **M** — Custom control `StoreInspector` (Monaco read-only réutilisé) + custom section + édition inline ; génération `system.stores`/`preload` dans `model-to-imposter.ts`.
- **L** — Recettes preset (counter/statusSeq/cart) via capture+steps générés ; `SeedPresetHandler`/dialog ; section GraphQL `graphqlStore`.
- **Roadmap : Phase 3** (taille globale **L**, composite 19.6), après le socle gouvernance/versions.

##### 8. Risques / écueils + add-ons requis
- **Persistance d'état multi-instance** : stores in-mem disparaissent au restart et ne sont pas partagés entre instances CF → **add-on requis : Imposter store Redis** (driver `redis`) + **service BTP Redis (Redis on SAP BTP / Hyperscaler Option)** pour un état stable en prod ; dégrader proprement en in-mem en dev.
- **Hot-mount post-bootstrap KO** (noté dans l'état actuel) : la génération de stores/preset doit passer par re-`deploy()` (réécriture config-dir + restart `imposter up --auto-restart`), pas par mutation à chaud.
- **Scope des stores** (`request` vs `session`/`global`) : un store `request` ne survit pas entre appels → forcer `session`/`global` pour les recettes stateful ; valider à la génération.
- **`StoreEntries` virtuelle** : pas de `$filter`/`$orderby` SQL natif → implémenter le filtrage minimal côté handler (par `store_ID`) et borner la pagination.
- **Sérialisation valeurs non-JSON** dans `StoreInspector` : fallback texte brut si parse échoue.
- Add-ons : Imposter `/system/store` + `/system/store/graphql` activés ; `capture` activé sur le service ; Monaco déjà chargé (réutilisé via `CodeEditor.ts`, pas de nouvelle lib).

<a id="P31"></a>

#### `P31` — Scripting Studio GraalVM — IDE Monaco pour scripts respond() avec snippets ES2022 et dry-run

> Un mini-IDE dans l'Object Page pour écrire la logique de réponse JS GraalVM, avec autocomplétion du contexte Imposter et exécution d'essai.

**Scores** : impact 4 · différenciation 4 · faisabilité 3 · **composite 19** — **L · plusieurs semaines** — **P1 · make it real**  
**Délègue à** : Imposter scripting GraalVM JS (context/stores/respond) + Monaco core wrappé

##### 1. Pitch
Un mini-IDE dans l'Object Page Service qui rend la capacité la plus puissante et la plus inaccessible d'Imposter — le scripting GraalVM JS — confortable : édition Monaco du `respond()` DSL, palette de snippets ES2022, panneau des variables de contexte de l'endpoint, et bouton « Dry-run » qui fait évaluer le script par un vrai moteur Imposter et renvoie la réponse simulée. On délègue l'exécution au GraalVM d'Imposter, on ne réimplémente aucun runtime.

##### 2. Modèle de données CDS (db/schema.cds)
Étendre `Responses` (le script s'attache à une réponse matchée, là où vivent déjà `delayMs`/`fail`/`matchRule`) plutôt que de créer une entité Steps prématurée :
```cds
type ScriptLang : String enum { js; groovy };

extend entity Responses with {
  scriptBody : LargeString;            // corps du script respond() (GraalVM JS / Groovy)
  scriptLang : ScriptLang default #js; // js (GraalVM ES2022) par défaut
}
```
Actions sur `AdminService.Services` (admin-service.cds) — bound, car le dry-run a besoin du basePath/apiKey du service :
```cds
type DryRunRequest  { method:String; path:String; pathParams:LargeString; queryParams:LargeString; headers:LargeString; body:LargeString; }
type DryRunResult   { statusCode:Integer; contentType:String; body:LargeString; headers:LargeString; logs:LargeString; error:String; durationMs:Integer; }

extend service AdminService with {
  entity Services actions {
    action dryRunScript(scriptBody:LargeString, scriptLang:ScriptLang, sample:DryRunRequest) returns DryRunResult;
  }
}
```
Pas de nouvelle racine : on reste dans l'agrégat plat existant (note du commentaire dans admin-service.cds). Le script persisté est porté par la composition `Services → Endpoints → Responses` déjà annotée.

##### 3. Backend CAP
- **`srv/lib/model-to-imposter.ts`** — émettre le bloc script natif Imposter quand `scriptBody` est présent. Étendre `ResponseRow` avec `scriptBody?/scriptLang?`. Dans `buildConfigFromModel`, quand un script existe : écrire le script comme fichier (`scripts/<opId>-<status>.js` via `ResponseFile`) et poser sur la `ImposterResponse` la clé `scriptFile` (déléguer le DSL `respond().withStatusCode()/.withContent()/.withDelay()/.withFailure()/.withSoapFault()/.continueToNext()` au moteur). Étendre `types.ts` `ImposterResponse` avec `scriptFile?: string`.
- **`srv/lib/imposter-yaml.ts`** — sérialiser la nouvelle clé `scriptFile` (et `script.lang`).
- **`srv/admin-service.ts`** — handler `dryRunScript` : capacité **DÉLÉGUÉE = scripting GraalVM d'Imposter**. Construire un mini config-dir éphémère (réutiliser `config-writer.ts writeServiceConfig`/`regenerateConfigDir` dans un répertoire tmp jetable) avec une seule resource `{ method, path, response:{ scriptFile } }`, démarrer un moteur via **`srv/lib/supervisor.ts` (ImposterSupervisor, aujourd'hui inutilisé — enfin exploité)** OU mieux : multiplexer dans l'instance Imposter déjà bootée (servir le service sur un basePath réservé `/_dryrun/<uuid>`), puis émettre la requête `sample` via **`srv/lib/imposter-proxy.ts`** et capturer `statusCode/headers/body` + logs (`/system/status`). Nettoyage du config-dir tmp en `finally`.
- **Clés de config Imposter générées** : `response.scriptFile`, `script.lang` (js|groovy), et indirectement tout le DSL `context.request.{pathParams,queryParams,headers,body}` / `stores.open(...).load/save` / `logger.*` / `respond()...` — rien à coder côté nous, c'est le moteur GraalVM ES2022.
- **Sécurité** : ne jamais `eval` côté Node ; l'exécution est entièrement confinée au sandbox GraalVM d'Imposter. Borne de temps sur le dry-run (timeout + kill du process tmp).

##### 4. Front Fiori Elements
- **Custom section** « Script » sur l'Object Page Service (déclarée dans `manifest.json controlConfiguration` → `fragment`), bâtie sur le **pattern exact d'ApiSection** (`ext/fragment/ApiSection.fragment.xml` + `ApiSection.ts`) : un `sap.ui.layout.Splitter` à 2 zones.
  - Zone gauche = **réutilisation du CodeEditor existant** (`ext/control/CodeEditor.ts`) avec `language="javascript"`, lié à `scriptBody`.
  - Zone droite = sortie Dry-run rendue par un second **CodeEditor en `editable=false`** (réutilisé) pour le body de réponse + un `sap.m.List` des logs.
- **Custom control `SnippetPalette`** (nouveau TS, `ext/control/SnippetPalette.ts`, `extends sap.ui.core.Control` wrappant un `sap.m.List`) : catalogue statique de snippets ES2022 insérables (`context.request.pathParams.id`, `stores.open('s').load('k')`, `logger.info(...)`, chaîne `respond().withStatusCode(200).withContent(...)`). À l'événement `press`, insère le snippet à la position courante du Monaco (via une nouvelle méthode publique `insertAtCursor(text)` ajoutée à `CodeEditor.ts`).
- **Custom control `ContextVars`** (peut être un simple `sap.m.List` dans le fragment, sans control dédié) : « Variables disponibles » dérivées de l'endpoint parent (path params extraits de `Endpoints.path` `{param}`, query params connus) — alimenté par le binding context FE, zéro backend.
- **Custom action** « Dry-run » (handler TS dans `SnippetPalette.ts` ou un `ScriptSection.ts` calqué sur `onApplySpec`) : `bindContext("AdminService.dryRunScript(...)")`, `setParameter` du body courant + d'une requête d'exemple, `execute()`, rendu du résultat dans la zone droite, `MessageToast` sur erreur — copie conforme du pattern `onApplySpec` d'ApiSection.ts.
- Zéro React, zéro freestyle : tout est custom section/control TS + annotation manifest.

##### 5. Parcours utilisateur
1. L'utilisateur ouvre l'Object Page d'un Service, va à la section « Script » d'un endpoint/réponse.
2. Il choisit le langage (`js` par défaut), écrit la logique dans Monaco ; la palette insère les snippets `respond()`/`context`/`stores` au curseur.
3. Le panneau « Variables disponibles » lui rappelle les path/query params réels de l'endpoint.
4. Il saisit une requête d'exemple (method/path/params/headers/body) et clique « Dry-run ».
5. CAP fait évaluer le script par Imposter et affiche statusCode + body + headers + logs à droite.
6. Il itère jusqu'à satisfaction puis sauvegarde (`scriptBody` persisté), `generateConfig()` puis `deploy()` injectent le script comme `scriptFile` dans la config réelle servie sur `/m/**`.

##### 6. Critères d'acceptation testables
- Un `scriptBody` JS persisté produit, après `generateConfig`, une config Imposter avec `response.scriptFile` + un fichier `scripts/*.js` (golden test sur `model-to-imposter.ts`).
- `dryRunScript` renvoie le `statusCode`/`body` exact produit par `respond().withStatusCode(x).withContent(y)` sur une requête d'exemple (test d'intégration avec le harness moteur de `test/engine`).
- Un script lisant `context.request.pathParams.id` reflète la valeur de la requête d'exemple dans la réponse.
- Un script en erreur de syntaxe renvoie `DryRunResult.error` (et n'écrase pas la config déployée) — le dry-run est isolé.
- Le config-dir temporaire est supprimé après dry-run (succès ou échec).
- Le déploiement d'un service avec script sert bien la logique sur `/m/<slug>/...` (test e2e via `imposter-proxy`).
- Front : « Dry-run » appelle l'action bound et affiche le résultat ; le snippet sélectionné s'insère au curseur Monaco.

##### 7. Découpage en lots
- **Lot S** — schema : extend `Responses` (`scriptBody`/`scriptLang`) + émission `scriptFile` dans `model-to-imposter.ts`/`types.ts`/`imposter-yaml.ts` + golden tests. Section « Script » read/write avec CodeEditor en JS (réutilisé). *Livrable autonome : scripts persistés et déployés.*
- **Lot M** — `dryRunScript` (config tmp éphémère + supervisor/multiplexage + proxy) et rendu du résultat à droite. `SnippetPalette` + `insertAtCursor`.
- **Lot L** — panneau « Variables disponibles » dérivé du contexte, support `groovy`, snippets SOAP (`withSoapFault`)/stores avancés, sauvegarde de la dernière requête d'exemple.
- **Phase roadmap : 1** (conforme à `phase:"1"` de P31 ; le scripting est un pilier différenciant à exposer tôt). Taille globale **L**.

##### 8. Risques / écueils + add-ons
- **Hot-mount post-bootstrap KO** (problème connu du repo, cf. OData provider) : préférer le **multiplexage au boot / basePath réservé `/_dryrun/<uuid>`** ou un **process Imposter jetable via `ImposterSupervisor`** plutôt qu'un montage HTTP à chaud.
- **Sécurité d'exécution** : le script ne doit JAMAIS être évalué côté Node — confinement total au sandbox GraalVM d'Imposter ; timeout + kill obligatoire sur le dry-run.
- **Latence du dry-run** : démarrage d'un moteur jetable coûteux → réutiliser l'instance bootée par multiplexage, sinon mettre en cache un moteur « scratch » dédié au dry-run.
- **Concurrence** : un répertoire/basePath tmp par uuid pour éviter les collisions entre dry-runs simultanés ; nettoyage en `finally`.
- **Add-ons Imposter requis** : plugin scripting GraalVM JS (ES2022) déjà supporté ; pour Groovy, dépendance Groovy du moteur. Aucun add-on BTP nouveau (control-plane CAP existant, proxy `/m/**` et `/system/status` suffisent) ; coût d'hébergement inchangé.

<a id="P32"></a>

#### `P32` — Templating Workbench — éditeur ${...} avec aperçu live et palette de presets SAP

> Écrire un corps de réponse avec placeholders ${...} et voir le rendu en direct contre une requête d'exemple.

**Scores** : impact 3.3 · différenciation 4 · faisabilité 3.7 · **composite 18.3** — **M · 1–2 semaines** — **P1 · make it real**  
**Délègue à** : Imposter templating ${...} + Datafaker presets, custom control CodeEditor/Monaco existant

##### 1. Pitch
Un atelier split (réutilisant le pattern `ApiSection`) où l'on écrit un body de réponse avec placeholders `${...}` à gauche (Monaco) et où l'on voit le rendu en direct à droite, évalué pour de vrai par le moteur Imposter, avec une palette qui insère expressions `request/datetime/random/stores/env` et presets fake-data SAP (`bukrs/werks/matnr/lifnr/IBAN` via Datafaker).

##### 2. Modèle de données CDS
Aucune nouvelle entité requise : `Responses.body` + `Responses.isTemplate` existent déjà (`db/schema.cds:45-46`). On ajoute seulement une action non bornée pour le rendu live et un champ optionnel de requête d'exemple persistée.

```cds
// db/schema.cds — extension légère sur Responses
extend entity Responses with {
  sampleRequest : LargeString;  // requête d'exemple (JSON) mémorisée pour le workbench, optionnel
}

// srv/admin-service.cds — dans service AdminService
type TemplateRenderResult { rendered : LargeString; ok : Boolean; error : String; }
action previewTemplate(
  body          : LargeString,   // le template ${...} en cours d'édition (pas encore persisté)
  contentType   : String,        // application/json | application/xml | text/plain
  sampleRequest : LargeString    // JSON: { method, path, pathParams, queryParams, headers, body }
) returns TemplateRenderResult;
```
`isTemplate=true` est forcé côté handler dès que `body` contient `${`. On reste sur `Responses` exposé top-level (cf. note draft `admin-service.cds:8-14`).

##### 3. Backend CAP
Nouveau handler `previewTemplate` enregistré comme les autres (`this.on('previewTemplate', …)`, cf. `admin-service.ts:72-74`). Le rendu est **délégué à Imposter** — on ne réimplémente pas l'interpolation `${...}`/Datafaker.

- **Nouveau fichier `srv/lib/template-preview.ts`** : `buildEphemeralConfig(body, contentType): { config, files }` produit un config Imposter `rest` minimal à une seule ressource `POST /__preview` dont la `response.file` = le template et `response.headers['Content-Type']` = contentType. C'est `isTemplate` côté Imposter (interpolation activée par défaut sur les fichiers de réponse). Réutilise les types de `srv/lib/types.ts` et le sérialiseur `toImposterYaml` de `srv/lib/imposter-yaml.ts`.
- **Écriture/montage** : réutilise `writeServiceConfig` (`srv/lib/config-writer.ts:37`) sous un slug éphémère `__preview-<reqId>` dans `CONFIG_ROOT` (`admin-service.ts:16`), puis nettoyage via `removeServiceConfig` (`config-writer.ts:51`) en `finally`.
- **Appel data-plane** : POST `${IMPOSTER_URL}/__preview/<basePath>` en injectant `sampleRequest` (body + headers + query). Réutilise la mécanique de `proxyToImposter`/`IMPOSTER_API_KEY` (`srv/lib/imposter-proxy.ts`, `srv/server.ts:51-58`) — extraire un petit `postToImposter(url, payload, apiKey)` dans `imposter-proxy.ts`. La réponse brute = `rendered`.
- **Clés Imposter générées** : `plugin: rest`, `resources[].response.file`, `response.headers.Content-Type`. Datafaker `${fake...}` actif nativement, donc les presets SAP = simples chaînes mappées (voir §4).
- **Garde-fous** : timeout court (≈2 s), `ok=false` + `error` si le data-plane est KO (pas de 500 qui casse l'UI).

##### 4. Front Fiori Elements
Extension **custom section** sur la `ServicesObjectPage` (manifest `sections` déjà en place, cf. `ApiSection` `manifest.json:165-167`), même squelette VBox+OverflowToolbar+`l:Splitter` que `ApiSection.fragment.xml`.

- **Fragment** `ext/fragment/TemplateWorkbench.fragment.xml` : Splitter horizontal `[ palette | CodeEditor | TemplatePreview ]`.
- **Réutilisé tel quel** : `ext/control/CodeEditor.ts` (Monaco) pour le panneau gauche, `value="{body}"`, `language="json"`. On exploite son insertion au curseur — **ajouter une API publique `insertAtCursor(snippet: string)`** sur `CodeEditor` (expose `editor.executeEdits` ; fallback textarea : `setRangeText`).
- **Custom control `ext/control/PlaceholderPalette.ts`** : `sap.m.List` groupée (request / datetime / random / stores / env / **fake-SAP**) ; clic → `fireEvent('insert', { snippet })`. Menu "Insert SAP field" = presets `bukrs → ${random.alphanumeric(length=4,uppercase=true)}`, `matnr/lifnr → ${fake(...)}`, `IBAN → ${fake.finance.iban}`, etc.
- **Custom control `ext/control/TemplatePreview.ts`** : panneau droite read-only (peut envelopper un `CodeEditor` `editable=false` pour la coloration) ; propriété `rendered`.
- **Handler fragment `ext/fragment/TemplateWorkbench.ts`** (jumeau de `ApiSection.ts`) : `onInsert` (palette → `CodeEditor.insertAtCursor`), `onPreview` (debounce ~400 ms) → `bindContext("AdminService.previewTemplate(...)")` avec `body`/`contentType`/`sampleRequest`, comme `onApplySpec` (`ApiSection.ts:58-76`), puis `TemplatePreview.setRendered(...)`. Champ "requête d'exemple" = `TextArea` lié à `{sampleRequest}`. **Zéro React/freestyle.**

##### 5. Parcours utilisateur
1. Ouvrir un Service → onglet "Templating Workbench".
2. Saisir/coller un body de réponse dans le CodeEditor de gauche.
3. Placer le curseur, ouvrir la palette, cliquer "Insert SAP field › Code société (BUKRS)" → snippet injecté au curseur.
4. Renseigner la requête d'exemple (query/headers/body JSON).
5. Le rendu s'actualise automatiquement à droite (debounce) — valeurs fake SAP réalistes.
6. Sauvegarder : `isTemplate` passe à `true` automatiquement ; au prochain `generateConfig`/`deploy` le template part tel quel dans le config-dir.

##### 6. Critères d'acceptation testables
- `previewTemplate` avec `${random.uuid}` renvoie un UUID v4 valide différent à chaque appel.
- `${stores...}` / `${env.X:-def}` rendus conformes à la sémantique Imposter (fallback `:-def` appliqué).
- Preset IBAN → IBAN syntaxiquement valide (Datafaker) ; BUKRS → 4 caractères.
- `insertAtCursor` insère exactement à la position du curseur (pas en fin de doc), fallback textarea inclus.
- Sauvegarde d'un body contenant `${` ⇒ `isTemplate=true` persisté.
- Data-plane indisponible ⇒ `ok=false` + message non bloquant, UI reste utilisable.
- Aucune fuite : le slug `__preview-*` est supprimé du `CONFIG_ROOT` après chaque appel.

##### 7. Découpage en lots
- **Lot S** — `previewTemplate` + `template-preview.ts` + `postToImposter` ; testable au curl. **(Phase 1)**
- **Lot M** — `TemplateWorkbench` (fragment + handler + `TemplatePreview`) réutilisant `CodeEditor` ; debounce live. **(Phase 1)**
- **Lot L** — `PlaceholderPalette` + menu presets SAP + `insertAtCursor` + persistance `sampleRequest` + tests Datafaker. **(Phase 1, fin)**
Taille globale = **M**, **roadmap phase 1** (conforme au JSON : `size:M`, `phase:1`).

##### 8. Risques / écueils + add-ons
- **Hot-mount HTTP post-bootstrap KO** (connu, doctrine) : ne PAS tenter de monter un mock à chaud ; utiliser un slug éphémère écrit dans le config-dir surveillé (`writeServiceConfig`) ou, plus sûr, **un service Imposter `__preview` permanent provisionné au boot** prenant le template via `requestBody` → évite la latence de reload.
- **Latence reload Imposter** vs debounce : préférer le service `__preview` permanent (script GraalVM `respond().withContent(...)`) au write-config par frappe.
- **Mapping presets SAP** : Datafaker n'a pas de générateurs SAP natifs ; mapper sur primitives (`finance.iban`, `random.alphanumeric`, `number`) + regex de longueur — documenter chaque preset.
- **CSP/offline** : `CodeEditor` dégrade déjà en `<textarea>` (`CodeEditor.ts:144`) ; `insertAtCursor` doit gérer ce fallback.
- **Add-ons Imposter** : aucun nouveau plugin (templating + Datafaker sont core). **BTP** : aucun service supplémentaire — réutilise `IMPOSTER_URL`/`IMPOSTER_API_KEY` et le proxy existant.

<a id="P37"></a>

#### `P37` — Interceptor Mixboard — middlewares globaux réutilisables (log, capture, kill-switch) en glisser-déposer

> Une bibliothèque d'interceptors prêts à l'emploi (audit, injection de header, kill-switch) qu'on attache à n'importe quel service.

**Scores** : impact 3 · différenciation 4 · faisabilité 3 · **composite 17** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Imposter interceptors (middleware, capture, steps, court-circuit) + stores (flags)

##### 1. Pitch
Une bibliothèque d'interceptors prêts à l'emploi (audit, injection de header, kill-switch maintenance, routage tenant), attachables à n'importe quel Service en quelques clics, avec ordre et phase. Le moteur Imposter exécute les middlewares (continue/court-circuit/capture/steps) ; CAP les modélise et les compile dans la config.

##### 2. Modèle CDS (pseudo-CDS)
Réutilise `Projects`, `Services`, `ConfigVersions`. Ajoute au niveau `Projects` (bibliothèque réutilisable) :

```
entity Interceptors : cuid, managed {
  project      : Association to Projects;          // portée bibliothèque
  name         : String(80);
  kind         : String enum { audit; headerInject; killSwitch; tenantRouter; custom };
  phase        : String enum { REQUEST_RECEIVED; RESPONSE_SENT } default 'REQUEST_RECEIVED';
  condition    : LargeString;                       // matchRule JSON (réutilise format Responses.matchRule)
  continue     : Boolean default true;              // continueToNext
  skipDefault  : Boolean default false;             // skipDefaultBehaviour (court-circuit)
  steps        : LargeString;                        // JSON: [{type:script|remote, code|url|method|headers|body}]
  shortCircuit : LargeString;                        // JSON réponse de court-circuit (statusCode/headers/body) — ex 503
  storeKeyFlag : String(120);                        // pour killSwitch: clé du store-flag
  enabled      : Boolean default true;
}
entity ServiceInterceptors : cuid {                  // table de jointure ordonnée
  service     : Association to Services;
  interceptor : Association to Interceptors;
  order       : Integer default 10;
  overrideOn  : Boolean default true;                // activation par attachement
}
extend Services with { interceptors : Composition of many ServiceInterceptors on interceptors.service = $self; }
extend Projects with { interceptorLib : Composition of many Interceptors on interceptorLib.project = $self; }
extend Projects with { killSwitch : Boolean default false; }   // kill-switch global piloté depuis le List Report
```

Actions `AdminService` :
- `toggleKillSwitch(projectId, on: Boolean)` bound `Projects` → pose/retire le flag dans le store Imposter, régénère + redéploie.
- `attachInterceptor(serviceId, interceptorId, order)` / `detachInterceptor(...)` bound `Services`.
- `reorderInterceptors(serviceId, orderedIds: many UUID)` bound `Services`.
- Réutilise `generateConfig` + `deploy` + snapshot `ConfigVersions` existants (aucun nouveau chemin de déploiement).

##### 3. Backend CAP
Capacité **déléguée à Imposter** : `interceptors` (middleware), avec `continueToNext`, `skipDefaultBehaviour` (court-circuit), `capture` vers `stores`, `steps` (`script` GraalVM / `remote` vers URL configurée par l'utilisateur), templating `${...}`. Aucune logique runtime côté CAP : CAP modélise/compile, Imposter exécute.

Fichiers `srv/lib/*` :
- `srv/lib/interceptors-to-imposter.ts` (NOUVEAU) : `buildInterceptors(service)` → produit le bloc `interceptors[]` :
  - `audit` → `capture` (`request.method`/`request.path`/`request.headers` → `store` nommé `audit-<slug>`), `continueToNext: true`.
  - `headerInject` → `steps:[{type:script, code:"context.put(...)"}]` ou interceptor ajoutant un header de réponse via templating, `continueToNext: true`.
  - `killSwitch` → `condition` matchant le flag store (`${stores.<storeKeyFlag>}` via matcher `Exists`/`EqualTo`), `continueToNext:false`, `skipDefaultBehaviour:true`, réponse `503` issue de `shortCircuit`.
  - `tenantRouter` → `capture` du tenant (header/path/queryParam → `store`), `continueToNext:true`, exploité ensuite par templating des Responses.
- Étendre `srv/lib/config-writer.ts` / `model-to-imposter.ts` : injecter le bloc `interceptors[]` (trié par `order`) dans le YAML par Service.
- `srv/lib/supervisor.ts` : `toggleKillSwitch` écrit le flag via l'API stores d'Imposter (PUT `/system/store/...`) puis `deploy()` si la condition est sur config — pose runtime du flag store privilégiée pour éviter un redeploy à chaud (auto-reload Imposter).

Clés config Imposter émises : `interceptors[].matcher`, `.steps[].type` (`script`|`remote`), `.steps[].code|url|method|headers|body`, `.capture.<name>.{store,phase,expression}`, `.continueToNext`, `.skipDefaultBehaviour`, `.response.{statusCode,headers,content}`. Stores : `stores` in-mem (flags kill-switch + buffer audit).

##### 4. Front Fiori Elements
- **List Report dédié `Interceptors`** (app Fiori Elements annotation-driven, projection sur `Interceptors`) : `@UI.LineItem` (name, kind, phase, continue, enabled), `@UI.SelectionFields(kind, phase)`, `@Common.ValueList` sur `kind`. Object Page d'édition d'un interceptor : `@UI.FieldGroup` + section condition réutilisant le **custom control `RuleBuilder`** (édition de `condition` = matchRule, déjà adaptatif jsonPath/xPath) ; édition des `steps`/`shortCircuit` via le **custom control `CodeEditor`** existant (Monaco, JSON/JS).
- **Custom section sur l'Object Page `Services`** « Interceptors » (Facet → fragment `ext/fragment/InterceptorSection`) : **custom control TS `InterceptorList`** (`imposter.lab.admin.ext.control.InterceptorList`, extends `sap.ui.core.Control` wrappant `sap.m.Table` + `sap.m.IconTabBar` phase) — table **ordonnée** (drag&drop via `sap.m.ListBase` `dragDropConfig` natif UI5, pas de lib externe) listant les `ServiceInterceptors` attachés, avec toggle `enabled` et réordonnancement → action `reorderInterceptors`. Bouton « Attach from library » ouvrant un dialog de sélection (Building Block `sap.fe.macros.Table` sur `Interceptors`).
- **Custom action FE `Toggle kill-switch`** (`@UI.DataFieldForAction`) sur le **List Report `Projects`** + sur l'Object Page Project, gérée par un handler d'extension **`ext/ToggleKillSwitchHandler.ts`** (calque sur `ImportHandler.ts`) appelant `toggleKillSwitch`. Criticality colorée (rouge = maintenance active) via `@UI.Criticality` sur `Projects.killSwitch`.
- Réutilise `CodeEditor`, `RuleBuilder`, `ImportHandler` (pattern handler) ; pas de React ni de freestyle.

##### 5. Parcours
1. L'utilisateur ouvre le List Report `Interceptors`, crée « Audit logger » (kind=audit), « Maintenance kill-switch » (kind=killSwitch, storeKeyFlag=`maint`, shortCircuit=503).
2. Sur un Service, custom section Interceptors → « Attach from library » → sélectionne audit + kill-switch, fixe l'ordre par drag&drop.
3. `generateConfig` → preview du YAML (`CodeEditor`) montrant le bloc `interceptors[]` → `deploy` (snapshot `ConfigVersions`).
4. Depuis le List Report Projects, clic « Toggle kill-switch » → le flag store est posé → toute requête au mock renvoie 503 ; re-clic → trafic normal restauré.
5. Inspection des entrées d'audit capturées via le store (exposé en lecture).

##### 6. Critères d'acceptation testables
- Attacher un interceptor `audit` puis émettre une requête (via proxy `/m/**`) → l'entrée est capturée dans le store `audit-<slug>` (vérifiable via `/system/store`).
- Activer le kill-switch → réponse HTTP `503` (corps issu de `shortCircuit`) sur toute opération du Service ; désactiver → `200`/réponses normales reviennent, sans redéploiement perceptible.
- `headerInject` → le header configuré apparaît sur la réponse renvoyée par le mock.
- Réordonnancement par drag&drop → l'ordre des `interceptors[]` dans le YAML reflète exactement le nouvel `order` (test sur `config-writer`).
- `continue=false` + `skipDefault=true` court-circuite : la Response normale n'est PAS atteinte (interceptor terminal).
- Détacher un interceptor → il disparaît du YAML régénéré ; la bibliothèque (`Interceptors`) le conserve réutilisable pour un autre Service.
- `tenantRouter` capture le tenant et le rend disponible en templating `${stores.<name>.tenant}` dans une Response.

##### 7. Lots S/M/L + phase (proposition globale : L, phase 3)
- **S** : entités `Interceptors`/`ServiceInterceptors` + `attach/detach` + émission YAML `audit` & `killSwitch` + List Report `Interceptors` (annotation pure). Action `toggleKillSwitch` (flag store + 503).
- **M** : `interceptors-to-imposter.ts` complet (4 kinds : audit, headerInject, killSwitch, tenantRouter) + custom section `InterceptorSection` + custom control `InterceptorList` avec toggle/réordonnancement + édition condition via `RuleBuilder`.
- **L** : drag&drop ordonné, `reorderInterceptors`, kill-switch global multi-Services par Project, custom action FE Criticality, exposition lecture du buffer d'audit, snapshots `ConfigVersions` par changement d'interceptors.

##### 8. Risques / écueils + add-ons Imposter requis
- **Ordre d'exécution** des middlewares : garantir un tri stable (`order`) à la compilation ; tester l'idempotence du YAML généré.
- **Pose du flag kill-switch** : privilégier l'écriture store runtime (auto-reload Imposter) plutôt qu'un redeploy à chaud, pour une bascule instantanée et sans perte d'état.
- **Court-circuit** : valider que `skipDefaultBehaviour` empêche bien l'atteinte des Responses ; éviter qu'un interceptor `continue=false` mal placé ne masque tout le service par erreur (garde-fou UI : avertissement si interceptor terminal non-dernier).
- **steps `remote`** : la cible est UNIQUEMENT une URL fournie par l'utilisateur (consommateur sous test) ; restreindre/valider l'URL (anti-SSRF) ; egress sortant depuis l'hébergement à autoriser ; alternative locale via flux SSE/store si pas d'egress.
- **Volumétrie audit** : buffer store borné (ring-buffer) + purge ; ne pas saturer le data-plane.
- **Add-ons Imposter requis** : `interceptors` (phases REQUEST_RECEIVED/RESPONSE_SENT), `capture` + `stores` (flags + audit), `steps` (`script` GraalVM / `remote`), `continueToNext`, `skipDefaultBehaviour`, templating `${request...}`/`${stores...}`, matchers (jsonPath/xPath, opérateurs Exists/EqualTo) pour la `condition`.

<a id="P35"></a>

#### `P35` — Chaos Director — orchestration de chaos avancé (latence variable, faults probabilistes, rate-limit en sliders)

> Un cockpit de chaos : sliders pour latence, taux d'échec et limite de concurrence, appliqués par opération ou globalement, avec profils nommés.

**Scores** : impact 3 · différenciation 3.3 · faisabilité 3.7 · **composite 16.3** — **M · 1–2 semaines** — **P1 · make it real**  
**Délègue à** : Imposter chaos (delay/fail) + rate limiting concurrency v5 + scripting random + sap.viz

##### 1. Pitch
Un cockpit de chaos dans l'Object Page Service : sliders pour latence (range min/max), probabilité d'échec et limite de concurrence (rate-limit v5), applicables par opération ou globalement, avec des **profils chaos nommés** ("réseau lent", "S/4 surchargé", "timeouts intermittents"). Transforme la clé `concurrency` cryptique d'Imposter en réglages tangibles, alignés sur le moat "tester la résilience CPI<->S/4".

##### 2. Modèle de données CDS (`db/schema.cds`)
Étendre l'existant, pas de nouvel agrégat racine.
```cds
// ÉTENDRE Responses (le chaos est déjà per-response : delayMs/fail existent)
entity Responses : cuid {
  // ... champs existants (delayMs, fail conservés pour compat) ...
  delayMin        : Integer;            // latence variable: borne basse (ms)
  delayMax        : Integer;            // latence variable: borne haute -> Imposter delay.range
  failProbability : Decimal(4,3);       // 0.000..1.000 : fail probabiliste via step script
}

// ÉTENDRE Services : rate-limit (Imposter v5 concurrency[]) + profil actif
entity Services : cuid, managed {
  // ... existant ...
  rateLimits   : Composition of many RateLimits on rateLimits.service = $self;
  chaosProfile : Association to ChaosProfiles;   // preset appliqué globalement
}

// concurrency[{ threshold, response }] -> 1 ligne = 1 palier
entity RateLimits : cuid {
  service        : Association to Services @mandatory;
  threshold      : Integer @mandatory;   // requêtes simultanées in-flight
  responseStatus : Integer default 429;  // statut renvoyé au dépassement
}

// Profils nommés réutilisables (niveau Projects pour partage)
entity ChaosProfiles : cuid, managed {
  name            : String(80) @mandatory @assert.unique;
  description     : String(400);
  delayMin        : Integer; delayMax : Integer;
  failProbability : Decimal(4,3);
  concurrencyMax  : Integer;             // -> RateLimits.threshold à l'application
}
```
Action bound : `Services.applyChaosProfile(profile: UUID)` (recopie immuable des valeurs du profil vers Responses/RateLimits, jamais de lien rétro-actif).

##### 3. Backend CAP
- **`srv/lib/model-to-imposter.ts`** (cœur) — étendre `ResponseRow`/`buildConfigFromModel` :
  - `delayMin/delayMax` → `response.delay = { range: { min, max } }` (au lieu de `{ exact }`). Nouveau champ sur `ImposterResponse` dans **`srv/lib/types.ts`**.
  - `failProbability > 0` → générer un **step script JS GraalVM** délégué à Imposter : `if (Math.random() < P) { respond().withFailure('CloseConnection'); } else { respond().skipDefaultBehaviour(); }`. La probabilité n'est PAS calculée en CAP — déléguée au moteur (doctrine "Imposter le fait").
  - `RateLimits[]` → émettre le bloc `concurrency: [{ threshold, response: { statusCode } }]` au niveau config service.
- **`srv/lib/types.ts`** : ajouter `delay.range`, `scriptFile`/inline script, et `concurrency` à `ImposterConfig`/`ImposterResponse`.
- **`srv/lib/config-writer.ts`** : aucun changement structurel (écrit déjà fichiers de réponse atomiquement) ; le step script est un fichier `.js` ajouté à `files[]`.
- **`srv/admin-service.ts`** :
  - `readEndpoints` (l.88-90) : ajouter les colonnes `delayMin,delayMax,failProbability` au `SELECT`.
  - Handler `onApplyChaosProfile` (sur le modèle de `onGenerateConfig`/`onDeploy` l.97-140) : recopie profil → enfants, puis réutilise `buildConfigFromModel` + `writeServiceConfig` + snapshot `ConfigVersions`.
- **Capacités DÉLÉGUÉES** : Imposter `delay.range`, `fail` (CloseConnection/EmptyResponse), **rate-limiting v5 `concurrency[]`**, **scripting GraalVM `random`+`skipDefaultBehaviour`**. Zéro logique de chaos écrite côté CAP.

##### 4. Front Fiori Elements
- **Custom section** "Chaos" sur `ServicesObjectPage`, déclarée dans **`app/admin/webapp/manifest.json`** sous `content.body.sections` (même mécanisme que `ApiSection`, l.163-178), `template: imposter.lab.admin.ext.fragment.ChaosSection`, placement `After`/`Endpoints`.
- **Fragment** `ext/fragment/ChaosSection.fragment.xml` + contrôleur `ext/fragment/ChaosSection.ts` (calqué sur `ApiSection.ts`).
- **Custom control** `ext/control/ChaosPanel.ts` (`extends sap.ui.core.Control`) wrappant : `sap.m.RangeSlider` (delayMin/delayMax), `sap.m.Slider` (failProbability 0-100 %), liste de `sap.m.Slider` pour `RateLimits.threshold`. Two-way binding sur le contexte OData V4 du Service.
- **Custom control** `ext/control/ChaosGauge.ts` wrappant `sap.viz.ui5.controls.VizFrame` (jauge "impact estimé" = latence moyenne × proba fail × saturation concurrency). sap.viz autorisé par la doctrine.
- **Profils** : `@Common.ValueList` sur `Services.chaosProfile` (ChaosProfiles déjà entité) → ComboBox annotation-driven, **zéro custom**. List Report standalone pour CRUD des `ChaosProfiles`.
- **Custom action** `applyChaosProfile` via `controlConfiguration.actions` (pattern `ImportSpec`, manifest l.124-131) → toast + invalidation du contexte.
- Réutilise `CodeEditor` (Monaco) en lecture seule pour prévisualiser le step script généré. **Zéro React/freestyle.**

##### 5. Parcours utilisateur
1. Ouvrir un Service → onglet "Chaos".
2. Régler les sliders latence (range), proba d'échec, paliers de concurrence ; la jauge VizFrame met à jour l'impact estimé en live.
3. (Option) Choisir un profil nommé dans la ComboBox ValueList → "Appliquer le profil" (action) recopie les réglages.
4. "Generate config" → snapshot `ConfigVersions` ; prévisualiser le YAML/step script dans Monaco.
5. "Deploy" → `writeServiceConfig` écrit `concurrency[]` + fichiers script ; Imposter recharge (auto-restart).
6. Rejouer un appel via `/m/<slug>` (proxy existant) et observer latence variable / 429 / fail intermittent.

##### 6. Critères d'acceptation testables
- `buildConfigFromModel` avec `delayMin=200,delayMax=2000` émet `delay.range:{min:200,max:2000}` (golden test, type `config-writer.test.ts`).
- `failProbability=0.3` génère un step script contenant `Math.random() < 0.3` + `respond()...withFailure`/`skipDefaultBehaviour`, écrit comme fichier `.js`.
- `RateLimits[{threshold:5,responseStatus:429}]` produit `concurrency:[{threshold:5,response:{statusCode:429}}]`.
- 6 requêtes concurrentes sur l'endpoint → la 6e reçoit 429 (test e2e harness JVM).
- `applyChaosProfile` recopie les valeurs et NE crée PAS d'association rétro-active (snapshot immuable conservé).
- La custom section "Chaos" se monte sans erreur et bind two-way les sliders sur OData V4.

##### 7. Découpage en lots
- **Lot 1 (S, phase 1)** : extension schema (`delayMin/Max`, `failProbability`, `RateLimits`) + `delay.range` + `concurrency[]` dans `model-to-imposter.ts`/`types.ts` + golden tests. Pas de front (édition via JSON existant).
- **Lot 2 (M, phase 1)** : custom section + `ChaosPanel` (RangeSlider/Slider) + `ChaosGauge` VizFrame + wiring manifest.
- **Lot 3 (M, phase 1)** : step script fail probabiliste (GraalVM) + `ChaosProfiles` + `applyChaosProfile` + ValueList. **Phase roadmap globale : 1.**

##### 8. Risques / écueils + add-ons
- **`concurrency` v5** : vérifier la version d'Imposter embarquée sur CF supporte le rate-limiting v5 ; sinon fallback sur step script comptant in-flight via store. Add-on : **plugin `js-graal`** d'Imposter activé (scripting).
- **Multiplexage CF** : `concurrency` est par-instance Imposter ; sur multi-instance CF le seuil effectif = threshold × instances → documenter / forcer 1 instance pour le chaos déterministe.
- **Fail probabiliste** = non-déterministe : exposer un seed optionnel pour les tests reproductibles, ou mode "1 sur N" déterministe.
- **VizFrame** : `sap.viz` doit être ajouté aux `libs` du manifest (l.49-53) ; coût bundle borné, autorisé doctrine.
- **Services BTP** : aucun nouveau (reste sur CF + Imposter existant) ; pas de XSUAA spécifique. RangeSlider/Slider sont `sap.m` (déjà dépendance).

<a id="P38"></a>

#### `P38` — Multi-Protocol Onboarding — import gRPC (.proto) et WireMock dans le même drop-anything

> Étendre le 'drop anything' au .proto gRPC et aux collections WireMock, pour tout mocker depuis une seule porte d'entrée.

**Scores** : impact 2.7 · différenciation 3.7 · faisabilité 3 · **composite 15.8** — **L · plusieurs semaines** — **P4 · vision**  
**Délègue à** : Imposter plugin grpc (.proto v5) + import WireMock + scaffold

##### 1. Pitch
Étendre la porte d'entrée unique « drop anything » à deux nouveaux contrats — fichier `.proto` gRPC (plugin grpc Imposter v5) et collections de stubs WireMock (import natif Imposter) — pour qu'un intégrateur SmartyPro mocke n'importe quel artefact, gRPC ou WireMock legacy compris, sans quitter la GUI SAP-native.

##### 2. Modèle de données CDS (`db/schema.cds`)
Réutilisation maximale de Projects/Services/Endpoints/Responses. Extensions minimales :
```cds
// ÉTENDRE l'enum existant
type Protocol   : String enum { rest; soap; odata; grpc };          // + grpc
type SourceKind : String enum { openapi; wsdl; edmx; scratch; proto; wiremock };  // + proto, wiremock

// ÉTENDRE Services : artefact source brut (pendant de spec/edmx) + métadonnées proto
extend entity Services with {
  proto        : LargeString;   // .proto brut (source de vérité gRPC, comme spec/edmx)
  grpcPackage  : String(200);   // package proto, ex. "smartypro.orders.v1"
}

// ÉTENDRE Endpoints : porter une méthode gRPC (service.method) ou un stub WireMock
extend entity Endpoints with {
  grpcService   : String(200);  // nom du service gRPC contenant la méthode
  streamingKind : String enum { unary; serverStream; clientStream; bidi };  // null pour REST/HTTP
}
```
`Endpoints.path`/`method`/`operationId` portent : gRPC → `path=/pkg.Service/Method`, `method='POST'`, `operationId=Method` ; WireMock → mappé 1:1 depuis le stub (`request.urlPath`/`method`). `Responses.body`/`statusCode`/`matchRule` accueillent les corps gRPC (JSON→message) et les `responseDefinition`/`bodyPatterns` WireMock. Aucune nouvelle entité — la composition existante suffit.

##### 3. Backend CAP
**a. Sniff** — étendre `srv/lib/detect.ts` :
```ts
export type SpecKind = 'openapi' | 'edmx' | 'wsdl' | 'proto' | 'wiremock' | 'unknown';
// proto : /^\s*syntax\s*=\s*["']proto[23]["']|^\s*(service|message)\s+\w+/m
// wiremock : JSON avec clé "mappings":[…] OU objet {request:{…},response:{…}}
```
**b. Routage import** — `srv/admin-service.ts onImportSpec` : ajouter deux branches déléguant à `importGrpc` / `importWiremock`.
**c. Actions** — `srv/admin-service.cds AdminService` :
```cds
action importGrpc(name : String, proto : LargeString) returns ImportResult;
action importWiremock(name : String, content : LargeString) returns ImportResult;  // accepte 1 stub ou collection
```
**d. Transforms** — nouveaux fichiers `srv/lib/proto-to-imposter.ts` et `srv/lib/wiremock-to-imposter.ts` (mêmes contrats purs/golden-testables que `openapi-to-imposter.ts`), retournant `{ endpoints, report }`. `proto-to-imposter` parse services/méthodes (lib `protobufjs` ou `@grpc/proto-loader`, déjà JS pur) ; `wiremock-to-imposter` traduit `request.urlPath/method/headers/bodyPatterns` → `matchRule` JSON (vocabulaire matchRule existant) et `response` → Responses.
**e. Génération config (DÉLÉGATION Imposter)** — étendre `srv/lib/model-to-imposter.ts` + `types.ts` :
- `ImposterConfig.plugin: 'rest' | 'grpc'` ; pour gRPC, émettre `plugin: grpc`, `protoFile: <slug>.proto`, `protoDirectory`, et `resources[].method`/`service` au lieu de path HTTP.
- `config-writer.ts writeServiceConfig` : écrire aussi le `.proto` à côté du `*-config.yaml` (le plugin grpc le lit sur disque).
- WireMock : deux options — (1) re-générer un `plugin: rest` à partir des Endpoints/Responses (chemin canonique, recommandé) ; (2) déléguer l'**import natif WireMock** d'Imposter en copiant la collection telle quelle dans le config-dir. Option (1) garde le modèle DB source de vérité (invariant `config-writer.ts`).
**f. Scaffold** — action optionnelle `scaffold()` invoquant `imposter scaffold` (via `supervisor.ts`) pour générer un squelette de réponses depuis un `.proto`/WSDL.

##### 4. Front Fiori Elements
- **Réutilisation directe** : l'action custom « Import spec » (`ext/ImportHandler.ts`) et `fragment/ImportDialog` fonctionnent **sans changement** — elles appellent déjà `/importSpec(...)` qui sniffe ; il suffit d'élargir l'accept du `FileUploader` à `.proto,.json` et un libellé i18n « .proto / WireMock inclus ».
- **Custom section par protocole** (manifest `controlConfiguration … facets`), sur le pattern de `fragment/ApiSection` :
  - `GrpcSection` (custom section, composant TS `ext/control/ProtoExplorer.ts`) : arbre services/méthodes en lecture, corps `.proto` rendu par **`ext/control/CodeEditor`** existant (Monaco, mode `protobuf`/`text`, read-only).
  - `WiremockSection` (custom section) : table FE annotation-driven des stubs importés (`@UI.LineItem` sur Endpoints filtrés par service) — pas de nouveau control.
- **Affichage conditionnel par protocole** : exposer les facets via `@UI.Facets` + critère sur `Services.protocol`. `ApiExplorer` (Swagger) reste masqué pour grpc.
- Type exact : 2 **custom sections** + 1 **custom control** (`ProtoExplorer`) ; réutilise `CodeEditor`, `ImportHandler`, `ImportDialog`. Zéro React/freestyle.

##### 5. Parcours utilisateur
1. List Report Projects → « Import spec » → glisser un `.proto` (ou un export WireMock `mappings.json`).
2. Le backend sniffe (`detect.ts`), route vers `importGrpc`/`importWiremock`, crée Project + Service (`protocol=grpc`/`rest`) + Endpoints/Responses.
3. Toast « Imported — N method(s)/stub(s) » ; refresh de la liste.
4. Ouverture de l'Object Page Service : la section `GrpcSection`/`WiremockSection` adéquate s'affiche (arbre méthodes ou table stubs).
5. L'utilisateur ajuste un corps de réponse / `matchRule`, lance `generateConfig` puis `deploy`.
6. `deploy` écrit le config-dir (gRPC : `*-config.yaml` + `.proto`), le mock répond sur `/m/<slug>` (gRPC sur le port/route gRPC d'Imposter).

##### 6. Critères d'acceptation testables
- C1 : `detectSpecKind` renvoie `'proto'` pour un `.proto` valide et `'wiremock'` pour `{mappings:[…]}` (tests unitaires, golden).
- C2 : `importGrpc` sur un `.proto` à 2 services / 5 méthodes crée 5 Endpoints (`method=POST`, `path=/pkg.Svc/M`, `streamingKind` correct) et 1 Service `protocol=grpc`.
- C3 : `importWiremock` sur une collection à 3 stubs crée 3 Endpoints + 3 Responses ; chaque `bodyPatterns/queryParameters` produit un `matchRule` JSON non vide.
- C4 : `model-to-imposter` émet `plugin: grpc` + `protoFile` ; `config-writer` écrit le `.proto` à côté du YAML.
- C5 : après `deploy`, un appel gRPC `unary` renvoie le corps mocké ; un appel WireMock-mappé matche bien sur header/query.
- C6 : un fichier non reconnu renvoie toujours 400 « Unrecognised document » (régression du chemin existant intacte).
- C7 : l'Object Page affiche `GrpcSection` ssi `protocol=grpc`.

##### 7. Découpage en lots (roadmap phase 4)
- **Lot 1 (M)** — WireMock : `detect.ts` + `wiremock-to-imposter.ts` + action `importWiremock` + `WiremockSection` (réutilise table FE). Le plus rentable (pur HTTP, plugin `rest` existant). Pas de runtime gRPC.
- **Lot 2 (L)** — gRPC : enum Protocol/SourceKind + `proto-to-imposter.ts` + extension `model-to-imposter`/`types.ts`/`config-writer` (écriture `.proto`) + `ProtoExplorer` + `GrpcSection`. Dépend de la dispo du plugin grpc dans le runtime déployé.
- **Lot 3 (S)** — scaffold (`imposter scaffold`) + i18n + accept FileUploader + golden tests croisés.
Taille globale **L**, **phase 4** (post-moat multi-protocole REST/OData/SOAP).

##### 8. Risques / écueils + add-ons requis
- **Plugin grpc = add-on Imposter v5** non garanti dans l'image CF actuelle : vérifier `IMPOSTER_PLUGIN_DIR`/version dans `deploy/` ; dégrader proprement (refuser l'import gRPC avec message clair si plugin absent).
- **Transport gRPC sur CF** : HTTP/2 / port dédié ≠ le proxy HTTP `/m/**` de `imposter-proxy.ts` — router le trafic gRPC séparément (route CF + `streamingKind`) ; le proxy actuel ne suffit pas.
- **Streaming** (server/client/bidi) : Imposter couvre surtout `unary` ; marquer les méthodes streaming comme partiellement supportées.
- **Parité WireMock** : sous-ensemble de matchers WireMock non couverts par `matchRule` → reporter en `report.skipped` (comme `openapi-to-imposter`).
- **`.proto` avec imports** : résoudre les `import` relatifs (un seul fichier vs arbre) — borner à un `.proto` autoporteur au Lot 2, multi-fichiers plus tard.
- Aucun service BTP nouveau requis ; coût d'hébergement inchangé (DB reste source de vérité, config-dir régénéré).

<a id="P36"></a>

#### `P36` — CORS Builder + Security Cockpit — pare-feu visuel (CORS, API-key, conditions de sécurité)

> Configurer CORS et les règles de sécurité du mock avec un formulaire et un test d'accès, plus simple qu'un fichier de config.

**Scores** : impact 3 · différenciation 2.7 · faisabilité 4 · **composite 15.4** — **M · 1–2 semaines** — **P1 · make it real**  
**Délègue à** : Imposter CORS + security (conditions/opérateurs sur headers/query)

##### 1. Pitch
Une custom section "Security" sur l'Object Page d'un Service qui édite CORS et les règles d'accès du mock via un formulaire, avec un testeur d'accès live (Permit/Deny) — fini le YAML `cors{}` / `security.conditions[]` écrit à la main. Reproduit fidèlement le CORS et le gate par clé d'une API exposée, le tout self-contained dans le data-plane.

##### 2. Modèle CDS (db/schema.cds)
Étendre `Services` et ajouter une composition (réutilise `Services`, aucune entité de contrôle parasite) :
```cds
extend entity Services with {
  corsEnabled     : Boolean default false;
  corsOrigins     : String(1000);             // CSV: "https://a.com,https://b.com" ou "*"
  corsMethods     : String(200);              // CSV: "GET,POST,OPTIONS"
  corsHeaders     : String(1000);             // CSV allow-headers
  corsCredentials : Boolean default false;
  corsMaxAge      : Integer default 0;
  apiKeyHeader    : String(80) default 'X-Api-Key';  // l'en-tête déjà câblé par défaut
  securityDefault : SecEffect default #Deny;  // policy globale du bloc security
  secConditions   : Composition of many SecurityConditions on secConditions.service = $self;
}
entity SecurityConditions : cuid {
  service  : Association to Services @mandatory;
  effect   : SecEffect default #Permit;       // Permit | Deny
  target   : SecTarget default #requestHeaders;// requestHeaders | queryParams
  key      : String(120) @mandatory;          // ex: X-Api-Key, region
  operator : SecOperator default #EqualTo;
  value    : String(400);
}
type SecEffect   : String enum { Permit; Deny };
type SecTarget   : String enum { requestHeaders; queryParams };
type SecOperator : String enum { EqualTo; NotEqualTo; Exists; NotExists; Contains; Matches };
```
`apiKey` (existant) reste la voie simple ; quand `secConditions` est non vide, il devient la première condition `Permit/requestHeaders/{apiKeyHeader}/EqualTo`.

##### 3. Backend CAP (srv)
- **admin-service.cds** — actions bound sur `Services` :
  - `action testAccess(headers : LargeString, queryParams : LargeString) returns { decision: String; matchedConditionId: UUID; reason: String; };` — évalue le bloc security **localement** (pas d'appel réseau) contre les `SecurityConditions` persistées, renvoie Permit/Deny + condition gagnante. Pure logique déterministe.
  - réutilise `generateConfig()` / `deploy()` existants pour matérialiser CORS + security dans la config Imposter.
- **srv/lib/model-to-imposter.ts** — étendre `BuildOptions` + `buildConfigFromModel` pour émettre :
  - `config.cors = { allowOrigins, allowMethods, allowHeaders, allowCredentials, maxAge }` (clés du bloc **CORS natif Imposter**).
  - `config.security = { default, conditions[] }` à partir des rows : chaque condition -> `{ effect, requestHeaders|queryParams: { [key]: <forme> } }`.
- **srv/lib/types.ts** — étendre `ImposterConfig` avec `cors?` et enrichir `ImposterSecurity.conditions[]` (ajouter `queryParams?`).
- **srv/lib/access-eval.ts** (NOUVEAU) — `evaluateAccess(secModel, reqHeaders, reqQuery): {decision, matchedConditionId, reason}` : moteur d'évaluation partagé entre `testAccess` et les tests unitaires, miroir exact de la sémantique Imposter (default + premier match l'emporte).
- **Capacité Imposter DÉLÉGUÉE** : `cors{}` natif et `security.conditions[]` (opérateurs sur headers/query). Aucun runtime maison côté CAP hormis l'évaluateur de prévisualisation.
- **Clés config Imposter** : `cors.allowOrigins/allowMethods/allowHeaders/allowCredentials/maxAge`, `security.default`, `security.conditions[].effect`, `security.conditions[].requestHeaders|queryParams`.

##### 4. Front Fiori Elements
- **Custom section** `Security` (Facet -> fragment), déclarée dans `app/admin/webapp/manifest.json` (`controlConfiguration` de l'Object Page Services, `placement After`/anchor existant), à côté de `ApiSection`.
- **Fragment** `ext/fragment/SecuritySection.fragment.xml` + handler TS `ext/fragment/SecuritySection.ts` (même pattern que `ApiSection.ts`) :
  1. **FieldGroup CORS** : `sap.m.Switch` (corsEnabled, corsCredentials) + `Input`/`MultiInput` (origins/methods/headers) + `StepInput` (maxAge). Annotation-driven via `@UI.FieldGroup` quand possible ; le toggle live reste dans le handler.
  2. **Table SecurityConditions** : Building Block `sap.fe.macros.Table` lié à la composition `secConditions`, colonnes annotation-driven `@UI.LineItem` ; les colonnes `operator`/`target`/`effect` exposées en `@Common.ValueList` (enums) — pas de custom control si l'enum suffit.
  3. **Custom control** `imposter.lab.admin.ext.control.AccessTester` (extends `sap.ui.core.Control`, TS, par composant) : 2 zones de saisie (headers/query au format clé:valeur), bouton "Tester l'accès" appelant `testAccess(...)`, et un `sap.m.ObjectStatus` vert/rouge (Permit/Deny) + ligne de raison. Wrappe uniquement des contrôles UI5 natifs.
- **Réutilisation** : pattern de `ApiSection.ts` (résolution du contexte, `bindContext("AdminService.testAccess(...)")`), `MessageToast` pour erreurs. Zéro React, zéro freestyle.

##### 5. Parcours
1. Ouvrir l'Object Page d'un Service -> section "Security".
2. Activer CORS, saisir origins/methods/headers, cocher credentials.
3. Définir la policy par défaut (Deny) + ajouter des conditions Permit (ex. `requestHeaders / X-Api-Key / EqualTo / <clé>`).
4. Cliquer "Tester l'accès", saisir des en-têtes/query -> voir Permit/Deny + condition gagnante, sans déployer.
5. `Generate config` puis `Deploy` -> CORS + security écrits dans la config Imposter et rechargés (auto-reload du data-plane).
6. Vérifier depuis un navigateur/Try-It que le pré-vol CORS passe et que la clé gate correctement.

##### 6. Critères d'acceptation testables
- AC1 : `buildConfigFromModel` émet un bloc `cors` correct (origins/methods/headers/credentials/maxAge) — golden test sur la config générée.
- AC2 : `n` `SecurityConditions` -> `n` entrées `security.conditions[]` (+ `default`), ordre préservé — golden test.
- AC3 : `testAccess` renvoie Permit pour un en-tête conforme à une condition Permit, Deny sinon, et identifie la `matchedConditionId` ; couvre `Exists/NotExists/Contains/Matches/EqualTo/NotEqualTo` (table de vérité en test unitaire sur `access-eval.ts`).
- AC4 : après `deploy`, une requête OPTIONS pré-vol renvoie les en-têtes `Access-Control-Allow-*` attendus (test live mock).
- AC5 : sans clé valide, le mock renvoie un refus ; avec clé valide, 200 (test live via proxy `/m/**`).
- AC6 : la section n'apparaît/ne s'active que de façon cohérente avec `protocol` (CORS/security s'appliquent à REST/OData ; pour SOAP, masquer CORS pré-vol non pertinent).

##### 7. Lots S/M/L + phase (taille globale M, phase 1)
- **S** : extend `Services` + entité `SecurityConditions` ; émission `cors{}` dans `model-to-imposter` + types ; FieldGroup CORS annotation-driven. (livrable visible vite)
- **M** : table `SecurityConditions` (Building Block) + émission `security.conditions[]` multi-conditions/opérateurs ; `access-eval.ts` + action `testAccess`.
- **L** : custom control `AccessTester` (UI5 TS) + parcours pré-vol live + golden/live tests complets.

##### 8. Risques / écueils + add-ons Imposter requis
- **Forme étendue security buggée** : le code existant (`srv/lib/types.ts`) documente que la forme `Header: { value, operator }` provoque un NPE au runtime en Imposter 4.9.2. Mitigation : pour `operator=EqualTo` émettre la **forme simple** `requestHeaders: { Header: value }` (éprouvée) ; n'émettre la forme étendue que pour `Exists/Contains/Matches` après validation de version, sinon dégrader vers la forme simple et signaler dans l'UI les opérateurs non supportés. Garder un mapping testé opérateur -> syntaxe.
- **CORS credentials + origin `*`** : interdiction navigateur de `allowCredentials:true` avec `*` ; valider côté CAP et avertir dans le formulaire.
- **`queryParams` comme cible security** : vérifier la prise en charge réelle par le moteur ; à défaut, restreindre `target` à `requestHeaders` (et masquer l'option) pour ne pas promettre une capacité absente.
- **`testAccess` ≠ runtime** : l'évaluateur CAP doit rester un strict miroir de la sémantique Imposter (default + premier match) ; tout écart trompe l'utilisateur. Couvrir par tests partagés et, en complément optionnel, un mode "test réel" rejouant via le proxy `/m/**` (déjà en place) plutôt que l'évaluateur local.
- **Add-ons Imposter requis** : aucun plugin externe ; uniquement les capacités natives **CORS** et **security (conditions/opérateurs sur headers/query)** déjà présentes dans le moteur, plus l'auto-reload pour appliquer à chaud après `deploy`.

### 3.4 Test, contract testing, CI/CD, chaos engineering (6)

*Faire du mock un actif de qualité d'intégration : contrat exécutable (entre artefacts), gates CI, régression, chaos engineering, scénarios CPI rejouables.*

<a id="P44"></a>

#### `P44` — Webhook & Callback Simulator — le mock rappelle votre iFlow (async, OData change events, SOAP one-way) ⭐

> Votre intégration attend un callback asynchrone de S/4 ? Le mock le déclenche : il rappelle votre endpoint CPI après délai, avec le payload corrélé, et trace l'aller-retour.

**Scores** : impact 4.3 · différenciation 5 · faisabilité 2.7 · **composite 21.3** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Imposter steps remote (HTTP sortant) + capture + interceptors RESPONSE_SENT + templating, CAP SSE/polling  
**Risques** : Réseau sortant depuis CF (egress) à autoriser ; corrélation robuste requête<->callback ; restreindre les cibles (SSRF).

##### 1. Pitch
Une `Response` peut, après réponse, **rappeler de façon asynchrone une URL fournie par l'appelant** (le consommateur sous test) avec un payload templaté et corrélé. Le mock cesse d'être purement réactif : il **INITIE** des appels sortants déterministes vers le seul endpoint que l'utilisateur configure, et trace l'aller-retour.

##### 2. Modèle CDS (réutilise Projects/Services/Endpoints/Responses/ConfigVersions)
```cds
// Étend Responses (déjà existant) — compositions enfants
extend entity Responses with {
  callbacks : Composition of many Callbacks on callbacks.response = $self;
}

entity Callbacks : cuid {                       // sous Responses
  response       : Association to Responses;
  enabled        : Boolean default true;
  seq            : Integer;                      // ordre d'émission
  // source de l'URL cible, l'URL est fournie par le consommateur sous test
  targetUrlFrom  : String enum { header; body; query; fixed };
  targetUrlExpr  : String;                       // header name | jsonPath/xPath | query param | URL fixe
  targetUrlAllow : String;                       // glob/regex allow-list (anti-SSRF)
  method         : String enum { POST; PUT; PATCH; GET } default 'POST';
  contentType    : String default 'application/json';
  headersTemplate: LargeString;                  // JSON, valeurs templatées ${...}
  bodyTemplate   : LargeString;                  // payload templaté ${request.*}/${stores.*}/${random.*}/${fake.*}
  delayMs        : Integer default 0;            // délai avant émission
  correlationFrom: String;                       // jsonPath/header -> capture corrélation
  maxRetries     : Integer default 0;
  emissions      : Composition of many CallbackEmissions on emissions.callback = $self;
}

entity CallbackEmissions : cuid {               // journal (ring-buffer borné, read-only en FE)
  callback      : Association to Callbacks;
  serviceId     : UUID;
  firedAt       : Timestamp;
  targetUrl     : String;
  method        : String;
  requestBody   : LargeString;
  status        : Integer;                       // code HTTP retourné par le consommateur
  responseBody  : LargeString;
  latencyMs     : Integer;
  correlationId : String;
  attempt       : Integer;
  outcome       : String enum { sent; failed; blocked };  // blocked = URL hors allow-list
}
```
Actions (`AdminService`, bound) : `Responses.previewCallback(sampleRequest)` (dry-run, rend l'URL résolue + body templaté sans émettre), `Responses.testCallback(sampleRequest, targetUrl)` (émission réelle vers l'URL de test fournie), `Callbacks.toggle()`. Snapshot config via `generateConfig`/`deploy` existants → `ConfigVersions`.

##### 3. Backend CAP
- **Capacité Imposter DÉLÉGUÉE** (cœur, pas de code custom de réseau) :
  - `steps` type **remote** (HTTP sortant) déclenchés après la réponse, en phase `RESPONSE_SENT` via **interceptor** `continueToNext`.
  - **capture** (jsonPath/xPath + header/query) de la requête initiale vers un **store** nommé → corrélation (`correlationId`, `targetUrl`).
  - **templating** `${request.body...}` `${request.headers...}` `${stores.<name>...}` `${random.*}` `${fake.*}` (Datafaker) pour body/headers du callback — 100% déterministe et self-contained.
  - **delay** géré par `step.delay`/`response.delayMs` ; retries par config de step.
- **Fichiers `srv/lib/*`** :
  - `srv/lib/callbacks-to-imposter.ts` (nouveau) : compile chaque `Callbacks` en bloc `steps:[{type:remote,url:<templaté>,method,headers,content,delay}]` + l'`interceptor` RESPONSE_SENT + les `capture` de corrélation. Résout `targetUrlFrom` → expression Imposter (`${context.request.headers.X}`, `${stores.req.field}`, fixe). Émet l'allow-list en garde de script (court-circuit `outcome=blocked` si l'URL ne matche pas `targetUrlAllow`).
  - `srv/lib/model-to-imposter.ts` / `config-writer.ts` : invoquer `callbacks-to-imposter` lors de `generateConfig`.
- **Handler `srv/server.ts`** : endpoint interne `POST /admin/ingestCallback` que le step remote/interceptor appelle pour journaliser chaque émission → `INSERT CallbackEmissions` (via `cds.spawn`, non bloquant). **SSE** `GET /admin/callbackstream` (EventSource, pas de WebSocket — conforme CAP) qui pousse les émissions en live. `previewCallback`/`testCallback` rejouent la compilation contre un échantillon et, pour `testCallback`, émettent via le step remote vers l'URL **de test fournie par l'utilisateur** (validée contre l'allow-list).
- **Clés config Imposter émises** : `resources[].response.delayMs`, `resources[].steps[]` (`type:remote`, `url`, `method`, `headers`, `content`), `interceptors[]` (`phase:RESPONSE_SENT`, `continueToNext:true`), `capture{}` (jsonPath/xPath → store), `system.stores`.

##### 4. Front Fiori Elements (annotation-driven + extensions composant TS)
- **Custom section** `Callbacks` sur l'Object Page `Responses` : Facet → table **annotation-driven** `@UI.LineItem` sur `Callbacks` (colonnes `seq`, `enabled`, `method`, `targetUrlFrom`, `delayMs`, `maxRetries`). Édition inline ; `targetUrlFrom`/`method` en `@Common.ValueList`/enum. **Aucun control custom requis pour l'édition** (pure annotation).
- **Custom control** `imposter.lab.admin.ext.control.JourneyTimeline` (TS, **réutilisable**, wrappe `sap.m.Timeline`) : affiche la timeline corrélée requête → callback(s) → réponse du consommateur, alimentée par SSE. **Réutilise `CodeEditor`** (Monaco) pour éditer `bodyTemplate`/`headersTemplate` (JSON/XML, prettify + coloration déjà en place) en custom control dans la section.
- **Custom action FE** `@UI.DataFieldForAction` → `testCallback` / `previewCallback` (dialog `FileUploader`/`Input` pour coller un `sampleRequest` et l'URL de test). Sortie du preview rendue dans `CodeEditor` (URL résolue + body templaté).
- **Réutilise le live log** : la section consomme le même flux SSE / pattern click-to-replay ; `CallbackEmissions` exposée en List Report enfant `@readonly` (`@UI.LineItem` + `Criticality` sur `outcome`).
- Visibilité de la section conditionnée si la `Response` a des callbacks ou tout protocole (REST/OData one-way/SOAP one-way).

##### 5. Parcours
1. Sur une `Response`, ouvrir la section **Callbacks**, ajouter une ligne : choisir `targetUrlFrom=header`, `targetUrlExpr=X-Callback-Url`, `delayMs=2000`, `bodyTemplate` (Monaco) avec `${request.body.orderId}`, `correlationFrom=$.orderId`, renseigner `targetUrlAllow`.
2. **Preview** : coller un échantillon de requête → voir l'URL résolue + body templaté sans émission.
3. `generateConfig` → `deploy` (snapshot `ConfigVersions`).
4. Le consommateur sous test appelle le mock via `/m/**` en fournissant son URL de callback ; le mock répond immédiatement, puis après le délai **rappelle l'URL du consommateur** avec le payload corrélé.
5. La **timeline** (SSE) montre requête → émission → statut retourné ; `CallbackEmissions` journalise tout, rejouable.

##### 6. Critères d'acceptation testables
- Une `Response` avec un `Callback` `delayMs=N` provoque, ~N ms après la réponse, **un POST** vers l'URL dérivée de la requête, avec body templaté correct (variables `${request.*}` substituées).
- `correlationId` présent dans `CallbackEmissions` et identique à la valeur capturée dans la requête initiale.
- URL hors `targetUrlAllow` → **aucune émission**, `outcome=blocked` journalisé (test anti-SSRF).
- `previewCallback` rend l'URL+body **sans** appel sortant ; `testCallback` émet une fois vers l'URL de test et journalise `status`/`latencyMs`.
- `maxRetries>0` + cible renvoyant 5xx → N+1 tentatives journalisées puis `outcome=failed`.
- La timeline FE affiche en live (SSE) chaque émission ; `CallbackEmissions` est requêtable en OData V4 (`$filter` sur `correlationId`).
- Multi-protocole : callback déclenchable depuis une `Response` REST, OData (change-event simulé) et SOAP one-way.

##### 7. Lots S/M/L + phase (phase 3, taille globale L)
- **S** — Modèle CDS (`Callbacks`/`CallbackEmissions`) + `callbacks-to-imposter.ts` émettant un step remote fixe (`targetUrlFrom=fixed`) + `delayMs` ; journalisation via `ingestCallback`.
- **M** — Résolution dynamique d'URL (`header`/`body`/`query`), capture + corrélation (stores), templating body/headers, allow-list anti-SSRF, section FE annotation-driven + `testCallback`/`previewCallback`.
- **L** — `JourneyTimeline` (sap.m.Timeline) + SSE live, retries, multi-callbacks ordonnés (`seq`), variantes OData change-event / SOAP one-way, réutilisation du live log click-to-replay.

##### 8. Risques / écueils + add-ons Imposter requis
- **Egress réseau depuis Cloud Foundry** : autoriser les appels sortants du data-plane vers l'URL **du consommateur sous test uniquement** ; vérifier la politique de sortie CF.
- **SSRF** : `targetUrlAllow` (glob/regex) obligatoire + garde en script GraalVM avant le step remote (court-circuit `blocked`) ; pas d'URL arbitraire non listée.
- **Corrélation robuste** requête↔callback : capture déterministe (jsonPath/xPath) vers store nommé, clé `correlationId` injectée en header `X-Imp-Corr`.
- **SSE derrière l'App Router BTP** : vérifier buffering/keep-alive ; tronquer les bodies volumineux dans `CallbackEmissions` (ring-buffer + job de purge).
- **Timing/délai** : s'appuyer sur `step.delay` natif Imposter, pas de timer custom dans CAP.
- **Add-ons Imposter requis** : plugin `steps` **remote** (HTTP sortant) activé, `interceptors` phase `RESPONSE_SENT`, `capture` + `stores` (in-mem suffisant), `templating` Datafaker `${fake.*}`. Rien d'externe au-delà.

<a id="P45"></a>

#### `P45` — Assertion Studio — constructeur d'assertions de contrat sans code, REST + OData + SOAP

> Construisez vos assertions de contrat à la souris (jsonPath, xPath, schéma, latence) dans un éditeur unifié qui parle JSON, XML SOAP et OData — zéro script.

**Scores** : impact 4 · différenciation 4.7 · faisabilité 3 · **composite 20.4** — **L · plusieurs semaines** — **P2 · le moat**  
**Délègue à** : Matchers/opérateurs Imposter (jsonPath/xPath+namespaces), validation OpenAPI Imposter, scripting GraalVM, presets fake-data SAP, seed db/data CSV, custom control UI5  
**Risques** : Éviter de réimplémenter un mini-langage : rester aligné sur le vocabulaire Imposter ; ergonomie XML/namespaces non triviale ; catalogue de règles SAP à curer (faux positifs -> profils paramétrables).

##### 1. Pitch
Construisez vos assertions de contrat à la souris (jsonPath, xPath+namespaces, schéma, latence, statut, header, conformité métier SAP) dans un éditeur UI5 unifié qui s'adapte au protocole — zéro script. C'est le pendant « vérification » du rule builder de matching, réutilisable partout où l'on juge une réponse mockée.

##### 2. Modèle CDS (db/schema.cds)
Entité **partagée** et neutre, rattachée par scope, plus catalogue de conformité seedé en CSV.
```cds
entity Assertions : cuid {                 // composant réutilisable, attaché par scope
  service     : Association to Services;   // contexte protocole (rest|soap|odata)
  endpoint    : Association to Endpoints;  // optionnel
  response    : Association to Responses;  // optionnel (assertion d'une Response donnée)
  scope       : String enum { endpoint; step; check; diff };
  kind        : String enum { jsonPath; xPath; schema; latency; status; headerExists; conformance };
  target      : String;                    // expression jsonPath/xPath, nom de header, ou champ
  operator    : String enum { EqualTo; NotEqualTo; Exists; NotExists; Contains; NotContains; Matches; NotMatches; LessThan; GreaterThan };
  expected    : LargeString;               // valeur/regex/budget attendu (JSON si composite)
  xmlNs       : LargeString;               // map namespaces SOAP (JSON), si kind=xPath
  conformanceRule : Association to ConformanceRules;  // si kind=conformance
  seq         : Integer;
  enabled     : Boolean default true;
}
extend Responses with { assertions : Composition of many Assertions on assertions.response = $self; }
extend Endpoints with { assertions : Composition of many Assertions on assertions.endpoint = $self; }

entity ConformanceProfiles : cuid { name:String; vendor:String; rules:Composition of many ConformanceRules on rules.profile=$self; }  // seed CSV
entity ConformanceRules : cuid {           // catalogue métier SAP, seedé db/data CSV
  profile:Association to ConformanceProfiles;
  code:String;          // BUKRS_LEN4, IBAN_VALID, CURRENCY_ISO, AMT_NET_TAX_GROSS, DATE_ORDER
  label:String; kind:String enum{ regex; length; iso; expr };
  pattern:String;       // regex/longueur, ou expression inter-champs (GraalVM)
  severity:String enum{ error; warn };
}
```
Actions sur **AdminService** :
```cds
action testAssertion(assertionId:UUID, sampleResponse:LargeString) returns AssertionResult;     // dry-run sur échantillon collé
action evaluateAssertions(scopeId:UUID, scope:String) returns array of AssertionResult;          // batch sur un endpoint/response
action seedConformance() returns Integer;                                                        // (re)charge le catalogue depuis CSV
```
`AssertionResult { assertionId; passed:Boolean; actual:LargeString; message:String; severity:String }`. **Aucune** entité d'orchestration nouvelle requise : Assertions est consommable plus tard par Scenarios/ConfigVersions existants.

##### 3. Backend CAP
- **Handlers** (`srv/admin-service.ts`) : `testAssertion`/`evaluateAssertions` exécutent l'assertion en pur déterministe contre l'échantillon fourni ou contre la réponse mock obtenue via le proxy local **/m/\*\*** (gate X-Api-Key transparent). Aucun appel sortant vers un système tiers.
- **Capacité déléguée** : on ne réimplémente pas un moteur d'assertion. On mappe chaque `kind` sur le vocabulaire natif déjà utilisé pour le matching :
  - `jsonPath`/`xPath` → opérateurs Imposter (`EqualTo/NotEqualTo/Exists/NotExists/Contains/NotContains/Matches/NotMatches`) ; xPath transporte `xmlNamespaces`.
  - `schema` → **validation OpenAPI native d'Imposter** (la réponse mock est validée contre la `spec` du Service).
  - `latency` → mesure `delayMs`/temps proxy ; `status` → code HTTP ; `headerExists` → présence header.
  - `conformance` (cohérences inter-champs : `montant net+taxe=brut`, `dates ordonnées`, IBAN, BUKRS 4 chars, devise ISO) → **scripting GraalVM** (`respond()`/expression) à partir de `ConformanceRules`, et réutilisation des presets SAP pour valider les formats.
- **Fichiers** :
  - `srv/lib/assertion-eval.ts` : `evaluate(assertion, ctx)` — dispatch par `kind`, normalise en `AssertionResult` ; pour `jsonPath`/`xPath`, délègue aux matchers, pour `conformance` compile la règle en snippet GraalVM.
  - `srv/lib/assertion-to-imposter.ts` : sérialise une Assertion vers le bloc matching/validation/script Imposter (réutilisé plus tard par les compilateurs existants `model-to-imposter.ts`).
  - `srv/lib/sap-conformance.ts` : charge le catalogue (CSV `db/data`), fournit IBAN/BUKRS/Waers validators (réutilise `srv/lib/sap-presets.ts`).
  - Seed : `db/data/imposter.lab-ConformanceProfiles.csv` + `-ConformanceRules.csv` (pattern db/data déjà en place).
- **Clés config Imposter mobilisées** : `resources[].response.statusCode`, blocs `matching` (`requestBody`/`responseBody` jsonPath/xPath + `xmlNamespaces` + opérateurs), `validation: { request:/response: log|fail }` pour `kind=schema`, `steps`/`script` GraalVM pour `conformance`. Tout est généré, jamais écrit à la main par l'utilisateur.

##### 4. Front Fiori Elements (FE + extensions composant TS)
- **Custom control TS** : `imposter.lab.admin.ext.control.AssertionBuilder` (extends `sap.ui.core.Control`, **pas** de react-querybuilder). Wrappe `sap.ui.layout.form.Form` + `sap.m.Select`/`Input`/`ComboBox`. S'adapte au `protocol` du Service : REST/OData → cible `jsonPath` + `status`/`headerExists`/`latency` ; SOAP → cible `xPath` + éditeur de namespaces. Pour `conformance`, un `@Common.ValueList` sur `ConformanceRules` propose le catalogue SAP (recherche typée par `code`/`label`).
- **Custom section** : `ext/fragment/AssertionsSection` (Facet → fragment) sur l'Object Page **Service** ET sur l'Object Page **Response**, hébergeant `AssertionBuilder` + une `sap.ui.table`/Building Block `sap.fe.macros.Table` listant les Assertions (annotation-driven, `@UI.LineItem` avec `Criticality` pass/fail).
- **Réutilisation** : pour `kind=schema`/`xPath`, brancher le **CodeEditor** existant (`ext/control/CodeEditor.ts`, Monaco) afin d'afficher l'échantillon collé et la réponse mock prettifiée ; mode « tester » réutilise le proxy **/m/\*\*** déjà câblé (comme `ApiSection`). L'`ApiExplorer` reste disponible côté `ApiSection` pour générer l'échantillon.
- **Custom action FE** : `@UI.DataFieldForAction` « Tester l'assertion » et « Évaluer tout » (bound `testAssertion`/`evaluateAssertions`) ; résultat rendu en `MessageStrip`/colonne `Criticality`. Handler d'action minimal dans un contrôleur d'extension TS (`ext/AssertionHandler.ts`), aucune logique inline freestyle.
- **Annotations** : `@UI.SelectionFields(kind, scope)`, `@UI.LineItem`(target, operator, expected, Criticality), `@Common.ValueList` sur `operator`, `kind` et `conformanceRule`.

##### 5. Parcours
1. Sur l'Object Page d'un Service (ou d'une Response), ouvrir la section **Assertions**.
2. L'`AssertionBuilder` détecte le protocole et propose les cibles pertinentes (jsonPath / xPath+namespaces).
3. Composer une règle (ex. `$.order.status` EqualTo `accepted` ; `//soap:Fault` NotExists ; schéma OpenAPI respecté ; latence < budget ; header `X-Total-Count` Exists).
4. Ajouter optionnellement une règle de conformité métier SAP depuis le catalogue (BUKRS 4 chars, IBAN valide, net+taxe=brut).
5. Cliquer « Tester » : la réponse mock est obtenue via /m/\*\* (ou un échantillon collé), évaluée, et chaque assertion s'affiche pass/fail avec la valeur réelle.
6. Sauvegarder : les Assertions persistent en composition et restent réutilisables (scope step/check/diff) par les briques d'orchestration existantes.

##### 6. Critères d'acceptation testables
- Une assertion `jsonPath` `EqualTo` passe vert quand la réponse mock matche, rouge sinon, avec `actual` renseigné.
- Une assertion SOAP `xPath` `//soap:Fault` `NotExists` avec namespace déclaré évalue correctement sur une enveloppe sans fault (pass) et avec fault (fail).
- `kind=schema` échoue lorsqu'un champ obligatoire de la spec OpenAPI manque dans la réponse mock (délégué à la validation native).
- `kind=latency` échoue si le temps mesuré dépasse `expected` (budget) ; `kind=status`/`headerExists` cohérents.
- `kind=conformance` : `AMT_NET_TAX_GROSS` rouge si `net+taxe≠brut` ; `BUKRS_LEN4` rouge sur 3 chars ; `IBAN_VALID` rouge sur IBAN invalide.
- `seedConformance` charge ≥ 5 règles depuis le CSV et les expose en `@Common.ValueList`.
- `AssertionBuilder` n'affiche **jamais** de cible xPath pour un Service REST/OData et inversement (adaptation protocole vérifiée).
- Le contrôle ne contient ni React ni freestyle ; il s'instancie isolément dans un test UI5 (composant testable).

##### 7. Lots S/M/L + phase
- **S** : entité `Assertions` + `kind ∈ {jsonPath, status, headerExists, latency}` ; handler `testAssertion` ; section + `AssertionBuilder` minimal REST/OData. (phase 2)
- **M** : `kind=schema` (validation OpenAPI native) + `kind=xPath` SOAP avec éditeur de namespaces ; `evaluateAssertions` batch + colonne Criticality. (phase 2)
- **L** : `kind=conformance` + catalogue `ConformanceProfiles/Rules` seedé CSV + compilation GraalVM des cohérences inter-champs ; réutilisation par scope step/check/diff. (phase 2)
Taille globale : **L**, phase **2**.

##### 8. Risques / écueils + add-ons Imposter requis
- **Ne pas réimplémenter un mini-langage** : rester strictement aligné sur le vocabulaire des opérateurs/matchers Imposter ; `assertion-to-imposter.ts` est la seule frontière de traduction.
- **Ergonomie XML/namespaces** non triviale : fournir un éditeur de map namespaces dédié et pré-remplir depuis le WSDL du Service (`/_wsdl`).
- **Catalogue de règles SAP** sujet aux faux positifs → règles regroupées en **profils paramétrables** (`ConformanceProfiles`), `severity` error/warn, activables/désactivables par assertion.
- **Cohérences inter-champs** : déléguées à GraalVM (déterministe, self-contained), aucune dépendance externe.
- **Add-ons Imposter requis** : activer la **validation OpenAPI** (`validation: response: log/fail`) pour `kind=schema` ; exposer les **matchers responseBody jsonPath/xPath + xmlNamespaces** ; activer le **scripting GraalVM** pour `kind=conformance`. Le mock reste pur et autonome : toute évaluation se fait sur des réponses générées localement ou des échantillons fournis par l'utilisateur, sans aucun appel sortant.

<a id="P42"></a>

#### `P42` — imposter-lab verify — gate CI as-code + export Postman/Playwright

> Un seul `npx imposter-lab verify ./project.iml.yaml` dans votre pipeline CPI rejoue scénarios, contrats et goldens et fait échouer le build ; et exporte la collection Postman/Playwright équivalente.

**Scores** : impact 4 · différenciation 4.3 · faisabilité 3 · **composite 19.6** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : Imposter up --auto-restart + /system/status, harness JVM (test/engine), supervisor.ts, validation OpenAPI Imposter, matchRule JSON, export YAML CAP, Monaco aperçu  
**Risques** : Distribution npm + parité engine local vs CF ; format JUnit/SARIF à stabiliser ; OData/SOAP moins idiomatiques en Playwright.

##### 1. Pitch
Une CLI npm `npx imposter-lab verify ./project.iml.yaml` qui, dans un pipeline CPI, boote l'engine Imposter en local, rejoue scénarios/contrats/goldens et fait échouer le build (JUnit/SARIF + exit code), avec export de la collection Postman v2.1 et de la suite Playwright TS équivalentes — le mock devient un artefact de test versionné à côté des iFlows.

##### 2. Modèle de données CDS (db/schema.cds)
Réutilise `Projects/Services/Endpoints/Responses/ConfigVersions`. À AJOUTER :
```cds
// Scénario de vérification (rejouable mock OU réel) — pré-requis de P42
entity Scenarios : cuid, managed {
  service     : Association to Services @mandatory;
  name        : String(120) @mandatory;
  method      : HttpMethod default #GET;
  path        : String(400) @mandatory;     // chemin relatif au basePath
  requestBody : LargeString;
  headers     : LargeString;                 // JSON
  // assertions dérivées 1:1 du matchRule de la Response attendue
  expect      : LargeString;                 // JSON: {status, jsonPath:{...}, headers:{...}}
}
// Étendre Services avec une projection d'export (pas de nouvelle persistance requise)
extend Services with { lastVerifyReport : LargeString; } // dernier rapport JUnit/SARIF (cache)
```
AdminService (srv/admin-service.cds), actions bound sur `Services` + unbound :
```cds
entity Services ... actions {
  action exportProject(format : String) returns LargeString;          // 'yaml' → project.iml.yaml
  action generateCollection(format : String) returns LargeString;     // 'postman' | 'playwright'
  action verify() returns LargeString;                                 // rapport JUnit (synchro, pour la GUI)
};
entity Scenarios as projection on db.Scenarios;
```

##### 3. Backend CAP
- **srv/lib/iml-export.ts** (NOUVEAU) — `serializeProject(service): string` (pipeline-as-YAML : services + endpoints + responses + scenarios + matchRule) ; symétrique d'un `parseProject(yaml)` consommé par la CLI. Réutilise les types de `srv/lib/types.ts` et `buildConfigFromModel` (model-to-imposter.ts).
- **srv/lib/collection-export.ts** (NOUVEAU) — `toPostman(service): object` (v2.1, Newman-ready), `toPlaywright(service): string` (suite TS). Mappe chaque `Scenarios.expect`/`Responses.matchRule` JSON → assertions (`pm.test`/`expect`). Pur, sérialisation TS, zéro dépendance runtime.
- **srv/lib/verify-runner.ts** (NOUVEAU) — `runVerify(configDir, scenarios): VerifyResult` : réutilise `startImposter()` de **test/engine/harness.ts** (déjà capable de booter le vrai jar et poller `/system/status`), rejoue les `Scenarios` via `fetch`, compare aux assertions, agrège en JUnit/SARIF. Le handler CAP `verify()` réutilise `regenerateConfigDir` (config-writer.ts) puis `runVerify`.
- **bin/imposter-lab.ts** (NOUVEAU, package npm séparé `imposter-lab`, champ `bin`) — commande `verify` : lit le YAML (`parseProject`), boote via **harness.ts** `startImposter` (`up --auto-restart` + ready `/system/status`), appelle `runVerify`, écrit `report.junit.xml`/`report.sarif`, `process.exit(redGate ? 1 : 0)`. Commande `export`/`gen-collection` réutilisant les libs.
- **Délégué Imposter/CAP** : engine boot + reload (`up --auto-restart`), `/system/status` (readiness), validation OpenAPI Imposter (`validation: fail` comme schéma de référence), proxy `/m/**` existant (imposter-proxy.ts) pour cibler le mock vivant ; matchRule JSON → assertions. Aucune clé Imposter nouvelle générée (consomme la config existante).
- **CI** : fichier d'exemple `.github/workflows/imposter-lab-verify.yml` (étape `npx imposter-lab verify`, upload du JUnit).

##### 4. Front Fiori Elements
Minimal, dans la doctrine (zéro React) :
- **custom action** FE `exportVerify` sur l'Object Page Service (`manifest.json controlConfiguration.actions`) ouvrant un fragment dialog calqué sur **ImportDialog.fragment.xml** + **ImportHandler.ts** → nouveau **app/admin/webapp/ext/ExportHandler.ts** (`sap.ui.core.mvc.ControllerExtension`). Le dialog (sap.m.SegmentedButton : YAML / Postman / Playwright) appelle `exportProject`/`generateCollection`.
- **Aperçu** du `project.iml.yaml`/collection dans le **CodeEditor** existant (ext/control/CodeEditor.ts, Monaco, déjà prettify) en lecture seule — réutilisation directe, pas de nouveau control.
- **custom action** `verifyService` (toast vert/rouge) appelant `verify()` ; le rapport JUnit s'affiche dans un onglet du CodeEditor.
- Boutons « Copier la commande CI » (sap.m.Button + clipboard) et « Télécharger project.iml.yaml » (Blob download) dans le même fragment.
- Édition des **Scenarios** : List Report standard annotation-driven (`@UI.LineItem`/`@UI.Facets`) sur `Scenarios`, aucune extension custom.

##### 5. Parcours utilisateur
1. L'intégrateur ouvre un Service, ajoute 1..n **Scenarios** (path/méthode/body + assertions) ou les laisse auto-dérivés des `matchRule`.
2. Il clique « Vérifier » → toast vert/rouge + rapport JUnit dans le CodeEditor.
3. Il clique « Exporter » → choisit YAML, télécharge `project.iml.yaml`, le commite à côté de ses iFlows.
4. Il copie la commande CI et colle le workflow GitHub Actions fourni.
5. À chaque push, `npx imposter-lab verify` boote l'engine, rejoue, publie le JUnit ; gate rouge = build cassé.
6. Optionnel : « Exporter les tests » → collection Postman (Newman) ou suite Playwright, pointable sur le mock OU le réel S/4.

##### 6. Critères d'acceptation testables
- `verify()` retourne un JUnit valide ; exit code = 1 si au moins une assertion échoue, 0 sinon (test sur harness existant, gardé par `findRuntime()`).
- `exportProject('yaml')` round-trip : `parseProject(serializeProject(s))` reproduit endpoints/responses/scenarios à l'identique.
- `generateCollection('postman')` produit un JSON v2.1 validé par le schéma Postman ; `newman run` passe contre le mock.
- `generateCollection('playwright')` produit un `.spec.ts` qui compile (tsc) et passe `playwright test` contre le mock.
- Une `Response.matchRule {jsonPath:{$.id:42}}` génère l'assertion Postman/Playwright correspondante (test de mapping unitaire dans **test/transform.test.ts**).
- CLI absente de runtime JVM → message clair + skip propre (parité avec `findRuntime → null`).

##### 7. Découpage en lots
- **S** — entité `Scenarios` + projection + List Report annotation-driven (phase 3, pré-requis ; aligné P41).
- **M** — `iml-export.ts` + `exportProject` + `ExportHandler.ts`/dialog + aperçu CodeEditor (phase 3).
- **M** — `collection-export.ts` + `generateCollection` (Postman puis Playwright) (phase 3).
- **L** — `verify-runner.ts` + `bin/imposter-lab.ts` (package npm, JUnit/SARIF, distribution) + workflow GitHub Actions (phase 3, cœur P42).

##### 8. Risques / écueils + add-ons requis
- **Parité engine local vs CF** : la CLI doit booter le même jar `imposter-4.9.2.jar` que **harness.ts** (vars `IMPOSTER_JAVA`/`IMPOSTER_JAR`) ; documenter le téléchargement (le harness skippe si absent).
- **Distribution npm** : publier un paquet `imposter-lab` autonome (réutilise les libs `srv/lib/*` via build TS partagé ; éviter de bundler CAP).
- **Format JUnit/SARIF à stabiliser** : figer un schéma minimal consommable par Azure DevOps/GitHub/Jenkins ; tests de non-régression sur le XML.
- **OData/SOAP moins idiomatiques en Playwright** : pour SOAP/$batch, générer des requêtes brutes (body XML / multipart) plutôt que des helpers REST ; baliser comme « best-effort » et privilégier Postman/Newman pour ces protocoles.
- **Add-ons** : aucun service BTP nouveau requis (CLI hors plateforme) ; côté contrôle, `up --auto-restart` + `/system/status` + validation OpenAPI Imposter, proxy `/m/**` et `regenerateConfigDir` existants. Auth CLI vers le control-plane (si `verify` distant) = token XSUAA BTP.

Fichiers réels concernés : `db/schema.cds`, `srv/admin-service.cds`, `srv/lib/model-to-imposter.ts`, `srv/lib/config-writer.ts`, `srv/lib/imposter-proxy.ts`, `srv/lib/types.ts`, `test/engine/harness.ts`, `app/admin/webapp/ext/ImportHandler.ts`, `app/admin/webapp/ext/fragment/ImportDialog.fragment.xml`, `app/admin/webapp/ext/control/CodeEditor.ts` ; NOUVEAUX : `srv/lib/iml-export.ts`, `srv/lib/collection-export.ts`, `srv/lib/verify-runner.ts`, `bin/imposter-lab.ts`, `app/admin/webapp/ext/ExportHandler.ts`.

<a id="P41"></a>

#### `P41` — Golden Snapshots & Replay — fige les réponses, rejoue le passé, diff de régression visuel

> Chaque déploiement fige un 'golden' de toutes les réponses ; rejouez 1000 requêtes capturées contre la nouvelle config et voyez exactement ce qui a changé, champ par champ.

**Scores** : impact 4 · différenciation 4 · faisabilité 3 · **composite 19** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : ConfigVersions immuables, record/replay Imposter, proxy /m/** existant, RequestEvents, Monaco diff wrappé  
**Risques** : Choisir le jeu de requêtes canoniques ; diff XML/SOAP verbeux ; requêtes mutantes -> mode dry-run/store isolé/reset avant replay.

##### 1. Pitch
À chaque `deploy()`, Imposter Lab fige un « golden » de toutes les réponses canoniques rattaché à la `ConfigVersion` (déjà immuable) ; on rejoue ensuite des centaines de requêtes capturées contre la nouvelle config et on voit, champ par champ (jsonPath/xPath), exactement ce qui a changé entre deux révisions — une suite de non-régression vivante, SAP-aware (REST/OData/SOAP).

##### 2. Modèle de données CDS (`db/schema.cds`)
On étend `ConfigVersions` et on ajoute 4 entités. `RequestEvents` n'existe pas encore : à créer.
```cds
// Trafic réel historisé (alimenté par interceptor Imposter capture, cf. §3)
entity RequestEvents : cuid, managed {
  service     : Association to Services @mandatory;
  method      : HttpMethod;
  path        : String(400);
  queryString : String(2000);
  reqHeaders  : LargeString;   // JSON
  reqBody     : LargeString;
  isCanonical : Boolean default false; // exemple issu du spec vs trafic capturé
}
// Étendre ConfigVersions : composition golden
extend entity ConfigVersions with {
  goldens : Composition of many GoldenSnapshots on goldens.version = $self;
}
entity GoldenSnapshots : cuid {
  version     : Association to ConfigVersions @mandatory;
  endpoint    : String(400);     // path+method dénormalisé (golden survit aux Endpoints)
  method      : HttpMethod;
  statusCode  : Integer;
  contentType : String(120);
  bodyHash    : String(64);      // sha256 pour diff rapide
  body        : LargeString;
  headers     : LargeString;     // JSON
  latencyMs   : Integer;
}
entity ReplayRuns : cuid, managed {
  service   : Association to Services @mandatory;
  fromRev   : Integer;  toRev : Integer;
  total     : Integer;  changed : Integer;  failed : Integer;
  status    : String enum { running; done; error };
  diffs     : Composition of many DiffEntries on diffs.run = $self;
}
entity DiffEntries : cuid {
  run         : Association to ReplayRuns @mandatory;
  endpoint    : String(400);  method : HttpMethod;
  kind        : String enum { endpointAdded; endpointRemoved; statusChanged; bodyChanged; headerChanged; latencyChanged };
  jsonPath    : String(400);  // ou xPath pour SOAP/OData XML
  before      : LargeString;  after : LargeString;
  criticality : String enum { info; warning; breaking } default 'warning';
}
```
Actions sur `Services` (dans `srv/admin-service.cds`) :
```cds
action captureGolden()                          returns ConfigVersions; // appelée par deploy()
action replaySuite(filter : String)             returns ReplayRuns;     // re-émet RequestEvents
action diffVersions(fromRev : Integer, toRev : Integer) returns ReplayRuns;
```
`ReplayRuns`/`DiffEntries`/`GoldenSnapshots` exposées `@readonly`.

##### 3. Backend CAP — handlers, délégation
Nouveau lib **`srv/lib/replay-engine.ts`** + **`srv/lib/golden-differ.ts`** ; handlers dans `srv/admin-service.ts`.
- **`captureGolden()`** : appelé en fin de `onDeploy()` (après `writeServiceConfig`). Sélectionne les `RequestEvents` `isCanonical=true` (à défaut, dérive depuis les exemples du `spec`/`csn`), les rejoue via le **proxy `/m/{slug}` existant** (`proxyToImposter` dans `srv/lib/imposter-proxy.ts`), et insère un `GoldenSnapshots` par réponse sous la `ConfigVersion` courante. `bodyHash` = sha256.
- **`replaySuite(filter)`** : crée un `ReplayRuns` (`status=running`), re-émet en batch les `RequestEvents` filtrés vers le mock courant via le proxy, compare chaque réponse au golden de `fromRev` ⇒ `DiffEntries`. SSE de progression (CAP natif, pas de WS).
- **`diffVersions(fromRev,toRev)`** : diff *statique* golden↔golden sans réseau (les goldens sont stockés). Réutilise `golden-differ.ts`.
- **Différenciation sémantique** (`golden-differ.ts`) : JSON ⇒ diff par jsonPath (lib `fast-json-patch` ou `microdiff` wrappée) ; XML SOAP/OData ⇒ diff xPath (réutilise `srv/lib/edmx.ts` pour normaliser EDMX, parse via `fast-xml-parser` déjà tiré par le SOAP path). Heuristique `criticality` : champ disparu/statusCode changé = `breaking`, latence = `info`.
- **Capacités Imposter DÉLÉGUÉES** :
  - **interceptor + capture** → générer dans la config (`config-writer.ts`/`model-to-imposter.ts`) un bloc `interceptors` avec `capture` (phase `RESPONSE_SENT`, clés `method`/`path`/`requestBody` → store) qui alimente `RequestEvents` (drain périodique via `/system/store`). Aucune capture maison.
  - **record/replay Imposter** (`imposter proxy <url>`) → scaffolder le jeu de requêtes canoniques au premier import (option dans `ImportHandler`).
  - **store isolé / reset** : `replaySuite` pour requêtes mutantes pousse `IMPOSTER_STORE_DRIVER=inmem` sur un mount éphémère `/m/{slug}__replay`, reset avant run (mode dry-run).

##### 4. Front Fiori Elements
Object Page **Service** (réutilise la structure de `app/admin/webapp/ext/fragment/ApiSection.ts`).
- **Custom section** « Régression » (`ext/fragment/RegressionSection.ts`) : Splitter[ table `DiffEntries` (annotations `@UI.LineItem` : endpoint, kind, jsonPath, `criticality` avec `@UI.Criticality`) | **custom control `DiffViewer`** ].
- **Custom control `ext/control/DiffViewer.ts`** : enveloppe le **mode diff de Monaco** (`monaco.editor.createDiffEditor`), réutilisant le chargeur CDN et le pattern de `ext/control/CodeEditor.ts` (zéro nouvelle lib). Affiche `before`/`after` du `DiffEntry` sélectionné (JSON ou XML, highlight existant).
- **Custom actions** (`ext/RegressionHandler.ts`, calqué sur `ImportHandler.ts`) : boutons `Replay suite…` (dialog filtre → `replaySuite`) et `Compare versions…` (deux `ComboBox` de révisions → `diffVersions`).
- **List/annotations** : `ReplayRuns` en table dans la section (revision from→to, total/changed/failed, badge `criticality` agrégé via `@UI.Criticality`).
- Aucun React/freestyle ; tout en extensions composant TS + annotations.

##### 5. Parcours utilisateur
1. L'utilisateur importe un spec (flux existant) ; les exemples deviennent `RequestEvents` canoniques (record/replay Imposter).
2. Il édite le mock puis `deploy()` → `captureGolden()` fige automatiquement la révision N.
3. Le trafic réel sur `/m/{slug}` est historisé en continu (interceptor/capture Imposter).
4. Il modifie la config et `deploy()` → révision N+1 + nouveau golden.
5. Onglet « Régression » → clic `Compare versions…`, choisit `7 → 8` → `diffVersions`.
6. La table `DiffEntries` liste les changements ; il clique une ligne `bodyChanged` → `DiffViewer` montre `pricing.currency a disparu de getOrder` en diff Monaco.
7. (Optionnel) `Replay suite…` rejoue 1000 requêtes capturées contre la config courante pour validation de masse.

##### 6. Critères d'acceptation testables
- AC1 : `deploy()` crée ≥1 `GoldenSnapshots` par endpoint canonique, lié à la `ConfigVersion` de la révision déployée (`bodyHash` non nul).
- AC2 : `diffVersions(7,8)` sur une config où un champ JSON a été retiré renvoie un `DiffEntries{kind:'bodyChanged', jsonPath:'$.pricing.currency', before:<val>, after:null, criticality:'breaking'}`.
- AC3 : Un endpoint ajouté/supprimé entre deux révisions produit `endpointAdded`/`endpointRemoved`.
- AC4 : `replaySuite('method=GET')` rejoue uniquement les `RequestEvents` GET, renseigne `total/changed/failed` et `status=done`.
- AC5 : Diff XML SOAP : suppression d'un nœud produit un `DiffEntries` avec `jsonPath` (xPath) ciblé, pas un diff texte brut.
- AC6 : `DiffViewer` affiche le diff Monaco côte-à-côte sans React, depuis le CDN, isolé comme `CodeEditor`.
- AC7 : `replaySuite` en présence de requêtes mutantes (POST/PUT) n'altère pas le store live (mount/store isolé, reset avant run).
- AC8 : `diffVersions` est purement statique (golden↔golden, aucun appel réseau) et idempotent.

##### 7. Découpage en lots
- **Lot S** — Schéma : `extend ConfigVersions` + `GoldenSnapshots` ; `captureGolden()` branché dans `onDeploy()` ; hash + stockage. (Phase 3, socle.)
- **Lot M** — `golden-differ.ts` + `diffVersions` (JSON jsonPath) ; `DiffEntries`/`ReplayRuns` ; section « Régression » + `DiffViewer` Monaco + `RegressionHandler`. (Phase 3, valeur visible.)
- **Lot L** — `RequestEvents` via interceptor/capture Imposter + `replaySuite` (rejeu batch, store isolé, SSE) + diff XML/SOAP/OData (xPath via `edmx.ts`). (Phase 3, fin.)

##### 8. Risques / écueils + add-ons
- **Choix du jeu canonique** : si pas d'exemples dans le spec, fallback sur trafic capturé ; risque de couverture lacunaire → exposer la sélection dans `ImportHandler`.
- **Diff XML/SOAP verbeux** : normaliser via `edmx.ts`/parser XML, diff par xPath et non texte, sinon bruit ingérable.
- **Requêtes mutantes au rejeu** : impératif store isolé/dry-run/reset (cf. AC7), sinon corruption du mock live.
- **Drain `RequestEvents`** : la capture Imposter écrit dans son store ; prévoir un poller `/system/store` (CAP cron/`@sap/cds` job) → volumétrie à borner (rétention/`isCanonical`).
- **Add-ons Imposter** : interceptors + capture + stores (déjà supportés) ; record/replay (`imposter proxy`) pour scaffolding ; `/system/store(/graphql)` pour le drain.
- **Services BTP** : persistance HANA (volume goldens/events) au lieu de SQLite in-mem ; éventuel store **Redis** pour la capture haut-débit ; SSE pour la progression `replaySuite` (pas de WS dans CAP core).

<a id="P40"></a>

#### `P40` — Chaos Matrix — plan d'expériences latence×panne avec heatmap de résilience

> Une matrice latence × type de panne × endpoint : Imposter Lab balaie les combinaisons et vous dit où votre intégration CPI casse avant la prod.

**Scores** : impact 3.3 · différenciation 4 · faisabilité 2 · **composite 16.6** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Chaos Imposter (delay/fail), rate limiting v5 concurrency, /system/metrics Prometheus, sap.viz VizFrame (heatmap), Fiori ALP  
**Risques** : Explosion combinatoire à borner (échantillonnage) ; redeploy par cellule coûteux -> batcher/multiplexer les configs.

##### 1. Pitch
Industrialiser le chaos par-réponse déjà construit en un **plan d'expériences** : on définit des axes (latences × modes de panne × endpoints), Imposter Lab balaie le produit cartésien, rejoue un scénario témoin par cellule et restitue une **heatmap de résilience** (vert = l'intégration CPI encaisse, rouge = elle casse) — avant la prod.

##### 2. Modèle de données CDS (`db/schema.cds`)
On ÉTEND `FailMode` (le 429/500/timeout du brief ne sont pas couverts par l'enum actuel `EmptyResponse;CloseConnection`) et on AJOUTE deux entités, rattachées à `Services` existant.

```cds
// ÉTENDRE l'enum chaos existant (réutilisé par model-to-imposter.ts l.64)
type FailMode : String enum { EmptyResponse; CloseConnection; Status500; Status429; Timeout; }

entity ChaosExperiments : cuid, managed {
  service     : Association to Services @mandatory;
  name        : String(120) @mandatory;
  latencies   : LargeString;  // JSON axe, ex "[0,500,3000]"
  failModes   : LargeString;  // JSON axe, ex "[\"none\",\"empty\",\"close\",\"500\",\"429\"]"
  endpoints   : LargeString;  // JSON: IDs Endpoints ciblés ([] = tous)
  scenarioReq : LargeString;  // requête témoin (méthode/path/body/headers)
  sampling    : Integer default 0; // 0 = full grid ; n>0 = échantillon (borne combinatoire)
  status      : ExperimentStatus default #idle;
  cells       : Composition of many ChaosCells on cells.experiment = $self;
}
entity ChaosCells : cuid {
  experiment     : Association to ChaosExperiments @mandatory;
  endpoint       : Association to Endpoints;
  latencyMs      : Integer;
  failMode       : String(20);
  verdict        : Verdict default #pending; // pass|warn|fail|pending
  criticality    : Integer;  // 3=vert 2=jaune 1=rouge (mappé sur verdict, @UI.Criticality)
  observedLatency: Integer;
  observedStatus : Integer;
  detail         : String(400); // "timeout dépassé", "retry CPI ok", etc.
}
type ExperimentStatus : String enum { idle; running; done; error; }
type Verdict          : String enum { pending; pass; warn; fail; }
```
Action bound sur `Services` (à côté de `generateConfig/deploy/applySpec` existantes) :
```cds
entity Services as projection on db.Services actions {
  ...
  action runExperiment(experimentId : UUID) returns ChaosExperiments;
  action cancelExperiment(experimentId : UUID) returns ChaosExperiments;
};
```

##### 3. Backend CAP
Nouveau handler `srv/chaos-service.ts` (impl de `runExperiment`) ; nouvelle lib `srv/lib/chaos-matrix.ts`.
- **Génération de grille** : `chaos-matrix.ts#buildGrid(axes)` = produit cartésien latences×failModes×endpoints, avec échantillonnage si `sampling>0` (borne l'explosion combinatoire). Persiste les `ChaosCells` en `#pending`.
- **Exécution par cellule** : pour chaque cellule, patcher en mémoire `delayMs`/`fail` des `Responses` ciblées, **régénérer le config via la lib EXISTANTE `srv/lib/model-to-imposter.ts#buildConfigFromModel`** (qui émet déjà `response.delay.exact` et `response.fail`, l.62-64), écrire via `config-writer.ts`, déployer via l'action `deploy()` existante.
- **Mapping chaos → Imposter (délégation, AUCUNE logique chaos réécrite)** :
  - latence → `response.delay.exact` (déjà supporté, `types.ts` l.88).
  - `empty`/`close` → `response.fail = EmptyResponse|CloseConnection` (déjà supporté).
  - `500` → `response.statusCode = 500` (canned).
  - `429` → bloc Imposter **rate-limit v5** `concurrency:[{threshold:1,response:{statusCode:429}}]` (clé de config à ajouter dans `model-to-imposter.ts`/`types.ts`).
  - `timeout` → délai > timeout iFlow (delay long).
- **Rejeu témoin** : POST de `scenarioReq` vers le mock via le **proxy `/m/**` existant (`srv/lib/imposter-proxy.ts#proxyToImposter`)** ; mesurer `observedLatency`/`observedStatus`. Verdict dérivé : timeout respecté / retry / statut attendu. Optionnel : lire **`/system/metrics` (Prometheus)** d'Imposter pour le débit.
- **Coût redeploy** : batcher les cellules d'un même `failMode/latency` (un seul redeploy par config distincte) plutôt qu'un redeploy par cellule (cf. risque). Statut streamé en SSE (réutilise le canal log existant) pour rafraîchir l'ALP.

##### 4. Front Fiori Elements
Nouvelle **app Fiori Elements ALP** (`Analytical List Page`) sur `ChaosCells`, générée par `@sap/generator-fiori` (template TS), branchée sur `AdminService`. Annotations dans une nouvelle `app/admin/annotations-chaos.cds` :
- `@UI.SelectionFields` sur les axes : `latencyMs`, `failMode`, `endpoint`.
- `@UI.Chart #ResilienceHeatmap` (ChartType non-natif heatmap) rendu par un **custom control TS `ResilienceHeatmap`** (`app/admin/webapp/ext/control/ResilienceHeatmap.ts`, `extends sap.ui.core.Control`) **wrappant `sap.viz.ui5.controls.VizFrame`** (heatmap autorisé par la doctrine), monté en **custom view extension** de l'ALP — pas de freestyle, pas de React.
- Table ALP : colonnes `endpoint/latencyMs/failMode/verdict` avec `@UI.Criticality: criticality` (vert/jaune/rouge), `sap.m.ObjectStatus`.
- **Custom action `runExperiment`** sur l'Object Page `ChaosExperiments` (manifest `controlConfiguration.actions`), handler TS `app/admin/webapp/ext/ChaosHandler.ts` — **réutilise le pattern de `ext/ImportHandler.ts`** (fragment dialog pour saisir les axes/scenarioReq + `ComboBox`/`MultiInput`).
- L'éditeur de `scenarioReq` (corps JSON témoin) **réutilise le `CodeEditor` Monaco existant** (`ext/control/CodeEditor.ts`, prettify JSON).

##### 5. Parcours utilisateur
1. Sur un Service live, ouvrir « Chaos Matrix » (custom action / nav vers l'app ALP).
2. Créer un `ChaosExperiment` : saisir latences `{0,500,3000}`, pannes `{none,empty,close,500,429}`, cocher les endpoints ciblés, coller la requête témoin (CodeEditor), fixer `sampling` si grille trop large.
3. Cliquer **Run** → backend génère la grille, balaie les cellules (statut `running`, progression SSE).
4. La heatmap se remplit en live ; chaque cellule passe `pending → pass/warn/fail`.
5. L'utilisateur slice-and-dice (filtres ALP par axe), repère les zones rouges, clique une cellule rouge pour voir `detail`/`observedLatency`/`observedStatus`.
6. Corrige le iFlow CPI (timeout/retry/circuit breaker), relance, compare.

##### 6. Critères d'acceptation
- `buildGrid` produit exactement `len(latencies)×len(failModes)×len(endpoints)` cellules (ou ≤ `sampling`).
- Chaque mode de panne se traduit par la **bonne clé Imposter** : `delay.exact`, `fail`, `statusCode:500`, `concurrency`+429.
- `runExperiment` est **idempotent** : les `Responses` du Service retrouvent leur `delayMs/fail` d'origine après exécution (restauration garantie même en cas d'erreur).
- Une cellule `latency=3000` avec timeout iFlow à 2000 ms donne `verdict=fail` ; `latency=500` donne `pass`.
- La heatmap colore correctement via `@UI.Criticality` (3/2/1).
- Aucun redeploy par cellule si plusieurs cellules partagent la même config (batch vérifiable dans les logs).

##### 7. Découpage en lots
- **Lot S** (phase 3) : `db/schema.cds` (enum étendu + 2 entités) + `chaos-matrix.ts#buildGrid` + action `runExperiment` séquentielle réutilisant `deploy()` ; table ALP plate sans heatmap (Criticality seule).
- **Lot M** (phase 3) : custom control `ResilienceHeatmap` (VizFrame), SelectionFields, custom action `ChaosHandler.ts` + fragment, restauration garantie + cancel.
- **Lot L** (phase 3) : batching/multiplexage des configs, SSE live, échantillonnage intelligent, lecture `/system/metrics`, rate-limit 429.
- **Phase roadmap : 3** (Test/CI-CD/chaos), aligné `phase:"3"` de la proposition.

##### 8. Risques / écueils + add-ons
- **Explosion combinatoire** → borner par `sampling` (échantillonnage) + warning UI si grille > N cellules.
- **Coût du redeploy par cellule** → batcher par config distincte ; envisager le multiplexage des configs Imposter au boot (le hot-mount HTTP post-bootstrap est KO d'après l'état actuel — rester sur write config-dir + `deploy()`).
- **Détection du comportement appelant (retry/circuit breaker CPI)** : sans vrai client CPI en boucle, le « verdict » se limite à ce que le rejeu témoin observe (timeout/statut). Dégrader proprement : verdict basé sur statut+latence observés, documenter que le circuit-breaker réel se valide côté iFlow.
- **Add-ons Imposter** : rate-limit **v5 `concurrency[]`** (pour 429) — vérifier la version du moteur déployé ; `/system/metrics` Prometheus (déjà exposé). **Aucun service BTP nouveau** requis (réutilise CF, proxy `/m/**`, config-writer, deploy existants).
- **`$apply` heatmap** : agrégation côté ALP sur SQLite (dev) vs HANA (prod) — la heatmap lit des `ChaosCells` déjà matérialisées (verdict/criticality pré-calculés), donc pas de dépendance forte à `$apply`.

<a id="P43"></a>

#### `P43` — SLA Budgets & Performance Lab — budgets de latence par endpoint et simulation de charge

> Définissez 'p95 < 800ms' par endpoint, lancez une simulation de charge contre le mock, et obtenez un verdict SLA vert/rouge avec courbes — sans toucher à la prod.

**Scores** : impact 3 · différenciation 3.3 · faisabilité 2 · **composite 14.6** — **L · plusieurs semaines** — **P4 · vision**  
**Délègue à** : /system/metrics Prometheus, rate limiting v5 concurrency, delay.exact, sap.viz VizFrame, sap.ui.integration cards, RequestEvents  
**Risques** : Charge depuis CF limitée (quotas) ; mesurer latence mock vs réseau ; ne pas vendre comme un vrai load-test prod ; définition de 'disponibilité' rattachée aux 5xx/fail simulés.

##### 1. Pitch
Définir un budget SLA par endpoint (p50/p95/p99, taux d'erreur max, throughput min), lancer une simulation de charge déterministe contre le mock (avec ou sans chaos), et obtenir un verdict vert/rouge avec courbes de latence — le tout dans la GUI Fiori, sans toucher à la prod. Couplé au chaos `Responses.delayMs/fail`, il répond à « mon iFlow CPI tient-il son SLA même avec 500 ms de latence S/4 ajoutée ? ».

##### 2. Modèle de données CDS (db/schema.cds — à AJOUTER)
On réutilise `Endpoints`/`Responses`/`Services` existants ; on ajoute 4 entités + 1 action.

```cds
// 1 budget par endpoint (1:1 logique, exposé en composition pour l'édition FE)
entity SlaTargets : cuid {
  endpoint        : Association to Endpoints @mandatory;
  p50Ms           : Integer;
  p95Ms           : Integer default 800;
  p99Ms           : Integer;
  maxErrorRate    : Decimal(5,2) default 1.00;   // % de 5xx/fail tolérés
  minThroughput   : Integer;                      // req/s
}
// extension de Endpoints : composition vers le budget
extend entity Endpoints with {
  slaTarget : Composition of one SlaTargets on slaTarget.endpoint = $self;
}
// un run de charge (paramètres + verdict agrégé)
entity PerfRuns : cuid, managed {
  service         : Association to Services @mandatory;
  concurrency     : Integer default 10;
  totalRequests   : Integer default 500;
  withChaos       : Boolean default true;   // applique delayMs/fail des Responses
  status          : PerfRunStatus default #queued; // queued|running|done|failed
  startedAt       : Timestamp;  finishedAt : Timestamp;
  verdict         : Verdict;                // pass|breach|inconclusive
  samples         : Composition of many PerfSamples on samples.run = $self;
  slaStatuses     : Composition of many SlaStatus  on slaStatuses.run = $self;
}
entity PerfSamples : cuid {           // 1 ligne = 1 requête mesurée (ALP source)
  run        : Association to PerfRuns @mandatory;
  endpoint   : Association to Endpoints;
  path       : String(400);
  statusCode : Integer;
  latencyMs  : Integer;
  ts         : Timestamp;
}
entity SlaStatus : cuid {             // verdict par endpoint au sein d'un run
  run               : Association to PerfRuns @mandatory;
  endpoint          : Association to Endpoints;
  p50Ms : Integer; p95Ms : Integer; p99Ms : Integer;
  errorRate         : Decimal(5,2);
  currentValue      : Integer;        // p95 mesuré (valeur pilote du DataPoint)
  breached          : Boolean default false;
  errorBudgetRemaining : Decimal(5,2);// % budget d'erreur SRE restant
}
type PerfRunStatus : String enum { queued; running; done; failed };
type Verdict       : String enum { pass; breach; inconclusive };
```
Action (srv/admin-service.cds, sous `entity Services`) :
```cds
action runPerf(concurrency : Integer, totalRequests : Integer, withChaos : Boolean) returns PerfRuns;
```
`PerfRuns`, `PerfSamples`, `SlaStatus` exposés `@readonly` en projection ; `SlaTargets` éditable.

##### 3. Backend CAP
- **Nouveau fichier `srv/lib/perf-runner.ts`** — générateur de charge = handler CAP pur Node (Promise pool, pas de dépendance lourde) : N requêtes vers le mock via le proxy interne réutilisé (`srv/lib/imposter-proxy.ts` / `http` vers `IMPOSTER_BASE_URL` + `/m/<slug>`), injecte `X-Api-Key` (clé déjà gérée par `proxyToImposter`). Mesure `latencyMs` par requête → `INSERT` batched dans `PerfSamples`. Borne la concurrence (quota CF) via une pool size = `concurrency`.
- **Nouveau fichier `srv/lib/sla-eval.ts`** — fonction pure `evalSla(samples, targets)` : calcule p50/p95/p99 (tri + percentile), `errorRate` (statut ≥500 ou `fail`), `errorBudgetRemaining = 100 - (errorRate/maxErrorRate*100)`, `breached`, `verdict`. Golden-testable (même style que `model-to-imposter.ts`).
- **Handler `runPerf` dans `srv/admin-service.ts`** (classe `AdminService.init`) : crée `PerfRuns(status=running)`, appelle `perf-runner`, persiste samples, appelle `sla-eval`, écrit `SlaStatus` + `verdict`, passe `status=done`. Exécution non bloquante via `cds.spawn` (job CAP) pour ne pas tenir la requête HTTP ; le front poll le statut.
- **Capacité DÉLÉGUÉE Imposter** : `delay.exact` (déjà émis par `buildConfigFromModel` depuis `Responses.delayMs`) pour la latence cible ; `fail` (`EmptyResponse`/`CloseConnection`) pour le taux d'erreur ; **`/system/metrics` Prometheus** d'Imposter comme source de vérité secondaire (réconciliation des histogrammes côté serveur, optionnel phase 2) ; **rate-limit v5 `concurrency[{threshold,response}]`** générable dans la config pour tester le comportement sous saturation.
- **Clés de config Imposter générées** (extension `srv/lib/config-writer.ts`/`types.ts`) : aucune nouvelle clé obligatoire — on réutilise `response.delay.exact` et `response.fail` déjà supportés. Ajout optionnel `concurrency` au type `ImposterConfig` si on génère le scénario rate-limit.

##### 4. Front Fiori Elements
- **Custom control TS `LatencyChart`** → `app/admin/webapp/ext/control/LatencyChart.ts`, wrapper **sap.viz VizFrame** (line/percentile) lié à `PerfSamples` (latencyMs vs ts) — même pattern de wrapper que `CodeEditor.ts`/`ApiExplorer.ts` (lib riche enveloppée en composant UI5, zéro React).
- **Custom section TS `PerfSection`** sur l'Object Page `ServicesObjectPage` → `app/admin/webapp/ext/fragment/PerfSection.fragment.xml` + `PerfSection.ts` (déclarée dans `manifest.json` `content/body/sections`, `placement:After`, `anchor:ApiSection`). Contient : KPI tiles **sap.ui.integration** (cards p95/error-budget/verdict), le `LatencyChart`, et une table `PerfSamples`.
- **Custom action TS `onRunPerf`** (bouton « Lancer la simulation ») → réutilise le pattern de `app/admin/webapp/ext/ImportHandler.ts` (dialog de paramètres `concurrency`/`totalRequests`/`withChaos` via fragment `PerfDialog.fragment.xml`), appelle l'action `runPerf`, puis poll `PerfRuns.status`.
- **Annotations (app/admin/annotations.cds)** : sur `SlaTargets` `@UI.LineItem`/`@UI.FieldGroup` pour éditer le budget sous l'endpoint ; sur `SlaStatus` `@UI.DataPoint{Value:currentValue, Criticality}` + `@UI.Chart` (percentile) ; **ALP (Analytical List Page)** comme cible de routing dédiée pour `PerfSamples` (`name: sap.fe.templates.AnalyticalListPage`) pour le drill-down latence.
- Réutilisation : `ApiSection`/`CodeEditor` inchangés ; on suit leur convention de namespace `imposter.lab.admin.ext.*`.

##### 5. Parcours utilisateur
1. Ouvrir un Service (Object Page) → section **API** déjà présente pour valider la spec.
2. Sous chaque Endpoint, saisir le budget SLA (`p95Ms`, `maxErrorRate`, `minThroughput`) — édition annotation-driven.
3. (Option) activer le chaos : régler `Responses.delayMs`/`fail` pour simuler la latence S/4.
4. Dans la section **Performance Lab**, cliquer « Lancer la simulation », régler concurrence / nb requêtes / withChaos dans le dialog.
5. Le run passe `running` → suivi temps réel (poll) ; à la fin, verdict vert/rouge.
6. Lire les KPI tiles (p95, error-budget restant), la courbe `LatencyChart`, et drill-down ALP `PerfSamples` par endpoint.
7. Re-lancer avec/sans chaos pour comparer et prouver la tenue du SLA.

##### 6. Critères d'acceptation testables
- `evalSla` (test unitaire golden) : sur un jeu de 100 latences connu, p50/p95/p99 et `errorBudgetRemaining` exacts ; `breached=true` ssi `p95 > p95Ms` OU `errorRate > maxErrorRate`.
- `runPerf(concurrency:10,total:200)` crée 1 `PerfRuns` + 200 `PerfSamples` ; `status` finit `done` ; `verdict` cohérent avec `SlaStatus`.
- Un endpoint avec `delayMs=500` et budget `p95Ms=300` produit `verdict=breach` ; le même sans chaos → `pass`.
- La pool respecte `concurrency` (jamais plus de N requêtes en vol — assert via timestamps/compteur).
- KPI tile p95 affiche la couleur de criticité correcte (rouge si breach) ; `LatencyChart` rend ≥1 série non vide.
- Aucune dépendance React/freestyle introduite (`LatencyChart` est un `Control` UI5 wrappant VizFrame).

##### 7. Découpage en lots
- **S** — Modèle CDS `SlaTargets` + extension `Endpoints` ; annotations d'édition du budget ; `sla-eval.ts` + tests golden. (Phase 4, début)
- **M** — `perf-runner.ts` (pool), action `runPerf` + `cds.spawn`, `PerfRuns/PerfSamples/SlaStatus`, custom action `onRunPerf` + `PerfDialog`, KPI tiles sap.ui.integration. (Phase 4, cœur)
- **L** — `LatencyChart` (VizFrame), section `PerfSection`, page ALP `PerfSamples`, réconciliation `/system/metrics` Prometheus, génération scénario rate-limit `concurrency`, « SLA Monitor » continu (RequestEvents → error budget + alerte Situation Handling). (Phase 4 fin / Phase 5)

**Phase roadmap : 4** (Test/contract-testing/CI-CD/chaos), conformément au champ `phase` de P43.

##### 8. Risques / écueils + add-ons
- **Quota CF** : charge générée depuis le control-plane CF est plafonnée → borner `concurrency`/`totalRequests`, documenter « simulation déterministe, pas un load-test prod réseau réel » (cf. `risks` P43).
- **Latence mock vs réseau** : mesure le RTT control-plane↔data-plane, pas le réseau client → afficher latence « moteur » ; option phase 2 : croiser avec histogrammes Imposter `/system/metrics`.
- **Définition de disponibilité** : rattacher l'`errorRate` aux 5xx + `fail` simulés explicitement (sinon faux verts).
- **Blocage event-loop** : la pool doit utiliser `http` async + `cds.spawn` pour ne pas geler le control-plane CAP.
- **Add-ons requis** : sap.viz (VizFrame) et sap.ui.integration (cards) — déjà dans la doctrine ; Imposter `/system/metrics` (Prometheus) activé sur le data-plane ; rate-limit v5 (Imposter ≥ v5) pour le scénario saturation ; **Situation Handling** (BTP) seulement pour le SLA Monitor continu (lot L, optionnel).

### 3.5 Observabilité, analytics & intelligence opérationnelle (7)

*Le « network tab » du mock et l'intelligence opérationnelle : analytique de trafic, drift vs contrat, KPIs — en Analytical List Page / sap.viz / cartes, annotation-driven.*

<a id="P54"></a>

#### `P54` — RequestEvents — le ledger d'événements first-class (la fondation observabilité) ⭐

> Chaque appel au mock devient une ligne queryable en OData V4 : la matière première de toute l'observabilité.

**Scores** : impact 5 · différenciation 4 · faisabilité 3 · **composite 21** — **L · plusieurs semaines** — **Transverse**  
**Délègue à** : Imposter interceptors (RESPONSE_SENT) + steps remote (matched context) + CAP OData V4 ($apply/$filter) + cds.spawn/outbox + cds-typer  
**Risques** : Volume d'événements (rétention/TTL : job de purge ou downsampling) ; corrélation matched-context vs timing proxy via correlationId injecté en header.

##### 1. Pitch
Chaque appel traversant le proxy `/m/**` devient une ligne persistée et requêtable en OData V4 (`$filter`/`$apply`/`$orderby`). C'est la matière première unique qui débloque network-tab, dashboards, replay analytics, drift et trace-stitching — 100 % dans la stack CAP, sans jamais ralentir le data-plane.

##### 2. Modèle de données CDS (`db/schema.cds`)
Aucune modification des entités existantes ; on AJOUTE une entité-socle et son action d'ingestion.

```cds
/** Ledger immuable de chaque requête traversant le mock (data-plane). */
entity RequestEvents : cuid {       // cuid -> ID ; ts horodaté explicite (pas managed)
  ts                  : Timestamp @cds.on.insert: $now;
  service             : Association to Services;   // dérivé du basePath par le proxy
  serviceSlug         : String(120);               // basePath brut si service non résolu
  method              : HttpMethod;
  path                : String(2000);
  statusCode          : Integer;
  latencyMs           : Integer;
  reqBytes            : Integer;
  resBytes            : Integer;
  matchedOperationId  : String(120);   // rempli par l'interceptor Imposter (le proxy l'ignore)
  matchedResponseId   : String(36);
  apiKeyUsed          : Boolean;        // présence X-Api-Key (jamais la valeur)
  clientIp            : String(64);
  ua                  : String(400);
  failMode            : String(40);     // EmptyResponse/CloseConnection/none
  correlationId       : String(64);     // X-Imp-Corr injecté par le proxy = clé de stitching
  traceId             : String(64);
  spanId              : String(32);
  reqHeaders          : LargeString;    // JSON, redaction Authorization/X-Api-Key
  reqBody             : LargeString;    // tronqué (cap N Ko, voir rétention)
  resBody             : LargeString;
}
```
- Réutilise `Services` (Association), le type `HttpMethod` existant. Pas de composition (ledger plat, haut volume, indépendant du cycle de vie d'un Service — `Association` et non `Composition` pour éviter le cascade-delete).
- Exposition `AdminService.cds` : `@readonly entity RequestEvents as projection on db.RequestEvents;` (lecture seule pour le front).
- Action d'ingestion (canal interne, appelé par le step remote Imposter) : `action ingestEvents(events : many RequestEvent);` avec un type structuré `RequestEvent` portant `correlationId` + le matched-context.

##### 3. Backend CAP

**Fichiers concernés**
- `srv/server.ts` — instrumentation du middleware `app.use('/m', ...)` (déjà monté en bootstrap).
- `srv/lib/imposter-proxy.ts` — `proxyToImposter` enrichi pour mesurer/tap, injecter `X-Imp-Corr`, et retourner les métriques au caller.
- NOUVEAU `srv/lib/event-ingest.ts` — `deriveServiceFromBasePath(path)` (réutilise la convention `<rootDir>/<slug>/` de `config-writer.ts` : 1er segment après `/m/`), redaction des headers sensibles, et `recordEvent(partial)` qui INSERT via `cds.spawn`.
- `srv/admin-service.ts` — handler `on('ingestEvents')` : UPSERT du matched-context sur la ligne existante (clé `correlationId`), validation de la taille du batch.

**Mécanique (la corrélation est le cœur)**
1. Le proxy génère un `correlationId` (uuid), l'injecte en header `X-Imp-Corr` vers Imposter, démarre un timer, et tap les octets/le statut upstream dans le callback `(proxyRes) => …` (où `statusCode`/`headers` sont déjà lus aujourd'hui). À `res.finish`, il écrit un `RequestEvent` **partiel** (timing/octets/path/service/apiKeyUsed) de façon **asynchrone via `cds.spawn`/outbox** — jamais dans le chemin critique du `pipe`.
2. En parallèle, un **interceptor Imposter global** (phase `RESPONSE_SENT`, `continueToNext: true`) capture `matchedOperationId`/`matchedResponseId` (que le proxy ne peut PAS connaître) + récupère `${context.request.headers['X-Imp-Corr']}`, et POST via un **step remote** vers `AdminService/ingestEvents`. Le handler corrèle par `correlationId` et complète la ligne.

**Délégation Imposter / CAP générée** (clés émises dans la config — extension de `model-to-imposter.ts`/`config-writer.ts`, bloc global hors-resources) :
```yaml
interceptors:
  - phase: RESPONSE_SENT
    continueToNext: true
    steps:
      - type: remote
        url: ${env.CP_INGEST_URL}/admin/ingestEvents
        method: POST
        headers: { Content-Type: application/json, X-Internal-Token: ${env.INGEST_TOKEN} }
        body: |
          { "events":[ { "correlationId":"${context.request.headers.X-Imp-Corr}",
            "matchedOperationId":"${context.operation.operationId}",
            "matchedResponseId":"${context.response.id}" } ] }
```
- **Délégué** : interceptors `RESPONSE_SENT` + steps `remote` (matched-context) côté Imposter ; `$apply`/`$filter`/`$orderby` côté CAP OData V4 ; `cds.spawn`/outbox pour l'écriture non-bloquante ; `cds-typer` pour le modèle typé.
- **Rétention** : job CAP périodique (`cds.spawn({ every: … })`) de purge/downsampling sur `ts` ; cap de taille `reqBody`/`resBody` à l'ingestion.

##### 4. Front Fiori Elements

P54 est la **fondation** : l'apport front minimal est une **custom page List Report** sur `RequestEvents`, annotation-driven, plus un drill-down réutilisant un contrôle existant.

- **Type EXACT = custom page (List Report Fiori Elements supplémentaire)** sur l'entité `RequestEvents`, déclarée comme nouvelle `target` dans `app/admin/webapp/manifest.json` (à côté de `ListReport`/`ObjectPage`/`ServicesObjectPage`). 100 % annotations :
  - `@UI.SelectionFields : [ service_ID, method, statusCode, ts, correlationId ]`
  - `@UI.LineItem` avec `@UI.Criticality` sur `statusCode` (2xx vert / 4xx orange / 5xx rouge) et `latencyMs`.
  - `@Capabilities.SearchRestrictions`, tri par `ts desc`.
- **Object Page event** (drill-down) : **custom section** « Payloads » réutilisant le **custom control `CodeEditor.ts` existant** (`app/admin/webapp/ext/control/CodeEditor.ts`, Monaco wrappé, prettify JSON déjà en place) pour afficher `reqBody`/`resBody`/`reqHeaders` en lecture seule (Splitter req|res, même pattern que `ApiSection.fragment.xml`).
- Aucun nouveau composant lourd requis pour P54. Les vues analytiques (network-tab live, VizFrame, drift) sont des propositions AVAL (P58, etc.) bâties sur ce socle — hors périmètre ici. Zéro React, zéro freestyle.

##### 5. Parcours utilisateur
1. L'utilisateur déploie/utilise un mock ; un client (CPI/SmartyPro) tape `/m/<slug>/…`.
2. Le proxy enregistre l'aller (timing/octets/service), Imposter complète le matched-context — transparent, sans latence ajoutée.
3. L'utilisateur ouvre la page « Request Events » (List Report).
4. Il filtre par service, méthode, `statusCode`, plage `ts`, ou colle un `correlationId`.
5. Il ouvre une ligne -> custom section « Payloads » : voit body requête/réponse (Monaco prettifié) et le matched operationId/responseId.
6. Il exporte/partage la sélection (export FE standard) ou copie le `correlationId` pour stitcher un flux multi-appels.

##### 6. Critères d'acceptation testables
1. Un `GET /m/<slug>/x` produit exactement **une** ligne `RequestEvents` avec `latencyMs > 0`, `statusCode`/`reqBytes`/`resBytes` cohérents et `service` résolu depuis le basePath.
2. Cette ligne porte `matchedOperationId`/`matchedResponseId` non nuls **après** l'appel `ingestEvents` (corrélation par `correlationId` réussie ; vérifiable via test d'intégration mockant le step remote).
3. Le proxy n'est pas ralenti : un test mesure que la latence ajoutée par l'instrumentation est négligeable (écriture hors chemin via `cds.spawn` ; assertion : la réponse `/m` revient avant que l'INSERT soit committé).
4. `RequestEvents` répond à `$filter=statusCode ge 500`, `$orderby=ts desc`, `$top`, et `$apply=groupby((service_ID),aggregate($count as cnt))`.
5. Headers sensibles redactés : `reqHeaders` ne contient jamais la valeur de `Authorization`/`X-Api-Key` ; `apiKeyUsed` reflète la présence.
6. Le job de rétention supprime/downsample les lignes au-delà du TTL configuré (test sur horloge simulée).
7. Le List Report affiche la Criticality correcte par bande de statut ; la section Payloads rend `reqBody` prettifié via `CodeEditor`.

##### 7. Découpage en lots
- **Lot S** — Entité `db.RequestEvents` + projection `@readonly` + `cds-typer` ; List Report annotation-driven (manifest target + annotations). Aucune corrélation : remplissage proxy seul.
- **Lot M** — Instrumentation `imposter-proxy.ts` (timer + tap octets/statut + injection `X-Imp-Corr`) et `event-ingest.ts` (`deriveServiceFromBasePath`, redaction, écriture `cds.spawn`/outbox) ; câblage dans `server.ts`.
- **Lot L** — Action `ingestEvents` + interceptor/step remote généré (extension `model-to-imposter.ts`/`config-writer.ts`) + corrélation matched-context ; section Payloads (`CodeEditor`) ; job de rétention/downsampling.
- **Phase roadmap** : **transverse** (socle de fondation ; précède et conditionne P58 drift radar, network-tab, replay analytics, trace-stitching).

##### 8. Risques / écueils + add-ons
- **Volume d'événements** (haut débit) -> rétention obligatoire : TTL + job de purge/downsampling ; cap de taille sur `reqBody`/`resBody` ; envisager `$apply` côté DB plutôt que de matérialiser.
- **Corrélation matched-context vs timing proxy** : repose entièrement sur `X-Imp-Corr` injecté par le proxy et relu par l'interceptor ; risque de ligne orpheline si le step remote échoue -> UPSERT idempotent + fallback (ligne proxy reste valide sans matched-context).
- **Écriture non-bloquante** : impératif d'utiliser `cds.spawn`/outbox ; un INSERT synchrone dans `/m` casserait le data-plane.
- **Egress depuis Cloud Foundry** : le step remote Imposter -> control-plane suppose un réseau interne autorisé ; protéger `ingestEvents` (token interne `X-Internal-Token`, jamais exposé au front).
- **Sécurité/PII** : redaction stricte des headers d'auth ; troncature des corps ; ne jamais persister la valeur d'`apiKey`.
- **Add-ons** : sur HANA (prod multi-tenant), prévoir partitionnement/rétention DB ; option `/system/metrics` Prometheus d'Imposter en complément (métriques agrégées) mais NON substituable au ledger queryable. Côté CAP : `@sap/cds` outbox persistant si fiabilité d'ingestion renforcée requise.

<a id="P58"></a>

#### `P58` — Drift & anomaly radar — alerte quand le trafic dévie du contrat

> Le mock détecte tout seul qu'un client appelle un endpoint inconnu, un mauvais schéma ou une latence anormale — et te le signale en langage clair.

**Scores** : impact 4 · différenciation 4.7 · faisabilité 3 · **composite 20.4** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Imposter validation OpenAPI native (request:log + levels) + capture/stores + RequestEvents + CAP job/handler + Situation Handling Fiori  
**Risques** : Faux positifs sur baseline jeune (cold start) : fenêtre de chauffe

##### 1. Pitch
Le mock détecte seul qu'un client appelle un endpoint inconnu, envoie un body non conforme au schéma OpenAPI, ou provoque une latence/erreur anormale — et le signale en clair, via une explication **déterministe** dérivée du rapport de validation (champ, type/longueur attendus, valeur observée).

##### 2. Modèle CDS (réutilise RequestEvents de la fondation observabilité)
```cds
// db/schema.cds — nouvelles entités sous le tenant de contrôle
entity Anomalies : cuid, managed {
  service       : Association to Services;
  kind          : String enum { contractDrift; unknownEndpoint; latencyP95; errorSpike };
  severity      : String enum { info; warning; high };   // -> @UI.Criticality
  detail        : LargeString;            // explication déterministe templatée
  jsonPath      : String;                 // champ fautif (depuis le rapport de validation)
  expected      : String;                 // ex. "string maxLength 40"
  observed      : String;                 // ex. "string length 18"
  sampleEventId : UUID;                    // -> RequestEvents (drill-in)
  occurrences   : Integer default 1;       // dédup glissante
  firstSeen     : Timestamp;
  lastSeen      : Timestamp;
  acknowledged  : Boolean default false;
  ackBy         : String;
}
extend entity Services with {
  // budgets / baselines paramétrables par service
  latencyBudgetMs : Integer default 0;     // 0 = baseline glissante auto
  errorRateMax    : Decimal default 0.05;  // seuil 5xx
  detectorEnabled : Boolean default true;
  warmupRequests  : Integer default 200;   // fenêtre de chauffe anti faux positif
}
// AdminService.cds — projections + actions
@readonly entity Anomalies as projection on db.Anomalies;
action acknowledgeAnomaly(ID: UUID) returns Anomalies;           // bound-like
action runDetectorNow(service: UUID) returns { created: Integer }; // déclenche le scan
action explainAnomaly(ID: UUID) returns Anomalies;               // (re)génère detail déterministe
```
RequestEvents (déjà posé par la fondation observabilité, P54) est la matière première — **aucune** nouvelle ingestion réseau.

##### 3. Backend CAP
**Capacité DÉLÉGUÉE (Imposter) :** validation OpenAPI native en mode non bloquant `validation: { request: log, levels:{...} }` + `defaultResponse`. Imposter émet dans son journal les violations de schéma (path, message, instancePath, paramètre attendu). L'interceptor global (RESPONSE_SENT, déjà câblé pour RequestEvents) capture le verdict de validation (`validated:false`, liste des erreurs) et le pousse via **step remote** vers une action d'ingestion. Le hors-spec (404 sur path non déclaré) est déduit du `defaultResponse`/statut 404 dans RequestEvents.

**Clés config Imposter émises par `model-to-imposter` :**
- `plugin: openapi` + `specFile`
- `validation: { request: "log", responseHeaders:false, levels: { "validation.request.body.schema": "ERROR" } }`
- `defaultResponse: { statusCode: 404, headers, content }` (capte le hors-spec)
- interceptor global `continueToNext:true` qui sérialise `${context.operation}`, `${context.validationErrors}` vers `POST /admin/ingestValidation` (step remote, URL = control-plane local).

**Handlers / fichiers :**
- `srv/lib/anomaly-detector.ts` — `detect(serviceId)` : lit RequestEvents par fenêtre glissante, calcule p95 (baseline = médiane des p95 des N fenêtres précédentes, sinon `latencyBudgetMs`), taux 5xx, agrège les violations de validation ; respecte `warmupRequests` (cold start). UPSERT Anomalies avec dédup (clé `service+kind+jsonPath`) → incrémente `occurrences`, met à jour `lastSeen`/`severity`.
- `srv/lib/anomaly-explain.ts` — `buildDetail(anomaly)` : **génération de texte 100 % déterministe par templating** depuis `jsonPath/expected/observed` (ex. `"Le client envoie ${jsonPath}=${observed} ; le contrat OpenAPI attend ${expected}."`). Catalogue de phrases par `kind`. Aucun appel sortant.
- `srv/lib/config-writer.ts` / `model-to-imposter.ts` — ajout du bloc `validation`+`defaultResponse`+interceptor.
- `srv/admin-service.ts` — action `ingestValidation` (INSERT léger via `cds.spawn`), `runDetectorNow`, `acknowledgeAnomaly`, `explainAnomaly`.
- **Job périodique CAP** (`cds.spawn({ every: 60000 })` au boot dans `server.ts`) appelant `detect()` pour chaque Service `detectorEnabled`.
- **Situation Handling** : sur Anomalies `severity=high`, lever une Situation (annotation `@SituationHandling` / event `raiseSituation`) — restitution SAP-native.

##### 4. Front Fiori Elements
- **Nouvelle app List Report `Anomalies`** (annotation-driven, app séparée `app/anomalies/`) :
  - `@UI.LineItem` : service, kind, severity, jsonPath, occurrences, lastSeen, acknowledged.
  - `@UI.Criticality` mappé sur `severity` (high→3/Negative, warning→2/Critical, info→0).
  - `@UI.SelectionFields` : service, kind, severity, acknowledged ; `@Capabilities.SearchRestrictions`.
  - `@UI.DataFieldForAction` : `acknowledgeAnomaly`.
- **Object Page Anomaly** : FieldGroup (detail/expected/observed) + **custom section `AnomalyEvidence`** réutilisant le **custom control `CodeEditor`** existant (Monaco, lecture seule) pour afficher le body de `sampleEventId` mis en évidence — réutilisation directe, pas de nouveau wrapper.
- **Object Page Service** : **custom section `AnomalyRadar`** (Building Block `sap.fe.macros.Table` filtrée sur le service courant) + bouton custom action **`runDetectorNow`** (handler `app/admin/webapp/ext/AnomalyHandler.ts`, même pattern que `ImportHandler.ts`).
- Tendance latence/erreur : **VizFrame enveloppé** (custom control `AnomalyTrend.ts` autour de `sap.viz.ui5.controls.VizFrame`, doctrine lib-wrappée) — optionnel, lot L.
- Aucune lib externe, zéro React/freestyle ; réutilisation `CodeEditor`/`ImportHandler` pattern.

##### 5. Parcours
1. L'utilisateur active `detectorEnabled` et fixe (option) `latencyBudgetMs`/`errorRateMax` sur le Service.
2. `generateConfig`/`deploy` régénère la config Imposter avec `validation:request:log` + interceptor.
3. Le consommateur sous test (SmartyPro) tape le mock via `/m/**` ; chaque appel alimente RequestEvents, chaque violation de schéma alimente `ingestValidation`.
4. Le job CAP scanne périodiquement (ou via `runDetectorNow`) ; après la fenêtre de chauffe, il crée/agrège des Anomalies.
5. Le dev ouvre le List Report Anomalies, filtre `severity=high`, lit `detail` (explication déterministe), drille vers l'evidence (Monaco), `acknowledge`.
6. Sur `high`, une Situation Fiori remonte dans l'inbox.

##### 6. Critères d'acceptation testables
- Un POST avec un champ trop long (matnr 18 vs maxLength 40 dans la spec) crée **1** Anomalie `kind=contractDrift` avec `jsonPath`, `expected="string maxLength 40"`, `observed` renseignés et un `detail` non vide **identique** à chaque exécution (déterminisme : aucun appel réseau).
- Un GET sur un path non déclaré (→404 via `defaultResponse`) crée une Anomalie `kind=unknownEndpoint`.
- 1000 requêtes saines avant `warmupRequests` ne créent **aucune** Anomalie latency/error (anti cold-start).
- Injection de latence (chaos `delayMs`) au-delà de la baseline glissante → Anomalie `latencyP95` `severity≥warning`.
- Taux 5xx > `errorRateMax` sur la fenêtre → Anomalie `errorSpike`.
- `acknowledgeAnomaly` passe `acknowledged=true` et la sort du filtre par défaut.
- La détection s'exécute **sans** dépendance réseau sortante autre que le step remote vers le control-plane local (vérifiable hors-ligne).
- `@UI.Criticality` colore correctement les 3 niveaux dans le List Report.

##### 7. Lots S/M/L + phase (phase 3)
- **S** : entités Anomalies + extension Services ; ingestion `ingestValidation` ; détection hors-spec (404) et errorSpike depuis RequestEvents ; List Report Criticality + `acknowledgeAnomaly`.
- **M** : bloc `validation:request:log`+`defaultResponse`+interceptor dans `model-to-imposter` ; détecteur contractDrift (parsing du rapport) ; `anomaly-explain.ts` (templating déterministe) ; job périodique + `runDetectorNow` ; custom section `AnomalyRadar` + `AnomalyHandler.ts`.
- **L** : baseline glissante p95 + latencyP95 ; dédup/agrégation `occurrences` ; Situation Handling ; Object Page evidence (CodeEditor) ; tendance `AnomalyTrend` (VizFrame wrappé).

##### 8. Risques / écueils + add-ons Imposter requis
- **Faux positifs cold start** → fenêtre `warmupRequests` + baseline calculée seulement au-dessus d'un volume minimal.
- **Bruit d'alertes** → dédup par `service+kind+jsonPath`, agrégation `occurrences`, sévérité graduée ; budgets paramétrables par Service.
- **Couplage validation↔timing** → corréler le verdict de validation et l'event proxy via le `correlationId`/header injecté (déjà posé par la fondation observabilité).
- **Volume RequestEvents** → fenêtres bornées + job de purge/downsampling (rétention TTL).
- **Explication déterministe** : qualité dépendante de la richesse du rapport Imposter → mapper finement les codes de violation (`validation.request.body.schema`) vers le catalogue de phrases ; pas de génération libre.
- **Add-ons Imposter requis** : plugin `openapi` avec `validation:{request:log, levels}` ; `defaultResponse` ; interceptor global RESPONSE_SENT `continueToNext` ; step remote (cible = URL du control-plane local uniquement) ; capture/stores pour sérialiser `validationErrors`. Aucune capacité sortante vers un système tiers.

<a id="P55"></a>

#### `P55` — Traffic Insights — Analytical List Page annotation-driven + micro-charts dans les listes

> Une vraie page analytique Fiori (filtres + graphes + tableau) sur le trafic, et des sparklines de santé par service dans la liste — sans une ligne de code de rendu.

**Scores** : impact 4 · différenciation 4 · faisabilité 3.7 · **composite 19.7** — **M · 1–2 semaines** — **P2 · le moat**  
**Délègue à** : CAP OData V4 $apply (groupby/aggregate), Fiori Elements ALP, annotations @Analytics/@UI.Chart (sap.viz + sap.suite.ui.microchart), @sap/generator-fiori  
**Risques** : $apply sur SQLite (dev) vs HANA (prod) : vérifier la couverture des agrégats ; indexer RequestEvents(service,ts,statusCode).

##### 1. Pitch
Une vraie page analytique Fiori (filtres + graphes + tableau drill-down) sur le trafic des mocks, plus des sparklines de santé par service dans la List Report existante — sans une ligne de code de rendu, 100 % moteur Fiori Elements.

##### 2. Modèle de données CDS

Prérequis : `RequestEvents` n'existe pas encore dans `db/schema.cds` — c'est le socle à AJOUTER (alimenté par le proxy `/m/**`).

```cds
// db/schema.cds — AJOUT
entity RequestEvents : cuid {
  service     : Association to Services @mandatory;
  ts          : Timestamp @cds.on.insert: $now;   // horodatage
  method      : HttpMethod;
  path        : String(400);
  operationId : String(120);          // résolu depuis Endpoints au capture
  statusCode  : Integer;
  statusClass : String(3);            // '2xx'|'4xx'|'5xx' (calculé à l'insert)
  latencyMs   : Integer;
}
// Index recommandé (cf. risque) : RequestEvents(service, ts, statusCode)
```

```cds
// srv/admin-service.cds — projection analytique AJOUTÉE (réutilise RequestEvents)
@readonly @cds.redirection.target
entity TrafficAgg as projection on db.RequestEvents {
  *,  // + virtuals reqCount, avgLatency exposés via @Analytics.AggregatedProperty
};
// Étendre la projection Services existante avec des virtuals santé (pas de stockage) :
extend projection Services with {
  virtual reqCount24h  : Integer;
  virtual p95LatencyMs : Integer;
  virtual errorRatio   : Decimal;
  virtual errorCrit    : Integer;   // 1/2/3 pour @UI.Criticality
};
```

Aucune nouvelle action lourde ; pas de mutation de `Projects/Services/Endpoints/Responses/ConfigVersions` (réutilisés tels quels).

##### 3. Backend CAP

- **Capture du trafic (DÉLÉGUÉ proxy existant)** : instrumenter `srv/lib/imposter-proxy.ts` (`proxyToImposter`) — capturer `t0` avant `client.request`, et dans le callback `proxyRes` calculer `latencyMs` + `statusClass`, puis `INSERT RequestEvents`. Le `service` + `operationId` sont résolus depuis le segment `/m/{slug|service}` du `originalUrl`. Écriture non bloquante (fire-and-forget) pour ne pas pénaliser le proxy. Câblé dans `srv/server.ts` (où `/m` et `/healthz` sont déjà montés).
- **Agrégats (DÉLÉGUÉ CAP OData V4 `$apply`)** : `TrafficAgg` annotée `@Analytics.AggregatedProperty` (count, `avg latencyMs`) + `@Aggregation.ApplySupported` ⇒ Fiori Elements émet `groupby/aggregate` ; **zéro SQL**, **zéro VizFrame codé main**.
- **Virtuals santé Services** : handler `after READ Services` (nouveau fichier `srv/lib/traffic-stats.ts`, branché dans `srv/admin-service.ts`) calculant `reqCount24h/errorRatio/errorCrit` via un `$apply` groupé sur 24 h ; `p95LatencyMs` calculé en Node (percentile sur `latencyMs`).
- **Config Imposter** : aucune clé générée requise (capture côté control-plane). Option : un interceptor Imposter `RESPONSE_SENT` pour enrichir le timing — non nécessaire au MVP, `srv/lib/model-to-imposter.ts` inchangé.

##### 4. Front Fiori Elements

- **Custom page = app ALP** générée par `@sap/generator-fiori` (template `alp`, TS), branchée sur `AdminService.TrafficAgg`, en plus de l'app `lrop` existante (`app/admin`). Annotations dans un nouveau `app/traffic/annotations.cds` : `@UI.Chart #StatusMix` (donut, `ChartType #Donut`), `@UI.Chart #TopEndpoints` (`#Bar`), `@UI.SelectionFields` (service, statusClass, ts), `@UI.LineItem` pour la table synchronisée. Slice-and-dice + drill-down + chart-table sync **gratuits** (moteur FE).
- **Enrichissement de la List Report existante** (`app/admin`) — annotation-only, AUCUNE extension : ajouter à `Services.@UI.LineItem` une colonne micro-chart `@UI.Chart #trafficSparkline` (`ChartType #Line`) sur `reqCount24h`, plus `@UI.DataPoint` p95 + ratio succès/erreur (radial micro-chart `sap.suite.ui.microchart`) avec `@UI.Criticality: errorCrit`.
- **Réutilisation** : pas besoin de `CodeEditor/ApiExplorer/ImportHandler/ApiSection` ici (rendu micro-charts/charts entièrement par `sap.fe` + `sap.viz`/`sap.suite.ui.microchart`). Conforme à la doctrine : zéro React, zéro freestyle, zéro VizFrame instancié main.

##### 5. Parcours utilisateur
1. L'intégrateur ouvre la List Report Projects/Services existante ; chaque ligne Service montre désormais sparkline 24 h + jauge p95 + radial succès/erreur coloré.
2. Une ligne « rouge » (errorRatio élevé) saute aux yeux → il clique pour ouvrir l'Object Page Service.
3. Depuis le launchpad, il ouvre l'app **Traffic Insights** (ALP).
4. Il filtre par service / plage de temps / classe de statut (`@UI.SelectionFields`).
5. Le donut Status Mix et le bar Top Endpoints se recalculent ; il clique une barre → la table dessous se filtre (drill-down natif).
6. Il identifie l'opération la plus appelée / la plus lente et navigue vers le Service concerné pour ajuster chaos/réponses.

##### 6. Critères d'acceptation testables
- Un appel via `/m/{service}/...` crée exactement 1 `RequestEvents` avec `latencyMs > 0`, `statusClass` correct, `service` et `operationId` résolus.
- Le proxy n'ajoute pas plus de ~2 ms de latence p95 (capture non bloquante) — vérifiable au harness `test/engine`.
- L'app ALP émet bien des requêtes `$apply=groupby((...),aggregate(...))` (vérifié dans les logs OData) et affiche donut + bar + table synchronisés sans code de rendu custom.
- Une ligne Service avec `errorRatio ≥ 0.1` affiche un radial micro-chart en criticality rouge ; `reqCount24h`/`p95LatencyMs` cohérents avec les `RequestEvents` insérés.
- Drill-down : cliquer une barre Top Endpoints filtre la table de détail sur l'`operationId` correspondant.
- Aucun import de React / lib de charting tierce ; seuls `sap.fe`, `sap.viz`, `sap.suite.ui.microchart`.

##### 7. Découpage en lots
- **Lot 1 (S) — Capture** : instrumentation `imposter-proxy.ts` + entité `RequestEvents` + index. *(socle, débloque P56/P57/P59/P60/P62 qui dépendent tous de RequestEvents).*
- **Lot 2 (M) — Micro-charts liste** : virtuals santé Services (`traffic-stats.ts`) + annotations `@UI.Chart/@UI.DataPoint/Criticality` sur la List Report existante.
- **Lot 3 (M) — App ALP** : génération `@sap/generator-fiori` (alp), projection `TrafficAgg`, annotations `@Analytics`/`@UI.Chart`/`@UI.SelectionFields`.
- **Taille globale : M. Phase roadmap : 2** (observabilité ; le Lot 1 « capture » est un prérequis transverse à tirer en début de phase 2).

##### 8. Risques / écueils + add-ons
- **`$apply` SQLite (dev) vs HANA (prod)** : couverture des agrégats `groupby/aggregate` divergente — valider les fonctions utilisées sur les deux, prévoir un fallback handler-side pour `p95` (déjà calculé en Node, donc neutre).
- **Coût des virtuals à chaque READ Services** : un `$apply` 24 h par ligne peut être lourd → matérialiser un cache `RequestStats` rafraîchi périodiquement (timer CAP) si le volume monte ; borner la fenêtre.
- **Volume / rétention `RequestEvents`** : prévoir un downsampling / purge (job CAP) pour ne pas gonfler la base (contrainte « coût d'hébergement minimal »).
- **Résolution `operationId`** dans le proxy : matcher le path contre `Endpoints` (templates `{param}`) peut être ambigu → stocker `path` brut + best-effort `operationId`, ne jamais bloquer l'insert.
- **Add-ons Imposter** : aucun obligatoire au MVP (capture côté control-plane) ; option `/system/metrics` (Prometheus) pour corréler côté moteur (chevauche P57).
- **Services BTP** : aucun nouveau ; persistance SQLite (dev) / HANA (prod) déjà en place ; index `RequestEvents(service, ts, statusCode)` à ajouter au déploiement (`deploy/`).

<a id="P60"></a>

#### `P60` — Distributed trace stitching — corréler le mock dans une trace CPI de bout en bout

> Le mock propage et expose les W3C trace-ids et le X-CorrelationID CPI : tes appels mockés apparaissent dans la trace distribuée CPI/S4.

**Scores** : impact 3.3 · différenciation 5 · faisabilité 2.3 · **composite 18.9** — **L · plusieurs semaines** — **P4 · vision**  
**Délègue à** : Imposter interceptors + capture (header X-CorrelationID/traceparent) + proxy /m/** (propagation W3C) + RequestEvents (traceId/spanId) + custom control timeline borné  
**Risques** : Sans tracing réel en amont, le traceId peut être solitaire : dégrader proprement ; mapping X-CorrelationID -> deep-link CPI dépend du tenant client.

##### 1. Pitch
Le proxy `/m/**` propage et expose les trace-ids W3C (`traceparent`/`tracestate`) et le `X-CorrelationID` (corrélation message), persiste ces ids sur chaque appel mocké, et une vue Fiori "Trace" reconstitue le waterfall des spans d'un même message. Le mock cesse d'être un bouchon isolé : il devient un participant requêtable d'une trace distribuée, 100 % auto-contenu (aucune source de trace externe requise).

##### 2. Modèle CDS (db/schema.cds)
On s'appuie sur le ledger d'événements **RequestEvents** (déjà socle observabilité, lecture seule) et on y ancre les champs de tracing. Aucune nouvelle entité de configuration ; le tracing est un comportement du proxy.

```cds
entity RequestEvents : cuid {           // ledger first-class, @readonly côté service
  service         : Association to Services;
  ts              : Timestamp;
  method          : String(10);
  path            : String(1000);
  statusCode      : Integer;
  latencyMs       : Integer;
  matchedOperationId : String(120);
  matchedResponseId  : UUID;
  // --- tracing P60 ---
  traceId         : String(32);   // W3C trace-id (hex 16 octets)
  spanId          : String(16);   // span généré par le proxy pour CET appel mocké
  parentSpanId    : String(16);   // parent-id extrait du traceparent entrant
  traceFlags      : String(2);    // flags W3C (01 = sampled)
  correlationId   : String(120);  // X-CorrelationID (corrélation message du flux)
  traceState      : String(512);  // tracestate W3C propagé verbatim
  traceSolitary   : Boolean default true; // true si aucun trace entrant (forgé localement)
}

// Réglage par projet du lien profond vers le monitoring de flux (déterministe, statique)
extend entity Projects with {
  traceLinkTemplate : String(1000); // ex: 'https://mon-monitoring/messages/{correlationId}' (saisi par l'utilisateur)
}
```

Service (`srv/admin-service.cds`) :
```cds
@readonly entity RequestEvents as projection on db.RequestEvents;
// vue agrégée d'en-têtes de trace, paramétrable :
function traceSummary(traceId : String) returns array of RequestEvents;
// flux temps réel des événements d'une trace en cours :
@open action ingestEvents(events : many RequestEvents); // alimenté par l'interceptor Imposter (step remote)
```

##### 3. Backend CAP
- **Instrumentation du proxy** (`srv/lib/imposter-proxy.ts` + montage `app.use('/m', …)` dans `srv/server.ts`) : extraire un `traceparent` entrant (`00-<traceId>-<parentSpanId>-<flags>`) ; s'il est absent, **forger** `traceId`/`spanId` localement (`crypto.randomBytes`) et marquer `traceSolitary=true` (dégradation propre exigée par le risque). Toujours générer un `spanId` propre pour l'appel mocké, repositionner `traceparent` avec ce span avant relais à Imposter, propager `tracestate`/`X-CorrelationID` verbatim. Mesurer `latencyMs`, lire `statusCode`/octets upstream, dériver `service` via `basePath`, puis **INSERT asynchrone** du `RequestEvent` (`cds.spawn`/outbox) pour ne jamais ralentir le data-plane.
- **Nouveau fichier `srv/lib/trace.ts`** : `parseTraceparent()`, `buildTraceparent()`, `genId(bytes)`, `correlationFrom(headers)` (sniff `X-CorrelationID`, repli `X-Vcap-Request-Id`). Testable unitairement, zéro I/O.
- **Capacité Imposter DÉLÉGUÉE** : un **interceptor** global (phase `RESPONSE_SENT`, `continueToNext:true`) **capture** les en-têtes (`traceparent`, `tracestate`, `X-CorrelationID`) vers un **store** nommé puis les renvoie en écho (header de réponse) ; un **step remote** POST le contexte matché (`matchedOperationId`/`matchedResponseId` + ids) vers `ingestEvents`, corrélé au proxy par le `spanId` injecté. Clés config Imposter : `interceptors[].capture` (header→store), `steps[].remote{url,method,body}`, `responseHeaders` (echo `traceparent`).
- **Émission de config** : `srv/lib/model-to-imposter.ts` + `config-writer.ts` ajoutent le bloc interceptor/capture/step au YAML généré (snapshot en `ConfigVersions` via `generateConfig`/`deploy` existants).
- **Flux temps réel** : endpoint SSE `GET /admin/tracestream` dans `server.ts` (CAP SSE, pas de WebSocket), filtrable par `traceId`/`correlationId`, alimenté par les INSERT de `RequestEvents`.

##### 4. Front Fiori Elements (annotations + extensions composant TS)
- **Custom section** "Trace" sur l'Object Page Service (Facet → fragment, même pattern que `ApiSection`), visible quand des `RequestEvents` existent.
- **Custom control `TraceWaterfall.ts`** (`app/admin/webapp/ext/control/TraceWaterfall.ts`, `extends sap.ui.core.Control`, TS, borné, **zéro React/freestyle**) : rend un **waterfall de spans** (barres positionnées sur `ts`+`latencyMs` relatifs au début du `traceId`) à partir des `RequestEvents` groupés par `traceId`. Réutilise `CodeEditor` (Monaco) pour afficher le payload d'un span sélectionné. Composant réutilisable et testable.
- **Liste/sélecteur de traces** : Building Block **`sap.fe.macros.Table`** annotation-driven sur `RequestEvents` (`@UI.LineItem` : `correlationId`, `traceId`, `method`, `path`, `statusCode`, `latencyMs`, `@UI.Criticality` sur statut) + `@UI.SelectionFields(correlationId, traceId)` et `@Capabilities.SearchRestrictions` ; clic → filtre le `TraceWaterfall`.
- **Deep-link CPI** : champ `@UI.DataFieldWithUrl` calculé depuis `Projects.traceLinkTemplate` + `correlationId` (URL **statique configurée par l'utilisateur**, déterministe).
- **Live** : `EventSource` sur `/admin/tracestream` met à jour le waterfall en direct ; réutilise le pattern live-log existant.
- Réutilise `ImportHandler`/`ApiExplorer` inchangés ; pas de nouvelle app.

##### 5. Parcours
1. L'utilisateur déploie un service (config Imposter régénérée avec l'interceptor de tracing).
2. Un consommateur sous test appelle `/m/<basePath>/…` en propageant (ou non) `traceparent` + `X-CorrelationID`.
3. Le proxy extrait/forge les ids, relaie à Imposter, persiste le `RequestEvent`.
4. La section "Trace" liste les `correlationId`/`traceId` ; sélection d'un id → waterfall des spans corrélés.
5. Clic sur un span → détail (headers, payload Monaco) ; bouton "Ouvrir dans le monitoring" → deep-link via `traceLinkTemplate`.
6. En live, les nouveaux appels apparaissent dans le waterfall via SSE.

##### 6. Critères d'acceptation testables
- Un appel `/m/**` **avec** `traceparent` valide → `RequestEvents` enregistre `traceId`/`parentSpanId` identiques à l'entrant, un `spanId` neuf, `traceSolitary=false`.
- Un appel **sans** `traceparent` → ids forgés, `traceSolitary=true`, et un `traceparent` valide est tout de même relayé à Imposter (test sur le header reçu côté mock).
- `X-CorrelationID` entrant est persisté à l'identique et propagé en écho dans la réponse (header présent).
- Deux appels partageant le même `traceId`/`correlationId` sont regroupés et ordonnés par `ts` dans le waterfall ; un appel solitaire s'affiche seul sans erreur (dégradation propre).
- `traceparent` malformé → repli sur forge locale, pas d'exception, `RequestEvent` quand même écrit.
- L'INSERT est asynchrone : la latence mesurée du proxy n'inclut pas l'écriture (test de non-régression de débit).
- Le deep-link n'apparaît que si `Projects.traceLinkTemplate` est renseigné ; l'URL produite substitue correctement `{correlationId}`.

##### 7. Lots S/M/L + phase
- **S** — `srv/lib/trace.ts` (parse/build/forge traceparent + correlationId) + tests unitaires purs. Champs `RequestEvents.traceId/spanId/parentSpanId/correlationId/traceState/traceSolitary` + projection `@readonly`.
- **M** — Instrumentation du proxy (`imposter-proxy.ts`/`server.ts`) : extraction, forge, repositionnement du span, propagation, INSERT async (`cds.spawn`). Émission du bloc interceptor/capture/step dans `model-to-imposter.ts`/`config-writer.ts`. Action `ingestEvents` + `traceSummary`.
- **L** — Custom section "Trace" + `TraceWaterfall.ts` + Building Block Table + SSE `/admin/tracestream` + deep-link `traceLinkTemplate`. Polissage live/timeline.
- **Phase 4** (couche observabilité ; consomme le ledger `RequestEvents`).

##### 8. Risques / écueils + add-ons Imposter requis
- **Trace solitaire** (aucun amont propageant un id) : forge locale déterministe + drapeau `traceSolitary` + rendu mono-span propre ; ne jamais présenter un id forgé comme issu d'un système tiers.
- **Deep-link dépendant du tenant** : `traceLinkTemplate` est une **URL statique saisie par l'utilisateur** (substitution de `{correlationId}`), purement déclarative — aucune connexion sortante, aucun appel à un service de monitoring externe. Si vide → bouton masqué.
- **Volume du ledger** : rétention/TTL via job de purge/downsampling sur `RequestEvents` (partagé avec la couche observabilité).
- **Corrélation contexte-matché ↔ timing-proxy** : le `spanId` injecté par le proxy sert de clé de jointure avec le step remote de l'interceptor.
- **SSE derrière l'App Router** : vérifier buffering/keep-alive ; tronquer les payloads volumineux dans le waterfall.
- **Add-ons Imposter requis** : interceptor global (`RESPONSE_SENT`, `continueToNext`), capture header→store, step remote (POST `ingestEvents`), echo de header en réponse — toutes capacités natives, aucune lib custom.

Fichiers concernés (chemins absolus) : `/home/user/projects/imposter-lab/poc/db/schema.cds`, `/home/user/projects/imposter-lab/poc/srv/admin-service.cds`, `/home/user/projects/imposter-lab/poc/srv/server.ts`, `/home/user/projects/imposter-lab/poc/srv/lib/imposter-proxy.ts`, `/home/user/projects/imposter-lab/poc/srv/lib/trace.ts` (nouveau), `/home/user/projects/imposter-lab/poc/srv/lib/model-to-imposter.ts`, `/home/user/projects/imposter-lab/poc/srv/lib/config-writer.ts`, `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/control/TraceWaterfall.ts` (nouveau).

<a id="P57"></a>

#### `P57` — Prometheus bridge & BTP cost cockpit — /system/metrics + conso d'hébergement en cartes

> Les métriques internes du moteur Imposter (JVM heap/threads, req/s) scrapées et affichées en cartes vivantes, corrélées au coût BTP — sans Grafana.

**Scores** : impact 3.7 · différenciation 4 · faisabilité 3 · **composite 18.4** — **M · 1–2 semaines** — **P2 · le moat**  
**Délègue à** : Imposter /system/metrics (Prometheus) + /system/status + /healthz, (option) API Cloud Foundry, RequestEvents, sap.ui.integration cards, CAP timer/handler  
**Risques** : Parser proprement le format Prometheus (familles + labels) ; rétention -> downsampling ; multi-instance Imposter sur CF (étiqueter) ; accès API CF non garanti -> dégrader sur JVM + estimation indicative.

##### 1. Pitch
Scraper périodiquement `/system/metrics` (format texte Prometheus) du moteur Imposter, persister les séries en OData CAP, et les afficher en cartes `sap.ui.integration` vivantes corrélées au coût BTP estimé — observabilité fonctionnelle ET économique, 100 % SAP, sans Grafana.

##### 2. Modèle de données CDS (`db/schema.cds`)
Ajouter (pas de modif des entités existantes, sauf une association inverse optionnelle depuis `Services`) :
```cds
/** Point de série temporelle scrapé depuis /system/metrics (Prometheus text). */
entity EngineMetrics : cuid {
  service   : Association to Services;       // null = métrique globale moteur
  name      : String(120) @mandatory;        // ex. 'jvm_memory_used_bytes', 'requests_total'
  labels    : String(500);                   // labels Prometheus sérialisés ('k=v,...')
  value     : Decimal(18,4);
  ts        : Timestamp @mandatory;
  instance  : String(80);                    // étiquette multi-instance CF (CF_INSTANCE_INDEX)
}
/** Échantillon de conso infra + coût estimé dérivé du modèle de tarification. */
entity ResourceUsage : cuid {
  app       : String(40);                    // 'controlplane' | 'imposter'
  memMB     : Integer;
  instances : Integer;
  cpuPct    : Decimal(5,2);
  uptimeS   : Integer;
  reqCount  : Integer;                        // trafic mock cumulé (RequestEvents/requests_total)
  costEst   : Decimal(12,4);                  // memMB × instances × tarif horaire × fenêtre
  ts        : Timestamp @mandatory;
}
/** Modèle de coût (1 ligne/app, éditable). Config plutôt que code en dur. */
entity CostModel : cuid { app : String(40); ratePerGBHour : Decimal(8,4); quotaMemMB : Integer; }
```
Exposition lecture seule + action de purge/downsampling dans `AdminService` (cf. §3).

##### 3. Backend CAP (`srv/`)
- **`srv/lib/prom-parser.ts` (NOUVEAU)** — capacité DÉLÉGUÉE à Imposter `/system/metrics` (Prometheus). Parser le texte exposition : familles `# HELP/# TYPE`, lignes `name{labels} value [ts]`, gestion des labels. `parsePromText(txt): {name,labels,value}[]`. Aucune dépendance lourde (parser maison borné, ~80 lignes).
- **`srv/lib/metrics-scraper.ts` (NOUVEAU)** — branché dans `cds.on('served')` de **`srv/server.ts`** (le hook existe déjà pour `cds.deploy`). `setInterval` (ex. 30 s, `METRICS_POLL_MS`) → `fetch(IMPOSTER_URL + '/system/metrics')` (réutilise `IMPOSTER_URL`/`IMPOSTER_API_KEY` déjà lus dans `server.ts`, en-tête `X-Api-Key` comme `imposter-proxy.ts`) → `parsePromText` → `INSERT INTO EngineMetrics` via `cds.db`. Échantillonnage `/healthz` + `/system/status` + JVM heap pour `ResourceUsage` ; lecture `CF_INSTANCE_INDEX`/`CF_INSTANCE_GUID` pour `instance`.
- **`srv/lib/cost-model.ts` (NOUVEAU)** — `deriveCost(usage, CostModel)` ; alerte si `memMB/quotaMemMB > seuil`.
- **`srv/admin-service.cds` / `srv/admin-service.ts`** — étendre :
  ```cds
  @readonly entity EngineMetrics  as projection on db.EngineMetrics;
  @readonly entity ResourceUsage  as projection on db.ResourceUsage;
  entity CostModel as projection on db.CostModel;
  action sampleMetrics() returns Integer;     // déclenche un scrape manuel (debug/test)
  action purgeMetrics(olderThanH : Integer) returns Integer;  // rétention/downsampling
  ```
- **API CF (option, dégradable)** — un `srv/lib/cf-usage.ts` optionnel interroge l'API Cloud Foundry pour CPU/instances ; si token/scope absent → fallback sur JVM heap + estimation indicative (flag `costEstIndicative`). Aucune dépendance dure : `risks` du P57 respecté.
- Config Imposter générée : **rien à changer** dans `config-writer.ts`/`model-to-imposter.ts` ; on consomme `/system/metrics` qu'Imposter expose déjà. Vérifier seulement que le scrape passe l'`apiKey` (default-Deny du data-plane).

##### 4. Front Fiori Elements
Deux composants, doctrine respectée (custom control TS + section, zéro React) :
- **Custom control `MetricCard`** — `app/admin/webapp/ext/control/MetricCard.ts` : `Control` UI5 enveloppant `sap.ui.integration.widgets.Card` (composant SAP officiel). Manifest de carte déclaratif (Object/Analytical Card) alimenté par le service OData `AdminService` (`EngineMetrics`/`ResourceUsage`), avec polling (`refreshInterval` natif de la Card, ou rebind périodique) pour le « live ». Même patron que `CodeEditor.ts`/`ApiExplorer.ts` (wrapper isolé, `RenderManager`, dégradation gracieuse).
- **Custom page « Cockpit »** (recommandé) — page custom FE au niveau List Report (route dédiée dans `manifest.json`, à côté de l'ObjectPage existante) affichant une grille de `MetricCard` : req/s moteur, temps de réponse, JVM heap/threads, uptime, et carte coût (`ResourceUsage.costEst` + alerte quota). Alternative plus légère : **custom section** « Observabilité » sur la `ServicesObjectPage` (réutilise le point d'extension `sections` déjà câblé pour `ApiSection`), montrant les métriques filtrées par `service`.
- Annotations `@UI`/`@Analytics.Measure`/`@Aggregation` sur `EngineMetrics`/`ResourceUsage` pour piloter un éventuel Building Block chart en complément (annotation-driven d'abord).

##### 5. Parcours utilisateur
1. L'utilisateur ouvre le projet/service et son mock sert du trafic via `/m/**`.
2. Le scraper CAP collecte `/system/metrics` toutes les 30 s en tâche de fond (transparent).
3. L'utilisateur ouvre la page **Cockpit** (ou la section « Observabilité » du service).
4. Les `MetricCard` affichent en direct req/s, latence, JVM heap/threads, uptime du moteur.
5. La carte **coût** montre « X mocks servis ce mois ≈ Y € » et passe en alerte si proche du quota mémoire CF.
6. L'utilisateur édite le `CostModel` (tarif, quota) ; les estimations se recalculent ; il peut `purgeMetrics` pour la rétention.

##### 6. Critères d'acceptation testables
- `parsePromText` retourne ≥ 1 famille avec name/labels/value sur une sortie `/system/metrics` réelle (test unitaire fixture).
- Après ≥ 1 cycle de scrape, `GET /admin/EngineMetrics` renvoie des lignes horodatées (`ts` croissant, `instance` renseigné).
- `POST /admin/sampleMetrics` renvoie le nombre de points insérés (> 0 quand le data-plane répond).
- `ResourceUsage.costEst` = `memMB × instances × ratePerGBHour × fenêtre` (vérif arithmétique) ; flag `indicative` si API CF absente.
- La page Cockpit charge ≥ 1 `MetricCard` rendant une valeur live ; dégradation propre (message) si `IMPOSTER_URL` non configuré (réutilise le 503 `data_plane_not_configured`).
- `purgeMetrics(24)` supprime les points > 24 h et retourne le compte.

##### 7. Découpage en lots + roadmap (phase 2)
- **S** — `prom-parser.ts` + tests fixtures ; entités `EngineMetrics`/`ResourceUsage` + projections OData ; `sampleMetrics`/`purgeMetrics`.
- **M** — `metrics-scraper.ts` branché sur `cds.on('served')` (poll + étiquetage multi-instance) ; `cost-model.ts` + `CostModel` ; `MetricCard.ts` + page/section Cockpit.
- **L** — `cf-usage.ts` (API CF, token/scopes, dégradation) ; downsampling/rétention auto ; alertes quota ; annotations analytiques + Building Block chart.

##### 8. Risques/écueils + add-ons
- **Parsing Prometheus** : familles + labels + types (counter/gauge/histogram) → parser borné, ignorer histogrammes au début.
- **Rétention** : in-mem SQLite gonfle → `purgeMetrics` + downsampling (phase L) ; en prod préférer Postgres/HANA si volumétrie.
- **Multi-instance CF** : Imposter peut tourner en N instances → étiqueter `instance` (déjà prévu) sinon séries mélangées.
- **Accès API CF non garanti** : dégrader sur JVM heap + estimation indicative (pas de dépendance dure) — conforme au `risks` du P57.
- **Sécurité du scrape** : passer `X-Api-Key` au data-plane (default-Deny), comme `imposter-proxy.ts`.
- **Add-ons** : aucun add-on Imposter (métriques natives) ; côté BTP : `sap.ui.integration` (déjà SAP), option **service/route API Cloud Foundry** + credentials pour la conso réelle ; persistance Postgres/HANA conseillée si rétention longue.

Fichiers réels concernés : `db/schema.cds`, `srv/admin-service.cds`, `srv/admin-service.ts`, `srv/server.ts` (hook `cds.on('served')` existant), `srv/lib/prom-parser.ts`+`metrics-scraper.ts`+`cost-model.ts`+`cf-usage.ts` (nouveaux), `app/admin/webapp/ext/control/MetricCard.ts` (nouveau, patron `CodeEditor.ts`/`ApiExplorer.ts`), `app/admin/webapp/manifest.json` (route Cockpit ou section).

<a id="P59"></a>

#### `P59` — Latency heatmap & sequence diagram — visualiser le comportement temporel des chaînes

> Une heatmap opération × heure des latences, et un diagramme de séquence des chaînes de steps Imposter.

**Scores** : impact 3 · différenciation 4 · faisabilité 2.7 · **composite 16.7** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : sap.viz VizFrame (heatmap natif) + CAP $apply (bucketisation temporelle) + Imposter interceptors/steps (capture des spans) + RequestEvents  
**Risques** : Le sequence diagram suppose une instrumentation fine des steps (timing capturé) ; sinon dégrader en vue simplifiée proxy->response.

##### 1. Pitch
Une heatmap opération × bucket-horaire des latences (p95/volume) et un diagramme de séquence des chaînes de steps Imposter (proxy → match → step remote → step script → response), rendus en deux custom controls UI5 bornés branchés sur le trafic réel et les spans capturés par interceptors.

##### 2. Modèle de données CDS (`db/schema.cds`)
PRÉ-REQUIS : `RequestEvents` n'existe PAS encore dans `db/schema.cds` (présupposé par les sœurs P55/P56/P60). P59 doit le créer si non livré, et l'ÉTENDRE avec les spans.
```cds
entity RequestEvents : cuid {                 // alimenté par le proxy /m (cf. §3)
  service     : Association to Services @mandatory;
  operationId : String(120);                  // = Endpoints.operationId (pour le groupby heatmap)
  method      : HttpMethod;
  path        : String(400);
  statusCode  : Integer;
  latencyMs   : Integer;                       // total bout-en-bout (proxy)
  ts          : Timestamp @cds.on.insert: $now;
  hourBucket  : Integer;                        // 0..23 (UTC) matérialisé à l'insert -> heatmap sans fct date SQLite
  steps       : LargeString;                    // JSON: [{name,kind:'remote|script|match|response',startMs,durMs}]
}
// Projection analytique pour la heatmap (annotée @Aggregation, cf. §4)
extend service AdminService with {
  @readonly entity TrafficAgg as projection on db.RequestEvents;
}
// action dédiée au calcul de percentile (p50/p95 non exprimables en $apply standard)
extend AdminService.Services with actions {
  function latencyHeatmap(fromTs: Timestamp, toTs: Timestamp) returns LargeString; // grille op×hour {p50,p95,count}
  function requestTrace(eventId: UUID) returns LargeString;                          // spans d'une requête -> SequenceView
}
```
Réutilise `Services`, `Endpoints.operationId`, `HttpMethod` existants. Aucune mutation de `Responses/ConfigVersions`.

##### 3. Backend CAP
- **Instrumentation du proxy** `srv/lib/imposter-proxy.ts` (+ `srv/server.ts` où `/m/**` est monté) : c'est aujourd'hui un pass-through pur (ligne 30 `proxyToImposter`) — l'ÉTENDRE pour mesurer `latencyMs` (delta autour de `proxyReq`/`proxyRes`) et INSERT un `RequestEvents`. **DÉLÉGUÉ** : la capture fine par step est faite par un **interceptor Imposter** (`capture` header/expression → store, phase REQUEST_RECEIVED/RESPONSE_SENT) qui pousse les timings de chaque step ; le proxy lit le store via l'en-tête/réponse écho de l'interceptor et sérialise `steps` JSON. Pas de timing maison côté CAP au-delà du total.
- **Génération config** `srv/lib/model-to-imposter.ts` (`buildConfigFromModel`, l.41) + `srv/lib/config-writer.ts` : émettre un bloc `interceptors` standard (steps `script`/`remote` instrumentés, capture des spans dans un store nommé `__spans_${requestId}`) pour les services à chaînes. Clés Imposter générées : `interceptors[].capture`, `steps[].name`, `system/store`.
- **Handlers** `srv/admin-service.ts` : `latencyHeatmap` agrège via **CAP `$apply` (groupby operationId,hourBucket ; aggregate count/avg)** puis calcule p50/p95 en Node (tri par bucket) — un READ-handler pur, zéro SQL maison. `requestTrace` relit `RequestEvents.steps` et le renvoie tel quel.
- **DÉLÉGUÉ CAP/Imposter** : `$apply` natif pour la bucketisation ; `interceptors`/`steps`/`stores` Imposter pour les spans ; `/system/metrics` Prometheus en source d'appoint.

##### 4. Front Fiori Elements
Custom section sur l'**Object Page Service** (facet « Comportement temporel »), pattern identique à `ApiSection` (`app/admin/webapp/ext/fragment/ApiSection.*`).
- **Custom control `LatencyHeatmap.ts`** (`app/admin/webapp/ext/control/LatencyHeatmap.ts`, `extends Control`) wrappant **sap.viz VizFrame (heatmap natif)** — lib riche autorisée enveloppée par composant. Source = `latencyHeatmap(...)` ; tooltip p50/p95/count au survol. Criticality couleur via dataset.
- **Custom control `SequenceView.ts`** (même dossier) : rendu borné du diagramme de séquence à partir de `requestTrace` (spans) — canvas/SVG borné en TS (pas de lib React). Sélection d'une cellule chaude de la heatmap → ouvre la trace de l'événement représentatif.
- **Custom section `TemporalSection.ts` + `.fragment.xml`** : Splitter [ LatencyHeatmap | SequenceView ], copié-adapté de `ApiSection.fragment.xml`.
- Réutilise **`CodeEditor.ts`** (Monaco read-only) pour afficher le JSON brut `steps` d'une requête en mode debug. Filtres heatmap déclarés en `@UI.SelectionFields` sur `TrafficAgg`.
- AUCUN React/freestyle ; controls isolés et testables.

##### 5. Parcours utilisateur
1. L'intégrateur déploie un service à chaînes (deploy() génère interceptors instrumentés).
2. Le trafic via `/m/{service}` est joué (try-it ApiExplorer ou CPI réel).
3. Il ouvre l'Object Page Service → section « Comportement temporel ».
4. La **heatmap** opération×heure s'affiche ; il repère une cellule rouge (p95 élevé à midi).
5. Survol → tooltip p50/p95/count ; clic sur la cellule → ouverture du **SequenceView**.
6. Il lit le waterfall des spans (step remote S/4 = 80% du temps) ; bouton « JSON » ouvre `steps` dans CodeEditor.
7. Il ajuste (delayMs, passthrough, ou bug du iFlow) et reteste.

##### 6. Critères d'acceptation testables
- Chaque requête `/m/**` crée exactement 1 `RequestEvents` avec `latencyMs>0`, `operationId`, `hourBucket∈[0,23]`.
- `latencyHeatmap(from,to)` renvoie une grille op×hour ; p95 ≥ p50 ≥ 0 et `count` cohérent avec le nombre d'événements (vérifiable sur jeu seedé).
- VizFrame heatmap se rend avec ≥ 2 opérations × ≥ 2 buckets sans erreur console ; tooltip affiche p50/p95/count.
- Pour un service à 1 step remote + 1 step script, `requestTrace` renvoie ≥ 3 spans ordonnés (proxy→remote→script→response) ; SequenceView les affiche dans l'ordre, durées sommant ≤ `latencyMs`.
- Dégradation : service SANS interceptors → SequenceView affiche la vue simplifiée proxy→response (1 span) sans planter.
- Zéro import React/freestyle dans le bundle (lint doctrine OK).

##### 7. Découpage en lots
- **Lot 1 (M, phase 2)** : `RequestEvents` + instrumentation `imposter-proxy.ts`/`server.ts` (total latency) + projection `TrafficAgg` + `latencyHeatmap` (`$apply` + p95 Node). *Pré-requis bloquant : c'est la même brique que P55/P56/P60 — à mutualiser.*
- **Lot 2 (M, phase 3)** : `LatencyHeatmap.ts` (VizFrame) + custom section + `@UI.SelectionFields`.
- **Lot 3 (L, phase 3)** : interceptors instrumentés (`model-to-imposter`/`config-writer`) + capture spans → `steps` + `requestTrace` + `SequenceView.ts`.
- Roadmap globale : **phase 3** (L), Lot 1 mutualisable dès phase 2.

##### 8. Risques / écueils + add-ons
- **Risque majeur (du proposal)** : le sequence diagram suppose une instrumentation fine des spans par step ; sans elle, **dégrader proprement** en proxy→response (1 span). Découpler Lot 3 du reste.
- **Percentiles** : p50/p95 non exprimables en `$apply` pur → calcul Node borné (fenêtre/échantillon) ; matérialiser `hourBucket` à l'insert évite les fonctions date SQLite (dev) vs HANA (prod). Indexer `RequestEvents(service, ts, operationId)`.
- **Volume** : rétention/downsampling de `RequestEvents` (sinon table explose) ; option purge périodique.
- **Multi-instance Imposter sur CF** : étiqueter les spans par instance pour ne pas mélanger les timings.
- **Add-ons Imposter** : `interceptors` + `capture` + `steps` + `/system/store` (spans), `/system/metrics` (appoint). **Services BTP** : persistance HANA/Postgres recommandée en prod pour `RequestEvents` (SQLite in-mem insuffisant) ; aucun nouveau service externe requis.

Fichiers réels concernés : `db/schema.cds`, `srv/admin-service.cds`, `srv/admin-service.ts`, `srv/lib/imposter-proxy.ts`, `srv/server.ts`, `srv/lib/model-to-imposter.ts`, `srv/lib/config-writer.ts`, `app/admin/webapp/ext/control/{LatencyHeatmap,SequenceView,CodeEditor}.ts`, `app/admin/webapp/ext/fragment/{TemporalSection,ApiSection}.*`.

<a id="P56"></a>

#### `P56` — KPI Header live — p50/p95/erreur en en-tête d'Object Page

> Ouvrir un service, c'est voir d'un coup d'œil sa santé : hits, taux d'erreur, p95, en gros chiffres colorés.

**Scores** : impact 3 · différenciation 3.7 · faisabilité 3 · **composite 16.4** — **M · 1–2 semaines** — **P2 · le moat**  
**Délègue à** : CAP read-handler (p50/p95 en Node) + RequestEvents + annotations @UI.DataPoint/@UI.HeaderFacets/@UI.Chart + Criticality  
**Risques** : Calcul de percentile à chaque READ coûteux : matérialiser un RequestStats par service rafraîchi périodiquement, ou borner la fenêtre.

##### 1. Pitch
Ouvrir un Service, c'est voir d'un coup d'œil sa santé : hits 24h, taux d'erreur coloré, latence p95, micro-sparkline de volume — en gros chiffres dans le HeaderFacet, sans quitter la page de config. Observabilité « ambiante », rendu par annotations, coût quasi nul.

##### 2. Modèle de données CDS (`db/schema.cds`)
On ajoute une entité de télémétrie + une table d'agrégats matérialisés (cache anti-percentile-à-chaque-READ) + des propriétés virtuelles sur la projection `Services`.

```cds
/** Un événement d'appel observé sur le data-plane (un hit du mock). */
entity RequestEvents : cuid {
  service    : Association to Services @mandatory;
  ts         : Timestamp @cds.on.insert: $now;   // horodatage du hit
  method     : HttpMethod;
  path       : String(400);
  statusCode : Integer;
  latencyMs  : Integer;                            // mesuré côté proxy
}

/** Agrégat matérialisé par service, fenêtre glissante 24h (rafraîchi périodiquement). */
entity RequestStats : cuid {
  service         : Association to Services @mandatory;
  hitCount24h     : Integer default 0;
  errorRate       : Decimal(5,2) default 0;   // % 4xx/5xx
  p50Latency      : Integer default 0;
  p95Latency      : Integer default 0;
  errorCriticality: Integer default 0;        // 3 vert / 2 jaune / 1 rouge
  refreshedAt     : Timestamp;
}
```
Extension de la projection (dans `srv/admin-service.cds`, exposée + `@readonly`) :
```cds
entity RequestStats as projection on db.RequestStats;
```
Propriétés virtuelles sur `Services` (dans `app/annotations.cds`, à côté de `statusCriticality` existant) — peuplées par l'after-READ handler depuis `RequestStats` :
```cds
extend projection AdminService.Services with {
  virtual null as hitCount24h      : Integer;
  virtual null as errorRate        : Decimal(5,2);
  virtual null as p95Latency       : Integer;
  virtual null as errorCriticality : Integer;  // 1/2/3
}
```
Pas de nouvelle action ; on réutilise `Projects/Services` existants.

##### 3. Backend CAP (`srv/admin-service.ts` + nouveaux `srv/lib/*`)
Délégation : **collecte = CAP au point de proxy déjà existant** ; **agrégat/percentile = CAP Node** ; **lecture analytique fenêtrée = `$apply` natif OData V4**. Imposter expose déjà `/system/metrics` (Prometheus) mais granularité par-endpoint/latence p95 par-service insuffisante → on capture nous-mêmes côté proxy (zéro dépendance JVM).

- **Capture** : `srv/lib/imposter-proxy.ts` — déjà le seul passage de tout hit `/m/**`. Ajouter, dans le callback `(proxyRes) => {...}`, le calcul `latencyMs = Date.now() - start` et l'émission d'un événement via `cds.emit('mockHit', {serviceId, statusCode, latencyMs, method, path})`. Le `serviceId` est résolu depuis `basePath` (1er segment après `/m/`). Insertion non bloquante (fire-and-forget) pour ne pas pénaliser la latence du mock.
- **Persistance** : nouveau `srv/lib/request-stats.ts`
  - `recordEvent(evt)` : `INSERT INTO RequestEvents`.
  - `recomputeStats(serviceId)` : lit la fenêtre 24h, calcule `hitCount24h`, `errorRate`, `p50/p95` (tri + index `ceil(0.95*n)`), `errorCriticality` (>=10% → 1, >=2% → 2, sinon 3), `UPSERT` dans `RequestStats`. Borne la fenêtre + purge `RequestEvents` > 24h (TTL).
  - `startStatsScheduler()` : `setInterval` (~60 s) recalculant les services `live`. Appelé depuis `cds.on('served')` dans `srv/server.ts`.
- **Exposition header** : dans `srv/admin-service.ts`, ajouter `this.after('READ', Services, ...)` qui copie les colonnes de `RequestStats` (lecture cache, pas de calcul) vers les propriétés virtuelles `hitCount24h/errorRate/p95Latency/errorCriticality`. Pattern identique aux handlers déjà branchés (`this.on(...)` lignes 68-74, `this.entities` ligne 58).
- Pas de config Imposter générée par ce lot (`config-writer.ts`/`model-to-imposter.ts` inchangés).

##### 4. Front Fiori Elements (`app/annotations.cds` — annotation-driven, zéro custom control)
**Type = annotations pures (`@UI.DataPoint` + `@UI.HeaderFacets` + `@UI.Chart`)**, conformément au « how » de la proposition. Aucun composant TS, aucune extension : on réutilise l'Object Page Service existante (qui héberge déjà la custom section `ApiSection`).

```cds
annotate AdminService.Services with @(UI: {
  DataPoint #Hits  : { Value: hitCount24h, Title: 'Appels (24h)' },
  DataPoint #ErrorRate : {
    Value: errorRate, Title: 'Taux d''erreur', Criticality: errorCriticality,
    Visualization: #Number },
  DataPoint #P95   : { Value: p95Latency, Title: 'p95 (ms)' },
  Chart #VolumeSparkline : {
    ChartType: #Line, Dimensions: [ts], Measures: [hitCount24h],
    Title: 'Volume horaire' },
  HeaderFacets : [
    { $Type:'UI.ReferenceFacet', Target:'@UI.DataPoint#Hits' },
    { $Type:'UI.ReferenceFacet', Target:'@UI.DataPoint#ErrorRate' },
    { $Type:'UI.ReferenceFacet', Target:'@UI.DataPoint#P95' },
    { $Type:'UI.ReferenceFacet', Target:'@UI.Chart#VolumeSparkline' }
  ]
});
```
Sparkline : la micro-courbe lit une projection horaire (`$apply=groupby((hour),aggregate(...))` sur `RequestEvents` exposée en `@readonly`, ou simplement le `hitCount24h` agrégé en V1). Building Block `sap.fe.macros.Chart` rendu automatiquement par FE depuis `@UI.Chart` (pas de VizFrame manuel requis).

##### 5. Parcours utilisateur
1. L'intégrateur génère et déploie un mock (`generateConfig` + `deploy`, déjà en place).
2. Un client (CPI/SmartyPro) appelle le mock via `/m/<basePath>/...`.
3. Le proxy mesure chaque hit et émet l'événement → `RequestEvents`.
4. Le scheduler (60 s) recalcule `RequestStats` du service.
5. L'utilisateur ouvre l'Object Page du Service.
6. Le header affiche immédiatement Hits 24h / Taux d'erreur (couleur) / p95 / sparkline.
7. Un pic d'erreurs → la DataPoint passe au rouge ; l'utilisateur descend dans la section `ApiSection`/Endpoints pour diagnostiquer.

##### 6. Critères d'acceptation testables
- Après N hits via `/m/**`, `RequestStats.hitCount24h == N` (fenêtre 24h) à un cycle de scheduler près.
- 10 hits dont 1× 500 → `errorRate == 10.00` et `errorCriticality == 1` (rouge) ; 0 erreur → `== 3` (vert).
- `p95Latency` ≈ valeur attendue sur un échantillon de latences connu (tolérance ±1 index).
- L'Object Page Service rend 3 DataPoints + 1 chart dans le HeaderFacet, valeurs non nulles, sans appel custom (vérifiable réseau : un seul `$expand`/`READ Services`).
- Un READ sur `Services` ne déclenche **aucun** calcul de percentile (lecture cache `RequestStats`) — vérifiable par profilage handler.
- Événements > 24h purgés (`RequestEvents` borné).

##### 7. Découpage en lots
- **Lot 1 (S) — phase 2** : entités `RequestEvents`/`RequestStats` + capture dans `imposter-proxy.ts` + insertion. Critère : événements persistés.
- **Lot 2 (M) — phase 2** : `srv/lib/request-stats.ts` (percentiles + scheduler + TTL) + after-READ virtuels + DataPoints `#Hits/#ErrorRate/#P95` + HeaderFacets. Critère : KPIs colorés affichés.
- **Lot 3 (L) — phase 2/3** : projection horaire + `@UI.Chart#VolumeSparkline` (`$apply` groupby), tuning seuils de criticité, rétention configurable. Critère : sparkline live.

##### 8. Risques / écueils + add-ons
- **Percentile à chaque READ = coûteux** (risque cité) → résolu par matérialisation `RequestStats` + scheduler ; READ = simple lookup cache.
- **Croissance de `RequestEvents`** → TTL/purge 24h + index sur `(service, ts)` ; sur SQLite in-mem (PoC, `DEPLOY_IN_MEMORY`) c'est volatil au restart — acceptable, persistant sur HANA/Postgres BTP.
- **Résolution `serviceId` depuis le path proxy** : dépend d'un `basePath` unique par service → ajouter `@assert.unique` sur `Services.basePath` (ou index préfixe) pour fiabiliser le mapping.
- **Écriture sur le chemin chaud du mock** → capture fire-and-forget (pas d'`await` bloquant dans `proxyToImposter`), file mémoire + flush batch si volume élevé.
- **Sparkline V4** : `@UI.Chart` en HeaderFacet exige une association/projection dimensionnable ; si trop lourd, dégrader en simple `@UI.DataPoint` tendance pour le Lot 2 et livrer le chart au Lot 3.
- **Add-ons BTP** : aucun service nouveau requis (réutilise la DB CAP existante) ; en prod, persistance HANA/Postgres pour conserver l'historique 24h ; pas de dépendance Imposter supplémentaire (collecte 100 % côté proxy CAP).

Fichiers concernés : `db/schema.cds`, `srv/admin-service.cds`, `srv/admin-service.ts`, `srv/lib/imposter-proxy.ts`, nouveau `srv/lib/request-stats.ts`, `srv/server.ts`, `app/annotations.cds`.

### 3.6 Collaboration, gouvernance, multi-tenant, marketplace (7)

*Passer du PoC mono-utilisateur à l'outil d'équipe : RBAC, versioning, environnements, marketplace de templates SAP, catalogue.*

<a id="P48"></a>

#### `P48` — Environnements (dev/test/prod) avec promotion immuable et gate d'approbation

> Un même service porte plusieurs jeux de réponses par environnement ; on promeut dev->test->prod (avec approbation Owner avant prod) et on bascule l'environnement actif d'un interrupteur.

**Scores** : impact 4 · différenciation 4 · faisabilité 3 · **composite 19** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : ConfigVersions immuables, imposter-proxy routing, CAP @restrict (RBAC), Monaco diff, Building Block Table FE, @UI.SelectionVariant

##### 1. Pitch
Un même Service porte plusieurs jeux de réponses figés par environnement (dev/test/prod) ; on promeut dev→test→prod comme un transport SAP (copie immuable, jamais mutation), la promotion vers prod passant par une approbation Owner. L'environnement actif d'un Service se route via un segment d'URL et bascule d'un interrupteur.

##### 2. Modèle CDS (db/schema.cds — réutilise Services/ConfigVersions)
```cds
type EnvName : String enum { dev; test; prod };
type ApprovalStatus : String enum { pending; approved; rejected; }

// Un binding = "dans cet env, le Service sert CETTE révision figée".
entity EnvBindings : cuid, managed {
  service       : Association to Services @mandatory;
  env           : EnvName @mandatory;
  configVersion : Association to ConfigVersions @mandatory; // snapshot immuable existant
  active        : Boolean default true;
  // unicité (service, env) garantie par handler before
}

// Demande de promotion vers prod, gardée par workflow.
entity ApprovalRequests : cuid, managed {
  service        : Association to Services @mandatory;
  fromEnv        : EnvName;
  toEnv          : EnvName;
  proposedConfig : Association to ConfigVersions;  // révision candidate
  currentConfig  : Association to ConfigVersions;  // révision prod courante (pour diff)
  status         : ApprovalStatus default #pending @readonly;
  decidedBy      : String(255) @readonly;
  reason         : String(1000);
}
```
Aucune nouvelle entité de config Imposter : `ConfigVersions(revision,configYaml)` EST le snapshot immuable promu. On ne touche pas à Projects/Endpoints/Responses.

AdminService.cds — projections + actions bound sur Services :
```cds
entity EnvBindings as projection on db.EnvBindings;
@(restrict:[{ grant:'READ', to:'authenticated-user' },
            { grant:['WRITE'], to:'Owner' }])
entity ApprovalRequests as projection on db.ApprovalRequests actions {
  action approve(reason : String) returns ApprovalRequests; // @restrict to:Owner
  action reject(reason : String)  returns ApprovalRequests;
};
extend projection Services with actions {
  action promote(fromEnv : EnvName, toEnv : EnvName) returns Services;
  action setActiveEnv(env : EnvName) returns Services; // bascule l'interrupteur
};
```

##### 3. Backend CAP
Fichiers : nouveau `srv/lib/env-bindings.ts` (logique pure de promotion/résolution) ; handlers dans `srv/admin-service.ts` ; extension de `srv/lib/imposter-proxy.ts` + `srv/server.ts` ; réutilise `config-writer.ts`/`generateConfig`.

- **promote(fromEnv,toEnv)** : lit le `EnvBinding` actif de `fromEnv` → son `ConfigVersions` figé. Si `toEnv != prod` : crée/met à jour le `EnvBinding` de `toEnv` pointant la MÊME `ConfigVersions` (copie par référence immuable, zéro mutation de l'original — gouvernance par copie). Si `toEnv == prod` : ne bind PAS ; crée une `ApprovalRequests(status=pending, proposedConfig=<révision source>, currentConfig=<binding prod courant>)` et retourne sans déployer.
- **approve(reason)** : `@restrict to:Owner`. Pose le `EnvBinding(prod)` sur `proposedConfig`, passe `status=approved`, `decidedBy=$user`, déclenche un re-déploiement (write config-dir par env via `config-writer`).
- **reject(reason)** : `status=rejected`, aucun binding modifié.
- **setActiveEnv** : marque `active` le binding de l'env choisi (déterministe, un seul actif par service/env n'est pas requis car l'env est dans la route — voir proxy).
- **Délégation Imposter / clés config** : aucune capacité Imposter avancée requise — on délègue au **multiplexage de config-dir au boot**. Au `cds.on('served')`, charger tous les `EnvBindings` et matérialiser, par service et par env, le `configYaml` de la `ConfigVersions` liée sous des sous-dossiers `<rootDir>/<slug>/<env>/<slug>-config.yaml` (Imposter découvre `*-config.yaml`, `basePath` distinct par env). DB = source de vérité, FS régénéré au boot (invariant §3.3).
- **imposter-proxy.ts** : étendre `ProxyableRequest`/`proxyToImposter` pour résoudre la cible par env. Le segment d'env est lu depuis la route `/m/{env}/{slug}/**` (ou header `X-Imposter-Env`, fallback `dev`) ; `server.ts` réécrit `originalUrl` vers le `basePath` Imposter de l'env résolu avant de streamer. La clé d'API (`X-Api-Key`) reste injectée comme aujourd'hui.

##### 4. Front Fiori Elements (extensions par composant TS, zéro React)
- **Custom section EnvMatrix** sur la `ServicesObjectPage` (même mécanisme que `ApiSection` : `controlConfiguration` → fragment `imposter.lab.admin.ext.fragment.EnvMatrix`). Building Block `sap.fe.macros.Table` listant les `EnvBindings(service)` : colonnes env / révision active / statut, `@UI.Criticality` (vert prod approuvée, orange pending, gris dev). Boutons **Promote** et **Set active** câblés sur les actions bound (aucune logique inline ; handler TS `EnvMatrix.ts` ne fait qu'invoquer l'action et rafraîchir).
- **Custom section DiffViewer** (visible quand une `ApprovalRequests pending` existe) : **réutilise le custom control `CodeEditor.ts` (Monaco) en mode diff** — `proposedConfig.configYaml` vs `currentConfig.configYaml`. Pas de nouveau wrapper de lib.
- **List Report "Approval Inbox"** : page Fiori Elements supplémentaire sur `ApprovalRequests` avec `@UI.SelectionVariant` filtrant `status=pending` (boîte de réception). Actions `approve`/`reject` exposées en `@UI.DataFieldForAction` (dialog de saisie `reason` natif FE). Restreint visuellement aux Owners via `@restrict`.
- **Annotations** : `@UI.LineItem`/`@UI.SelectionFields(env,status)` sur EnvBindings et ApprovalRequests ; `@Common.Text` sur les associations ConfigVersions (afficher `revision` au lieu de l'UUID). Réutilise `ImportHandler`/`ApiSection`/`ApiExplorer` inchangés.

##### 5. Parcours
1. Le dev itère sur le Service en **dev**, fait `generateConfig`/`deploy` → une `ConfigVersions` (révision N).
2. Sur la section **EnvMatrix**, clic **Promote dev→test** : `EnvBinding(test)` pointe la révision N (figée). Le consommateur teste via `/m/test/{slug}/**`.
3. Clic **Promote test→prod** : crée une `ApprovalRequests pending`, prod inchangé.
4. L'**Owner** ouvre l'**Approval Inbox**, examine le **DiffViewer** Monaco (proposé vs prod courant), saisit un `reason`, clique **approve** (ou **reject**).
5. À l'approbation, `EnvBinding(prod)` bascule sur la révision N ; `/m/prod/{slug}/**` sert la nouvelle config. La matrice montre la révision active par env.

##### 6. Critères d'acceptation testables
- `promote(dev,test)` crée/maj `EnvBinding(test)` référençant la MÊME `ConfigVersions` que dev ; le `configYaml` source est **byte-for-byte identique** (preuve d'immuabilité, zéro mutation).
- `promote(test,prod)` ne modifie **aucun** `EnvBinding(prod)` et crée exactement une `ApprovalRequests(status=pending)`.
- `approve` exécuté par un non-Owner → **403** (`@restrict`). Par un Owner → `EnvBinding(prod)` pointe `proposedConfig`, `status=approved`, `decidedBy` renseigné.
- `reject` laisse `EnvBinding(prod)` intact, `status=rejected`.
- `GET /m/dev/{slug}/...` et `GET /m/prod/{slug}/...` servent des réponses correspondant à leurs révisions respectives après une promotion partielle (test divergent de prod).
- L'Inbox (List Report) n'affiche que les requêtes `status=pending` ; le DiffViewer affiche un diff non vide quand prod ≠ proposé.
- Au reboot, les bindings sont re-matérialisés depuis la DB (FS éphémère reconstruit).

##### 7. Lots S/M/L + phase (proposition globale : L, phase 3)
- **S** : entités `EnvBindings`/`ApprovalRequests` + actions `promote` (dev→test, copie par référence) + EnvMatrix read-only (Building Block Table) + multiplexage config-dir par env au boot + routing `/m/{env}/{slug}` dans proxy/server.
- **M** : gate prod (création `ApprovalRequests`, `@restrict to:Owner`, `approve`/`reject`), Approval Inbox List Report (`@UI.SelectionVariant`), boutons Promote/Set active.
- **L** : DiffViewer Monaco (réutilise `CodeEditor`), `@UI.Criticality` sur la matrice, re-déploiement à chaud à l'approbation, audit `decidedBy`/horodatage (`managed`).

##### 8. Risques / écueils + add-ons Imposter requis
- **Add-ons Imposter** : aucun add-on avancé — seul le **multiplexage de configs au boot** (un config-dir par env, `basePath` distinct) et le routing par segment d'env. Pas de steps/interceptors/capture nécessaires.
- **Unicité (service, env)** : garantir un seul `EnvBinding` par couple via handler `before` (upsert), sinon ambiguïté de routing.
- **Cohérence du diff** : `currentConfig` doit être capturé à la création de l'`ApprovalRequests` (pas résolu au moment de l'approbation) pour que le diff reflète l'état revu.
- **RBAC** : sans rôle `Owner` provisionné (mock auth en dev / XSUAA en prod), `approve` doit échouer fermé (default-Deny).
- **Multiplication des config-dirs** : N services × 3 envs → borner la régénération au boot et au déploiement uniquement (pas à chaque requête) ; FS reconstruit depuis la DB.
- **Slug/basePath collisions** entre envs : préfixer le `basePath` Imposter par l'env pour isoler les routes.

<a id="P52"></a>

#### `P52` — URLs partageables read-only avec aperçu try-it sandboxé + fork-from-link

> Générer un lien public en lecture seule vers un mock : le destinataire voit la doc, essaie l'API, et forke d'un clic dans son espace.

**Scores** : impact 4 · différenciation 4 · faisabilité 3 · **composite 19** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Action fork existante, ApiExplorer/Swagger UI control existant, proxy /m existant, server.ts route custom, CAP @readonly

##### 1. Pitch
Générer depuis un Service un lien public signé en lecture seule : le destinataire (équipe ou client SAP) voit la doc Swagger, essaie l'API live via `/m`, et forke le mock d'un clic dans son espace — virialité produit, zéro friction de partage.

##### 2. Modèle de données CDS (`db/schema.cds`)
Réutilise `Services`, `ConfigVersions`, l'action `fork` existante (sur `Projects`). On ajoute UNE entité :
```cds
entity ShareTokens : cuid, managed {
  service     : Association to Services @mandatory;
  token       : String(64) @assert.unique;   // HMAC-SHA256 tronqué (segment d'URL)
  scope       : ShareScope default #readonly; // extensible (readonly|tryit)
  expiresAt   : Timestamp;                    // null = jamais
  allowFork   : Boolean default true;
  revokedAt   : Timestamp;                    // soft-delete = révocation
  hitCount    : Integer default 0;            // analytics légères
}
type ShareScope : String enum { readonly; tryit; }
```
Ajout d'une composition sur `Services` pour l'Object Page : `shares : Composition of many ShareTokens on shares.service = $self;`. **Pas** de mutation de `Projects/Endpoints/Responses`.

##### 3. Backend CAP (`srv/admin-service.cds`, `srv/admin-service.ts`, `srv/server.ts`)
- **`admin-service.cds`** — bound actions sur `Services` :
  - `action shareLink(expiresInDays : Integer, allowFork : Boolean) returns String;` (renvoie l'URL complète `/share/{token}`)
  - `action revokeShare(token : String) returns Services;`
  - Projection `@readonly entity ShareTokens as projection on db.ShareTokens;`
- **Nouveau fichier `srv/lib/share-token.ts`** : `signToken(serviceId, salt)` = `HMAC-SHA256(SHARE_SECRET, serviceId+nonce)` tronqué base64url ; `verifyToken(token)` ; lecture du secret via `process.env.SHARE_SECRET` (variable BTP, jamais en dur). Fonctions pures, testables.
- **`admin-service.ts`** : handlers `onShareLink` (INSERT ShareTokens + retour URL), `onRevokeShare` (set `revokedAt`). Le fork **réutilise tel quel** `onFork` existant (admin-service.ts:71/233) — aucun nouveau code de clonage.
- **`srv/server.ts`** : nouvelle route Express au `bootstrap`, à côté de `/healthz` et `/m` :
  - `GET /share/:token` → `verifyToken` + SELECT ShareTokens (non révoqué, non expiré) ; si KO → 404/410. Si OK → incrémente `hitCount`, sert l'app FE en mode read-only via redirection vers `/admin-ui/index.html#/Services(<id>)?share=<token>` (paramètre d'URL consommé par le front pour masquer les mutations).
  - `GET /share/:token/spec` → renvoie `Services.spec`/`edmx` du service partagé (consommé par l'iframe Swagger sans exposer `/admin`).
- **Délégué Imposter/CAP** : le try-it pointe sur le proxy **`/m/**` existant** (`imposter-proxy.ts`) — aucune nouvelle capacité moteur. CAP `@readonly` sur la projection ShareTokens. **Aucune clé de config Imposter générée** (P52 est pur control-plane).

##### 4. Front Fiori Elements (`app/admin/webapp/...`, `manifest.json`)
- **Custom action** `Share link` sur l'Object Page Service (`manifest.json` → `controlConfiguration` actions), pattern **calqué sur `ImportHandler.ts`** : nouveau handler `ext/ShareHandler.ts` ouvrant un fragment `ext/fragment/ShareDialog.fragment.xml` (DatePicker expiration + Switch `allowFork` + champ URL résultat avec bouton Copy). Appel via `model.bindContext("/Services(...)/AdminService.shareLink(...)")` comme `importOne()` (ImportHandler.ts:33).
- **Custom section** `Partages` sur l'Object Page : table FE annotée (`@UI.LineItem` sur ShareTokens : token, expiresAt, allowFork, hitCount) + action inline `revokeShare`. Pure annotation, **pas de custom control**.
- **Page de partage** = la **même app FE** rendue en read-only. Le `Component.ts` (extension `init`) lit `?share=<token>` : si présent, fixe `editable:false` et masque les actions mutantes. **Réutilise `ApiExplorer.ts`** (Swagger UI iframe isolée) pour le try-it, pointé sur `/share/{token}/spec` + serveur `/m`. Bouton **Fork** (visible si `allowFork`) → `bindContext("/Projects(...)/AdminService.fork(...)")`.
- **Zéro React/freestyle** : tout en custom action + custom section annotation-driven + réutilisation des controls TS existants (`ApiExplorer`, `CodeEditor` pour aperçu du contrat).

##### 5. Parcours utilisateur
1. Sur l'Object Page d'un Service `live`, l'utilisateur clique **Share link**.
2. Dialog : choisit expiration (jours), active/désactive **Fork autorisé**, valide.
3. CAP signe le token, persiste un `ShareToken`, renvoie l'URL ; le champ se remplit, bouton **Copy** → presse-papier.
4. Le destinataire ouvre `/share/{token}` (sans login si `requires` assoupli sur cette route) : voit la doc Swagger + try-it sandboxé sur `/m`.
5. Il clique **Fork** → l'action `fork` clone le projet/service dans son espace ; redirection vers le nouvel Object Page éditable.
6. L'émetteur révoque à tout moment via la section **Partages** (`revokeShare`) → le lien renvoie 410.

##### 6. Critères d'acceptation testables
- `shareLink(7, true)` crée un `ShareToken` avec `expiresAt = now+7j`, `token` unique de 64 car., et renvoie une URL `/share/<token>`.
- `GET /share/<token>` valide → 200 + sert l'app FE en mode `editable:false` (aucune action mutante rendue).
- `GET /share/<token>` après `revokeShare` ou après `expiresAt` → 410/404, jamais de fuite de données.
- Un token forgé/altéré échoue `verifyToken` → 404 (signature HMAC vérifiée).
- Try-it depuis la page partagée atteint le mock via `/m` sans accès au control-plane `/admin`.
- Fork depuis le lien (si `allowFork`) crée un projet `<name> (fork)` complet (réutilise les tests `fork` existants) ; bloqué si `allowFork=false`.
- `SHARE_SECRET` absent → `shareLink` échoue proprement (500 explicite), jamais de token non signé.

##### 7. Découpage en lots
- **Lot 1 (S)** — `share-token.ts` + entité `ShareTokens` + actions `shareLink`/`revokeShare` + handlers CAP + tests unitaires signature.
- **Lot 2 (M)** — route `/share/:token` + `/share/:token/spec` dans `server.ts` ; mode read-only du `Component.ts` via `?share`.
- **Lot 3 (M)** — front : `ShareHandler.ts` + `ShareDialog.fragment.xml` + custom section Partages + bouton Fork conditionnel.
- **Taille globale : L. Phase roadmap : 3** (gouvernance/collaboration/marketplace).

##### 8. Risques / écueils + add-ons
- **Sécurité** : route `/share` doit relâcher `requires:'authenticated-user'` uniquement pour cette route, sans ouvrir `/admin` ni `/m` au-delà du service ciblé → scoper le proxy au `basePath` du service partagé. Risque de fuite si le spec contient des secrets : sanitiser `apiKey`/`sourceUri` avant exposition.
- **Secret BTP** : `SHARE_SECRET` injecté via **User-Provided Service / service-key** (Credential Store BTP), rotation à prévoir → invalide les anciens liens (acceptable).
- **Try-it cross-origin** : Swagger UI dans l'iframe appelle `/m` ; activer **CORS** (capacité Imposter native) pour les requêtes try-it si l'hôte de partage diffère.
- **Auth Fork** : forker exige un utilisateur connecté → si la page partagée est anonyme, déclencher le login XSUAA au clic Fork (App Router `xs-app.json`).
- **Add-ons BTP requis** : Credential Store (secret HMAC), App Router pour routage `/share` public + login conditionnel. **Aucun add-on Imposter nouveau** (CORS déjà disponible). Nettoyage des tokens expirés via un handler timer CAP (cron léger) optionnel.

<a id="P46"></a>

#### `P46` — RBAC d'équipe XSUAA + draft collaboratif avec verrou de propriétaire

> Teams, Members et rôles (Owner/Editor/Viewer) modélisés en CDS, branchés sur XSUAA, avec un draft FE collaboratif et un garde-fou anti-collision.

**Scores** : impact 4 · différenciation 3 · faisabilité 3 · **composite 17** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : XSUAA + CAP @restrict/@requires, draft FE natif, xs-security.json existant, @Common.ValueList

##### 1. Pitch
Modéliser des équipes (`Teams`/`Members`) avec rôles Owner/Editor/Viewer branchés sur XSUAA, restreindre les `Projects`/`Services` par appartenance via `@restrict`, et activer le draft collaboratif Fiori Elements plus un verrou de propriétaire pour empêcher les `deploy()` concurrents. Socle de gouvernance qui fait passer le PoC mono-utilisateur à un outil d'équipe SAP-natif.

##### 2. Modèle de données CDS (`db/schema.cds`)
Réutilise `Projects`/`Services`/`ConfigVersions` existants. À AJOUTER :
```cds
type TeamRole : String enum { Owner; Editor; Viewer; }

entity Teams : cuid, managed {
  slug    : String(60)  @assert.unique;
  name    : String(120) @mandatory;
  members : Composition of many Members on members.team = $self;
}
entity Members : cuid, managed {
  team : Association to Teams @mandatory;
  user : String(255) @mandatory;   // XSUAA $user (e-mail/logon name)
  role : TeamRole default #Viewer;
}
```
À ÉTENDRE :
```cds
// Projects (rattachement équipe)
extend entity Projects with { team : Association to Teams; }
// Services (verrou de déploiement)
extend entity Services with {
  lockedBy : String(255);
  lockedAt : Timestamp;
}
```
`@assert.unique` sur `(team, user)` de `Members` (un seul rôle par membre). `ConfigVersions` reste immuable/`@readonly`.

##### 3. Backend CAP
Service `AdminService` (`srv/admin-service.cds`) — projections + `@restrict` ; logique dans un nouveau `srv/admin-service.ts` (ou `srv/lib/rbac.ts` pour les helpers partagés).
- **Projections RBAC** (annotations, capacité déléguée à CAP, zéro auth maison) :
```cds
entity Projects as projection on db.Projects @(restrict: [
  { grant: 'READ',                to: 'Viewer', where: 'team.members.user = $user' },
  { grant: ['CREATE','UPDATE','DELETE'], to: 'Editor', where: 'team.members.user = $user' }
]);
entity Members as projection on db.Members @(restrict: [
  { grant: '*', to: 'Owner', where: 'team.members.user = $user' }
]);
```
  Cascade implicite : `Services`/`Endpoints`/`Responses` filtrés via leur association `project.team.members.user = $user`.
- **Rôles applicatifs** : `@requires` au niveau service inchangé (`authenticated-user`) ; les rôles `Owner`/`Editor`/`Viewer` mappés sur des scopes XSUAA (cf. §8).
- **Verrou de déploiement** : `before('deploy', 'Services')` pose `lockedBy=$user`/`lockedAt=now` si libre, sinon rejette (`req.reject(409, ...)`) si `lockedBy != $user` et lock récent ; `after('deploy')` relâche. Garde la génération existante (`srv/lib/model-to-imposter.ts`, `config-writer.ts`) intacte.
- **Actions à AJOUTER** sur `Teams` : `action addMember(user:String, role:TeamRole)`, `action removeMember(member:UUID)`, `action setRole(member:UUID, role:TeamRole)` — gardées `@restrict to: 'Owner'`.
- **Imposter** : aucune clé de config générée (RBAC purement control-plane) ; le bloc `security`/`apiKey` de Services reste géré par `model-to-imposter.ts`. RBAC n'altère pas le data-plane `/m/**` (`srv/lib/imposter-proxy.ts`).

##### 4. Front Fiori Elements (`app/admin/webapp`)
- **List Report `Teams`** (nouvelle cible générée par `@sap/generator-fiori`, app annotation-driven) + **Object Page Teams** avec facet `Members` en `@UI.LineItem`.
- **Annotations** (`app/admin/annotations.cds`) : `@Common.ValueList` (= **custom — non — Building Block / ValueHelp natif**) sur `Members.role` pour le drop-down Owner/Editor/Viewer ; `@Common.Text`/`@Common.Label` sur `Members.user`. Badge draft natif FE (aucun composant). `@UI.HeaderInfo` sur Teams.
- **Draft collaboratif** : `@odata.draft.enabled` sur la **racine** `Projects` (re-architecture documentée en commentaire de `srv/admin-service.cds` lignes 8-14 : collapser l'arbre Services/Endpoints/Responses en navigation pure sous la racine draft) → édition concurrente sûre + affichage du *draft administrator* fourni par sap.fe, sans code.
- **Custom control** `LockBadge` (TS, `app/admin/webapp/ext/control/LockBadge.ts`, `extends sap.ui.core.Control` wrappant `sap.m.ObjectStatus`) monté en **HeaderFacet** de l'Object Page Service : affiche « verrouillé par X » à partir de `lockedBy`/`lockedAt`. Réutilise le pattern de `ext/control/CodeEditor.ts`/`ApiExplorer.ts`. Pas de React/freestyle.
- Réutilise tel quel `ext/ImportHandler.ts`, `ext/control/CodeEditor.ts`, `ext/control/ApiExplorer.ts`, l'ApiSection — non impactés.

##### 5. Parcours utilisateur
1. Un Owner crée une `Team` (List Report Teams → Create).
2. Il ajoute des `Members` (Object Page → table Members → Add), choisit le rôle via le ValueHelp `@Common.ValueList`.
3. Il rattache un `Project` à la team (champ `team` en ValueHelp sur l'Object Page Project).
4. Un Viewer se connecte (XSUAA) : il ne voit QUE les Projects de ses teams, en lecture seule.
5. Un Editor ouvre un Project, édite Services/Endpoints/Responses → un draft FE est créé ; un second Editor voit l'indicateur « édité par X ».
6. L'Editor lance `deploy()` ; un collègue qui tente un `deploy()` simultané sur le même Service reçoit 409 (lock), le `LockBadge` affiche le détenteur.
7. À la fin du deploy, le verrou est relâché.

##### 6. Critères d'acceptation testables
- Un user hors d'une team ne reçoit AUCUN Project de cette team (GET `/admin/Projects` filtré). 
- Un Viewer reçoit 403 sur CREATE/UPDATE/DELETE de Projects/Services.
- Un Editor peut créer/modifier mais pas appeler `addMember`/`setRole` (403, réservé Owner).
- `ValueList` sur `Members.role` propose exactement Owner/Editor/Viewer.
- Draft : deux sessions Editor sur la même racine → la seconde voit l'état « locked by draft administrator », pas d'écrasement silencieux.
- `deploy()` concurrent sur un Service verrouillé par un autre user → 409 ; `lockedBy`/`lockedAt` correctement posés puis effacés.
- `@assert.unique (team,user)` rejette un membre dupliqué.
- Régression : import « drop anything », generateConfig, applySpec, proxy `/m/**` inchangés.

##### 7. Découpage en lots
- **Lot S** (phase 3) : entités `Teams`/`Members`, projections + `@restrict`, ValueList rôle, List/Object Page Teams générées. RBAC fonctionnel sans draft.
- **Lot M** (phase 3) : verrou `lockedBy`/`lockedAt` + handlers `before/after deploy` + custom control `LockBadge`.
- **Lot L** (phase 3) : re-architecture racine draft (`@odata.draft.enabled` + navigation collapsée) + draft collaboratif FE + actions Owner (`addMember`/`setRole`/`removeMember`). Risque de régression FE le plus élevé → en dernier.
- Phase roadmap globale : **3** (gouvernance), socle des pistes P48 (environnements/approbations) et P65 (draft + DiffViewer).

##### 8. Risques / écueils + add-ons
- **Re-architecture draft** : la doctrine actuelle (`srv/admin-service.cds` l.8-14) interdit un root draft dont les compositions atteignent des enfants exposés top-level. Il faut DÉ-exposer Services/Endpoints/Responses en top-level et les rendre accessibles uniquement par navigation sous `Projects` → risque sur les actions bound enfants et le FCL ; à valider tôt. Possibilité de livrer S+M sans draft d'abord.
- **XSUAA** : `xs-security.json` est actuellement vide (`scopes:[]`). Add-on requis : définir `scopes`/`role-templates` Owner/Editor/Viewer et binding au service XSUAA BTP (`deploy/`). En dev, garder l'auth mockée CAP (`mocked-auth`) avec utilisateurs de test.
- **`$user` vs e-mail** : aligner la valeur stockée dans `Members.user` avec le claim XSUAA effectif (logon name vs e-mail) pour que `where: team.members.user = $user` matche.
- **Performance `@restrict where`** : la jointure `team.members.user` à chaque READ peut coûter ; indexer `Members(team,user)` et `Projects(team)`.
- **Lock fantôme** : prévoir un TTL/relâche si un `deploy()` crash (timeout sur `lockedAt`) pour ne pas geler un Service.
- **Add-ons BTP** : service XSUAA (instance + binding MTA dans `deploy/`), aucun add-on Imposter (RBAC = control-plane uniquement).

<a id="P47"></a>

#### `P47` — Catalogue de mocks publié dans SAP Build Work Zone (cartes sap.ui.integration)

> Publier un mock comme tuile/carte consommable dans Work Zone : l'intégrateur découvre et essaie les API mockées depuis le launchpad SAP.

**Scores** : impact 3 · différenciation 4 · faisabilité 2.3 · **composite 16.3** — **L · plusieurs semaines** — **P4 · vision**  
**Délègue à** : sap.ui.integration Cards (autorisé), CAP read-only projection + @Capabilities.SearchRestrictions, @UI.SelectionFields

##### 1. Pitch
Publier chaque mock `status=live` comme une carte SAP UI Integration consommable : l'intégrateur découvre, filtre et essaie les API mockées depuis un catalogue interne SAP-natif, et exporte le manifest de carte vers un launchpad SAP Build Work Zone.

##### 2. Modèle CDS (réutilise Projects/Services/Endpoints/Responses/ConfigVersions)
Aucune nouvelle entité de stockage : on dérive tout de `Services` existant.

```cds
// schema.cds — extension de Services (champs catalogue)
extend Services with {
  published    : Boolean default false;        // exposé au catalogue ?
  catalogTitle : String(120);                  // override du name pour la carte
  catalogTags  : String(255);                  // CSV: 's4,odata,salesorder'
  catalogTeam  : String(80);                   // équipe propriétaire (filtre)
  publishedAt  : Timestamp;
}

// AdminService.cds — projection read-only catalogue + virtuals
@readonly
entity Catalog as projection on db.Services {
  *,
  virtual cardManifest : LargeString,          // manifest.json Card sérialisé (calculé)
  virtual publicBasePath : String              // /m/<slug>...
} excluding { apiKey, csn, edmx, spec }         // ne jamais fuiter secrets/spec brute
where status = 'live' and published = true;

@UI.SelectionFields: [protocol, catalogTeam, status]
annotate Catalog with @(
  Capabilities.SearchRestrictions: { Searchable: true },
  Capabilities.InsertRestrictions.Insertable: false,
  Capabilities.UpdateRestrictions.Updatable: false
);

// Actions bound sur Services
action publishToCatalog() returns Services;     // set published=true, publishedAt=now, valide status=live
action unpublishFromCatalog() returns Services;
action exportCardManifest() returns LargeString;// renvoie le manifest.json autonome (Work Zone Content Channel)
```

##### 3. Backend CAP
- **Handlers** (`srv/admin-service.ts`) :
  - `publishToCatalog` : garde `status === 'live'` (sinon `req.reject(409,...)`), set `published/publishedAt`, retourne l'entité.
  - `unpublishFromCatalog` : remet `published=false`.
  - `READ Catalog` (after handler) : calcule les virtuals `cardManifest` + `publicBasePath` par ligne via `buildCardManifest()`.
  - `exportCardManifest` (bound) : renvoie le manifest sérialisé téléchargeable.
- **Capacité DÉLÉGUÉE** : tout est **CAP-natif** — projection read-only OData V4 (`$search`/`$filter`/`$orderby`/`$top`), `@Capabilities.SearchRestrictions`, `@UI.SelectionFields`. Le rendu de carte est délégué au composant officiel `sap.ui.integration.widgets.Card` (front). Aucune clé Imposter à émettre : P47 est une couche de **publication/découverte**, le data-plane reste celui déjà généré (basePath public via proxy `/m/**`).
- **Données de carte** : le manifest pointe sur le `publicBasePath` (`/m/<slug>`) déjà servi par `imposter-proxy.ts`; on liste les `Endpoints` clés (deep-read CQN `Services.endpoints`) pour les items de carte et l'URL de try-it.
- **Fichiers `srv/lib/*`** :
  - **NOUVEAU** `srv/lib/catalog-card.ts` : `buildCardManifest(service, endpoints): object` → produit un manifest `sap.card` valide (type `List` ou `Object`, header titre+protocole, data statique des endpoints, action `Navigation`/`Submit` vers le try-it `/m/...`). Pur, déterministe, testable unitairement.
  - Réutilise `imposter-proxy.ts` (résolution basePath public) et le pattern de sérialisation de `config-writer.ts` (écriture JSON canonique).

##### 4. Front Fiori Elements
- **Nouvelle app List Report** `Catalog` (annotation-driven : `@UI.LineItem` titre/protocole/team/tags + `@UI.SelectionFields` + `@Capabilities.SearchRestrictions`) servant de marketplace interne avec recherche/filtre par protocole/équipe.
- **Custom section (Object Page Catalog)** : `CatalogCard` — type **custom section** via fragment + **custom control** TS `imposter.lab.admin.ext.control.CatalogCard` (`extends sap.ui.core.Control`) **wrappant `sap.ui.integration.widgets.Card`** ; reçoit `cardManifest` (binding sur le virtual) et le passe à `Card.setManifest(JSON.parse(...))`. Aucun React/freestyle. Réutilise le squelette d'`ApiSection` (fragment + control wrappé) et le pattern de chargement de `ApiExplorer.ts`/`CodeEditor.ts`.
- **Custom action FE** sur l'Object Page Service existante : `@UI.DataFieldForAction` → `publishToCatalog` / `unpublishFromCatalog` (boutons, visibilité liée à `status === 'live'` via `@UI.Hidden` expression). Logique d'export (download du manifest) déclenchée par une action `exportCardManifest` câblée dans un handler d'extension réutilisant le pattern Blob/download d'`ImportHandler.ts`.
- **Section catalogue interne** : la même carte `CatalogCard` est aussi montée en read-only sur l'Object Page Catalog pour prévisualiser le rendu Work Zone avant export.

##### 5. Parcours
1. Un Service atteint `status=live` (déjà déployé via `deploy`).
2. Sur l'Object Page Service, l'utilisateur clique **Publish to catalog** (renseigne optionnellement `catalogTitle/catalogTags/catalogTeam`).
3. Le Service apparaît dans le **List Report Catalog** ; filtres protocole/équipe + recherche full-text.
4. Object Page Catalog → la **section CatalogCard** rend la carte `sap.ui.integration` live (titre, protocole, endpoints, bouton Try-it pointant `/m/<slug>`).
5. **Export card manifest** → télécharge `manifest.json` autonome à brancher dans SAP Build Work Zone (Content Channel).
6. Un dev découvre la tuile/carte depuis le launchpad et lance un essai sur le mock public.

##### 6. Critères d'acceptation testables
- `publishToCatalog` sur un Service `status≠live` → 409, pas de mutation.
- Après publish, `GET /admin/Catalog?$filter=protocol eq 'odata'&$search=salesorder` renvoie la ligne, et JAMAIS `apiKey/csn/spec/edmx` (vérifié dans la réponse).
- `Catalog.cardManifest` est un JSON parseable avec `sap.card.type` ∈ {List,Object}, un header non vide, et `publicBasePath` = `/m/<slug>`.
- `unpublishFromCatalog` retire la ligne du Catalog (`$count` décrémenté).
- `exportCardManifest` renvoie un manifest identique au virtual `cardManifest` (snapshot test sur `buildCardManifest`).
- Front : la section CatalogCard instancie `sap.ui.integration.widgets.Card` sans erreur console et affiche le titre + N items = nb d'endpoints clés.
- `$search`, `$filter` sur protocol/team, `$orderby` fonctionnent (SearchRestrictions/SelectionFields effectifs).

##### 7. Lots S/M/L + phase (proposition globale : L, phase 4)
- **S** : extension `Services` (champs catalogue) + projection `Catalog` read-only + `@UI.SelectionFields`/`SearchRestrictions` + actions publish/unpublish + handlers. List Report annotation-driven. (livrable autonome, démontrable en OData)
- **M** : `srv/lib/catalog-card.ts` (`buildCardManifest`) + virtual `cardManifest`/`publicBasePath` + custom control `CatalogCard.ts` (wrapper `sap.ui.integration`) + custom section. Tests unitaires manifest.
- **L** : `exportCardManifest` + download (pattern `ImportHandler`) + documentation d'intégration Work Zone (Content Channel) + filtres avancés (tags multi-valeur) + preview catalogue.

##### 8. Risques / écueils + add-ons Imposter requis
- **Add-ons Imposter** : aucun. P47 est une couche de publication CAP/UI5 ; le runtime reste le data-plane déjà généré, exposé via le proxy `/m/**` existant.
- **Fuite de données** : la projection doit `excluding { apiKey, csn, edmx, spec }` — testé explicitement ; ne jamais inclure de secret dans `cardManifest`.
- **Validité du manifest Card** : un manifest malformé casse le rendu — valider la forme dans `buildCardManifest` (champs obligatoires `sap.app`/`sap.card`) + snapshot test ; type `List` pour les endpoints, fallback `Object` si 0 endpoint.
- **basePath public** : la carte référence `/m/<slug>` ; vérifier que le proxy sert bien le slug publié (cohérence publish ↔ status live) — re-checker `status` au moment du READ Catalog.
- **Intégration Work Zone** : portée à l'export du manifest (Content Channel) ; le branchement launchpad côté tenant est hors data-plane et déterministe (fichier statique), sans dépendance externe.
- **Doctrine** : zéro freestyle/React — `Card` est enveloppé en custom control UI5 ; toute découpe reste annotation-driven (List Report + projection).

<a id="P53"></a>

#### `P53` — Tableau de bord de gouvernance d'organisation (santé, couverture, usage des mocks)

> Une page analytique montre la santé de tous les mocks de l'org : taux live, couverture de protocoles, mocks orphelins, top usage.

**Scores** : impact 3.3 · différenciation 3.7 · faisabilité 2.3 · **composite 16.3** — **XL · chantier majeur** — **P4 · vision**  
**Délègue à** : Imposter /system/metrics (Prometheus), CAP OData V4 $apply/$count, Fiori Elements ALP, sap.viz VizFrame

##### 1. Pitch
Une page analytique Fiori (ALP) qui donne au lead d'intégration une vue d'ensemble du parc de mocks : taux *live*, couverture de protocoles, endpoints non couverts, mocks en dette (non déployés depuis X jours) et top usage — branchée sur les métriques natives `/system/metrics` d'Imposter, avec drill-down vers le service. Le cockpit de scale que P55/P56/P62 ne couvrent qu'à l'échelle d'un seul service.

##### 2. Modèle de données CDS
Réutilise `Projects/Services/Endpoints/Responses/ConfigVersions` (`db/schema.cds`). À AJOUTER :
```cds
// db/schema.cds
/** Échantillon périodique d'usage par service, ingéré depuis /system/metrics. */
entity UsageStats : cuid, managed {
  service     : Association to Services @mandatory;
  ts          : Timestamp;          // instant de scrape
  hits        : Integer;            // compteur cumulé requests_total du service
  errors      : Integer;            // somme 4xx+5xx
  avgLatencyMs: Integer;            // moyenne fenêtre
}
```
Plus une PROJECTION analytique exposée dans `srv/admin-service.cds` (zéro nouvelle table — agrégation live + jointure UsageStats) :
```cds
// srv/admin-service.cds — dans service AdminService
@readonly
@Aggregation.ApplySupported.PropertyRestrictions: true
@Analytics.AnalyticalContext
entity MockStats as projection on db.Services {
  ID, name, protocol, status, project.name as projectName,
  virtual Integer  as endpointCount,        // count endpoints
  virtual Integer  as uncoveredEndpoints,   // endpoints sans Responses (couverture)
  virtual Integer  as hits24h,              // somme UsageStats sur fenêtre
  virtual Integer  as errorRate,            // % erreurs (Criticality)
  virtual Integer  as daysSinceDeploy,      // dette : max(ConfigVersions.modifiedAt)
  virtual Integer  as statusCriticality,    // réutilise le pattern existant
  virtual Integer  as coverageCriticality
};
```
Étendre aussi `Services` avec `team : Association to Teams` SI P46 livré (sinon dimension *projet*). Pas de modif de `Endpoints/Responses/ConfigVersions`.

##### 3. Backend CAP
- **Ingestion** (`srv/lib/metrics-scraper.ts`, NOUVEAU) : job déclenché dans `srv/server.ts` (`cds.on('served')`, à côté du bloc `DEPLOY_IN_MEMORY`, ligne 28) via `setInterval` → `fetch(IMPOSTER_URL + '/system/metrics')` → parse du texte Prometheus (familles + labels par service) → `INSERT UsageStats`. Délégué Imposter : `/system/metrics` (Prometheus), aucun compteur écrit main.
- **Calcul des virtuals** (`srv/admin-service.ts`) : handler `srv.after('READ', 'MockStats', ...)` agrégeant via CQN/`$apply` : `uncoveredEndpoints` = `SELECT` endpoints sans responses ; `hits24h`/`errorRate` = `SELECT sum(hits)` sur `UsageStats` fenêtre glissante ; `daysSinceDeploy` = `now - max(ConfigVersions.modifiedAt)` (`ConfigVersions` est déjà `managed`). Criticality dérivées en Node comme le `statusCriticality` existant (`app/annotations.cds:85`).
- **Slice-and-dice** : délégué à CAP OData V4 `$apply` (groupby/aggregate) + `$count` — zéro SQL custom, zéro VizFrame codé pour les agrégats.
- Pas de génération de config Imposter ici (lecture seule). `model-to-imposter.ts`/`config-writer.ts` inchangés.

##### 4. Front Fiori Elements
- **NOUVELLE app ALP** générée par `@sap/generator-fiori` (template *Analytical List Page*, TS), pointant sur `AdminService.MockStats`, en plus du List Report `app/admin`. Tout annotation-driven dans un nouveau `app/governance/annotations.cds` :
  - `@UI.SelectionFields: [protocol, status, projectName]`
  - `@UI.KPI` (taux live, total hits, mocks en dette) + `@UI.DataPoint` avec `Criticality`
  - `@UI.Chart #StatusMix` (donut status), `@UI.Chart #ByProtocol` (bar) — rendus par `sap.fe` (sap.viz)
  - `@UI.LineItem` avec `coverageCriticality`/`errorRate` colorés
  - **Drill-down** : `@UI.DataFieldWithIntentBasedNavigation` → SemanticObject *Service* vers l'Object Page existante de `app/admin`.
- **Extensions composant TS** (seulement si une viz dépasse le chart ALP natif) : `custom section` hébergeant un `custom control` **`VizFrame.ts`** (extends `sap.ui.core.Control` wrappant `sap.viz.ui5.controls.VizFrame`), sous `app/governance/webapp/ext/control/VizFrame.ts`, alimenté par une projection `$apply`. Aucun React/freestyle. `CodeEditor`/`ApiExplorer`/`ImportHandler`/`ApiSection` non requis ici (page lecture seule analytique).

##### 5. Parcours utilisateur
1. Le lead ouvre l'app *Governance* (tuile FLP / route dédiée).
2. L'ALP charge les KPI d'en-tête (taux live, couverture, dette) + charts status/protocole.
3. Il filtre par `protocol`/`status`/`projet` via les SelectionFields ; charts et table se resynchronisent (ALP natif).
4. Il trie la table sur `uncoveredEndpoints` ou `daysSinceDeploy` pour repérer dette et trous de couverture.
5. Il clique un service → drill-down (IntentBasedNavigation) vers l'Object Page Service existante pour corriger.
6. Le job de scrape réingère périodiquement `/system/metrics` ; un refresh actualise `hits24h`/top usage.

##### 6. Critères d'acceptation testables
- `GET /admin/MockStats?$apply=groupby((status),aggregate($count as n))` renvoie la répartition par statut.
- `uncoveredEndpoints > 0` ssi un service a ≥1 endpoint sans `Responses` (cas de test : créer endpoint nu).
- `daysSinceDeploy` cohérent avec `max(ConfigVersions.modifiedAt)` ; service sans ConfigVersion → marqué en dette.
- Après un `fetch /system/metrics` mocké, ≥1 ligne `UsageStats` insérée et `hits24h` reflète la somme fenêtre.
- Le filtre SelectionField sur `protocol` filtre simultanément table ET charts (ALP sync).
- Le drill-down navigue vers l'Object Page du bon service (clé `ID`).
- `errorRate`/`coverageCriticality` rendent la bonne couleur (1 rouge / 2 jaune / 3 vert), même convention que `statusCriticality`.

##### 7. Découpage en lots
- **S** — projection `MockStats` + virtuals couverture/dette via handler `after READ` (pas d'usage réel), ALP générée avec KPI/charts/SelectionFields/drill-down. *Phase 3 (anticipable).*
- **M** — `srv/lib/metrics-scraper.ts` + `UsageStats` + parsing Prometheus + `hits24h`/`errorRate`/top usage ; câblage `cds.on('served')`. *Phase 4.*
- **L** — `custom control VizFrame.ts` pour tendances temporelles avancées + rétention/downsampling `UsageStats` + dimension *équipe* (dépend P46). *Phase 4.*
- Taille globale **XL**, **roadmap phase 4** (s'appuie sur observabilité P55/P56/P57 et RBAC P46).

##### 8. Risques / écueils + add-ons requis
- **`$apply` sur SQLite (dev) vs HANA (prod)** : valider la couverture des agrégats `groupby`/`aggregate`/`$count` ; tester les deux profils.
- **Parsing Prometheus** : format texte (familles + labels) à parser proprement ; **multi-instance Imposter sur CF** → labelliser par instance et sommer, sinon double comptage.
- **Compteurs cumulatifs** : `requests_total` est monotone → dériver `hits24h` par delta entre échantillons `UsageStats`, pas valeur brute.
- **Coût virtuals au READ** : agrégation par ligne coûteuse → matérialiser/rafraîchir `UsageStats` périodiquement (cache), borner la fenêtre.
- **`RequestEvents` absent du repo** : ce moteur d'usage est net-neuf ; ne dépend QUE de `/system/metrics` (déléguer) — ne pas présupposer une table d'événements existante.
- **Add-ons** : Imposter `/system/metrics` activé sur le data-plane CF ; accès réseau control-plane→data-plane (déjà via `IMPOSTER_URL`, `srv/server.ts:17`). Aucun nouveau service BTP obligatoire (option : timer/scheduler BTP si on remplace `setInterval`).

<a id="P51"></a>

#### `P51` — Audit log immuable de la gouvernance (qui a déployé/forké/promu quoi, quand)

> Chaque action sensible (deploy, applySpec, fork, promote, rollback, publish) est tracée dans un journal immuable consultable et exportable.

**Scores** : impact 3 · différenciation 3 · faisabilité 4 · **composite 16** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : CAP after-handlers + outbox, managed/@readonly, @Capabilities.*Restrictions FE

##### 1. Pitch
Chaque action sensible du control-plane (`deploy`, `applySpec`, `fork`, et les actions de gouvernance futures `promote`/`rollback`/`publish`) est tracée dans un journal `AuditEvents` strictement immuable, consultable et filtrable en Fiori Elements, avec hash `before`/`after` prouvant l'intégrité du changement, et export CSV pour conformité. Signal de maturité entreprise qu'aucun outil de mock SAP ne fournit.

##### 2. Modèle de données CDS (`db/schema.cds`)
Entité NOUVELLE, immuable. Réutilise `cuid, managed` (createdAt/createdBy = horodatage + acteur gratuits).

```cds
entity AuditEvents : cuid, managed {        // createdBy = actor, createdAt = timestamp
  action     : String(40)  @mandatory;      // deploy | applySpec | fork | generateConfig | promote | rollback | publish
  targetType : String(20)  @mandatory;      // 'Service' | 'Project'
  targetId   : UUID        @mandatory;       // ID de l'entité visée
  targetName : String(120);                  // dénormalisé pour lisibilité liste (slug/name)
  beforeHash : String(64);                   // sha256 de l'état/config AVANT (null si création)
  afterHash  : String(64);                   // sha256 de l'état/config APRÈS
  revision   : Integer;                      // ConfigVersions.revision concernée si applicable
  outcome    : AuditOutcome default #success;// success | failure
  note       : String(400);                  // ex: "live (12 endpoints)" / message d'erreur
}
type AuditOutcome : String enum { success; failure; }
```
Aucune modification des entités existantes. La source des hash = `ConfigVersions.configYaml` (déjà immuable) pour deploy/generateConfig, et le sous-arbre sérialisé pour fork. `@assert`/contraintes CSN appliquées nativement à l'INSERT.

##### 3. Backend CAP (`srv/admin-service.cds` + `srv/admin-service.ts`)
Projection NOUVELLE, exposée read-only, insertion interdite côté API (le service écrit en interne via `cds.tx`, hors-bande des restrictions FE) :
```cds
@readonly
@Capabilities.InsertRestrictions: { Insertable: false }
@Capabilities.DeleteRestrictions: { Deletable: false }
@Capabilities.UpdateRestrictions: { Updatable: false }
entity AuditEvents as projection on db.AuditEvents;
```
Capacité DÉLÉGUÉE = **CAP after-handlers / outbox** (`cds.outboxed`), zéro logique réinventée. Dans `AdminService.init()` : un after-handler transverse qui s'enregistre sur les actions déjà présentes.
```ts
this.after(['deploy', 'applySpec', 'fork', 'generateConfig'], Services, (res, req) =>
  this.writeAudit(req, res));   // 'fork' bound sur Projects -> handler symétrique
```
- Nouveau fichier `srv/lib/audit.ts` : `hashConfig(yaml): string` (sha256 via `node:crypto`), `recordAudit(tx, {action, targetType, targetId, targetName, beforeHash, afterHash, revision, outcome, note})`. La fonction de hash est partagée (réutilisable par un futur « Mock Pack » d'intégrité, comme noté dans la proposition).
- `writeAudit(req, res)` lit dans `onDeploy`/`onGenerateConfig` la dernière `ConfigVersions` pour calculer `afterHash` (et l'avant-dernière pour `beforeHash`), puis `INSERT.into(AuditEvents)` via `this.tx(req)` (ou outbox pour découpler du commit applicatif). En cas de `req.reject`, écrire `outcome:#failure` + `note` = message d'erreur dans un `srv.on('error', ...)` borné aux actions auditées.
- Action d'export sur la projection : `action exportAudit(from: Timestamp, to: Timestamp, actor: String, action: String) returns LargeString;` -> handler sérialisant en CSV (réutilise le `SELECT` filtré + un `toCsv()` dans `audit.ts`). Pas de dépendance lib lourde.
- Immutabilité défensive : `this.before(['UPDATE','DELETE'], AuditEvents, req => req.reject(403, 'Audit log is immutable'))`.

Aucune clé de config Imposter générée : feature 100% control-plane CAP, le data-plane Imposter n'est pas touché.

##### 4. Front Fiori Elements
Le journal est read-only -> tout est **annotation-driven**, quasi zéro extension.
- NOUVELLE app/page : un **List Report + Object Page** standalone sur `AuditEvents` (cible de routing dans `app/admin/webapp/manifest.json`, comme Projects/Services). Généré via `@sap/generator-fiori` ou ajout manuel d'une `target` FE.
- Annotations dans `app/annotations.cds` (même style que les blocs existants `Projects`/`Services`) :
  - `@UI.LineItem` : `createdAt`, `createdBy` (acteur), `action`, `targetType`, `targetName`, `outcome`, `revision`.
  - `@UI.SelectionFields: [ createdBy, action, targetType, createdAt ]` (filtres acteur/action/période demandés).
  - `@UI.Criticality` sur `outcome`/`action` : champ virtuel `actionCriticality` (deploy/applySpec = 3 vert, rollback = 2 jaune, suppression/échec = 1 rouge) via `@UI.DataField` + `Criticality`, ou calculé en read-handler.
  - Object Page détail : `@UI.HeaderInfo` + `@UI.FieldGroup` exposant `beforeHash`/`afterHash`/`note`/`revision` en lecture seule. Réutilise **CodeEditor** (Monaco read-only) en custom section uniquement si l'on veut afficher le YAML de la `ConfigVersions` liée par `revision` (réutilisable, déjà wrappé dans `ext/control/CodeEditor.ts`).
- **Custom action** « Exporter (CSV) » sur le List Report : NOM = `AuditExportHandler` (`app/admin/webapp/ext/AuditExportHandler.ts`), calqué 1:1 sur le pattern `ext/ImportHandler.ts` (`this` = `ExtensionAPI`, appel de l'action OData liée, déclenchement du download du `LargeString` retourné). Wiring dans `manifest.json controlConfiguration.@UI.LineItem.actions` comme l'action `ImportHandler.onImportSpec` existante.

Pas de custom control nouveau, pas de React, pas de freestyle.

##### 5. Parcours utilisateur
1. L'intégrateur déploie un service (`deploy`) ou forke un projet depuis l'UI existante.
2. L'after-handler CAP écrit silencieusement une entrée `AuditEvents` (acteur = `req.user`, hashes calculés depuis la `ConfigVersions`).
3. Il ouvre la tuile/app « Audit log » (nouveau List Report).
4. Il filtre par acteur, action et période via les SelectionFields.
5. Il clique une ligne -> Object Page : voit `beforeHash`/`afterHash`, la révision, la note, et (option) le YAML de config via CodeEditor.
6. Il clique « Exporter (CSV) » -> télécharge le pack de conformité filtré.
7. Toute tentative d'édition/suppression est rejetée (403) : le journal reste probant.

##### 6. Critères d'acceptation testables
- Après un `deploy()` réussi, exactement 1 `AuditEvents` est créée avec `action='deploy'`, `createdBy` = utilisateur courant, `afterHash` = sha256 du `configYaml` de la dernière `ConfigVersions`.
- Un `fork()` crée une entrée `action='fork'`, `targetType='Project'`, `beforeHash=null`, `afterHash` non nul.
- `PATCH`/`DELETE`/`POST` direct sur `/admin/AuditEvents` renvoie 4xx (immutabilité + `@Capabilities` restrictions).
- Un `deploy()` échoué (service inexistant) produit une entrée `outcome='failure'` avec `note` = message, et ne marque pas le service `live`.
- `exportAudit(from,to,actor,action)` renvoie un CSV dont les lignes correspondent exactement au `SELECT` filtré (mêmes count et colonnes).
- Le List Report filtre correctement par acteur/action/période ; `outcome=failure` et `action=rollback` s'affichent avec la bonne couleur Criticality.
- `beforeHash`/`afterHash` sont reproductibles : re-hasher le même `configYaml` redonne la même valeur.

##### 7. Découpage en lots
- **Lot 1 (S)** — `db/schema.cds` `AuditEvents` + projection read-only + `srv/lib/audit.ts` (hash + recordAudit) + after-handlers sur `deploy`/`applySpec`/`fork`/`generateConfig` + immutabilité défensive. *Backend testable seul.*
- **Lot 2 (S)** — Annotations `app/annotations.cds` (LineItem/SelectionFields/Criticality/HeaderInfo) + cible de routing List Report/Object Page dans `manifest.json`. *Audit visible et filtrable.*
- **Lot 3 (M)** — Action `exportAudit` + CSV + custom action FE `AuditExportHandler.ts` (pattern ImportHandler) + capture `outcome=failure` via handler d'erreur + section CodeEditor optionnelle du YAML lié.
- **Taille globale : M. Phase 3** (roadmap gouvernance/collaboration). Socle réutilisable par P48 (promote/approve), P46 (RBAC) et le Mock Pack (fonction d'intégrité partagée).

##### 8. Risques / écueils + add-ons
- **Acteur fiable** : `req.user.id` n'est significatif qu'avec **XSUAA** (prod) ; en dev mock-auth il vaut `anonymous`/utilisateur mocké. Add-on BTP requis = **XSUAA** (déjà prévu via `xs-security.json`) pour une traçabilité probante.
- **Transactionnalité** : écrire l'audit dans la même `tx` que l'action garantit la cohérence mais lie l'audit au rollback applicatif ; pour un journal qui survit même aux échecs métier, basculer sur **`cds.outbox`** (persistant) — d'où le `outcome=failure` capté hors-bande.
- **Hash sans diff** : `before/after` prouvent le changement mais ne le montrent pas ; acceptable ici (le diff visuel est couvert par P65/P41 via Monaco diff sur `ConfigVersions`). Ne pas stocker le payload complet pour rester léger/immuable.
- **Volume** : sur fort trafic d'actions, indexer `AuditEvents(createdBy, action, createdAt)` ; rétention/archivage à prévoir (HANA en prod). Pas d'add-on Imposter requis — feature purement control-plane CAP.

<a id="P50"></a>

#### `P50` — Commentaires et annotations collaboratifs ancrés sur endpoints (draft FE)

> Discuter un endpoint mocké directement dans l'Object Page : fil de commentaires, mentions et statut résolu, comme une revue de code.

**Scores** : impact 2.7 · différenciation 2.7 · faisabilité 3.3 · **composite 14.1** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : CAP draft + managed aspect, Building Block Table FE, CAP SSE/polling, @UI.Criticality

##### 1. Pitch
Discuter un endpoint mocké directement dans son Object Page : fil de commentaires threadés, @mentions, statut « résolu », à la manière d'une revue de code. La conversation vit là où est l'artefact, et un compteur de non-résolus remonte dans la liste d'endpoints pour repérer les points chauds.

##### 2. Modèle de données CDS (db/schema.cds — AJOUTS)
Réutilise `Endpoints`/`Projects` existants ; aucune duplication des compositions actuelles.
```cds
using { cuid, managed } from '@sap/cds/common';

/** Fil de discussion ancré sur un endpoint mocké. */
entity Comments : cuid, managed {        // managed -> createdBy = author, createdAt = date
  endpoint      : Association to Endpoints @mandatory;
  text          : String(2000) @mandatory;
  resolved      : Boolean default false;
  parentComment : Association to Comments;            // null = racine, sinon réponse (thread)
  replies       : Composition of many Comments on replies.parentComment = $self;
  mentions      : Composition of many CommentMentions on mentions.comment = $self;
}

/** Une @mention extraite du texte (sert à fabriquer les notifications). */
entity CommentMentions : cuid {
  comment       : Association to Comments @mandatory;
  mentionedUser : String(255) @mandatory;             // userId XSUAA / email
}

/** Boîte de réception légère, lue en polling/SSE par le front. */
entity Notifications : cuid, managed {
  recipient     : String(255) @mandatory;
  comment       : Association to Comments;
  endpoint      : Association to Endpoints;
  kind          : String(20) default 'mention';       // mention | reply
  seen          : Boolean default false;
}
```
Extension de la projection `Endpoints` (annotations.cds) avec un virtuel agrégé :
```cds
extend projection AdminService.Endpoints with {
  virtual null as openComments     : Integer;   // count(Comments where not resolved) — rempli au READ
  virtual null as commentsCriticality : Integer; // 1 rouge si openComments>0, sinon 3
}
```

##### 3. Backend CAP (srv/admin-service.cds + srv/admin-service.ts + nouveau srv/lib/comments.ts)
Délégation : capacité **100 % CAP-natif** (draft, managed, compositions, $count, SSE) — **rien à générer côté Imposter** (les commentaires sont des métadonnées du control-plane, pas du comportement du data-plane). On ne touche donc PAS à `model-to-imposter.ts`/`config-writer.ts`.

- `srv/admin-service.cds` — exposer les nouvelles entités + actions bound :
```cds
entity Comments      as projection on db.Comments actions {
  action resolve()   returns Comments;
  action reopen()    returns Comments;
};
entity Notifications as projection on db.Notifications actions {
  action markSeen()  returns Notifications;
};
```
Garder le contrôle-plane **flat/directement éditable** comme documenté en tête de `admin-service.cds` ; activer le draft **localement** sur `Comments` uniquement (`@odata.draft.enabled`) pour la création inline (racine `Comments`, atteinte par navigation depuis `Endpoints`, conforme à la note « collapsing the tree into a single root accessed purely by navigation »).
- `srv/admin-service.ts` — handlers :
  - `after('READ', 'Endpoints')` → calcule `openComments` / `commentsCriticality` via `SELECT count(*) from Comments where endpoint_ID in (...) and resolved=false` (un seul `$apply`/group, déléguer le compte à la DB, pas de boucle N+1).
  - `after('CREATE', 'Comments')` (sur activation du draft) → appelle `extractMentions(text)` dans **`srv/lib/comments.ts`** (regex `@user`), insère les `CommentMentions` + `Notifications`, puis `emitNotification()`.
  - `on('resolve'/'reopen')` → flip `resolved`.
- **SSE** : ajouter dans `srv/server.ts` (à côté de `/healthz` et `/m`) une route `GET /notify/stream` (`text/event-stream`) qui pousse les `Notifications` non-vues du `req.user.id` (pattern « SSE/polling, pas de WS » de la doctrine). Fallback polling : le front re-`requestContexts()` sur `/Notifications?$filter=recipient eq … and seen eq false`.

##### 4. Front Fiori Elements
La liste d'endpoints n'est aujourd'hui qu'un **facet LineItem** de `Services` (aucune route `EndpointsObjectPage` dans `app/admin/webapp/manifest.json`). Travaux requis :

1. **Manifest (configuration, prioritaire sur le code)** : ajouter une cible+route `EndpointsObjectPage` (`sap.fe.templates.ObjectPage`, `entitySet: Endpoints`) sous `Services`, pattern `Projects({key})/services({key2})/endpoints({key3})`. C'est l'ancrage de la section commentaires.
2. **Annotations (annotations.cds)** : sur `Endpoints.@UI.LineItem`, ajouter `{ Value: openComments, Criticality: commentsCriticality, Label: 'Open comments' }` (le point chaud rouge, zéro code). Sur `Comments` : `@UI.HeaderInfo`, `@UI.LineItem` (author/createdAt/text/resolved + `@UI.DataFieldForAction Action: AdminService.resolve`).
3. **Custom section** sur l'Endpoints Object Page — type EXACT = **custom section** wrappant un **Building Block Table** (`sap.fe.macros.Table` sur la nav `comments`), enregistrée dans `manifest.json` à l'identique du bloc `ApiSection` existant :
   - composant TS = **`app/admin/webapp/ext/fragment/CommentThread.ts`** (+ `CommentThread.fragment.xml`), miroir structurel de `ext/fragment/ApiSection.ts`.
   - création inline via le draft du Building Block ; résolution via la `DataFieldForAction`.
4. **Custom control** pour l'indicateur global = **`app/admin/webapp/ext/control/NotificationBell.ts`** (extends `sap.ui.core.Control`, wrappe un `sap.m.Button`+`sap.m.Popover` listant les `Notifications`, alimenté par SSE/polling), monté via une **extension de Component** (`Component.ts` init), sans page dédiée.
5. **Réutilisation** : le rendu du texte long s'appuie sur `@UI.MultiLineText` (comme `Responses.body`) ; pas besoin de Monaco ici. `ImportHandler.ts`/`ApiSection.ts` servent de gabarit de style/TS.

##### 5. Parcours utilisateur
1. L'intégrateur ouvre un Service, clique une ligne d'`Endpoints` → nouvelle **Endpoints Object Page**.
2. Section « Commentaires » : il saisit un commentaire inline (draft), `@mentionne` un collègue, sauvegarde.
3. Le collègue voit la **cloche** (`NotificationBell`) s'incrémenter via SSE, ouvre la notification → deep-link vers l'endpoint.
4. Il répond (thread `parentComment`), discute le comportement du mock.
5. Une fois le point traité, clic **Resolve** → `resolved=true`.
6. Dans la liste d'endpoints du Service, la colonne `openComments` repasse au vert (criticality) : les points chauds restants sautent aux yeux.

##### 6. Critères d'acceptation testables
- A1 : créer un `Comment` sur un endpoint → persisté avec `createdBy`/`createdAt` (managed) corrects.
- A2 : `@bob` dans le texte → 1 `CommentMentions` + 1 `Notifications(recipient='bob')` créés.
- A3 : `resolve()` met `resolved=true` ; `reopen()` le remet à `false`.
- A4 : `Endpoints.openComments` = nombre exact de commentaires non résolus ; `commentsCriticality=1` quand `>0`, `3` sinon (vérifié en READ via OData).
- A5 : un thread (`parentComment` renseigné) s'affiche imbriqué et ne compte qu'une fois dans `openComments`.
- A6 : `GET /notify/stream` émet un event SSE à la création d'une notification ; fallback `$filter seen eq false` renvoie le même set.
- A7 : la colonne d'endpoints affiche le compteur coloré sans code de rendu (pur annotation).

##### 7. Découpage en lots
- **Lot 1 (S) — phase 3, fondation** : entités `Comments`/`CommentMentions` + projections + draft local + route/section `EndpointsObjectPage` + Building Block Table + virtuel `openComments`/criticality. Livre la valeur cœur.
- **Lot 2 (M) — phase 3** : `Notifications`, extraction `@mentions` (`srv/lib/comments.ts`), `resolve`/`reopen`, `markSeen`, polling front.
- **Lot 3 (M) — phase 3** : `NotificationBell` custom control + SSE `/notify/stream` (temps réel, dégradation propre en polling).
- Taille globale = **M**, **phase 3** (gouvernance/collaboration), cohérente avec la fiche.

##### 8. Risques / écueils + add-ons
- **Draft vs contrôle-plane flat** : `admin-service.cds` interdit un root draft dont les compositions atteignent des enfants exposés à plat. Mitigation : activer le draft **uniquement sur `Comments`** (root draft atteint par navigation), ne pas draft-iser `Endpoints`. À vérifier en compilation `cds`.
- **Nouvelle route Endpoints** : aucune `EndpointsObjectPage` n'existe aujourd'hui — l'ajout est un prérequis non-trivial du Lot 1, à tester côté routing FE (pattern à 3 clés).
- **Coût du virtuel `openComments`** : éviter le N+1 au READ Endpoints (un seul group-by DB) ; sinon matérialiser un compteur rafraîchi.
- **SSE sur Cloud Foundry** : connexions longues derrière le routeur BTP — borner le keep-alive et garantir le fallback polling.
- **Add-ons** : **XSUAA** requis pour des `@mention`/`recipient` fiables (identité réelle de l'utilisateur ; en dev, auth mockée). Aucun add-on Imposter requis (feature purement control-plane). Pré-requis transverse logique avec **P46** (RBAC d'équipe) pour scoper qui peut voir/résoudre.

### 3.7 Innovation front Fiori Elements (dans la doctrine) (6)

*Pousser Fiori Elements au niveau best-in-class SANS jamais sortir de la doctrine : Building Blocks, Flexible Column Layout, Insights, Situation Handling, bibliothèque de custom controls.*

<a id="P63"></a>

#### `P63` — Side-effects + Situation Handling : l'UI réagit en temps réel au deploy et aux erreurs

> Après un Deploy, l'écran se rafraîchit tout seul, le badge passe au vert, et si un mock tombe en erreur une « Situation » SAP s'allume avec le bouton correctif.

**Scores** : impact 4 · différenciation 4 · faisabilité 4 · **composite 20** — **M · 1–2 semaines** — **P1 · make it real**  
**Délègue à** : CAP @Common.SideEffects + Situation Handling natifs, Imposter /system/status délégué, statusCriticality virtuel déjà présent

##### 1. Pitch
Après un `Deploy` (ou `generateConfig`/`applySpec`), l'Object Page Fiori se rafraîchit toute seule — statut, badge de criticité, liste des endpoints et dernière `ConfigVersion` — sans aucun `refresh()` codé ; et si un mock tombe en erreur (Imposter KO, upstream 502, validation OpenAPI échouée), une « Situation » SAP s'allume sur le Service avec des actions correctives guidées. Configuration/annotation pure, on remplace l'impératif par du déclaratif.

##### 2. Modèle de données CDS (à étendre)
Réutilise intégralement `Services`/`Endpoints`/`ConfigVersions`. Ajouts minimaux :

```cds
// db/schema.cds — étendre Services
entity Services : cuid, managed {
  // ...existant...
  lastError     : String(1000);          // message brut renvoyé par /system/status
  lastDeployAt  : Timestamp;             // pour SideEffects + tri ConfigVersions
  situations    : Composition of many Situations on situations.service = $self;
}

// Nouvelle entité légère portant l'état "Situation" (pas de @sap/cds-mtxs requis)
entity Situations : cuid, managed {
  service     : Association to Services @mandatory;
  kind        : SituationKind;           // deployFailed | upstream502 | specInvalid
  severity    : Integer default 1;       // 1 high / 2 medium
  title       : String(120);
  detail      : String(1000);
  acknowledged: Boolean default false;
}
type SituationKind : String enum { deployFailed; upstream502; specInvalid; }
```
Note : `statusCriticality` (virtuel) existe déjà dans `app/annotations.cds` (l.85-93) — réutilisé tel quel comme `TargetProperty` des SideEffects. Pas besoin de toucher au type `Status` (`draft|live|error` couvre déjà le cas).

##### 3. Backend CAP
Fichiers concernés : `srv/admin-service.ts` (handlers `onDeploy`/`onApplySpec`/`onGenerateConfig`, l.96-164), nouveau `srv/lib/imposter-status.ts`, `srv/admin-service.cds`.

- **Détection d'erreur DÉLÉGUÉE à Imposter** : nouveau `srv/lib/imposter-status.ts` qui GET `${IMPOSTER_URL}/system/status` (capacité Imposter native) après écriture de la config dans `onDeploy`. Le proxy `srv/lib/imposter-proxy.ts` fournit déjà l'accès HTTP au data-plane ; on factorise l'URL.
- **`onDeploy` (l.126-140)** devient : `writeServiceConfig(...)` -> sonde `/system/status` -> si OK `UPDATE Services with { status:'live', lastError:null, lastDeployAt:now }` ; si KO `status:'error', lastError:<msg>`. Aujourd'hui le handler force inconditionnellement `status:'live'` — c'est le bug fonctionnel que P63 corrige.
- **Handler `after('deploy'|'applySpec'|'generateConfig', Services)`** : si `status==='error'`, `INSERT` une `Situations` (kind dérivé : `deployFailed` / `specInvalid` selon l'origine) ; sinon marque les situations ouvertes du service `acknowledged=true`. Validation OpenAPI déléguée à Imposter (`request: fail|log`) pour le cas `specInvalid`.
- **Action corrective** : ajouter `action acknowledgeSituation()` bound sur `Situations` et réutiliser `deploy()`/`applySpec()` existantes comme actions guidées. Aucune clé de config Imposter nouvelle générée (on consomme `/system/status`, pas de YAML supplémentaire).
- **`admin-service.cds`** : exposer `entity Situations as projection on db.Situations` (`@readonly` sauf l'action `acknowledgeSituation`).

##### 4. Front Fiori Elements
**Cœur = annotation pure (priorité doctrine niveau 3), pas d'extension nouvelle.**

- **SideEffects** dans `app/annotations.cds` :
```cds
annotate AdminService.Services with @(
  Common.SideEffects #onDeploy : {
    SourceEvents   : ['AdminService.deploy'],          // ou TriggerAction
    TargetProperties: ['status','statusCriticality','lastError','lastDeployAt'],
    TargetEntities  : [endpoints, versions, situations]
  },
  Common.SideEffects #onApply  : { SourceEvents:['AdminService.applySpec'],
    TargetProperties:['status','statusCriticality'], TargetEntities:[endpoints, versions] },
  Common.SideEffects #onGen    : { SourceEvents:['AdminService.generateConfig'],
    TargetEntities:[versions] }
);
```
- **Suppression de l'impératif** : retirer le `.then(() => context.refresh())` de `app/admin/webapp/ext/fragment/ApiSection.ts` (l.73) — le `applySpec` SideEffect le remplace. C'est l'unique ligne de code custom enlevée.
- **Affichage Situation** : `@UI.LineItem` + `@UI.Criticality` (severity) sur une nouvelle ReferenceFacet « Situations » de l'Object Page Service (annotation-driven, comme « Endpoints »), et restitution en barre via `@Common` Situation/Messages. Le badge statut réutilise `statusCriticality` déjà branché (l.56 `Criticality: statusCriticality`).
- **Aucun custom control / custom section / Building Block requis.** `CodeEditor`/`ApiExplorer`/`ApiSection`/`ImportHandler` restent inchangés ; seul `ApiSection.ts` perd une ligne. Conforme à l'ordre anti-maintenance (annoter > coder).

##### 5. Parcours utilisateur
1. Le dev ouvre l'Object Page d'un Service et clique `Deploy` (header action existante, `app/annotations.cds` l.162-163).
2. CAP écrit la config et sonde `/system/status` d'Imposter.
3a. **Succès** : le badge passe au vert (`statusCriticality=3`), la liste Endpoints et la dernière `ConfigVersion` se re-fetchent automatiquement (SideEffects), aucun rechargement manuel.
3b. **Échec** : le badge passe au rouge, une `Situation` apparaît dans la facette « Situations » + barre Fiori, avec `lastError` et les actions guidées « Re-deploy », « Voir le log », « Acquitter ».
4. Le dev corrige (édite la spec dans `ApiSection`, clique `Apply` -> SideEffect re-dérive les endpoints) puis `Re-deploy`.
5. La Situation se résout (`acknowledged=true`), le badge repasse au vert sans refresh codé.

##### 6. Critères d'acceptation testables
- AC1 : après `deploy` réussi, `status` et `statusCriticality` se mettent à jour dans l'UI **sans** appel `refresh()` (vérifier la requête `$batch` SideEffects côté réseau).
- AC2 : la dernière `ConfigVersions` (revision la + élevée) apparaît immédiatement post-`deploy`/`generateConfig`.
- AC3 : si `/system/status` renvoie non-OK, `Services.status==='error'`, `lastError` peuplé, et exactement une `Situations(kind=deployFailed)` créée.
- AC4 : badge rouge (`Criticality=1`) affiché et barre Situation visible sur l'Object Page en cas d'erreur.
- AC5 : `acknowledgeSituation` (ou un `deploy` réussi) repasse `status='live'` et `acknowledged=true` ; la Situation disparaît de la liste active.
- AC6 : `applySpec` re-dérive les endpoints visibles sans `context.refresh()` (ligne supprimée d'`ApiSection.ts`).
- AC7 : test unitaire sur `onDeploy` avec `/system/status` mocké KO -> assert `status==='error'` (today : régression, le handler forçait `live`).

##### 7. Découpage en lots
- **Lot S — SideEffects (phase 1, quick win)** : annotations `@Common.SideEffects` dans `app/annotations.cds` + suppression du `refresh()` dans `ApiSection.ts`. Livrable autonome, zéro nouvelle entité.
- **Lot M — Détection d'erreur réelle (phase 1)** : `srv/lib/imposter-status.ts` + refonte `onDeploy` pour positionner `status='error'`/`lastError` selon `/system/status`. Corrige le bug du statut toujours `live`.
- **Lot M — Situation Handling (phase 1)** : entité `Situations`, handler `after`, projection + facette LineItem/Criticality + action `acknowledgeSituation`/actions guidées.
Globalement **taille M, roadmap phase 1** (conforme au composite 20).

##### 8. Risques / écueils + add-ons
- **Sémantique SideEffects FE** : `SourceEvents` (bound actions) doit cibler le bon nom d'action qualifié `AdminService.deploy` ; tester que FE déclenche bien le re-fetch des `TargetEntities` de composition.
- **Disponibilité `/system/status`** : si `IMPOSTER_URL` non configuré (cas géré dans `server.ts` l.55), considérer le deploy comme « non vérifiable » plutôt que `error` (éviter faux positifs). Borner le timeout de la sonde pour ne pas bloquer l'action.
- **Pas de Situation Handling « lourd »** : on N'introduit PAS `@sap/cds-mtxs` ni le module SAP Situation Handling complet (surcoût hébergement) ; on émule via l'entité `Situations` + criticality + barre de messages Fiori — reste dans la doctrine « coût maintenance minimal » et 100% annotation-driven.
- **Add-ons requis** : aucun service BTP nouveau ; aucun add-on Imposter nouveau (réutilise `/system/status` natif déjà dans les capacités). Dépendance : `IMPOSTER_URL` accessible depuis le control-plane CAP (déjà le cas via le proxy `/m/**`).

<a id="P61"></a>

#### `P61` — Flexible Column Layout : cockpit projet → service → endpoint sans perte de contexte

> Un seul écran à 3 colonnes où l'intégrateur navigue Projet → Service → Endpoint en gardant tout sous les yeux — comme un IDE, pas une succession de pages.

**Scores** : impact 4 · différenciation 3.7 · faisabilité 4.3 · **composite 19.7** — **M · 1–2 semaines** — **Transverse**  
**Délègue à** : sap.fe FCL natif (sap.f.FlexibleColumnLayout piloté par sap.fe.templates), routing FE annotation-driven, compositions CAP OData V4

##### 1. Pitch
Basculer la coquille Fiori Elements de l'app `imposter.lab.admin` en **Flexible Column Layout (FCL) 3 colonnes** pour que l'intégrateur navigue Service → Endpoint → Response en gardant la liste fraternelle et l'endpoint parent sous les yeux, comme un IDE plutôt qu'une pile de pages. Zéro entité nouvelle, 100 % coquille FE.

##### 2. Modèle de données CDS
Aucune entité ni action nouvelle requise — les compositions et annotations existantes suffisent (`db/schema.cds` : `Projects → Services → Endpoints → Responses`). Deux **extensions d'annotations légères** dans `app/annotations.cds` pour que la 3e colonne (Endpoint) et son sous-détail (Response) aient une Object Page exploitable :

```cds
// Endpoints : déjà annoté (LineItem + Facets General/Responses) — OK pour midColumn detail.
// Responses : AJOUTER un HeaderInfo + Facet pour servir d'endColumn (aujourd'hui FieldGroup#General seul)
annotate AdminService.Responses with @(UI: {
  HeaderInfo: { $Type:'UI.HeaderInfoType', TypeName:'Response', TypeNamePlural:'Responses',
                Title:{Value: statusCode}, Description:{Value: contentType} },
  Facets: [ { $Type:'UI.ReferenceFacet', ID:'General', Label:'General',
              Target:'@UI.FieldGroup#General' } ]   // FieldGroup#General existe déjà (incl. body)
});
```
Le `body` LargeString reste l'objet du futur Rule Builder (hors P61 : seulement édité ici via le champ `@UI.MultiLineText` déjà annoté).

##### 3. Backend CAP
**Rien à coder côté backend.** P61 est purement de la configuration de coquille FE. Le service `srv/admin-service.cds` (OData V4 CAP natif) expose déjà les compositions navigables `$expand` ; FCL consomme les mêmes binding contexts. Capacité **DÉLÉGUÉE = routing FCL natif de `sap.fe.templates`** (pas de handler, pas de config Imposter générée). Aucun fichier `srv/lib/*` touché.

##### 4. Front Fiori Elements
Type EXACT : **édition de `manifest.json` (routing/targets imbriqués)** — pas de nouveau composant TS, on réutilise les extensions existantes telles quelles.

Dans `app/admin/webapp/manifest.json`, sous `sap.ui5.routing` :
- `config` : ajouter `"routerClass": "sap.f.routing.Router"`, `"flexibleColumnLayout": { "defaultTwoColumnLayoutType": "TwoColumnsMidExpanded", "defaultThreeColumnLayoutType": "ThreeColumnsMidExpanded" }`.
- Targets : conserver `List` (beginColumn), `ServicesObjectPage`, et **ajouter** `EndpointsObjectPage` (entitySet `Endpoints`) et `ResponsesObjectPage` (entitySet `Responses`), chacun avec `"controlAggregation"` = `beginColumn` / `midColumn` / `endColumn`.
- Routes imbriquées : étendre les patterns existants vers `…/services({key2})/endpoints({key3})` puis `…/responses({key4})`, et brancher la navigation `endpoints.detail.route` (sur `ServicesObjectPage`) et `responses.detail.route` (sur `EndpointsObjectPage`).

Réutilisation directe (inchangés) :
- **`ext/fragment/ApiSection`** (custom section Splitter Monaco/Swagger) reste la section "API — source & Swagger" sur `ServicesObjectPage` en **midColumn** ; son SegmentedButton `onModeChange` + bouton `applySpec` continuent de fonctionner.
- **`ext/control/CodeEditor.ts`** et **`ext/control/ApiExplorer.ts`** : le **mode plein écran (fullScreen/expand de la colonne FCL)** remplace avantageusement leur maximisation manuelle pour Monaco.
- **`ext/ImportHandler.ts`** : action "Import spec" reste sur le List Report (beginColumn) — non impactée.

##### 5. Parcours utilisateur
1. L'intégrateur ouvre un Projet (List Report) → la liste des Services s'affiche en **colonne 1**.
2. Il clique un Service → l'Object Page Service (facets General / Endpoints / section API Splitter) s'ouvre en **colonne 2**, sans masquer la colonne 1.
3. Il clique un Endpoint dans la table Endpoints → l'Object Page Endpoint (General + table Responses) s'ouvre en **colonne 3**.
4. Il clique une Response → la colonne 3 affiche le détail Response (statusCode/contentType/delay/fail/body) ; layout passe en `ThreeColumnsEndExpanded` au besoin.
5. Les actions **Generate config / Deploy** (DataFieldForAction de l'`UI.Identification` Service) restent visibles en colonne 2 pendant l'édition d'une réponse.
6. Il clique **expand** sur la colonne Service pour éditer la spec dans Monaco plein écran, puis **exit full screen** pour revenir au cockpit 3 colonnes.

##### 6. Critères d'acceptation testables
- Sélectionner un Service depuis la liste ouvre la colonne 2 **sans** quitter la colonne 1 (la liste reste rendue dans le DOM).
- Sélectionner un Endpoint ouvre une 3e colonne ; l'URL reflète `Projects(..)/services(..)/endpoints(..)`.
- Sélectionner une Response affiche son détail (incl. `body`) en gardant l'endpoint parent visible.
- Les boutons Generate/Deploy restent cliquables et fonctionnels en colonne 2 quand la colonne 3 est ouverte.
- Le bouton expand met Monaco/ApiExplorer en pleine largeur, exit full screen restaure le 3-colonnes ; aucun rechargement de page.
- Deep-link direct sur une URL `…/endpoints(..)` restaure les 3 colonnes au chargement.
- Aucune régression : `ApiSection`, `onApplySpec`, `onModeChange`, "Import spec" se comportent comme avant.

##### 7. Découpage en lots
- **Lot 1 (S) — phase transverse** : passer `routerClass: sap.f.routing.Router` + `flexibleColumnLayout` dans le manifest ; valider le 2-colonnes (List → Service) existant en FCL.
- **Lot 2 (M) — phase transverse** : targets/routes imbriquées `Endpoints` (midColumn) ; `HeaderInfo`+`Facet` Responses ; navigation 3e colonne (Endpoint → Responses table).
- **Lot 3 (S) — phase transverse** : target `Responses` (endColumn) + détail ; réglage des `defaultThreeColumnLayoutType` et du bouton expand/Monaco.

(Composite 19.7 ; taille globale M ; entièrement transverse, idéalement avant les lots Rule Builder / chaos pour offrir le cockpit dès tôt.)

##### 8. Risques / écueils + add-ons
- **Routing** : `sap.fe` exige `routerClass: "sap.f.routing.Router"` ET `controlAggregation` cohérent sur chaque target ; une incohérence casse silencieusement la navigation (tester deep-links). Préférer `fiori add fcl` (CLI-first) à l'édition manuelle pour limiter l'erreur.
- **Object Page Endpoint absente aujourd'hui** : aucun routing target `Endpoints`/`Responses` n'existe encore (manifest actuel s'arrête à `ServicesObjectPage`) → c'est le vrai travail du lot 2/3, pas un simple flag.
- **Section API en colonne étroite** : le Splitter Monaco/Swagger d'`ApiSection` est large ; s'appuyer sur le mode expand FCL (et conserver `onModeChange` 100 %/0 % pour les colonnes serrées).
- **iframe ApiExplorer (Swagger)** : vérifier que le re-layout FCL ne casse pas le `sap.ui.core.HTML`/iframe isolée (déclencher un resize au changement de colonne).
- **Add-ons** : aucun add-on Imposter, aucun service BTP supplémentaire — `sap.f` est déjà dans UI5 ; pas de dépendance, pas de coût d'hébergement additionnel (conforme doctrine coût minimal).

<a id="P65"></a>

#### `P65` — DiffViewer custom control + draft collaboratif — comparer/restaurer des ConfigVersions visuellement

> Vois en diff côte-à-côte deux snapshots de config Imposter, restaure n'importe quelle révision, et travaille à plusieurs en draft sans t'écraser.

**Scores** : impact 4 · différenciation 4 · faisabilité 3.3 · **composite 19.3** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Monaco diff (cœur déjà wrappé), CAP draft natif + FE collaborative draft, ConfigVersions immuables existants, config-writer/deploy existants

##### 1. Pitch
Comparer en diff côte-à-côte deux snapshots `ConfigVersions.configYaml` (révision N vs N-1, ou révision vs config courante), restaurer n'importe quelle révision sans mutation rétro-active (re-génération + redéploiement), et éditer l'agrégat à plusieurs en draft collaboratif CAP/FE avec verrou optimiste.

##### 2. Modèle de données CDS (`db/schema.cds`)
`ConfigVersions` reste **immuable** (déjà le cas, `@readonly` dans la projection) ; on l'enrichit légèrement et on ajoute une action `restoreVersion` bound sur `Services`.

```cds
// ÉTENDRE ConfigVersions (db/schema.cds) — traçabilité du deploy (qui/quand/quoi)
entity ConfigVersions : cuid, managed {  // managed fournit déjà createdBy/createdAt
  // ... champs existants (service, revision, configYaml, note) ...
  restoredFrom : Association to ConfigVersions;   // si révision créée par restore
  kind         : String(20) default 'generated';  // generated | restored | applied
}

// admin-service.cds — action bound sur Services, à côté de generateConfig/deploy/applySpec
entity Services as projection on db.Services actions {
  action generateConfig() returns Services;
  action deploy()         returns Services;
  action applySpec(spec : LargeString) returns Services;
  /** Re-génère le config-dir depuis le snapshot `revision` et redéploie. */
  action restoreVersion(revision : Integer) returns Services;   // AJOUT
};
```
Pas de nouvelle entité racine : on **réutilise `ConfigVersions`** comme source de vérité immuable. Le draft (point 4) ne requiert aucun champ supplémentaire si on s'appuie sur `@odata.draft.enabled`.

##### 3. Backend CAP
**Action `restoreVersion(revision)`** — handler dans `srv/admin-service.ts` (à côté de `onDeploy`/`onGenerateConfig`) :
1. `SELECT.one.from(ConfigVersions).where({ service_ID, revision })` → récupère `configYaml`.
2. **Ne mute pas** le snapshot : crée une **nouvelle** `ConfigVersions` (revision = max+1, `kind:'restored'`, `restoredFrom_ID = <id du snapshot>`, note `restored from rev N by <user>`).
3. Écrit le config-dir via `writeServiceConfig(CONFIG_ROOT, { slug, config, files })` (`srv/lib/config-writer.ts`). Le YAML restauré étant déjà le format Imposter, on **désérialise le snapshot vers `ImposterConfig`** (fonction `fromImposterYaml` à ajouter dans `srv/lib/imposter-yaml.ts`, miroir de `toImposterYaml`) pour réutiliser `writeServiceConfig`/files ; à défaut, fallback `atomicWrite` direct du YAML.
4. `UPDATE.entity(Services).with({ status:'live' })` — exactement comme `onDeploy`.

**Capacité DÉLÉGUÉE** : auto-reload moteur via le watcher config-dir (Imposter `up --auto-restart`) — aucune logique de hot-reload maison. **CAP NATIF délégué** : draft (`@odata.draft.enabled`), locking optimiste / ETag, `createdBy`/`createdAt` (mixin `managed`).
**Fichiers** : `srv/admin-service.ts` (handler), `srv/lib/imposter-yaml.ts` (`fromImposterYaml`), réutilise `srv/lib/config-writer.ts` (`writeServiceConfig`) et `srv/lib/model-to-imposter.ts` (`buildConfigFromModel`, fallback re-génération). Annoter chaque deploy/restore dans `ConfigVersions.note`.

##### 4. Front Fiori Elements
**(a) Custom control `DiffViewer`** (TS) — `app/admin/webapp/ext/control/DiffViewer.ts`, `extends Control`. Réutilise le **loader Monaco déjà présent dans `CodeEditor.ts`** mais appelle `monaco.editor.createDiffEditor` (et `createModel` ×2) au lieu de `create`. Propriétés `original:string`, `modified:string`, `language:'yaml'`, `height`. Même dégradation gracieuse (`<textarea>` ×2 ou un seul read-only) si Monaco indisponible. Étendre l'interface `IMonaco` avec `createDiffEditor`/`createModel`.
**(b) Custom section `VersionDiffSection`** — `app/admin/webapp/ext/fragment/VersionDiffSection`, montée sur `ServicesObjectPage` via `manifest.json` (même pattern que `ApiSection` : `controlConfiguration > content.body.sections`, `placement:"After", anchor:"ApiSection"`). Contenu : deux `sap.m.Select` (liste des révisions liées via `bindList('versions')`/`ConfigVersions`) → alimentent `DiffViewer.original/modified` ; bouton **« Restaurer cette révision »** → `bindContext('AdminService.restoreVersion(...)')` + toast, puis refresh.
**(c) Custom action** `RestoreVersion` (déclarative) possible aussi sur la table `ConfigVersions` si exposée.
**(d) Draft collaboratif** : activer `@odata.draft.enabled` sur la **racine collapsée par navigation** (cf. note de `admin-service.cds` lignes 8-14) — badge draft natif FE + indicateur « édité par X ». Zéro contrôle custom pour le draft (100% coquille FE).
Réutilise : `CodeEditor` (loader Monaco), pattern `ApiSection`/`ImportHandler`. **Zéro React/freestyle.**

##### 5. Parcours utilisateur
1. L'utilisateur ouvre l'Object Page d'un Service, onglet **« Versions & diff »**.
2. Il choisit deux révisions dans les deux Select (par défaut : N et N-1).
3. Le `DiffViewer` Monaco affiche le diff YAML côte-à-côte (ajouts/suppressions surlignés).
4. Il identifie une régression et clique **« Restaurer cette révision »** sur le snapshot N-1.
5. Le backend crée une nouvelle révision `restored`, réécrit le config-dir, redéploie ; le moteur recharge (auto-restart).
6. Toast « Restauré depuis rev N-1 → rev M (live) » ; la liste des versions se rafraîchit, `note` tracée.
7. En parallèle, deux coéquipiers éditent en draft : badge « édité par X », sauvegarde sans écrasement (ETag/optimistic lock).

##### 6. Critères d'acceptation testables
- A1 : `restoreVersion(rev)` **n'altère jamais** le `configYaml` du snapshot source (assertion en test : ligne inchangée après restore).
- A2 : `restoreVersion` crée une révision `max(revision)+1`, `kind:'restored'`, `restoredFrom` renseigné.
- A3 : après restore, le fichier `<rootDir>/<slug>/<slug>-config.yaml` contient le YAML restauré et `status='live'`.
- A4 : `DiffViewer` rend un diff Monaco quand le CDN est joignable, et dégrade en textarea(s) read-only sinon (test JSDOM comme pour `CodeEditor`).
- A5 : deux modifications concurrentes du même draft → la seconde sauvegarde sans écraser silencieusement (conflit ETag détecté).
- A6 : la section liste exactement les `ConfigVersions` du service courant, triées par `revision desc`.

##### 7. Découpage en lots
- **Lot 1 (M, phase 3)** : action `restoreVersion` + `fromImposterYaml` + tests (`test/`). Réutilise `config-writer`/`model-to-imposter`.
- **Lot 2 (M, phase 3)** : `DiffViewer.ts` + section `VersionDiffSection` + câblage `manifest.json` (réutilise loader Monaco de `CodeEditor`).
- **Lot 3 (L, phase 3)** : draft collaboratif — ré-architecturer la projection en racine draft accessible par navigation (gros impact, cf. note `admin-service.cds`) + badges FE.
Taille globale proposition : **L**, **phase 3** (Lots 1-2 livrables seuls comme premier incrément M).

##### 8. Risques / écueils + add-ons
- **Round-trip YAML** : `fromImposterYaml` doit reproduire fidèlement la structure (`security`, `resources`, fichiers de réponse) ; à défaut, restaurer en écrivant le YAML brut tel quel (snapshot = vérité, pas de re-build) pour éviter toute dérive. Tester l'égalité octet-pour-octet du fichier de config.
- **Draft sur agrégat exposé à plat** : CAP interdit une racine draft dont les compositions atteignent des enfants exposés séparément (note `admin-service.cds`). Le draft impose donc de **collapser l'arbre** (navigation pure) → refactor structurant, d'où le Lot 3 isolé en L.
- **FS éphémère sur CF** : la restauration reste valide car le config-dir est régénéré depuis la DB au boot (`regenerateConfigDir`) ; vérifier que `restored` est bien rejouée au redémarrage.
- **Diff XML/SOAP/EDMX verbeux** : le diff Monaco YAML suffit (config Imposter générée), pas de diff sémantique ici (couvert par P07/P41).
- **Add-ons BTP** : aucun service BTP nouveau requis ; **XSUAA** (déjà présent) pour attribuer `createdBy`/draft administrator et l'attribution « édité par X ». Add-on Imposter : reposer sur `up --auto-restart` (watcher) déjà en place.

<a id="P64"></a>

#### `P64` — Mock Designer canvas — « pipeline-as-diagram » en sap.suite ProcessFlow

> Dessine la chaîne d'un mock comme un schéma : requête → interceptor → match → step remote (capture) → réponse → passthrough S/4, chaque nœud éditable au clic.

**Scores** : impact 3.7 · différenciation 4.7 · faisabilité 2 · **composite 18.8** — **XL · chantier majeur** — **P4 · vision**  
**Délègue à** : Imposter steps/interceptors/upstreams/passthrough + capture/stores, sap.suite.ui.commons ProcessFlow, CodeEditor Monaco existant

##### 1. Pitch
Dessine la mécanique d'un mock comme un schéma orienté : `requête → interceptor → match → step (script/remote capture) → store → réponse templatée`, chaque nœud éditable au clic. Le canvas lit/écrit une représentation persistée que le générateur compile en config Imposter — toute l'exécution restant déléguée au data-plane Imposter, 100% autonome (aucun système externe).

##### 2. Modèle CDS (db/schema.cds — étend l'existant)
Réutilise `Services` / `Endpoints` / `Responses` / `ConfigVersions`. Ajoute la mécanique « pipeline » en compositions sous `Services` (graphe partagé) et `Endpoints` (chaîne par opération).
```cds
extend entity Services with {
  pipeline    : Composition of many PipelineNodes on pipeline.service = $self;
  edges       : Composition of many PipelineEdges on edges.service = $self;
}
entity PipelineNodes : cuid {          // un nœud du ProcessFlow
  service   : Association to Services @mandatory;
  endpoint  : Association to Endpoints;          // null = nœud niveau service
  kind      : NodeKind;                           // interceptor|matcher|stepScript|stepRemote|store|response
  label     : String(120);
  seq       : Integer default 0;
  lane      : Integer default 0;                  // colonne ProcessFlow (REQUEST→RESPONSE)
  phase     : Phase;                              // REQUEST_RECEIVED|RESPONSE_SENT
  continueToNext : Boolean default true;          // interceptor: continue vs court-circuit
  matchRule : LargeString;                        // matcher/interceptor: réutilise le JSON de Responses.matchRule
  scriptLang: ScriptLang;                         // stepScript: js(GraalVM)|groovy
  scriptBody: LargeString;                         // stepScript: code respond()/capture
  remoteUrl : String(1000);                       // stepRemote: UNIQUEMENT URL fournie par l'utilisateur (consommateur sous test)
  remoteMethod : HttpMethod default #POST;
  remoteBody: LargeString;                         // templaté ${request.*}/${stores.*}
  captures  : LargeString;                         // JSON [{expression,storeName,key}]
  storeName : String(120);                         // store: nom du store in-mem/redis touché
  response  : Association to Responses;            // response: réponse émise
}
entity PipelineEdges : cuid {          // arête du diagramme
  service : Association to Services @mandatory;
  from    : Association to PipelineNodes @mandatory;
  to      : Association to PipelineNodes @mandatory;
  guard   : String(200);                          // libellé conditionnel (match/no-match)
}
type NodeKind   : String enum { interceptor; matcher; stepScript; stepRemote; store; response; }
type Phase      : String enum { REQUEST_RECEIVED; RESPONSE_SENT; }
type ScriptLang : String enum { js; groovy; }
```
**AdminService actions (bound sur Services)** : `validatePipeline()` (lint statique du graphe), `compilePipeline()` (génère + snapshot `ConfigVersions`), réutilise `generateConfig`/`deploy`/`applySpec` existants. Aucune nouvelle entité de contrôle hors graphe.

##### 3. Backend CAP
- **Handlers** (`srv/admin-service.ts`) : `validatePipeline` (graphe acyclique, un seul nœud `response` terminal par chaîne, captures référençant des stores déclarés, `remoteUrl` non vide et passant l'allow-list URL) ; `compilePipeline` (appelle le générateur puis `INSERT ConfigVersions` + `deploy`).
- **Nouveau fichier `srv/lib/pipeline-to-imposter.ts`** : `buildPipeline(nodes, edges) → { resources, interceptors, steps }`. Tri topologique des nœuds par `seq`/edges ; émet par endpoint :
  - **clés config Imposter déléguées** : `interceptors[]` (phase + `continueToNext` + `matchIf` via matchRule) ; `steps[]` de type `script` (`code`/`lang: js|groovy`) ou `remote` (`url` ← `remoteUrl`, `method`, `body`, `capture`) ; `capture{ <key>: { expression, store } }` ; `system.stores` (in-mem/redis) ; `resources[].response` (file/template, `delay`, `fail`) + bloc `security` (apiKey) déjà géré.
- **Réutilise** `model-to-imposter.ts` (`buildConfigFromModel` pour les nœuds `response`), `config-writer.ts`, `imposter-yaml.ts`, `supervisor.ts` (reload), proxy `srv/lib/imposter-proxy.ts` (`/m/**`).
- **Capacité Imposter DÉLÉGUÉE** : `steps` (script GraalVM ES2022/Groovy + remote HTTP), `interceptors` (REQUEST_RECEIVED/RESPONSE_SENT, continue/court-circuit), `capture` → `stores` (in-mem/redis), `templating ${request.*}/${stores.*}/${remote.response.*}`, matching jsonPath/xPath. **Le nœud `stepRemote` ne cible QUE l'URL d'un consommateur sous test saisie par l'utilisateur** (webhook/callback), validée contre une allow-list ; à défaut, il route vers un autre Service mock local (`/m/**`). Aucun enrichissement depuis une source externe.

##### 4. Front Fiori Elements
- **Custom control TS** : `imposter.lab.admin.ext.control.PipelineCanvas` — wrappe `sap.suite.ui.commons.ProcessFlow` (autorisé, zéro React/freestyle). Mappe `PipelineNodes`→`ProcessFlowNode` (lanes par `lane`, icône par `kind`, état par criticité validation) et `PipelineEdges`→`ProcessFlowConnection` (libellé `guard`). `press` sur un nœud ouvre l'éditeur adéquat.
- **Custom page (Object Page Service)** déclarée au manifest (`controlConfiguration` / nouvelle Facet section) : section « Pipeline » hébergeant `PipelineCanvas` + barre d'actions `Validate` / `Compile & Deploy` (custom actions FE `@UI.DataFieldForAction` → `validatePipeline`/`compilePipeline`).
- **Éditeurs de nœud réutilisés** (Dialog/SubSection) :
  - `matcher`/`interceptor` → **RuleBuilder** (custom control existant ou P33, éditant `matchRule`).
  - `stepScript` → **CodeEditor** (Monaco, `ext/control/CodeEditor.ts` existant ; langage `js`/`groovy`).
  - `stepRemote` → FieldGroup annotation-driven (`remoteUrl`/`remoteMethod`/`remoteBody`/`captures`).
  - `response` → réutilise la section Responses + **ChaosPanel** (delayMs/fail) ; aperçu via **ApiExplorer**/`/m/**`.
- Réutilise `ImportHandler`/`ApiSection` patterns ; pas de lib externe hors `sap.suite.ui.commons` natif.

##### 5. Parcours
1. Object Page d'un Service → onglet « Pipeline ».
2. Le canvas affiche le graphe (vide ⇒ squelette `requête→match→response`).
3. L'utilisateur ajoute des nœuds (Add interceptor / step script / step remote / store) et tire des arêtes.
4. Clic sur un nœud ⇒ éditeur (RuleBuilder / CodeEditor / FieldGroup remote).
5. `Validate` ⇒ nœuds en erreur surlignés (criticité ProcessFlow).
6. `Compile & Deploy` ⇒ snapshot `ConfigVersions` + reload Imposter.
7. Test live via `/m/**` ; un step remote rappelle l'URL consommateur sous test (corrélation par store).

##### 6. Critères d'acceptation testables
- Un graphe `match → stepRemote(capture orderId → store) → response(template ${stores.s.orderId})` se compile en YAML Imposter avec `interceptors`/`steps`/`capture` corrects (test unitaire `pipeline-to-imposter.test.ts`).
- `validatePipeline` rejette : cycle, multi-response, capture vers store inexistant, `remoteUrl` vide/hors allow-list.
- Après `compilePipeline`, un appel via `/m/<basePath>` exécute la chaîne et le step remote POST atteint l'URL configurée avec le body templaté résolu.
- Le canvas rend N nœuds/arêtes sans erreur console et chaque `press` ouvre l'éditeur correspondant au `kind`.
- `ConfigVersions.revision` incrémenté à chaque compile ; rollback possible.

##### 7. Lots S/M/L + phase
- **S** — entités `PipelineNodes`/`PipelineEdges` + `pipeline-to-imposter.ts` (script/interceptor/capture/store) + `validatePipeline` + tests unitaires. *(Phase 4, backend-first, CLI-testable.)*
- **M** — `PipelineCanvas` (ProcessFlow read-only render) + section manifest + éditeurs read-only.
- **L** — édition complète (add node/edge, RuleBuilder/CodeEditor branchés), `compilePipeline`+deploy, step remote vers URL consommateur + corrélation par store, criticité de validation. *(Variante visuelle de P28 ; fusionner le générateur si développé conjointement.)*
- Taille globale : **XL**, **phase 4**.

##### 8. Risques / écueils + add-ons Imposter requis
- **Add-ons Imposter** : plugin `rest`/`soap` avec `steps` (script GraalVM/Groovy + remote), `interceptors`, `capture`, `stores` (in-mem ; redis si état partagé entre runs), `templating` Datafaker — tous natifs, à activer dans la config générée.
- **Egress réseau CF** : le step remote nécessite une sortie HTTP autorisée vers l'URL du consommateur sous test ; **allow-list stricte côté handler** (anti-SSRF) — la cible est exclusivement une URL saisie par l'utilisateur, jamais un système tiers.
- **Layout ProcessFlow** : auto-placement par `lane`/`seq` à calculer côté contrôle (ProcessFlow ne fait pas de routing d'arêtes) ; borner la profondeur du graphe.
- **Cohérence graphe↔YAML** : un seul chemin de compilation (`pipeline-to-imposter.ts`) ; éviter la divergence en réutilisant `buildConfigFromModel` pour les nœuds `response`.
- **Isolation d'état** entre exécutions concurrentes : reset des stores nommés par clé d'API / TTL.
- **Recouvrement avec P28** : factoriser le générateur et les entités pour ne pas dupliquer ; ce lot apporte la couche diagramme.

<a id="P62"></a>

#### `P62` — Overview Page « Mock Estate » — cartes Insights pilotées par sap.viz

> Une page d'accueil type tableau de bord SAP : micro-charts de trafic, mocks en panne, dernières requêtes, en cartes cliquables qui plongent dans le bon service.

**Scores** : impact 3.7 · différenciation 3.7 · faisabilité 3 · **composite 17.8** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Imposter /system/metrics + RequestEvents, CAP OData V4 $apply/Aggregation, sap.viz (OVP cards), Fiori OVP annotation-driven

##### 1. Pitch
Une landing page Fiori Overview Page (OVP), distincte du List Report, offrant un cockpit SAP-natif : micro-charts de trafic, mocks en panne, top endpoints et dernières requêtes, en cartes annotation-driven cliquables qui plongent vers l'Object Page du service concerné.

##### 2. Modèle de données CDS (`db/schema.cds`)
Ajouter une entité de télémétrie + une projection analytique. Aucun changement au cœur Projects/Services/Endpoints/Responses.
```cds
/** Une requête observée sur le data-plane (scrape /system/metrics + proxy /m). */
entity RequestEvents : cuid {
  service     : Association to Services;   // résolu via basePath/apiKey, nullable si non mappé
  ts          : Timestamp @cds.on.insert: $now;
  method      : HttpMethod;
  path        : String(400);
  statusCode  : Integer;
  outcome     : String enum { ok; clientError; serverError; fail };  // pour criticality
  durationMs  : Integer;
  endpointKey : String(520);               // method+path normalisé -> "top endpoints"
}
extend entity Services with {
  // virtuals calculés au handler READ (cf. §3) pour les cartes "par statut"
}
```
Dans `srv/admin-service.cds`, exposer une **projection analytique** (réutilise le pattern `statusCriticality` déjà présent dans `app/annotations.cds`) :
```cds
@readonly
@Aggregation.ApplySupported: { Transformations: ['aggregate','groupby','filter','topcount'] }
entity TrafficByService as projection on db.RequestEvents {
  key service.ID as serviceID, service.name as serviceName, service.status as status,
  @Analytics.Measure @Aggregation.default: #SUM 1 as hits : Integer,
  outcome
} actions { };   // OVP card "Requêtes par service (24h)"

@readonly entity TopEndpoints as projection on db.RequestEvents { ... groupby endpointKey ... };
action recordEvents(events : many RequestEvents) returns Integer;  // ingestion interne
```

##### 3. Backend CAP (handlers + délégation)
- **Délégué Imposter** : `GET {IMPOSTER_URL}/system/metrics` (format Prometheus, déjà cité dans les capacités). Un collecteur le scrape périodiquement ; pas de réinvention de compteurs.
- **`srv/lib/metrics-collector.ts` (NOUVEAU)** : `pollMetrics()` — fetch `/system/metrics` via le même client http que `imposter-proxy.ts` (réutiliser `IMPOSTER_URL`/`IMPOSTER_API_KEY` de `server.ts`), parser les lignes Prometheus (`requests_total{...}`), diff avec le snapshot précédent, mapper vers `RequestEvents` (résolution `service` par `basePath`). Planifié par un `setInterval` enregistré dans `cds.on('served')` de `server.ts` (à côté du bloc `DEPLOY_IN_MEMORY`), gardé derrière `process.env.METRICS_POLL_MS`.
- **`srv/lib/metrics-parser.ts` (NOUVEAU)** : parsing pur Prometheus → `{labels, value}` (testable unitairement, zéro I/O).
- **`srv/admin-service.ts`** : handler `recordEvents` (insert batch + rétention : purge > 24h via `DELETE FROM RequestEvents WHERE ts < $now - 24h`), et handler `READ Services` complétant les virtuals d'agrégat (`hits24h`, `errorRate`) par un `SELECT ... groupby` sur `RequestEvents` — **$apply délégué à CAP OData V4** pour les cartes, pas de calcul manuel côté UI.
- **Sécurité** : `TrafficByService`/`TopEndpoints` en `@readonly`, sous `requires: 'authenticated-user'` (hérité de `AdminService`).
- Aucune clé de config Imposter générée : on **consomme** `/system/metrics`, on n'écrit rien dans le data-plane.

##### 4. Front Fiori Elements
**Type EXACT : custom page = nouvelle app Fiori Elements Overview Page** (template `sap.ovp`), générée CLI, en plus du List Report — 100 % annotation-driven, zéro React/freestyle.
- **Génération** : `fiori add app` (OVP) pointant sur `AdminService` (`/admin/`), nouveau dossier `app/overview/` (jumeau de `app/admin/`).
- **Cartes (manifest OVP `cards` + annotations dans `app/overview/annotations.cds`)** :
  1. *Services par statut* — `card00` type **List**, `@UI.LineItem` sur `Services`, colonne `status` + `Criticality: statusCriticality` (virtual déjà existant). Navigation `@UI.Identification` → `ServicesObjectPage`.
  2. *Requêtes par service (24h)* — `card01` type **Analytical/Stack (sap.viz)**, `@UI.Chart#byService` (`ChartType: #Bar/#StackedColumn`, `Measures: [hits]`, `Dimensions: [serviceName]`) sur `TrafficByService`, filtre `ts ge now-24h`.
  3. *Top endpoints appelés* — `card02` type **List/Bar**, `@UI.Chart` ou `@UI.LineItem` sur `TopEndpoints` triés `hits desc`.
  4. *Mocks en erreur* — `card03` type **List** sur `Services` avec filtre statique `status eq 'error'`, criticality rouge.
- **Aucun custom control TS requis** : sap.viz est porté nativement par les OVP cards (autorisé par la doctrine). Réutilisation : navigation cible l'**ObjectPage Services existante** (et donc sa custom section `ApiSection`). Une seule extension TS optionnelle (lot L) : `app/overview/webapp/ext/CardNav.ts` (custom action de carte) si la nav annotation-driven ne suffit pas pour passer le `serviceID` en contexte.
- **i18n** : titres de cartes dans `app/overview/webapp/i18n/i18n.properties`.

##### 5. Parcours utilisateur
1. L'utilisateur ouvre l'OVP « Mock Estate » (landing par défaut du FLP).
2. Il voit en un écran : répartition des services par statut, barres de trafic 24h, top endpoints, et la liste des mocks en erreur (rouge).
3. Il repère un service `error` sur la carte 4, clique la ligne.
4. Navigation FE vers `ServicesObjectPage` du service → il atterrit sur la custom section `ApiSection` (Monaco + Swagger).
5. Il corrige le spec (`applySpec`), relance `generateConfig` + `deploy`.
6. Le collecteur re-scrape `/system/metrics`, les cartes se rafraîchissent au prochain poll/retour sur l'OVP.

##### 6. Critères d'acceptation testables
- L'app OVP se génère via CLI et démarre sans erreur (`cds watch` + `ui5 serve`), 4 cartes rendues.
- `metrics-parser.ts` : test unitaire — un échantillon Prometheus → N `RequestEvents` corrects (labels mappés, deltas positifs).
- `recordEvents` insère puis purge : après ingestion d'un event daté > 24h, il n'apparaît pas dans `TrafficByService`.
- `GET /admin/TrafficByService?$apply=groupby((serviceName),aggregate(hits with sum as hits))` renvoie des totaux non nuls et cohérents avec les events seedés.
- Carte 4 (`status eq 'error'`) ne liste QUE des services en erreur ; criticality = rouge (1).
- Clic sur une ligne de carte → URL de l'Object Page du bon `serviceID`.
- Sans `IMPOSTER_URL`, le collecteur ne plante pas (no-op loggé), l'OVP s'affiche avec données seedées.

##### 7. Découpage en lots
- **S — Modèle & ingestion** (phase 3) : entité `RequestEvents` + projections `TrafficByService`/`TopEndpoints` + action `recordEvents` + seed CSV `db/data` ; `metrics-parser.ts` + tests.
- **M — Collecteur & OVP de base** (phase 3) : `metrics-collector.ts` branché dans `server.ts` (poll gardé par env) ; génération `fiori add app` OVP + cartes 1 et 4 (Lists, annotation-driven).
- **L — Cartes analytiques sap.viz & polish** (phase 3) : cartes 2 et 3 (`@UI.Chart` sap.viz, `$apply`/Aggregation), criticality, i18n, nav contextuelle (`CardNav.ts` si besoin), rétention/purge automatisée.

##### 8. Risques / écueils + add-ons
- **Format `/system/metrics`** : Prometheus, labels Imposter à confirmer (ex. présence du `path`/`status` par requête) — sinon agrégats grossiers ; mitigation : enrichir via `interceptors`/`capture` Imposter (`RESPONSE_SENT` → store) si la granularité manque.
- **Résolution event → service** : mapping par `basePath`/`apiKey` ambigu si chevauchement ; clé fiable = en-tête `x-api-key` injecté par le proxy (`imposter-proxy.ts`) → préférer une capture côté Imposter.
- **OVP + sap.viz Aggregation** : `@Aggregation.ApplySupported` doit être complet sinon les charts restent vides ; valider tôt avec un `$apply` curl.
- **Volume `RequestEvents`** : sur SQLite in-mem (PoC) OK ; en prod prévoir purge 24h (lot L) et idéalement **store Redis Imposter** ou **BTP HANA** pour la persistance.
- **Add-ons BTP** : aucun service nouveau strictement requis (réutilise XSUAA + OData V4 existants) ; persistance durable du trafic = HANA/Postgres si on dépasse l'in-mem. **Add-on Imposter** : activer l'export `/system/metrics` (déjà supporté) ; capture/interceptor optionnels pour la granularité par endpoint.

<a id="P66"></a>

#### `P66` — Thème Horizon/dark, mobile & accessibilité WCAG AA — la même app, partout, pour tous

> L'app suit le thème SAP de l'utilisateur (Horizon clair/sombre), reste utilisable au téléphone, et passe l'audit WCAG AA — y compris les custom controls.

**Scores** : impact 3.3 · différenciation 3 · faisabilité 3.7 · **composite 16.3** — **M · 1–2 semaines** — **Transverse**  
**Délègue à** : sap.ui.core theming Horizon natif, @UI.Importance responsive FE, contrôles SAP WCAG-ready, attachThemeApplied API

##### 1. Pitch
Chantier transverse de finition « produit SAP » : l'app suit le thème de l'utilisateur (Horizon clair/sombre/HCB), reste utilisable au téléphone et passe l'audit WCAG AA — y compris les custom controls wrappant des libs non-SAP (Monaco, Swagger UI). Zéro entité, pur front + annotations.

##### 2. Modèle de données CDS
Aucune entité ni action à ajouter — par doctrine c'est un chantier 100 % front/annotation. Seul touché : enrichir les `@UI.LineItem` existants (`app/annotations.cds`) avec `@UI.Importance` pour le responsive.
```
// app/annotations.cds — sur chaque colonne de LineItem (Projects/Services/Endpoints/Responses)
annotate AdminService.Endpoints with @UI.LineItem: [
  { Value: path,        ![@UI.Importance]: #High },   // visible sur phone
  { Value: method,      ![@UI.Importance]: #High },
  { Value: operationId, ![@UI.Importance]: #Low },    // masqué en pop-in sur phone
  { Value: summary,     ![@UI.Importance]: #Medium }
];
// idem Responses (statusCode/method #High ; contentType/matchRule #Low), Services, Projects.
```

##### 3. Backend CAP
Rien à coder côté CAP : aucun handler, aucune action, aucune clé de config Imposter générée (`srv/lib/*` inchangé). Le data-plane Imposter et `config-writer.ts`/`model-to-imposter.ts` ne sont pas concernés. Le seul « backend » est statique : retirer le thème codé en dur de `app/admin/webapp/index.html` (ligne 16 `data-sap-ui-theme="sap_horizon"`) pour laisser le bootstrap UI5 résoudre le thème via l'URL/cookie (`sap-theme`), et activer le sélecteur de thème côté shell (`manifest.json` → `sap.ui5/config` ou setting FLP `setTheme`).

##### 4. Front Fiori Elements
Cœur du lot. Trois extensions de **custom control** existantes à rendre theme-aware + a11y, et des annotations.

**(a) `CodeEditor.ts`** (custom control, existant) — Monaco doit basculer en `vs-dark`.
- Au `onAfterRendering`/`mountMonaco`, lire `Theming.getCurrentTheme()` (module `sap/ui/core/Theming`) ; mapper `sap_horizon_dark`/`sap_horizon_hcb` → `vs-dark`/`hc-black`, sinon `vs`, et passer en option `theme` de `monaco.editor.create`.
- S'abonner via `Theming.attachApplied(cb)` ; sur changement appeler `this.editor.updateOptions({ theme })`. Détacher dans `exit()`.
- A11y : `aria-label` sur le `<div>` racine du renderer, `aria-readonly` selon `editable` ; le textarea de fallback reçoit déjà le focus clavier — ajouter `aria-label`.

**(b) `ApiExplorer.ts`** (custom control, existant) — iframe Swagger UI isolée.
- Passer le thème courant dans `buildDocument(spec, dark)` : injecter un bloc `<style>` sombre conditionnel (fond `#1d2d3e`, texte clair, override `.swagger-ui`) quand `dark`.
- `attachApplied` → reconstruire le `srcdoc` au changement de thème (re-render léger). `title`/`aria-label` déjà sur l'iframe.

**(c) `ApiSection.fragment.xml` / `ApiSection.ts`** (custom section, existant) — responsive.
- Le `l:Splitter` horizontal ne se réduit pas en 1 colonne sur phone : à l'init de la section (`ApiSection.ts`), détecter `Device.system.phone` et forcer le mode `source` (Splitter `100%/0%`) + remplacer `height="calc(100vh - 14rem)"` par une hauteur via `Device.resize`/media. Le `SegmentedButton` reste l'aiguilleur.
- Sur phone, le `SegmentedButton` peut déborder l'`OverflowToolbar` (déjà géré nativement par overflow).

**(d) Nouveau helper partagé** : `app/admin/webapp/ext/control/ThemeAware.ts` — petite fonction utilitaire (pas un control) exportant `currentEditorTheme()` et `onThemeChange(cb): detach` au-dessus de `sap/ui/core/Theming`, réutilisée par CodeEditor et ApiExplorer pour ne pas dupliquer la logique `attachApplied`.

Pas de Building Block, pas de custom page. `ImportHandler.ts`/`ImportDialog` inchangés (déjà sap.m natif, theme/a11y OK).

##### 5. Parcours utilisateur
1. L'utilisateur ouvre le menu utilisateur (ShellBar) → « Appearance » → choisit Horizon Dark (ou suit le réglage OS HCB).
2. Toute l'app FE bascule en sombre instantanément ; **Monaco** passe en `vs-dark`, l'**iframe Swagger** applique son CSS sombre — sans rechargement.
3. Sur téléphone, le FCL passe en 1 colonne ; l'Object Page Service affiche la section API en mode « OpenAPI source » seul ; les colonnes denses (operationId, matchRule) passent en pop-in.
4. Navigation au clavier (Tab) : focus visible sur l'éditeur, le bouton « Apply changes », le SegmentedButton, l'iframe ; lecteur d'écran annonce les `aria-label`.

##### 6. Critères d'acceptation testables
- Basculer Horizon → Horizon Dark : Monaco rend du texte sur fond sombre et l'iframe Swagger est sombre, **sans rechargement de page** (vérifié via `Theming.attachApplied`).
- Aucun thème codé en dur ne subsiste dans `index.html` ; le paramètre `?sap-theme=sap_horizon_dark` est respecté au boot.
- Sur viewport ≤ 600 px, le Splitter API n'affiche qu'un panneau ; les colonnes `@UI.Importance:#Low` sont en pop-in dans les tables LineItem.
- Audit axe-core / UI5 a11y lint : 0 violation de niveau A/AA sur List Report Projects, Object Page Service et la section API (custom controls inclus) ; contraste ≥ 4.5:1.
- `exit()` de chaque control détache bien son listener `attachApplied` (pas de fuite au changement de route).

##### 7. Découpage en lots (S/M/L) — taille globale **M**, phase **transverse**
- **Lot 1 (S)** : `index.html` (retrait thème dur) + activation sélecteur de thème shell + `ThemeAware.ts`.
- **Lot 2 (M)** : CodeEditor + ApiExplorer theme-aware (`vs-dark` / CSS iframe sombre, abonnement/désabonnement).
- **Lot 3 (S)** : `@UI.Importance` sur tous les LineItem (`annotations.cds`) + responsive Splitter dans `ApiSection.ts`.
- **Lot 4 (M)** : passe A11y (aria-label/tabindex/focus dans les renderers des deux controls) + intégration du a11y-lint en CI.

##### 8. Risques / écueils + add-ons
- **Risque** : Monaco chargé tardivement depuis CDN — le changement de thème peut survenir avant `mountMonaco` ; guarder en lisant le thème courant aussi à l'init, pas seulement sur l'event.
- **Risque** : l'iframe Swagger est un document isolé qui n'hérite pas des variables CSS SAP — d'où injection explicite de CSS sombre ; éviter de re-render à chaque pixel de resize (debounce sur `attachApplied` uniquement, pas sur `resize`).
- **Risque** : `l:Splitter` n'est pas nativement responsive ; basculer programmatiquement via `sap/ui/Device` plutôt qu'attendre un comportement auto.
- **Risque CSP/HCB** : le contraste HCB (`sap_horizon_hcb`) impose `hc-black` Monaco et un CSS Swagger dédié — tester les 3 thèmes, pas seulement clair/sombre.
- **Add-ons** : aucun service BTP ni add-on Imposter requis. Outillage dev uniquement : `@sap-ux`/`axe-core` ou `@ui5/linter` (règle a11y) en CI. CDN Monaco/Swagger déjà en place.

### 3.8 Complétude (angles manquants) (9)

*Angles audacieux à fort moat SAP, souvent absents de la concurrence : event-driven (Event Mesh/AsyncAPI), GraphQL, sécurité avancée (OAuth/JWT/mTLS *mockés*), offline/air-gapped, PII, IDoc/EDI, données de masse, locale.*

<a id="P67"></a>

#### `P67` — Event Mesh & CloudEvents Simulator — le mock PUBLIE des business events SAP (AsyncAPI-driven)

> Importez un contrat AsyncAPI (ou un business event S/4 du Hub) et votre mock EMET de vrais SAP CloudEvents vers Event Mesh/Kafka — le pendant event-driven du callback HTTP.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **L · plusieurs semaines** — **P3 · team & scale**  
**Délègue à** : Imposter steps remote (HTTP sortant signe) + templating ${...} + capture, Event Mesh/AsyncAPI (émission locale ou vers une URL configurée), AsyncAPI sniff dans detect.ts, FE custom section + CodeEditor + JourneyTimeline (P44/P54)  
**Risques** : Egress reseau depuis CF a autoriser ; AMQP/Kafka natif plus lourd que REST -> commencer par Event Mesh REST + webhook CloudEvents ; correlation event<->requete via store partage.

##### 1. Pitch
Importez un contrat AsyncAPI (2.x/3.x) ou décrivez un business event SAP (ex. `BusinessPartner.Changed`) : votre mock devient un PRODUCTEUR d'événements qui émet de vrais SAP CloudEvents — déclenchés par une réponse, à la demande, ou en boucle (heartbeat) — vers l'URL du consommateur sous test ou un flux local. C'est le pendant event-driven du callback HTTP, 100 % autonome.

##### 2. Modèle CDS (extensions de `db/schema.cds`)
Réutilise `Services` / `Responses` / `ConfigVersions`. Aucune connexion externe modélisée.
```cds
// Composition sous Services : canaux de publication d'événements
entity EventChannels : cuid {
  service        : Association to Services @mandatory;
  name           : String(120) @mandatory;
  transport       : EventTransport default #webhook; // webhook | localStream
  consumerUrl     : String(1000);   // URL du CONSOMMATEUR SOUS TEST fournie par l'utilisateur
  topic           : String(200);    // canal logique (issu d'AsyncAPI channels)
  ceType          : String(200);    // ex. sap.s4.beh.businesspartner.v1.BusinessPartner.Changed.v1
  ceSource         : String(200);   // ex. /default/sap.s4.beh/MOCK
  ceSpecversion    : String(10) default '1.0';
  ceFormat         : CeFormat default #binary; // binary (headers ce-*) | structured (JSON enveloppe)
  payloadTemplate  : LargeString;   // body templaté ${...} + presets SAP, isTemplate implicite
  signSecret       : String(200);   // HMAC optionnel -> en-tête Signature déterministe
  trigger          : Trigger default #manual; // manual | onResponse | interval
  triggerResponse  : Association to Responses; // si onResponse : réponse déclenchante
  intervalMs       : Integer default 0;        // si interval (heartbeat)
  emissions        : Composition of many EventEmissions on emissions.channel = $self;
}
entity EventEmissions : cuid, managed {   // journal corrélé (extension P44/P54)
  channel        : Association to EventChannels @mandatory;
  ceId           : String(60);          // id CloudEvent émis
  correlationId  : String(120);         // corrèle event <-> requête inbound déclenchante
  targetUrl      : String(1000);
  statusCode     : Integer;             // réponse du consommateur (mock-local, jamais ERP)
  firedAt        : Timestamp;
  payload        : LargeString;
}
type EventTransport : String enum { webhook; localStream }
type CeFormat       : String enum { binary; structured }
type Trigger        : String enum { manual; onResponse; interval }
```
`AdminService` : actions bound `publishEvent(channelId)`, `startHeartbeat(channelId)`, `stopHeartbeat(channelId)` ; étendre `importSpec/importOpenApi` pour router un AsyncAPI vers `importAsyncApi` -> crée `Service(protocol=rest)` + `EventChannels`.

##### 3. Backend CAP
- **`srv/lib/detect.ts`** : ajouter `SpecKind = 'asyncapi'` ; sniff `/["']?asyncapi["']?\s*:/i` et présence de `channels:`/`operations:`. Priorité avant OpenAPI.
- **`srv/lib/asyncapi-to-channels.ts`** (NOUVEAU) : parse AsyncAPI -> pour chaque `channel`/`operation` de type `send`, dérive `topic`, `ceType` (depuis `messages[].headers.type` ou `x-sap-event-...`), `payloadTemplate` (depuis `payload.examples` ou schéma -> presets SAP via `sap-presets.ts`). Insert `EventChannels`. Catalogue local de business events S/4 seedé en `db/data` CSV (déterministe, aucun Hub distant).
- **`srv/lib/model-to-imposter.ts`** : pour `trigger=onResponse`, émettre un **Imposter step `remote`** attaché à la `triggerResponse` : `POST consumerUrl` avec body = `payloadTemplate` rendu, en-têtes CloudEvents `ce-id`/`ce-type`/`ce-source`/`ce-specversion` (binary) ou enveloppe JSON `application/cloudevents+json` (structured). Corrélation par `${stores...}`/capture (`correlationId` repris de la requête inbound). HMAC déterministe via templating si `signSecret`.
- **Capacité DÉLÉGUÉE** : émission HTTP sortante = **Imposter `steps: remote`** (court-circuit ou `continueToNext`) ; templating `${request.body...}` / `${random.uuid}` / `${fake.*}` ; `capture` + `stores` pour la corrélation ; interceptors phase `RESPONSE_SENT`. **Clés config Imposter** : `resources[].response.steps[].remote.{url,method,headers,body}`, `capture`, `system.stores`.
- **`srv/lib/event-emitter.ts`** (NOUVEAU, handler CAP) : pour `manual`/`interval`, émet le POST CloudEvents en Node (`fetch`) vers `consumerUrl` UNIQUEMENT, journalise un `EventEmissions` (via `cds.spawn`/outbox). `startHeartbeat` = timer `setInterval` borné, registre `Map<channelId,timer>` ; `stopHeartbeat`/`served` nettoie. `transport=localStream` : pousse l'événement sur le flux **SSE CAP local** (`GET /admin/eventstream`) au lieu d'un POST réseau — boucle de test 100 % interne.
- **Garde-fou** : `consumerUrl` validée comme URL HTTP fournie par l'utilisateur (consommateur sous test) ; pas de résolution de service externe, aucune publication vers un broker.

##### 4. Front Fiori Elements
- **Custom section** `Events` sur l'Object Page `Services` (Facet -> fragment), visible toujours (cf. pattern `ApiSection`). Contenu : Building Block `sap.fe.macros.Table` listant `EventChannels` (annotation-driven `@UI.LineItem` : name, transport, topic, ceType, trigger, statut heartbeat).
- **Réutilisation** : `CodeEditor.ts` (Monaco) pour éditer `payloadTemplate` (mode JSON + coloration), exactement comme dans `ApiSection`. `JourneyTimeline` (custom control `sap.m.Timeline`, mutualisé avec P44/P54) pour afficher `EventEmissions` corrélées en temps réel.
- **Custom control NOUVEAU** `imposter.lab.admin.ext.control.EventStreamLog.ts` : ouvre un `EventSource` sur `/admin/eventstream` (SSE, pas de WebSocket) et alimente une `sap.m.Table` virtualisée des émissions `localStream`.
- **Custom actions FE** `@UI.DataFieldForAction` : `publishEvent` (envoi immédiat), `startHeartbeat`/`stopHeartbeat` (toggle). Import AsyncAPI : réutiliser `ImportHandler.ts` + `ImportDialog.fragment.xml` (FileUploader, accepte `.yaml/.json` AsyncAPI).
- **Annotations** `@Common.ValueList` sur `ceType`/`topic` alimenté par le catalogue de business events seedé en CSV ; `@UI.Criticality` sur `EventEmissions.statusCode`.
- Zéro React, zéro freestyle : composants UI5 par extension + Building Blocks.

##### 5. Parcours
1. L'utilisateur dépose un AsyncAPI ou clone un template d'event depuis le catalogue -> `EventChannels` créés.
2. Section `Events` : il édite `payloadTemplate` (CodeEditor) avec `${...}` + presets SAP, choisit le `transport` et saisit la `consumerUrl` (son consommateur sous test) ou choisit `localStream`.
3. Cas `onResponse` : il lie le canal à une `Response` ; après chaque POST inbound matché, le mock émet automatiquement le CloudEvent corrélé.
4. Cas `manual` : il clique `publishEvent` -> émission unique. Cas `interval` : `startHeartbeat` -> émissions périodiques jusqu'à `stopHeartbeat`.
5. La `JourneyTimeline` / `EventStreamLog` affiche chaque émission (id, corrélation, statut consommateur) en direct ; il vérifie que SON consommateur a bien reçu l'événement.

##### 6. Critères d'acceptation (testables)
- AC1 : déposer un AsyncAPI 2.x ET 3.x avec une opération `send` crée N `EventChannels` avec `topic`/`ceType` corrects (test unitaire `asyncapi-to-channels`).
- AC2 : `detect.ts` classe `asyncapi` avant `openapi` sur un document portant `asyncapi:` (test `detect`).
- AC3 : `publishEvent` POST un CloudEvent **binary** avec en-têtes `ce-id/ce-type/ce-source/ce-specversion` exacts vers un serveur de test local ; **structured** produit `content-type: application/cloudevents+json` et l'enveloppe complète.
- AC4 : `trigger=onResponse` génère un step `remote` dans le YAML Imposter (snapshot `ConfigVersions`) et l'émission part après un POST inbound, avec `correlationId` repris de la requête.
- AC5 : `signSecret` produit une signature HMAC déterministe reproductible (même payload+secret -> même valeur).
- AC6 : `startHeartbeat(intervalMs=200)` émet ≥3 events en ~600 ms puis `stopHeartbeat` arrête toute émission (aucun timer résiduel après `served`).
- AC7 : `transport=localStream` pousse l'event sur `/admin/eventstream` (un client SSE le reçoit) sans aucun appel réseau sortant.
- AC8 : chaque émission crée un `EventEmissions` corrélé visible dans la timeline.

##### 7. Lots S/M/L + phase
- **S** — `detect.ts` sniff AsyncAPI + entités `EventChannels`/`EventEmissions` + `publishEvent` manuel binary/structured vers `consumerUrl`. *(Phase 3)*
- **M** — `asyncapi-to-channels.ts` (import + catalogue business events CSV) ; `trigger=onResponse` via step remote dans `model-to-imposter` ; custom section `Events` + `CodeEditor` + actions FE. *(Phase 3)*
- **L** — `transport=localStream` (SSE `/admin/eventstream` + `EventStreamLog`), heartbeat `interval`, HMAC, `JourneyTimeline` corrélée, `@Common.ValueList` du catalogue. *(Phase 3)*

##### 8. Risques / écueils + add-ons Imposter
- **Périmètre** : émission STRICTEMENT vers `consumerUrl` (consommateur sous test) ou flux SSE local ; jamais de broker ni d'infra externe. Valider l'URL et restreindre les schémas (http/https) pour éviter le SSRF.
- **Egress CF** : autoriser le trafic sortant HTTP vers l'URL utilisateur ; à défaut, basculer `localStream` (boucle interne sans egress).
- **Corrélation event<->requête** : robustesse via `capture` + store partagé nommé ; risque de collision -> clé = `correlationId` + `ceId` UUID.
- **Heartbeat** : timers à borner et nettoyer (`stopHeartbeat`, hook `served`) pour éviter les fuites ; plafonner `intervalMs` min.
- **Add-ons Imposter requis** : `steps: remote` (HTTP sortant), `capture`, `stores` (in-mem), `interceptors` RESPONSE_SENT, templating `${...}`/`${fake.*}` — tous natifs, aucun composant tiers.
- **AsyncAPI hétérogène** : variabilité 2.x/3.x (channels vs operations) -> normaliser dans le parser ; fallback `payloadTemplate` sur exemple si schéma absent.

<a id="P68"></a>

#### `P68` — OAuth2/JWT Identity Mock — token endpoint, JWKS et mTLS pour mocker l auth S/4 de bout en bout

> Votre mock expose un /token OAuth2 (client_credentials, SAML/JWT bearer), signe de vrais JWT et publie son JWKS — vos iFlows CPI s authentifient contre le mock comme contre un serveur d'auth SAP.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **L · plusieurs semaines** — **P2 · le moat**  
**Délègue à** : Imposter scripting GraalVM (signature/verif JWT, stores cles) + matching requestHeaders + interceptors + security conditions, App Router/CF mTLS, custom section Security (P36)  
**Risques** : Crypto JWT en GraalVM JS (choisir une lib pure-JS embarquee) ; mTLS depend de la terminaison TLS CF/App Router ; gestion sure des cles privees (store chiffre/secret BTP).

##### 1. Pitch
Le mock expose un serveur d'identité autonome : `POST /token` (client_credentials, SAML/JWT bearer) qui signe de vrais JWT RS256, `GET /.well-known/jwks.json` qui publie la clé publique, et valide le `Bearer` entrant sur les autres opérations (401/403 réalistes). Le consommateur sous test s'authentifie exactement comme face à un vrai fournisseur, sans aucune connexion sortante — tout est signé et vérifié localement par le data-plane.

##### 2. Modèle CDS (pseudo-CDS, extension de `db/schema.cds`)
```cds
// Étend Services (réutilise l'aggrégat existant)
extend entity Services with {
  authMode  : AuthMode default #none;          // none|apiKey|oauth2|mtls
  oauth     : Composition of one  OAuthConfig  on oauth.service   = $self;
  clients   : Composition of many OAuthClients on clients.service = $self;
}
type AuthMode : String enum { none; apiKey; oauth2; mtls };

entity OAuthConfig : cuid {                     // 1 par service (singleton via composition)
  service     : Association to Services @mandatory;
  signingAlg  : String(10) default 'RS256';     // RS256|HS256
  ttlSeconds  : Integer default 3600;
  issuer      : String(400);                    // claim `iss`
  audience    : String(400);                    // claim `aud`
  jwksKid     : String(80);                      // key id publié dans JWKS + header JWT
  tokenPath   : String(120) default '/token';
  jwksPath    : String(120) default '/.well-known/jwks.json';
  privateKey  : LargeString;                     // PEM PKCS8 (généré à l'import, voir §8 secret)
  publicJwk   : LargeString;                      // JWK public dérivé (sert JWKS, persiste)
  requiredScopes : String(400);                  // scopes exigés sur les opérations gatées
}
entity OAuthClients : cuid {
  service         : Association to Services @mandatory;
  clientId        : String(200) @mandatory;
  clientSecret    : String(200);                 // validé au /token
  grantType       : GrantType default #client_credentials;
  scopes          : String(400);                 // scopes octroyés à ce client
  subjectTemplate : String(200);                 // claim `sub`, ex: 'SYS_${clientId}'
}
type GrantType : String enum { client_credentials; jwt_bearer; saml2_bearer };
```
Actions (sur `AdminService`, projection de `Services`) :
```cds
action generateKeyPair()  returns { jwksKid: String };          // (re)génère paire RSA + publicJwk
action issueTestToken(clientId: String, scope: String) returns { access_token: String; expires_in: Integer };
```
Aucune entité de log nouvelle — réutilise `ConfigVersions` pour le snapshot YAML.

##### 3. Backend CAP
**Handlers (`srv/admin-service.ts`)** :
- `generateKeyPair` : `crypto.generateKeyPairSync('rsa',{modulusLength:2048})` côté Node, exporte PEM PKCS8 (`privateKey`) + dérive le JWK public (`publicJwk`) ; pose un `jwksKid` (UUID). Appelé automatiquement à l'import quand `authMode=oauth2` (clé générée at-import comme prévu).
- `issueTestToken` : signe localement un JWT (claims `iss/aud/sub/scope/exp`) pour alimenter le try-it, sans passer par le data-plane (réponse immédiate au front).
- Sur `applySpec`/`deploy` : régénère la config Imposter via le nouveau module ci-dessous puis snapshot `ConfigVersions`.

**Nouveau `srv/lib/oauth-to-imposter.ts`** (appelé par `buildConfigFromModel`) : émet trois éléments Imposter par service oauth2 :
1. Resource `POST {tokenPath}` en mode **script GraalVM** : lit `formParams.grant_type/client_id/client_secret`, vérifie contre un store `clients` préchargé, signe le JWT RS256 (lib pure-JS embarquée, voir §8) avec la clé privée lue d'un store `keys` préchargé, `respond().withContent(JSON {access_token,token_type:'Bearer',expires_in,scope})`.
2. Resource `GET {jwksPath}` : réponse statique = `{ keys:[ publicJwk ] }` (fichier `responses/jwks.json`, contentType `application/json`) — pas de script, coût zéro.
3. **Interceptor global** (phase `REQUEST_RECEIVED`, `continueToNext`) validant `requestHeaders.Authorization` : matcher `Exists` + `Matches ^Bearer ` (forme simple — l'extended `requestHeaders {value,operator}` NPE en 4.9.2, cf. `types.ts:56`), puis script GraalVM qui vérifie signature/`exp`/scopes via la clé publique du store ; court-circuit `401`/`403` sinon. Les endpoints `tokenPath`/`jwksPath` sont exclus du gate.

**Clés config Imposter déléguées** : `plugin:rest`, `resources[].response.scriptFile`, `system.stores` (preload `keys`/`clients`), `interceptors[]` (phase, condition, steps script, `continueToNext`), `resources[].matchRule.requestHeaders` (forme simple). Étendre `srv/lib/types.ts` : `ImposterResponse.scriptFile?`, nouvelles interfaces `ImposterInterceptor`, `ImposterStore`. Étendre `model-to-imposter.ts` pour fusionner le bloc oauth quand `authMode=oauth2` (et conserver `apiKey` → bloc `security` existant quand `authMode=apiKey`).

**mTLS (option)** : pas de code data-plane — on génère/documente la configuration de validation de certificat client à la terminaison TLS de l'App Router/CF ; `authMode=mtls` affiche un panneau de consignes + le CA de test généré par `generateKeyPair`.

##### 4. Front Fiori Elements
- **Custom section** `Security` sur l'Object Page `Services` (extension de la section Security existante référencée P36) — Facet → fragment `ext/fragment/SecuritySection`. Contient :
  - **FieldGroup OAuth** annotation-driven (`@UI.FieldGroup`) sur `OAuthConfig` (signingAlg, ttlSeconds, issuer, audience, requiredScopes, tokenPath, jwksPath) + table `@UI.LineItem` sur `OAuthClients`. `authMode` exposé en `@UI.SelectionField` / `@Common.ValueListWithFixedValues` (enum).
  - **Custom control TS** `imposter.lab.admin.ext.control.AccessTester` (extends `sap.ui.core.Control`, wrappe `sap.m.VBox` + `Button` + `CodeEditor` existant) : exécute le **flux complet** — appelle `issueTestToken` (action OData) puis rejoue un `GET` gaté via le proxy `/m/**` avec le header `Authorization: Bearer <token>`, et affiche statut + claims décodés dans le `CodeEditor` (Monaco, réutilisé) en lecture seule.
- **Custom action FE** `@UI.DataFieldForAction` "Generate key pair" (bound `generateKeyPair`) dans la toolbar de la section.
- Réutilise `CodeEditor` (preview token/JWKS), `ApiSection`/`ApiExplorer` inchangés. **Zéro React/freestyle** : tout en composant UI5 TS.

##### 5. Parcours
1. À l'import (ou sur la section Security) l'utilisateur choisit `authMode = oauth2` → `generateKeyPair` s'exécute, `jwksKid`/`publicJwk` peuplés.
2. Il déclare un ou plusieurs `OAuthClients` (clientId, clientSecret, scopes, grantType).
3. `deploy` régénère la config : `/token`, `/.well-known/jwks.json` et l'interceptor de validation sont montés.
4. Dans `AccessTester` il clique "Get token & call" → obtient un JWT, le mock le présente sur une opération gatée → 200 si valide.
5. Il vérifie les cas négatifs (token absent → 401 ; scope manquant → 403 ; clientSecret faux → 401 au /token).
6. Son iFlow CPI consomme `/token` + endpoints exactement comme un vrai fournisseur OAuth2.

##### 6. Critères d'acceptation testables
- `POST /m/<slug>/token` avec `grant_type=client_credentials` + bons `client_id/client_secret` → 200 + JSON `{access_token,token_type:"Bearer",expires_in,scope}` ; le JWT décodé porte `iss/aud/sub/exp/scope` attendus et `header.kid == jwksKid`.
- `client_secret` erroné ou client inconnu → 401 `invalid_client`.
- `GET /m/<slug>/.well-known/jwks.json` → 200 + `{keys:[{kty:"RSA",kid,n,e}]}` ; la clé vérifie la signature du token émis (round-trip cryptographique réussi).
- Opération gatée sans `Authorization` → 401 ; avec Bearer expiré (`exp` passé) → 401 ; avec scope insuffisant vs `requiredScopes` → 403 ; avec token valide → 200.
- `tokenPath`/`jwksPath` jamais gatés (pas de boucle d'auth).
- Golden test du transform : `buildConfigFromModel` avec `authMode=oauth2` produit les 2 resources + 1 interceptor + preload stores `keys`/`clients`, idempotent.
- `authMode=apiKey` conserve exactement le bloc `security` existant (non-régression).

##### 7. Lots S/M/L + phase (phase 2)
- **S** : `extend Services.authMode` + `OAuthConfig`/`OAuthClients` + `generateKeyPair` (Node crypto) + FieldGroup/LineItem annotation-driven + JWKS statique servi.
- **M** : `oauth-to-imposter.ts` (resource `/token` scriptée + signature JWT GraalVM + stores preload), extension `types.ts`/`model-to-imposter.ts`, `issueTestToken`, golden test.
- **L** : interceptor de validation Bearer (exp/scope/signature) avec 401/403, `AccessTester` (flux complet), grants `jwt_bearer`/`saml2_bearer`, panneau mTLS + CA de test, cas négatifs automatisés.

##### 8. Risques / écueils + add-ons Imposter requis
- **Crypto JWT en GraalVM JS** : pas de `node:crypto`. Add-on requis = **lib pure-JS embarquée** (ex. `jsrsasign` packagée comme fichier de script Imposter) pour signer/vérifier RS256 ; alternative déterministe `HS256` (secret partagé) pour les cas où RS256 pèse trop. À valider sur GraalVM ES2022.
- **Gestion de la clé privée** : ne pas exposer `privateKey` en clair via OData → champ `@UI.Hidden`, `@PersonalData`/restriction de lecture ; en CF, la clé peut être tirée d'un **secret BTP** (variable d'env user-provided) plutôt que persistée. Le store Imposter `keys` est préchargé au boot, non requêtable publiquement.
- **Forme du matcher** : utiliser uniquement la forme simple `requestHeaders: { Authorization: <regex> }` — l'extended `{value,operator}` NPE en Imposter 4.9.2 (cf. `types.ts`). La logique fine (exp/scope) reste dans le script, pas dans le matcher.
- **Exclusion des endpoints d'auth du gate** : ordre interceptor vs ressources à border pour éviter une boucle 401 sur `/token`.
- **mTLS** : dépend de la terminaison TLS CF/App Router ; livré comme configuration documentée + CA de test généré localement, jamais comme connexion à un système tiers.
- **Add-ons Imposter** : scripting GraalVM (`scriptFile`), `system.stores` preload, `interceptors` (phase REQUEST_RECEIVED, continueToNext, court-circuit), matching `requestHeaders` Exists/Matches.

<a id="P69"></a>

#### `P69` — GraphQL Mock first-class — schema SDL -> mock interrogeable + store GraphQL

> Deposez un schema GraphQL (SDL ou introspection) et obtenez un endpoint /graphql mocke qui resout queries et mutations avec des donnees coherentes — le protocole manquant du moat.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **L · plusieurs semaines** — **P2 · le moat**  
**Délègue à** : Imposter store GraphQL (/system/store/graphql) + scripting GraalVM + matching, createMockStore/synthesizeRows reutilises, detect.ts pipeline, custom control UI5 (pas de graphiql React)  
**Risques** : Resolveur GraphQL generique non trivial (champs imbriques) -> commencer par queries plates + mutations simples ; introspection complete a borner.

##### 1. Pitch
Déposez un schéma GraphQL (SDL ou résultat d'introspection) et obtenez un endpoint `/graphql` mocké qui résout queries et mutations contre un store seedé cohérent — le 4e protocole qui complète le moat REST+OData+SOAP, sans écrire de résolveur à la main.

##### 2. Modèle de données CDS (`db/schema.cds`)
Réutilisation maximale de `Services/Endpoints/Responses` ; aucune entité nouvelle requise au MVP, seulement des extensions de types/champs :
```cds
type Protocol   : String enum { rest; soap; odata; graphql };      // + graphql
type SourceKind : String enum { openapi; wsdl; edmx; scratch; graphql }; // + sdl/introspection
extend entity Services with {
  sdl         : LargeString;   // schéma GraphQL source (SDL), miroir de spec/edmx
  graphqlCsn  : LargeString;   // CSN dérivé du SDL (réutilisé par createMockStore)
}
// Endpoints : 1 par field racine. operationId = nom du field ;
//   method = #POST ; path = '/graphql' ; summary = 'query <X>' | 'mutation <X>'.
// On encode le rôle via un champ déjà existant ou un ajout borné :
extend entity Endpoints with { gqlKind : String enum { query; mutation } };
// Erreurs GraphQL : modélisées comme Responses existantes
//   (statusCode 200 + body {"errors":[...]}), matchRule sélectionnant le field.
```
`AdminService.cds` : nouvelle `action importGraphql(name:String, sdl:LargeString) returns ImportResult;` et branchement dans `importSpec` (dispatch après sniff).

##### 3. Backend CAP
- **`srv/lib/detect.ts`** : étendre `SpecKind` → `'graphql'` et `detectSpecKind` : sniffer `type Query`/`type Mutation`/`schema {`/mot-clé `__schema` (introspection JSON). Le pipeline `importSpec` (admin handler) route vers `importGraphql`.
- **`srv/lib/graphql-import.ts`** (nouveau, miroir de `edmx.ts`) : parse SDL (lib `graphql` `parse`/`buildSchema`) → crée `Service(protocol=graphql)` + 1 `Endpoint` par field de `Query`/`Mutation` ; dérive un **CSN-like** (types objet GraphQL → entités, scalaires → champs) persisté dans `graphqlCsn`.
- **Store / état** : réutiliser **`srv/lib/odata-mock.ts createMockStore` + `synthesizeRows`** en alimentant le CSN-like dérivé du SDL → store SQLite in-mem seedé (mêmes lignes synthétiques que pour OData).
- **`srv/lib/model-to-imposter.ts` + `srv/lib/types.ts`** : aujourd'hui `ImposterConfig.plugin` est figé `'rest'` et `ImposterResource` n'a que `method/path/response`. À étendre :
  - `plugin: 'rest' | 'graphql-script'` (on reste plugin `rest` + résolveur script, pas de plugin GraphQL dédié) ;
  - `ImposterResponse` : ajouter `scriptFile?: string` (résolveur GraalVM).
  - Émettre **une seule resource** `POST /graphql` dont la réponse délègue à un **script GraalVM ES2022** (capacité Imposter DÉLÉGUÉE) : le script lit `context.request.body` (query+variables), résout le field racine en lisant le **store GraphQL natif Imposter** (`/system/store/graphql`) ou le store seedé, et `respond().withContent(JSON)`. Les mutations écrivent dans le store ; les erreurs renvoient `{errors:[...]}` via les `Responses` matchées.
- **Clés de config Imposter générées** : `plugin: rest`, `resources[].path: /graphql` `method: POST`, `response.scriptFile: scripts/graphql-resolver.js`, bloc `system.stores` (GraphQL), `security` (apiKey) inchangé. Écriture via `config-writer.ts` existant.
- **Proxy** : `srv/lib/imposter-proxy.ts` `/m/**` sert déjà `/graphql` sans modification.

##### 4. Front Fiori Elements
- **Type EXACT** : *custom section* + *custom control* (TS, zéro graphiql/React).
- **Custom control** `app/admin/webapp/ext/control/GraphqlConsole.ts` (extends `sap.ui.core.Control`) : layout calqué sur `ApiSection` (Splitter) — gauche = `sap.m.TextArea` query + `TextArea` variables ; droite = **réutilisation de `CodeEditor.ts`** (Monaco, mode JSON read-only, prettify déjà présent) pour le résultat. Bouton "Run" POST vers `/m/<basePath>/graphql` via le proxy.
- **Custom section** `app/admin/webapp/ext/fragment/GraphqlConsole.fragment.xml` déclarée dans `manifest.json` à côté de `ApiSection`, avec `"visible"` lié à une expression `protocol === 'graphql'` (les services REST/OData gardent ApiSection).
- **Import** : réutiliser `ext/ImportHandler.ts` + `ImportDialog.fragment.xml` tels quels (drop-anything appelle déjà `importSpec` qui détecte le SDL).
- **Annotations** : aucune nouvelle ; `@UI.LineItem` Services affiche déjà `protocol` (la valeur `graphql` apparaît automatiquement).

##### 5. Parcours utilisateur
1. List Report Projects → "Import spec", glisser un fichier `.graphql`/SDL (ou JSON d'introspection).
2. `detect.ts` sniffe → `importGraphql` crée le Service `protocol=graphql` + un Endpoint par field racine.
3. Ouverture de l'Object Page Service : la section **GraphQL Console** s'affiche (ApiSection masquée).
4. L'utilisateur clique **Generate config** puis **Deploy** (actions existantes) → script résolveur + store écrits dans le config-dir.
5. Dans la console, il tape une query, clique **Run** ; le résultat JSON s'affiche prettifié dans Monaco.
6. Il édite une réponse d'erreur (`Responses` → `{errors:[...]}`) et la mutation met à jour l'état observable via re-query.

##### 6. Critères d'acceptation testables
- `detectSpecKind` renvoie `'graphql'` pour un SDL avec `type Query` et pour un JSON d'introspection ; `'unknown'` sinon (test unitaire `detect`).
- `importGraphql` crée N Endpoints = nombre de fields `Query`+`Mutation` ; `imported` reflète N.
- Config générée : exactement une resource `POST /graphql` avec `scriptFile`, validable par le harness `test/engine`.
- Une query plate (`{ products { id name } }`) retourne 200 + données cohérentes issues du store seedé.
- Une mutation simple modifie l'état : la re-query reflète le changement (store stateful).
- Une query d'un field inconnu retourne `{errors:[{message}]}` (status 200).
- La section GraphqlConsole n'apparaît QUE si `protocol=graphql` ; ApiSection apparaît pour les autres.
- Le bloc `security` apiKey gate aussi `/graphql` (test proxy 401 sans clé).

##### 7. Découpage en lots
- **Lot 1 (S) — Phase 2** : `detect.ts` graphql + `importGraphql` (parse SDL, Endpoints) + extension types CDS. Mock plat sans state.
- **Lot 2 (M) — Phase 2** : `graphql-import.ts` SDL→CSN-like + réutilisation `createMockStore/synthesizeRows` ; résolveur GraalVM générique pour **queries plates** ; émission config (`model-to-imposter`/`types`/`config-writer`).
- **Lot 3 (M) — Phase 2** : mutations simples (write store), erreurs GraphQL via `Responses`, store GraphQL natif Imposter.
- **Lot 4 (L) — Phase 3** : front `GraphqlConsole` (custom control + section + manifest), champs imbriqués/variables, `@Common.QuickInfo`.

##### 8. Risques / écueils + add-ons
- **Résolveur générique non trivial** : champs imbriqués / `$expand`-like → MVP limité aux queries plates + mutations simples (cf. `risks` du brief), itérer ensuite.
- **Introspection complète** volumineuse → borner aux types nommés du schéma utilisateur.
- **`ImposterConfig.plugin` figé `'rest'`** et `ImposterResource` sans `scriptFile` → modifs de types/`model-to-imposter` à faire proprement (couvrir REST existant par non-régression).
- **Add-ons Imposter requis** : scripting **GraalVM ES2022** (résolveur), **store GraphQL** `/system/store/graphql`, capture/stores in-mem (état). Aucun service BTP nouveau ; persistance store in-mem comme l'OData mock actuel (pas de Redis au MVP).
- **Doctrine** : aucun React/graphiql (console = control UI5 + Monaco wrappé) ; rendu GraphQL **délégué** à Imposter (script + store), CAP se limite à import/CSN/config — ordre anti-maintenance respecté (1 Imposter, 2 CAP, 4 extension FE, 5 lib wrappée).

<a id="P70"></a>

#### `P70` — Self-Host & Offline Mode — export 'docker-compose up' + devcontainer air-gapped (edge SAP on-prem)

> Un bouton 'Export self-host bundle' produit un docker-compose + configs qui font tourner control-plane CAP + Imposter en local/offline, sans dépendance BTP.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : config-writer/buildConfigFromModel existants, image Imposter conteneurisee (deploy/imposter deja present), SERVE_UI_DIST + degradation offline CodeEditor, profils cds (sqlite fichier), FE custom action + Blob  
**Risques** : Parite engine local vs CF (versions Imposter) ; bundling offline des libs CDN augmente le poids ; secrets/.env a ne pas committer.

##### 1. Pitch
Un bouton **"Export self-host bundle"** produit un `.zip` contenant `docker-compose.yml` + config-dir Imposter matérialisé + `.devcontainer` + `.env`, qui fait tourner control-plane CAP **et** data-plane Imposter en local/offline, sans BTP — pour les paysages on-prem/air-gapped (banque, défense, datacenter client) ou un poste de dev déconnecté. Le mock reste **pur et autonome** : il ne se connecte à aucun système externe, le bundle ne fait que rendre portable le couple CAP+Imposter déjà existant.

##### 2. Modèle CDS (pseudo-CDS)
Aucune nouvelle entité de runtime. On réutilise l'agrégat `Projects -> Services -> Endpoints -> Responses -> ConfigVersions`. Seules des **actions** et un type de retour s'ajoutent à `AdminService`.

```cds
// srv/admin-service.cds — extension
extend service AdminService with {
  // bound sur Projects : produit le bundle complet (base64) + manifeste
  action exportSelfHost(
    imposterTag : String default 'latest',   // épingle la version moteur (parité)
    persistence : String enum { sqliteFile; inMem } default 'sqliteFile',
    includeDevcontainer : Boolean default true
  ) returns SelfHostBundle;

  // optionnel : prévisualiser le docker-compose seul (texte) avant download
  action previewSelfHostCompose() returns LargeString;
}

type SelfHostBundle {
  fileName  : String;        // imposter-lab-<slug>.zip
  mimeType  : String;        // application/zip
  contentB64: LargeString;   // bundle zippé en base64 (téléchargé via Blob FE)
  integrity : String(64);    // SHA-256 du zip (intégrité, réutilise pattern Mock Pack)
  manifest  : LargeString;   // JSON : slug, protocoles, nb services/endpoints, imposterTag, schemaVersion
}
```
- `ConfigVersions` : le bundle embarque la `revision`/`configYaml` courante pour traçabilité (note = "exported self-host").
- Champ existant `Services.spec/edmx/csn` réutilisé pour re-matérialiser le config-dir hors-ligne.

##### 3. Backend CAP
- **Handler** : `srv/admin-service.ts` -> `on('exportSelfHost', Projects, ...)`. Deep-read CQN de l'agrégat (`Project` + `Services` + `Endpoints` + `Responses`).
- **Capacité DÉLÉGUÉE** : `srv/lib/config-writer.ts::writeServiceConfig` + `srv/lib/model-to-imposter.ts::buildConfigFromModel` (et `openapi-to-imposter.ts`/`edmx.ts` selon `protocol`) pour matérialiser le **config-dir Imposter** identique à celui servi en CF. Aucune nouvelle logique de génération.
- **Nouveau fichier** : `srv/lib/selfhost-bundle.ts` :
  - `materializeConfigDir(project)` -> écrit le config-dir en répertoire temporaire via le writer existant (réutilise les invariants d'écriture atomique).
  - `renderCompose({imposterTag, persistence})` -> template `docker-compose.yml` (string, pas de lib lourde) : service `controlplane` (image CAP, `CDS_ENV`/profil), service `imposter` (image `outofcoffee/imposter:<tag>`, volume `./config:/opt/imposter/config`, port mappé), variable `IMPOSTER_URL=http://imposter:8080` reliant les deux (mirroir de `deploy/imposter/start.sh`).
  - `renderEnv()` -> `.env` (port, `SERVE_UI_DIST=1`, `CDS_REQUIRES_DB_KIND=sqlite` + fichier si `persistence=sqliteFile`, `OFFLINE_ASSETS=1`) avec valeurs **placeholder** pour les secrets (apiKey régénérable) — jamais de secret en clair.
  - `renderDevcontainer()` -> `.devcontainer/devcontainer.json` (image Node + features, `postCreate: npm ci`) pour BAS/VS Code air-gapped.
  - `zipBundle(dir)` -> zip en mémoire + SHA-256, retour base64.
- **Clés config Imposter** (dans le bundle, pas de connexion sortante) : `plugin` (openapi/rest/soap), `basePath`, `resources[].response`, blocs `security` (apiKey local), `validation` OpenAPI native — tous **self-contained**.
- **Runtime offline** : profil `cds` `[sqlite-file]` (persistance fichier sans HANA) ; servir les assets front bundlés localement quand `OFFLINE_ASSETS`/`SERVE_UI_DIST` actif.

##### 4. Front Fiori Elements
- **Type EXACT** : *custom action* (FE `@UI.DataFieldForAction` via `manifest.json controlConfiguration` du **List Report Projects**), libellé "Export self-host".
- **Composant TS** : nouveau handler standalone `app/admin/webapp/ext/SelfHostHandler.ts` (namespace `imposter.lab.admin.ext`), **calqué sur** `ImportHandler.ts` :
  - ouvre un `sap.m.Dialog` (fragment) avec : `Select imposterTag`, `Select persistence (sqliteFile|inMem)`, `CheckBox includeDevcontainer`, et un **`@Common.ValueList`** non requis — pas de lib externe.
  - appelle `exportSelfHost` via `ODataModel`/`ActionBinding`, vérifie `integrity` (SHA-256) côté client, décode `contentB64` -> `Blob` -> `URL.createObjectURL` -> download (même pattern Blob que l'export Mock Pack).
- **Réutilisation** : `CodeEditor.ts` (Monaco wrappé, avec sa dégradation textarea offline déjà amorcée) pour un onglet **preview** du `docker-compose.yml` via `previewSelfHostCompose` ; pas de nouvel `ApiExplorer`/`ApiSection` requis.
- Aucune `@UI.LineItem` nouvelle ; visibilité de l'action : toujours active sur une ligne `Projects` sélectionnée.

##### 5. Parcours
1. List Report Projects : l'utilisateur sélectionne un projet, clique "Export self-host".
2. Dialog : choisit `imposterTag` (épinglage parité), `persistence`, `includeDevcontainer` ; (option) prévisualise le compose dans le CodeEditor.
3. Le handler CAP deep-read l'agrégat, matérialise le config-dir (writer existant), template compose/.env/devcontainer, zippe + hash.
4. Le navigateur télécharge `imposter-lab-<slug>.zip` ; le manifeste affiche protocoles + nb endpoints + tag avant download.
5. Hors-ligne : `docker-compose up` -> CAP + Imposter démarrent localement, le mock répond sur `/m/**` exactement comme en CF, persistance SQLite fichier, assets servis localement.

##### 6. Critères d'acceptation testables
- `exportSelfHost` sur un projet REST+OData+SOAP retourne un zip dont l'extraction contient : `docker-compose.yml`, `config/<slug>/*-config.yaml` + fichiers de réponse, `.env`, `.devcontainer/devcontainer.json`.
- `integrity` retourné = SHA-256 recalculé sur le zip (test backend).
- Le config-dir exporté est **byte-identique** (à l'ordre près) à celui produit par `writeServiceConfig` pour le même projet (test de parité writer).
- `docker-compose up` sur le bundle démarre les deux services ; un `GET` sur un endpoint mocké renvoie la **même** réponse (status/body/délai) qu'en CF (smoke test, calqué sur `deploy/smoke.sh`).
- Avec `persistence=sqliteFile`, redémarrer le conteneur CAP conserve l'état du store OData (test stateful).
- Aucun secret en clair dans `.env` (valeurs placeholder/regénérables) ; le bundle ne contient aucune URL externe sortante (assert grep).
- Mode offline : Monaco indisponible -> CodeEditor dégrade en textarea sans erreur console.

##### 7. Lots S/M/L + phase
**Taille globale : M. Phase 3.**
- **S** : `selfhost-bundle.ts` (rendu compose/.env via templates string) + action `exportSelfHost` + zip/SHA-256 ; tests de parité writer.
- **M** : `SelfHostHandler.ts` + dialog FE + download Blob ; `previewSelfHostCompose` + preview CodeEditor ; profil `cds` sqlite-fichier ; `.devcontainer`.
- **L** : durcissement offline complet (bundling local des assets CDN front, fallback hors-ligne généralisé), smoke test conteneurisé en CI, épinglage multi-versions du moteur.

##### 8. Risques / écueils + add-ons Imposter requis
- **Parité moteur local vs CF** : le tag Imposter du bundle doit correspondre à la version servie en CF (4.9.2) -> exposer `imposterTag` (défaut épinglé, pas `latest` en prod) ; documenter la contrainte JRE/JDK déjà connue de `start.sh`.
- **Poids du bundle offline** : embarquer Monaco/assets localement gonfle le zip -> rendre l'inclusion des assets optionnelle (flag), s'appuyer sur la dégradation textarea du CodeEditor par défaut.
- **Secrets/.env** : ne jamais committer ni embarquer de clé réelle -> placeholders + `.gitignore` généré dans le bundle.
- **Add-ons Imposter requis** : aucun add-on de connexion externe. On réutilise tel quel les plugins openapi/rest/soap, la `security` apiKey locale, la `validation` OpenAPI native et les stores in-mem/sqlite. Le bundle est strictement **self-contained et déterministe** : aucune cible externe, aucun appel sortant.

<a id="P71"></a>

#### `P71` — PII Guardrails — classification, masquage et retention RGPD transverses sur tout payload stocke

> Imposter Lab detecte et masque automatiquement les donnees personnelles (IBAN, email, nom, n SIRET) dans les bodies stockes et les logs, avec retention configurable — conformite by design.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **M · 1–2 semaines** — **P3 · team & scale**  
**Délègue à** : Imposter Datafaker (pseudonymisation deterministe), sap-presets.ts (P04) en detection inverse, CAP after-handlers + scheduling (retention), FE annotation-driven + Criticality, RequestEvents (P54)  
**Risques** : Faux positifs/negatifs de classification -> politiques editables + mode revue ; masquage coherent sur $expand OData ; ne pas casser les tests de format (masquer en gardant la forme).

> Catégorie : Complétude (angles manquants) · taille **M** · phase **3** · composite 15
> Prérequis (autres tranches) : **P54** (entité `RequestEvents` + capture trafic) et **P04** (`srv/lib/sap-presets.ts`, presets fake-data SAP). À défaut, livrer un mode dégradé sur `Responses.body` seul, sans capture de trafic.

##### 1. Pitch
Imposter Lab détecte et masque automatiquement les données personnelles (IBAN, email, nom, SIRET, LIFNR) dans les bodies stockés et les logs, avec une rétention configurable par politique — conformité RGPD *by design*, déléguée à Datafaker et aux annotations.

##### 2. Modèle de données CDS (db/schema.cds)
Réutilise `Projects`, `Responses` et `RequestEvents` (P54) ; AJOUTE une composition `PiiPolicies` sous `Projects` + champs de marquage.
```cds
// AJOUT sous entity Projects
piiPolicies : Composition of many PiiPolicies on piiPolicies.project = $self;

entity PiiPolicies : cuid, managed {
  project      : Association to Projects @mandatory;
  scope        : String(120);                 // service slug ou '*' (tout le projet)
  fieldPattern : String(200) @mandatory;       // regex sur nom de champ OU jsonPath
  action       : PiiAction default #mask;
  ttlDays      : Integer default 0;            // 0 = pas de purge
  enabled      : Boolean default true;
}
type PiiAction : String enum { mask; hash; redact; keep; pseudonymize; }

// EXTENSION marquage à l'ingestion
extend entity Responses     with { piiFields : LargeString; }  // JSON: jsonPaths détectés
extend entity Services      with { piiSafe : Boolean default false; }  // badge de conformité
// RequestEvents (P54) : extend with { piiRedacted : Boolean; }
```
Actions (srv/admin-service.cds, sur `Services`) : `classifyPii() returns Services` (force la reclassification) ; `compliance() returns LargeString` (rapport exportable). Action `purgePii()` non exposée — déclenchée par scheduler.

##### 3. Backend CAP
- **`srv/lib/pii-classify.ts` (NOUVEAU)** : `classify(body|csn|spec) -> {jsonPath, kind, suggestedAction}[]`. Heuristique = presets SAP **inversés** (réutilise `sap-presets.ts` de P04 : regex bukrs/werks/matnr/lifnr/IBAN/email/nom). Appelé depuis les handlers `importSpec`/`applySpec`/`importEdmx` (srv/admin-service.ts) pour peupler `Responses.piiFields` et lever `Services.piiSafe`.
- **after-READ handlers (srv/admin-service.ts)** : sur `Responses` et `RequestEvents`, applique la politique au rendu — `mask` (garde la **forme**, ex. `FR76****`), `redact` (vide), `hash` (sha256 tronqué), `pseudonymize`. Capacité **déléguée** : pseudonymisation déterministe via **Datafaker Imposter** avec `seed = hash(valeur)` (mêmes entrées → mêmes sorties fake, cohérence préservée). Pour le stockage permanent (logs/RequestEvents capturés), redaction au write-handler, pas seulement à l'affichage.
- **Config Imposter générée (srv/lib/model-to-imposter.ts + config-writer.ts)** : émettre un **interceptor** `RESPONSE_SENT`/capture qui pseudonymise via `${fake...}` (seed déterministe) avant journalisation, plus la config `validation` inchangée. Clés : `interceptors[].capture`, `system.stores`, expressions `${fake...}` Datafaker.
- **Rétention** : job `cds.spawn`/scheduling (`@sap/cds` `cds.on('served')` + interval, ou MTX scheduler en prod) qui purge `RequestEvents`/bodies dont `createdAt + ttlDays < now()` selon chaque `PiiPolicy`.

##### 4. Front Fiori Elements
- **Custom section** « Compliance » sur l'Object Page Service — table **annotation-driven** `@UI.LineItem` sur `PiiPolicies` (champs scope/fieldPattern/action/ttlDays/enabled), montée dans `app/admin/webapp/manifest.json` (`targets > ServicesObjectPage > controlConfiguration > content/body/sections`, même mécanique que la section API ligne 167). `@Common.ValueList` sur `action` (enum `PiiAction`).
- **Badge de conformité** : `@UI.DataPoint` + `@UI.Criticality` sur `Services.piiSafe` dans les `@UI.HeaderFacets` (vert = PII-safe) et colonne du List Report. **Zéro custom control** pour la table.
- **Aperçu rapport** : bouton `compliance()` (**custom action FE**, pattern `ext/ImportHandler.ts`) ouvrant le rapport markdown en lecture seule via le **`CodeEditor` Monaco existant** (`ext/control/CodeEditor.ts`, mode read-only) + export fichier.
- Marquage des champs sensibles dans la section API : surbrillance optionnelle réutilisant `ApiSection`/`CodeEditor` (déco des jsonPath de `piiFields`). Pas de React, pas de freestyle.

##### 5. Parcours utilisateur
1. L'utilisateur importe un spec / le mock capture du trafic réel (P54).
2. `pii-classify.ts` marque automatiquement les champs sensibles ; `Services.piiSafe` passe au vert, badge affiché.
3. Object Page → section **Compliance** : l'utilisateur revoit les politiques détectées, ajuste `action` (mask/hash/redact/pseudonymize/keep) et `ttlDays`.
4. À l'affichage des `Responses`/`RequestEvents`, les valeurs sont masquées selon la politique ; la pseudonymisation reste cohérente entre lignes.
5. Le scheduler purge périodiquement les bodies expirés.
6. L'utilisateur clique **« Rapport de conformité »** → aperçu Monaco + export pour audit.

##### 6. Critères d'acceptation testables
- Un body contenant un IBAN/email valide est détecté à l'import → une `PiiPolicy` (ou `Responses.piiFields`) est créée ; `piiSafe = true`.
- À l'affichage, `action=mask` rend `FR76 3000 1007 ****` (forme préservée, longueur/format intacts → ne casse pas les tests de format).
- `action=pseudonymize` : deux occurrences de la même valeur source produisent **la même** valeur fake (déterminisme Datafaker via seed=hash).
- `action=redact` : la valeur n'est ni en base (write) ni dans les logs.
- Une `PiiPolicy ttlDays=7` purge les `RequestEvents` de plus de 7 jours au tick suivant (test sur scheduler mocké).
- `compliance()` retourne un rapport listant champs sensibles × action × scope, exportable.
- `keep` désactive tout masquage sur le champ ciblé.

##### 7. Découpage en lots
- **Lot 1 (S, phase 3)** : schema (`PiiPolicies`, extends), `pii-classify.ts` (détection regex via sap-presets inversés), marquage à l'import, section Compliance annotation-driven + badge `@UI.Criticality`.
- **Lot 2 (M, phase 3)** : after-READ masquage (mask/hash/redact) + pseudonymisation Datafaker déterministe + interceptor Imposter dans `model-to-imposter.ts`.
- **Lot 3 (M, phase 3)** : job de rétention (scheduling) + rapport `compliance()` exportable + aperçu Monaco. Dépend de P54 pour la capture de trafic.

##### 8. Risques / écueils + add-ons
- **Faux positifs/négatifs** de classification → politiques éditables + `action=keep` + mode revue ; ne jamais masquer sans politique persistée.
- **Cohérence sur `$expand` OData** : le masquage after-READ doit couvrir les entités étendues (handler sur chaque entité projetée, pas seulement la racine).
- **Ne pas casser les tests de format** : `mask` préserve longueur et structure (régex de forme).
- **Pseudonymisation déterministe** dépend du seed Datafaker stable côté Imposter ; vérifier la reproductibilité cross-instance sur CF multi-instance.
- **Add-ons** : Imposter **Datafaker** (`${fake...}` + seed), **interceptors/capture/stores** (redaction au RESPONSE_SENT). Côté BTP : **scheduler** (cds scheduling ou MTX) pour la rétention ; chiffrement au repos HANA en prod. Dépendances inter-tranches : **P54** (RequestEvents) et **P04** (`sap-presets.ts`) à livrer avant ou en parallèle.

Fichiers réels concernés : `db/schema.cds`, `srv/admin-service.cds`, `srv/admin-service.ts`, `srv/lib/pii-classify.ts` (nouveau), `srv/lib/sap-presets.ts` (P04), `srv/lib/model-to-imposter.ts`, `srv/lib/config-writer.ts`, `app/admin/webapp/manifest.json`, `app/admin/webapp/ext/control/CodeEditor.ts`, `app/admin/webapp/ext/ImportHandler.ts`.

<a id="P72"></a>

#### `P72` — Synthetic Data Foundry — generation de jeux de donnees de masse coherents, exportables (CSV/IDoc/JSON)

> Generez 100 000 lignes de Business Partner/Orders referentiellement coherentes et exportez-les en CSV/IDoc/JSON pour charger un S/4 sandbox ou un test de charge externe.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **M · 1–2 semaines** — **P2 · le moat**  
**Délègue à** : synthesizeGraph (P02) + synthesizeRows existants, sap-presets (P04), Datafaker, CAP action + Blob, format export (csv/idoc) en handler pur, FE custom action  
**Risques** : Volumetrie (100k+) -> generation en streaming/batch pour la memoire ; IDoc/flat-file = format SAP precis a curer ; coherence FK sur gros volumes a borner.

##### 1. Pitch
Industrialiser le seed in-memory du provider OData (aujourd'hui 20 lignes déterministes dans `srv/lib/odata-mock.ts`) en une fabrique de données de masse : générer N lignes référentiellement cohérentes par entité et les exporter hors mock en CSV / JSON / IDoc-flat pour charger un S/4 sandbox ou un test de charge. Déterministe par `seed`, donc rejouable et diffable.

##### 2. Modèle de données CDS (`db/schema.cds`)
Étendre `Services` avec une composition `datasets`, et ajouter une entité historisant chaque génération (réutilise `cuid, managed`) :
```cds
entity Services { /* ...existant... */
  datasets : Composition of many Datasets on datasets.service = $self;
}

entity Datasets : cuid, managed {            // sous Services
  service   : Association to Services @mandatory;
  entity_   : String(120) @mandatory;        // nom CSN ciblé (ex: 'mock.A_BusinessPartner')
  count     : Integer default 1000;
  seed      : Integer default 42;            // graine déterministe
  format    : DataFormat default #csv;
  rowsDone  : Integer default 0;             // avancement (streaming)
  checksum  : String(64);                    // SHA-256 du payload généré
  status    : DatasetStatus default #pending;
  artifact  : LargeBinary @Core.MediaType: contentType;  // export téléchargeable
  contentType : String(120);
}
type DataFormat    : String enum { csv; json; idoc; }
type DatasetStatus : String enum { pending; running; done; error; }
```
Action bornée sur `Services` (cf. `srv/admin-service.cds`) :
```cds
action generateDataset(entity_ : String, count : Integer, seed : Integer, format : DataFormat) returns Datasets;
```

##### 3. Backend CAP
- **`srv/admin-service.cds`** : exposer `entity Datasets as projection on db.Datasets;` (@readonly sauf l'action) et déclarer l'action bornée `generateDataset` sur `Services`.
- **`srv/admin-service.ts`** (handler `srv.on('generateDataset', 'Services', ...)`) : charge la CSN persistée du service (`Services.csn`), récupère les `elements` via `entitiesOf`/`csn.definitions[entity]` de `srv/lib/edmx.ts`.
- **Réutilisation directe** : `synthesizeRows(elements, count)` de `srv/lib/odata-mock.ts` est déjà déterministe par index — paramétrer la graine en ajoutant un argument `seed` au signataire (`synthValue(name, el, i, seed)`) plutôt que de réinventer. Cohérence FK (clés étrangères valides) : générer les entités parentes d'abord et tirer les FK dans l'ensemble des clés déjà émises (le « synthesizeGraph » évoqué — à introduire dans `odata-mock.ts` à partir des `Association` du CSN).
- **Nouveau fichier `srv/lib/dataset-export.ts`** : sérialiseurs purs `toCsv(rows, elements)`, `toJson(rows)`, `toIdoc(rows, segmentMap)` (flat-file SAP : segments à largeur fixe / champs tabulés). Renvoie un `Buffer` + calcule le `checksum` SHA-256.
- **Capacité DÉLÉGUÉE** : la génération réutilise le moteur CSN/CAP existant (pas d'interpréteur maison) ; pour de très gros volumes, option « alimenter le store du mock ET exporter en une passe » via `createMockStore` + `INSERT`. **Pas** de nouvelle clé de config Imposter requise (export = artefact CAP, hors data-plane) ; le mock continue de servir via le provider OData existant.
- **Volumétrie** : générer/sérialiser par lots (`for` borné, flush incrémental dans `Datasets.artifact`, mise à jour `rowsDone`) pour borner la mémoire — aligné sur le risque cité.

##### 4. Front Fiori Elements
- **Custom action FE** « Generate dataset » sur l'Object Page `Services` → nouveau composant TS `app/admin/webapp/ext/DatasetHandler.ts`, calqué sur `ImportHandler.ts` (mêmes patterns : `model.bindContext("Services(...)/AdminService.generateDataset(...)")`, `setParameter`, `execute`).
- **Fragment dialog** `ext/fragment/DatasetDialog.fragment.xml` : champs `entity` (Select alimenté par les entités du CSN), `count`, `seed`, `format` (Segmented `csv|json|idoc`).
- **Aperçu** : réutiliser le `CodeEditor` existant (`ext/control/CodeEditor.ts`, prettify JSON) pour afficher un échantillon (premières lignes) avant téléchargement complet.
- **Téléchargement** : récupérer l'artefact via l'URL média OData V4 (`Datasets(<id>)/artifact`) → `sap.ui.core.util.File.save` (Blob), pas de freestyle.
- **Liste** : section/table FE annotation-driven `@UI.LineItem` sur `Datasets` dans l'Object Page Service (`entity_`, `count`, `format`, `status`, `checksum`, `createdAt`) — pur annotation, zéro custom.

##### 5. Parcours utilisateur
1. Importer un EDMX/OData (parcours `importSpec` existant) → `Services.csn` persisté.
2. Ouvrir l'Object Page du Service, cliquer « Generate dataset ».
3. Choisir entité, count, seed, format ; valider.
4. Le handler crée un `Datasets` (status `running`), génère par lots, calcule le checksum, passe à `done`.
5. Aperçu dans le `CodeEditor` ; bouton « Download » récupère l'artefact (CSV/JSON/IDoc).
6. Re-générer avec le même seed → octets identiques (rejouable/diffable).

##### 6. Critères d'acceptation testables
- `generateDataset(entity,count=1000,seed=42,format=csv)` produit 1000 lignes ; deux appels même seed → `checksum` identique.
- FK : chaque valeur d'association référence une clé existante de l'entité parente (0 orphelin).
- Format CSV : header = noms d'éléments CSN, 1000 lignes, parsable par un lecteur CSV standard.
- Format JSON : tableau valide, re-prettifié par `CodeEditor` sans erreur.
- Format IDoc : segments largeur/délimitation conformes au mapping curé (test sur 1 type pilote, ex. `DEBMAS`).
- Volumétrie : `count=100000` termine sans dépassement mémoire (lots), `rowsDone` progresse.
- Téléchargement renvoie `contentType` correct et l'artefact persisté en base.

##### 7. Découpage en lots
- **Lot S — Génération + export CSV/JSON** (phase 2) : entité `Datasets`, action `generateDataset`, `dataset-export.ts` (csv/json), seed dans `synthesizeRows`, custom action + dialog FE, download. Cœur livrable.
- **Lot M — Cohérence référentielle (synthesizeGraph)** (phase 2) : génération multi-entités ordonnée par FK dans `odata-mock.ts`, presets SAP métier-crédibles.
- **Lot L — Export IDoc/flat-file + volumétrie streaming** (phase 2→3) : templater IDoc curé par type, génération/sérialisation par batch, barre de progression (`rowsDone`).

##### 8. Risques / écueils + add-ons
- **Volumétrie 100k+** : risque mémoire → génération/écriture par lots obligatoire ; envisager streaming de l'artefact plutôt que tout en `LargeBinary`.
- **Format IDoc** : structure SAP précise (segments, champs, longueurs) à curer type par type → livrer 1 type pilote, étendre ensuite.
- **Cohérence FK** sur gros volume : borner la cardinalité, indexer les clés parentes en mémoire.
- **Persistance artefacts lourds** : sur BTP, préférer **HANA Cloud** (LargeBinary) ou **Object Store BTP** plutôt que SQLite ; sinon TTL/purge des `Datasets`.
- **Add-ons BTP** : Object Store service (artefacts volumineux) optionnel ; aucun add-on Imposter requis (export hors data-plane). Reste 100% dans la doctrine : backend CAP, FE + extensions composant TS, réutilisation de `synthesizeRows`/`edmx.ts`/`CodeEditor`, zéro React/freestyle.

<a id="P73"></a>

#### `P73` — Data-Plane Sentinel — watchdog, auto-redeploy et reconciliation control-plane<->Imposter apres restart CF

> Si le moteur Imposter crashe ou que Cloud Foundry recycle son conteneur, Imposter Lab le detecte, re-pousse toutes les configs live et reconcilie l etat — zero mock fantome.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **M · 1–2 semaines** — **P2 · le moat**  
**Délègue à** : Imposter /system/status + /healthz, config-writer/deploy existants, ConfigVersions immuables (source de verite), CAP scheduling/job, FE @UI.DataPoint/Criticality  
**Risques** : Tempete de redeploy au boot (debounce/backoff) ; multi-instance Imposter sur CF (sonder chaque instance) ; eviter de boucler sur un moteur durablement KO (circuit breaker).

##### 1. Pitch
Quand le moteur Imposter crashe ou que Cloud Foundry recycle son conteneur (état in-mem perdu), un Sentinel côté control-plane le détecte, re-pousse toutes les configs `live` depuis la source de vérité (DB) et réconcilie l'état — zéro mock fantôme, zéro intervention manuelle.

##### 2. Modèle de données CDS (db/schema.cds)
Réutilise `Services.status`, `ConfigVersions` (snapshots immuables = source de vérité). À AJOUTER :
```cds
/** Snapshot périodique de l'état de réconciliation data-plane (audit, KPI). */
entity EngineHealth : cuid, managed {
  checkedAt     : Timestamp;
  engineUp      : Boolean;          // /healthz + /system/status atteignables
  servedCount   : Integer;          // configs réellement servies par le moteur
  expectedCount : Integer;          // Services status=live attendus
  drifted       : Integer;          // |expected \ served| (services manquants)
  reconciled    : Integer;          // services re-déployés ce cycle
  durationMs    : Integer;
  note          : String(400);      // ex: "CF restart détecté, 4 redeploy"
}
// ÉTENDRE Services (drift par service, pour LineItem/Criticality) :
extend entity Services with {
  lastDeployedRevision : Integer;   // révision ConfigVersions effectivement poussée
  driftState : String enum { ok; missing; orphan; unknown } default #unknown;
}
type Status : String enum { draft; live; error; degraded };  // ÉTENDRE: degraded = drift détecté non encore réconcilié
```
admin-service.cds — AJOUTER :
```cds
@readonly entity EngineHealth as projection on db.EngineHealth;
// action non liée (niveau service) : réconciliation manuelle full-estate
action reconcileAll() returns EngineHealth;
// action liée Services : forcer le redeploy d'un service dérivé
extend ... Services actions { action reconcile() returns Services; }
```

##### 3. Backend CAP (srv/lib/*, srv/admin-service.ts)
- **NOUVEAU `srv/lib/sentinel.ts`** : cœur du watchdog. Exporte `reconcile(deps)` pur/testable :
  1. `probeEngine(IMPOSTER_URL)` → `GET {IMPOSTER_URL}/system/status` (liste des plugins/configs servis) + `GET {IMPOSTER_URL}/healthz` ; renvoie `{ engineUp, servedSlugs }`.
  2. `expectedServices()` → `SELECT slug FROM Services WHERE status IN ('live','degraded')` joint à la dernière `ConfigVersions`.
  3. diff `expected \ served` = **missing** (à redéployer), `served \ expected` = **orphan** (mock fantôme → log/alerte).
  4. pour chaque missing : régénère via `buildConfigFromModel` + `writeServiceConfig`/`regenerateConfigDir` (réutilise **config-writer.ts**, `CONFIG_ROOT`) — pas de logique nouvelle, on rappelle le pipeline `deploy()` existant.
  5. INSERT un `EngineHealth` snapshot.
- **Boucle** : dans `srv/server.ts`, sur `cds.on('served')`, démarrer `setInterval` (intervalle `SENTINEL_INTERVAL_MS`, défaut 30s ; idéalement `cds.eval`/scheduler si dispo). **Debounce/backoff** réutilise `debounce()` déjà exporté par config-writer.ts. Un **circuit-breaker** (compteur d'échecs consécutifs) coupe les redeploys si le moteur est durablement KO, à l'image de `ImposterSupervisor` (back-off `backoffMs * n`, `maxRestarts`) dans **supervisor.ts** — réutiliser la même logique d'état.
- **Handlers** dans `srv/admin-service.ts` : `this.on('reconcileAll', () => sentinel.reconcile(...))` et `this.on('reconcile', Services, ...)`. Le redeploy par service réutilise tel quel `onDeploy()` (qui fait déjà `writeServiceConfig` + `UPDATE status='live'`).
- **Capacité Imposter DÉLÉGUÉE** : détection via `/system/status` et `/healthz` (aucune santé recalculée à la main) ; auto-reload moteur via `imposter up --auto-restart` (le moteur recharge dès que le config-dir est réécrit). Clés de config Imposter générées : aucune nouvelle (on régénère les configs existantes via le générateur).

##### 4. Front Fiori Elements (app/admin)
- **Type EXACT** : (a) **custom section** "Data-plane health" sur l'Object Page Services (ajoutée dans `manifest.json` à côté de la section `ApiSection` existante, pattern `sections.HealthSection.template`) ; (b) **custom action** "Reconcile" (FE action liée → `Services.reconcile`, pattern de `ImportHandler.ts`).
- **Composant TS** : `app/admin/webapp/ext/control/HealthPanel.ts` (custom control borné `extends Control`) rendant les KPI (engineUp, servedCount/expectedCount, drift) + table des services dérivés. RÉUTILISE le pattern de wrapping de `CodeEditor.ts`/`ApiExplorer.ts`. La logique d'action reprend `ImportHandler.ts` (bind `AdminService.reconcileAll()`, toast).
- **Annotations (app/admin/annotations.cds, app/annotations.cds)** : sur `EngineHealth` → `@UI.DataPoint#Drift` (Value=drifted, `@UI.Criticality` : 0=vert, >0=orange, engineUp=false=rouge), `@UI.HeaderFacets`/`@UI.LineItem` pour servedCount/expectedCount/checkedAt ; sur `Services` → colonne `@UI.Criticality` liée à `driftState` dans la `@UI.LineItem` du List Report (le mock dérivé ressort visuellement). KPI déclaratifs = zéro rendu custom.
- Zéro React, zéro freestyle. Préférence annotation > custom control borné.

##### 5. Parcours utilisateur
1. CF recycle le conteneur Imposter (état in-mem perdu) ; les mocks `live` ne répondent plus via `/m/**`.
2. Le Sentinel (intervalle 30s) sonde `/system/status` → détecte `servedCount=0` vs `expectedCount=N` → drift.
3. Il régénère le config-dir depuis la DB + ConfigVersions et écrit atomiquement (config-writer) ; le moteur recharge (`--auto-restart`).
4. Un snapshot `EngineHealth` est inséré ; les services réconciliés repassent `live`, les orphelins éventuels sont loggés/alertés.
5. L'intégrateur ouvre l'app : le List Report montre tous les services verts ; l'Object Page affiche "Dernière réconciliation : il y a 12s, 0 dérive".
6. En cas de doute, il clique **Reconcile** (action) → réconciliation immédiate + toast.

##### 6. Critères d'acceptation testables
- Après suppression manuelle du config-dir + restart simulé du moteur, au cycle suivant tous les `Services status=live` redeviennent servis (`servedCount == expectedCount`) sans action manuelle.
- `reconcile()` de sentinel.ts est **pur/injectable** (probe + writer mockés, comme `Spawner` injectable dans supervisor.ts) et couvert par un test unitaire (missing→redeploy, orphan→log, engineDown→no-op).
- Moteur durablement KO ⇒ le circuit-breaker arrête les redeploys après `maxRestarts`, n'insère qu'un `EngineHealth{engineUp:false}` par cycle, et ne boucle pas.
- Burst de saves/restart ⇒ le `debounce` produit **un seul** cycle de régénération (pas de tempête de redeploy).
- `GET /admin/EngineHealth` renvoie les snapshots ; `@UI.Criticality` passe rouge quand `engineUp=false`.
- `reconcileAll()` est gardée admin (`@requires`/`@restrict`).

##### 7. Découpage en lots
- **Lot 1 (S, phase 2)** : `sentinel.ts` (probe + diff + reconcile pur) + tests ; action `reconcileAll()` + handler ; entité `EngineHealth`. *Valeur : réconciliation manuelle fonctionnelle.*
- **Lot 2 (M, phase 2)** : boucle `setInterval` dans server.ts + debounce + circuit-breaker (réutilise supervisor.ts) ; `Services.reconcile` + extension `driftState`/`lastDeployedRevision`/status `degraded`. *Valeur : auto-redeploy after CF restart.*
- **Lot 3 (S, phase 2)** : front — custom section + `HealthPanel.ts` + annotations `@UI.DataPoint`/`@UI.Criticality` + custom action "Reconcile". *Valeur : observabilité + bouton.*

##### 8. Risques / écueils + add-ons
- **Tempête de redeploy au boot** : tous les services manquants d'un coup → batcher via `regenerateConfigDir` (un seul wipe+rewrite) + `debounce` 300-500ms (déjà fourni).
- **Multi-instance Imposter sur CF** : `/system/status` ne sonde qu'une instance derrière le routeur → sticky session ou sonder chaque instance via l'API CF ; à défaut, **dégrader** (best-effort, snapshot indicatif) — risque noté dans la proposition.
- **Boucle sur moteur KO** : circuit-breaker obligatoire (état `failed` comme supervisor.ts), sinon redeploys infinis.
- **FS éphémère CF** : la régénération depuis DB est précisément la parade (invariant config-writer.ts "DB = source de vérité").
- **Add-ons Imposter** : `imposter up --auto-restart` + endpoints `/system/status` (déjà exposés), proxy `/m/**` et `/healthz` existants — aucun add-on payant.
- **Services BTP** : aucun service nouveau requis pour le cœur ; *optionnel* l'API Cloud Foundry (scope multi-instance) et le scheduler CAP si l'on remplace `setInterval` par un job managé. Pas de dépendance XSUAA au-delà de l'auth existante.

<a id="P74"></a>

#### `P74` — IDoc & Flat-File Partner Mock — simuler un partenaire IDoc/EDI legacy SAP (XML et largeur fixe)

> Mockez un partenaire IDoc S/4 : recevez un IDoc_InboundAsync SOAP ou un flat-file a largeur fixe et repondez avec un ALEAUD/status realiste — l integration legacy que personne ne mocke.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **L · plusieurs semaines** — **P4 · vision**  
**Délègue à** : Imposter plugin soap (WSDL IDoc + xPath + withSoapFault) + scripting GraalVM (parse flat-file) + capture/stores + steps remote, presets SAP (P04), SoapTryIt (P34), callbacks (P44)  
**Risques** : Structures IDoc tres verboses a parser ; flat-file a largeur fixe = layout precis a curer ; correlation DOCNUM async robuste ; perimetre a borner aux IDoc courants (ORDERS/INVOIC/DESADV).

##### 1. Pitch
Mockez un partenaire IDoc S/4 : recevez un `IDoc_InboundAsync` SOAP **ou** un flat-file à largeur fixe et répondez un acknowledgment `ALEAUD`/STATUS réaliste, avec corrélation `DOCNUM` — l'intégration legacy que personne d'autre ne mocke.

##### 2. Modèle CDS (db/schema.cds)
Réutilise `Services`/`Endpoints`/`Responses`/`ConfigVersions`. **Aucune nouvelle entité de tête** ; on étend l'existant et on ajoute deux compositions filles.

```cds
// SourceKind : ajouter 'idocWsdl' et 'segmentDef'
type SourceKind : String enum { openapi; wsdl; edmx; idocWsdl; segmentDef; scratch };

extend entity Services with {
  idocStyle  : IdocStyle;            // null => service SOAP normal
}                                    // protocol reste #soap (réutilise plugin soap Imposter)
type IdocStyle : String enum { soapXml; flatFixed };

extend entity Endpoints with {
  idocType      : String(30);        // ORDERS05, INVOIC02, DESADV01...
  segmentLayout : LargeString;       // JSON: flat-file => offsets ; SOAP => carte xPath segments
  segments      : Composition of many IdocSegments on segments.endpoint = $self;
}

entity IdocSegments : cuid {         // aperçu structurel (table annotation-driven)
  endpoint : Association to Endpoints @mandatory;
  seq      : Integer;
  segName  : String(30);             // E1EDK01, E1EDP01...
  fieldName: String(30);
  offset   : Integer;  length : Integer;   // flat-file fixed-width
  xpath    : String(400);            // SOAP variant
  presetKey: String(30);             // mapping presets SAP (P04): BUKRS/MATNR/LIFNR...
}

extend entity Responses with {
  ackKind  : AckKind;                // type d'accusé renvoyé
  correlationKey : String(60);       // ex 'DOCNUM' capturé puis rejoué dans l'ack
}
type AckKind : String enum { aleaud; status; soapFault; none };
```
`segmentLayout` JSON typique (flat) : `{"recordType":{"offset":0,"length":5},"fields":[{"name":"BELNR","offset":5,"length":10,"preset":"belnr"}]}`.

**AdminService (srv/admin-service.cds)** — actions ajoutées :
- `importSpec(name, content)` **étendu** (sniff IDoc, voir §3) ; pas de nouvelle action d'import nécessaire.
- `action generateAck(idocType: String, segments: many IdocSegments) returns Responses;` (bound `Endpoints`) — génère la Response ALEAUD/STATUS pré-remplie.
- `action tryIdoc(payload: LargeString, contentType: String) returns LargeString;` (bound `Services`) — envoie un IDoc d'essai via le proxy `/m/**` et retourne la réponse/ack (réutilise gate `X-Api-Key`).
- `action parseFlatPreview(payload: LargeString) returns LargeString;` (bound `Endpoints`) — découpe par offsets côté CAP pour le preview (le runtime reste délégué à Imposter).

##### 3. Backend CAP
**detect.ts** — étendre `detectSpecKind` → `SpecKind` ajoute `'idocWsdl' | 'segmentDef'` :
- sniff namespace `http://sap.com/xi/...`/`sap.com/IDoc`, ou racine WSDL contenant `IDoc_InboundAsync` / `<*:IDOC` → `idocWsdl`.
- sniff définition de segment plat (en-tête `E1EDK01`/`E2EDK01` détecté en début de lignes, largeur constante) → `segmentDef`.

**srv/lib/idoc-import.ts** (nouveau) : parse le WSDL IDoc → liste de segments/champs (alimente `IdocSegments`) ; ou parse une définition de layout fixe → offsets. Réutilise le pipeline d'import (`importSpec` → crée `Project`+`Service`(protocol=`soap`, idocStyle)+`Endpoints`+`Responses`).

**srv/lib/model-to-imposter.ts** — étendre la génération :
- **idocStyle=soapXml** → plugin `soap` Imposter : `wsdlFile`, resources avec `matcher` `requestBody` en **xPath** (`//E1EDK01/BELNR`, `xmlNamespaces`), réponse `withContent` (enveloppe ALEAUD) ou `withSoapFault`. Capture `DOCNUM`/partner via `capture` (jsonPath/xPath → `store` nommé) pour ack async (synergie P44, steps `remote` vers l'URL du consommateur sous test).
- **idocStyle=flatFixed** → resource avec `steps`/`script` **GraalVM (JS ES2022)** : `respond()` lit `context.request.body`, découpe par offsets (`segmentLayout`), route selon `recordType`/`idocType`, valide largeurs, capture `DOCNUM` en `store`, renvoie un STATUS texte/fixe ou un fault.
- Presets SAP (P04) : `${fake.*}` / valeurs au format SAP (zéros de tête) pour les champs de segment crédibles (`presetKey`).

**Clés config Imposter** : `plugin: soap`, `wsdlFile`, `resources[].matcher.requestBody{xPath,xmlNamespaces,operator}`, `response.content`/`scriptFile`/`withSoapFault`, `steps[]` (`type: script|remote`), `capture{store,jsonPath|xPath}`, `stores`, `interceptors` (phase RESPONSE_SENT pour l'ack). Snapshot via `generateConfig`/`deploy` → `ConfigVersions`.

Fichiers : `srv/lib/detect.ts` (étendu), `srv/lib/idoc-import.ts` (nouveau), `srv/lib/model-to-imposter.ts` (étendu), `srv/lib/imposter-yaml.ts` (helpers SOAP/script si besoin).

##### 4. Front Fiori Elements
- **Custom Section** `IDoc` sur l'Object Page `Services` (Facet → fragment), visible si `idocStyle != null`. Pattern identique à `ApiSection.fragment.xml` (Splitter).
  - Volet gauche : **Building Block** `sap.fe.macros.Table` annotation-driven sur `Endpoints.segments` (`@UI.LineItem` : seq, segName, fieldName, offset/length **ou** xpath, presetKey) → aperçu de structure IDoc.
  - Volet droit : **custom control TS** `imposter.lab.admin.ext.control.IdocTryIt` (extends `sap.ui.core.Control`) — réutilise `CodeEditor` (Monaco, mode XML pour soapXml, mode texte/fixed pour flatFixed) pré-rempli avec une enveloppe IDoc squelette ; bouton **Send** → action `tryIdoc` via proxy `/m/**` ; affiche statut/ack/fault. S'aligne sur le futur `SoapTryIt` (P34) — même base ; si P34 livré, étendre `SoapTryIt` plutôt que dupliquer.
- **Custom Action** FE `Generate ack` (`@UI.DataFieldForAction` → `generateAck`) sur la sous-table Endpoints.
- **@Common.ValueList** sur `IdocSegments.presetKey` (registre presets SAP, P04, seedé db/data CSV) et sur `Endpoints.idocType` (catalogue ORDERS/INVOIC/DESADV).
- **@UI.SelectionFields** : exposer `idocStyle`, `idocType`. Zéro React, zéro freestyle ; tout en extension par composant TS + annotations.

##### 5. Parcours
1. L'utilisateur dépose un WSDL `IDoc_InboundAsync` (ou une définition de segment plat) via `ImportHandler`/FileUploader existant.
2. `detect.ts` sniff IDoc → `idoc-import.ts` crée `Project`+`Service`(soap, idocStyle)+`Endpoints`+`IdocSegments`.
3. Section `IDoc` : l'utilisateur vérifie l'aperçu segments, ajuste `presetKey`/offsets, clique **Generate ack** (ALEAUD/STATUS).
4. `generateConfig` + `deploy` → config Imposter live.
5. Dans `IdocTryIt`, l'utilisateur envoie un IDoc d'essai (XML ou flat) via `/m/**` → reçoit l'acknowledgment ; `DOCNUM` capturé.
6. (Optionnel) configure un callback async (P44) vers **l'URL du consommateur sous test** : ack `ALEAUD` rejoué après délai avec le `DOCNUM` corrélé.

##### 6. Critères d'acceptation (testables)
- AC1 : dépose un WSDL IDoc → `detectSpecKind` renvoie `idocWsdl` ; un Service soap+idocStyle=soapXml et ≥1 Endpoint avec segments sont créés.
- AC2 : POST d'un IDoc SOAP avec `//E1EDK01/BELNR=...` → 200 + enveloppe `ALEAUD` valide ; un `DOCNUM` invalide → `withSoapFault`.
- AC3 : flat-file à largeur fixe correct → STATUS « 53 » (traité) ; ligne de mauvaise largeur → fault/erreur de validation déterministe.
- AC4 : le `DOCNUM` envoyé est capturé en store et réapparaît à l'identique dans l'ack (corrélation).
- AC5 : presets SAP appliqués (ex. BELNR sur 10 car. zéros de tête) dans les valeurs générées.
- AC6 : `tryIdoc` via `/m/**` respecte le gate `X-Api-Key` quand `apiKey` est défini.
- AC7 : `generateConfig` produit une `ConfigVersions` rejouable (round-trip deploy → status live).
- AC8 : section `IDoc` masquée si `idocStyle` null ; visible et table segments rendue sinon.

##### 7. Lots S/M/L + phase (taille globale L, phase 4)
- **S** : étendre `detect.ts` + enums CDS (`SourceKind`, `IdocStyle`, `AckKind`) + extension `Services`/`Endpoints`/`Responses` + composition `IdocSegments`.
- **M** : `idoc-import.ts` (parse WSDL IDoc + layout plat) → pipeline import ; `model-to-imposter` variante soapXml (matching xPath + withContent/withSoapFault) ; action `generateAck`.
- **M** : variante flatFixed (script GraalVM parse offsets + capture store + STATUS) ; presets SAP (P04) sur segments.
- **L** : front — custom section `IDoc`, Building Block Table segments, `IdocTryIt` (CodeEditor réutilisé), actions `tryIdoc`/`parseFlatPreview`, ValueList presets/idocType ; corrélation/ack async (synergie P44).

##### 8. Risques / écueils + add-ons Imposter requis
- **Verbosité IDoc** : structures lourdes → borner au périmètre courant (ORDERS/INVOIC/DESADV) ; aperçu segments curé, pas de parse exhaustif.
- **Layout flat-file précis** : offsets/largeurs à curer → `segmentLayout` éditable + `parseFlatPreview` pour valider visuellement avant deploy.
- **Corrélation DOCNUM async robuste** : clé capturée fiable → `capture`+`store` nommé + `correlationKey` explicite ; tester round-trip.
- **Namespaces xPath SOAP** non triviaux → `xmlNamespaces` explicites dans la config, dérivés du WSDL à l'import.
- **Add-ons Imposter requis** : plugin **soap** (WSDL IDoc + xPath + `withSoapFault`/`withContent`), **scripting GraalVM** (parse flat-file fixed-width), **capture/stores** (DOCNUM), **steps remote** (ack async — uniquement vers l'URL du consommateur sous test, ou flux SSE local ; jamais d'appel sortant vers un système tiers), **interceptors** phase RESPONSE_SENT.

<a id="P75"></a>

#### `P75` — Locale Forge — reponses localisees pilotees par Accept-Language (SPRAS S/4, formats par pays)

> Le meme mock S/4 repond en FR/EN/DE selon Accept-Language : libelles traduits, dates/montants/devises au format du pays, code langue SPRAS coherent — l i18n des PAYLOADS, pas juste de l UI.

**Scores** : impact 3 · différenciation 3 · faisabilité 3 · **composite 15** — **M · 1–2 semaines** — **P2 · le moat**  
**Délègue à** : Imposter matching requestHeaders (Accept-Language, Matches/allOf) + templating Datafaker localise, presets SAP (P04), FE custom section annotation-driven + try-it (P21)  
**Risques** : Mapping Accept-Language complexe (q-values, fallback) -> regle de selection bornee ; multiplication des variantes a gerer (heriter d une base) ; couverture Datafaker par locale variable.

##### 1. Pitch
Le même mock S/4 répond en FR/EN/DE selon l'en-tête `Accept-Language` entrant : libellés traduits, dates/montants/devises au format pays, code langue SPRAS cohérent. C'est l'i18n des **payloads**, pas seulement de l'UI — pour tester un iFlow CPI multi-pays sans 5 systèmes S/4.

##### 2. Modèle de données CDS (db/schema.cds)
Réutilise `Responses` ; on ajoute une composition fille de variantes + un défaut de service.
```cds
// ÉTENDRE Responses
entity Responses : cuid {           // (existant) ... + :
  locales     : Composition of many ResponseLocales on locales.response = $self;
}
// AJOUTER
entity ResponseLocales : cuid {
  response   : Association to Responses @mandatory;
  locale     : String(10) @mandatory;   // BCP-47 : 'fr', 'de', 'en-US'  (clé fonctionnelle)
  spras      : String(2);               // SPRAS S/4 dérivé : F/D/E (lookup locale→SPRAS)
  body       : LargeString;             // variante localisée (peut être un template ${...})
  isTemplate : Boolean default false;
}
// ÉTENDRE Services : politique de sélection
extend entity Services with {
  defaultLocale : String(10) default 'en';  // fallback si Accept-Language non matché
  localeStrict  : Boolean default false;     // true ⇒ 406 si aucune variante ; false ⇒ fallback
}
```
`matchRule` existant (LargeString JSON) reste l'échappatoire pour des règles `Accept-Language` ad hoc. Pas de nouvelle entité de presets : la dimension locale (SPRAS/Waers/Land1) est une table de correspondance en code (cf. §3), pas en base.

##### 3. Backend CAP
- **srv/lib/types.ts** — `ImposterResource` ne porte aujourd'hui que `method`/`path`/`response`. AJOUTER un champ optionnel de matching d'en-tête, car Imposter sélectionne par `requestHeaders` :
  ```ts
  export interface ImposterResource {
    method: string; path: string;
    requestHeaders?: Record<string, { value: string; operator: string }>; // Accept-Language
    response: ImposterResponse;
  }
  ```
- **srv/lib/model-to-imposter.ts** — `buildConfigFromModel` n'émet aujourd'hui que `responses[0]`. ÉTENDRE : pour chaque `Response` ayant des `locales`, émettre **N ressources même path/method** différenciées par `requestHeaders['Accept-Language'] = { value: <locale>, operator: 'Contains' }` (Imposter sélectionne la 1re ressource matchée). Émettre en plus **une ressource sans en-tête** (la `Response` de base) comme fallback ⇒ couvre `defaultLocale`. Fichiers de réponse nommés `responses/<opId>-<status>-<locale>.json`.
  - **Délégué à Imposter** : matching `requestHeaders` + opérateurs `Contains`/`Matches`/`allOf`/`anyOf` (déjà supportés par le moteur) ; aucun routing locale écrit à la main.
  - **Templating localisé délégué** : si `isTemplate`, le `body` peut contenir `${fake.fr.Name.fullName}` / formats — rendu par **Datafaker** d'Imposter, pas par CAP.
  - **Clés de config générées** : `resources[].requestHeaders.Accept-Language.{value,operator}` ; bloc fichiers inchangé via `config-writer.ts` (atomic write existant).
- **srv/lib/locale-sap.ts** (NOUVEAU, table de correspondance pure) — mappe `locale → SPRAS` (fr→F, de→D, en→E), `pays → Waers/Land1`, motif de format `DATS`. Sert à pré-remplir `ResponseLocales.spras` à la création et à proposer les presets SAP. Testable en golden (déterministe, dans la lignée des transforms purs existants).
- **srv/admin-service.cds** — action bound sur `Services` :
  ```cds
  action seedLocales(locales : array of String) returns Services; // crée les ResponseLocales squelettes (body hérité de la base + spras renseigné)
  ```
  Handler dans **srv/admin-service.ts** : clone la `Response` de base par locale, applique `locale-sap.ts`. La (re)génération passe par `generateConfig`/`deploy` **existants** (aucun nouveau chemin de déploiement).
- **srv/lib/imposter-proxy.ts** — vérifier que `/m/**` **propage** l'en-tête `Accept-Language` entrant vers le moteur (forward des headers client) ; sinon l'ajouter à la liste relayée. Aucune autre logique.

##### 4. Front Fiori Elements
- **Custom section** `Locales` sur l'Object Page `Responses` (ou facet de l'Object Page Service), déclarée dans `manifest.json` (`controlConfiguration`/extensionAPI) — **table annotation-driven** `@UI.LineItem` sur `ResponseLocales` (colonnes `locale`, `spras`, aperçu `body`). ValueHelp `@Common.ValueList` sur `locale` (liste BCP-47) et `@Common.Text`/Criticality sur `spras`. **Pas de control custom pour la table** (doctrine : annoter d'abord).
- **Édition de variante** : réutiliser le **CodeEditor** existant (`app/admin/webapp/ext/control/CodeEditor.ts`, Monaco, prettify JSON) lié à `ResponseLocales.body` — zéro nouveau wrapper.
- **Try-it localisé** : étendre l'**ApiSection** existante (`ext/fragment/ApiSection.fragment.xml`) — ajouter dans l'`OverflowToolbar` un `sap.m.Select` "Accept-Language". Au changement, **ApiExplorer** (`ext/control/ApiExplorer.ts`, Swagger UI) injecte le header `Accept-Language` dans ses requêtes try-it via `requestInterceptor`. Une **custom action** légère `seedLocales` (pattern `ImportHandler.ts` + `ImportDialog.fragment.xml` : dialog multi-sélection des locales) déclenche le seed.
- Aucune page custom, aucun Building Block lourd : custom section + custom action + réutilisation des controls.

##### 5. Parcours utilisateur
1. L'intégrateur ouvre un Service mocké, déplie une `Response`.
2. Clic **"Add locales"** (custom action) → dialog → coche `fr`, `de`, `en` → `seedLocales` crée 3 variantes (SPRAS pré-rempli).
3. Section **Locales** : il édite chaque `body` dans Monaco (libellés FR, devise EUR, dates `JJ.MM.AAAA`…), ou insère `${fake.fr.*}` pour des noms/adresses crédibles.
4. **Generate config** → **Deploy** (actions existantes) : le moteur reçoit N ressources matchées par `Accept-Language`.
5. Dans le **try-it**, il bascule le `Select` "Accept-Language" sur `de-DE` → la réponse allemande s'affiche ; bascule `fr` → version française ; sans header → `defaultLocale`.
6. Il câble l'iFlow CPI multi-pays sur `/m/<slug>` en variant l'en-tête.

##### 6. Critères d'acceptation testables
- **A1** Une requête `Accept-Language: de-DE` sur un endpoint à variantes renvoie le `body` de la `ResponseLocales` `de` ; `fr` renvoie le `fr`.
- **A2** Sans en-tête (ou locale inconnue + `localeStrict=false`), renvoie la `Response` de base / `defaultLocale`. Avec `localeStrict=true`, renvoie **406**.
- **A3** Golden test sur `model-to-imposter.ts` : pour 1 endpoint + 2 locales, le YAML contient 3 `resources` (2 avec `requestHeaders.Accept-Language` + 1 fallback) et 3 fichiers `responses/...-<locale>.json`.
- **A4** Golden test sur `locale-sap.ts` : `fr→F`, `de→D`, `en→E` ; `Waers/Land1` cohérents.
- **A5** `seedLocales(['fr','de'])` crée 2 `ResponseLocales` avec `spras` renseigné et `body` hérité de la base.
- **A6** Le try-it (ApiExplorer) émet bien l'en-tête `Accept-Language` choisi (vérifiable sur `/m/**` via RequestEvents/log).
- **A7** `Accept-Language` est relayé de bout en bout par le proxy (test d'intégration).

##### 7. Découpage en lots + roadmap (phase 2)
- **Lot 1 (S)** : `db/schema.cds` (`ResponseLocales` + champs Services), `locale-sap.ts` + goldens, `seedLocales`. *Valeur seule : variantes éditables.*
- **Lot 2 (M)** : `model-to-imposter.ts` + `types.ts` (émission multi-ressources `requestHeaders`), fallback/`localeStrict`, goldens A3 ; propagation header dans `imposter-proxy.ts`. *Cœur fonctionnel.*
- **Lot 3 (M)** : front — custom section Locales (annotations), custom action `seedLocales` (pattern ImportHandler), sélecteur Accept-Language dans ApiSection + `requestInterceptor` ApiExplorer.
- **Lot 4 (S, optionnel)** : presets SAP localisés (`${fake.<locale>.*}`, formats `DATS`, Waers par pays) exposés comme snippets insérables dans le CodeEditor.
- Effort global : **M**, **phase 2** (s'appuie sur les presets SAP P04 et le try-it P21 quand disponibles).

##### 8. Risques / écueils + add-ons requis
- **Sélection Accept-Language** : q-values, `fr-FR` vs `fr`, fallback — borner la règle (opérateur `Contains` sur le préfixe langue ; ordre des ressources = priorité). Risque de chevauchement de ressources même path : ordonner fallback en dernier.
- **Explosion des variantes** : N locales × M responses. Mitiger en **héritant** le `body` de base au seed (diff minimal) et en limitant l'UI aux locales réellement utiles.
- **Couverture Datafaker par locale** : variable selon les générateurs ; dégrader sur valeurs statiques si une locale n'est pas couverte.
- **Cohérence SAP** : SPRAS/Waers/Land1 doivent rester cohérents → centralisés dans `locale-sap.ts` (source unique), pas saisis libre.
- **Add-ons Imposter** : aucun add-on externe — uniquement matching `requestHeaders` + templating Datafaker, déjà dans le moteur. **Services BTP** : aucun nouveau (XSUAA/CF existants) ; la persistance des variantes suit le stockage SQLite/HANA existant.

---

## 4. Fondations transverses — les chantiers sans lesquels le moat s'effondre

Préoccupations d'**architecture et d'exploitation** qu'aucune feature ne porte seule, mais dont dépendent les paris ci-dessus. **À planifier en parallèle, pas après.**

- **Persistance durable du data-plane OData (le talon d'Achille)** — Tout le moat stateful (`P01`/`P06`/`P29`) repose sur des stores Imposter in-memory + SQLite `:memory:` recréés au boot. **L'état est perdu à chaque restart CF**, et deux instances = deux états divergents. Décider : régénération déterministe au boot depuis la DB CAP (source de vérité) + **Redis** pour les stores Imposter stateful + **HANA** pour la persistance durable du provider OData au tier payant.
- **Scale-out mono-instance** — Le live log (`P21`/`P54`), le hot-mount OData (`P01`) et les stores in-mem supposent **une seule instance**. Définir l'affinité de session / le partage d'état (Redis) avant tout scale horizontal d'Imposter ou de CAP.
- **Coffre de secrets (apiKey de service)** — Chaque Service porte un `apiKey` (bloc `security` Imposter), aujourd'hui en clair via `cds.env`/user-provided service. Prévoir un coffre (BTP Credential Store au tier payant, ou user-provided service chiffré) et **ne jamais logger** les `apiKey` dans `RequestEvents`.
- **Sécurité du plan public & du proxy `/m/**`** — Mocks publics et liens partageables (`P23`/`P52`) + proxy `/m/**` exposent une surface anonyme. Traiter systématiquement : rate-limiting du proxy, TTL/GC des liens, isolation stricte des `/system/*` d'Imposter (jamais joignables hors CAP — R16).
- **Cycle de vie & rétention des données (RGPD/PII)** — Le ledger `RequestEvents` (`P54`) et les payloads importés peuvent contenir du PII. Prévoir **TTL/downsampling/quota disque**, **classification + masquage PII** (`P71`), redaction à l'affichage ; éviction/TTL des stores OData transitoires (risque OOM sur petite instance CF).
- **Tests UI5 des custom controls riches** — La doctrine impose « chaque extension testable seule », mais les controls riches (RuleBuilder, TryIt, PipelineCanvas, ODataConsole, DiffViewer, StoreExplorer) n'ont pas de stratégie de test. Outiller **OPA5/QUnit + wdi5** et la non-régression visuelle.
- **Observabilité du *control-plane* (distincte du trafic mock)** — `P54`–`P60` instrumentent le data-plane. Les nouveaux handlers (generic OData provider, génération de config) ont besoin de leur propre observabilité : santé CAP, erreurs de handlers, latence des actions, via Application Logging + `/healthz` enrichi.
- **Exploitation robuste du moteur Imposter sur CF (SRE data-plane)** — Le `supervisor.ts` existe mais reste inutilisé. `P73` (Data-Plane Sentinel) doit devenir réalité : watchdog, **auto-redeploy** sur crash, **réconciliation control-plane ↔ config-dir** après restart CF, readiness fine, versionnage/rollback du moteur, self-test des add-ons (`fake-data`/`store-graphql`) au démarrage.
- **Aller-retour modèle ↔ spec (re-dérivation inverse)** — `applySpec` dérive endpoints depuis OpenAPI, mais le chemin inverse (éditer endpoints/responses → régénérer une spec OpenAPI/EDMX exportable) est présupposé par `P42`/`P22` sans être traité. Prérequis de l'export/import et de la conversion de protocoles.
- **Compatibilité ascendante des Mock Packs** — `P22`/`P42`/`P52` exportent des bundles versionnés. Définir l'**évolution du format** quand le schéma CDS d'Imposter Lab monte de version, et la compat des packs anciens.
- **OData V2 en profondeur** — `P01` sous-traite la V2 à l'adapter. Or les particularités V2 (datetime `/Date(...)/`, `$inlinecount`, format d'erreur, function imports) sont **précisément ce qui distingue** les services Gateway V2 — à reproduire fidèlement côté mock. Mériterait sa propre validation/corpus.

---

## 5. Mapping sur la roadmap (P0 → P4)

Reprise du découpage de `SAAS-CAP-DESIGN.md` §9, enrichi. Au sein de chaque phase, tri par composite.

### **P0 — MVP** · *« Dépose une spec REST/SOAP → mock live + try-it + live log en < 60 s »* + 1 mock OData démo pré-cuit.

- [`P26`](#P26) **Onboarding <60s : empty states actionnables, tours guidés in-app et chrono de promesse** — S · quelques jours · comp. 19

### **P1 — make it real** · *« Façonne n'importe quelle réponse et casse-la à volonté »* — éditeurs, rule builder, chaos, presets.

- [`P21`](#P21) **Try-It adaptatif universel REST/OData/SOAP + live log permanent click-to-replay** — XL · chantier majeur · comp. 22.7 ⭐
- [`P33`](#P33) **Rule Builder universel REST/OData/SOAP — matcher visuel (jsonPath/xPath/query/header) avec test live** — L · plusieurs semaines · comp. 21.6 ⭐
- [`P34`](#P34) **SOAP Fault Forge — génération auto de faults SOAP + try-it SOAP depuis le WSDL** — L · plusieurs semaines · comp. 21.3 ⭐
- [`P04`](#P04) **Presets fake-data SAP métier (BUKRS/WERKS/MATNR/LIFNR/IBAN/EAN) + Value Help OData** — M · 1–2 semaines · comp. 20.6
- [`P63`](#P63) **Side-effects + Situation Handling : l'UI réagit en temps réel au deploy et aux erreurs** — M · 1–2 semaines · comp. 20
- [`P31`](#P31) **Scripting Studio GraalVM — IDE Monaco pour scripts respond() avec snippets ES2022 et dry-run** — L · plusieurs semaines · comp. 19
- [`P09`](#P09) **Validation de contrat S/4 en aval : le mock REFUSE les payloads non conformes** — S · quelques jours · comp. 18.9
- [`P25`](#P25) **Générateur de snippets clients (axios/fetch/CAP remote service/cURL/.http/Postman)** — M · 1–2 semaines · comp. 18.6
- [`P32`](#P32) **Templating Workbench — éditeur ${...} avec aperçu live et palette de presets SAP** — M · 1–2 semaines · comp. 18.3
- [`P35`](#P35) **Chaos Director — orchestration de chaos avancé (latence variable, faults probabilistes, rate-limit en sliders)** — M · 1–2 semaines · comp. 16.3
- [`P36`](#P36) **CORS Builder + Security Cockpit — pare-feu visuel (CORS, API-key, conditions de sécurité)** — M · 1–2 semaines · comp. 15.4

### **P2 — le moat** · *« Mock SAP pour de vrai »* — OData-from-EDMX first-class, faults SOAP, contrat entre artefacts.

- [`P01`](#P01) **Generic OData provider first-class : multiplexeur monté au boot (R1 résolu) + CRUD stateful + V2** — L · plusieurs semaines · comp. 23 ⭐
- [`P02`](#P02) **$expand profond et navigation : associations réelles inférées depuis l'EDMX** — L · plusieurs semaines · comp. 21 ⭐
- [`P10`](#P10) **Console OData live : try-it adaptatif qui construit $filter/$expand/$batch visuellement** — L · plusieurs semaines · comp. 21 ⭐
- [`P45`](#P45) **Assertion Studio — constructeur d'assertions de contrat sans code, REST + OData + SOAP** — L · plusieurs semaines · comp. 20.4
- [`P55`](#P55) **Traffic Insights — Analytical List Page annotation-driven + micro-charts dans les listes** — M · 1–2 semaines · comp. 19.7
- [`P57`](#P57) **Prometheus bridge & BTP cost cockpit — /system/metrics + conso d'hébergement en cartes** — M · 1–2 semaines · comp. 18.4
- [`P56`](#P56) **KPI Header live — p50/p95/erreur en en-tête d'Object Page** — M · 1–2 semaines · comp. 16.4
- [`P68`](#P68) **OAuth2/JWT Identity Mock — token endpoint, JWKS et mTLS pour mocker l auth S/4 de bout en bout** — L · plusieurs semaines · comp. 15
- [`P69`](#P69) **GraphQL Mock first-class — schema SDL -> mock interrogeable + store GraphQL** — L · plusieurs semaines · comp. 15
- [`P72`](#P72) **Synthetic Data Foundry — generation de jeux de donnees de masse coherents, exportables (CSV/IDoc/JSON)** — M · 1–2 semaines · comp. 15
- [`P73`](#P73) **Data-Plane Sentinel — watchdog, auto-redeploy et reconciliation control-plane<->Imposter apres restart CF** — M · 1–2 semaines · comp. 15
- [`P75`](#P75) **Locale Forge — reponses localisees pilotees par Accept-Language (SPRAS S/4, formats par pays)** — M · 1–2 semaines · comp. 15

### **P3 — team & scale** · *« Partage, versionne, fais tourner une équipe »* — versioning/diff, environnements, marketplace, multitenancy/HANA.

- [`P44`](#P44) **Webhook & Callback Simulator — le mock rappelle votre iFlow (async, OData change events, SOAP one-way)** — L · plusieurs semaines · comp. 21.3 ⭐
- [`P06`](#P06) **Scénarios d'intégration end-to-end CPI : le 'banc CPI' multi-service stateful rejouable** — XL · chantier majeur · comp. 20.6
- [`P58`](#P58) **Drift & anomaly radar — alerte quand le trafic dévie du contrat** — L · plusieurs semaines · comp. 20.4
- [`P08`](#P08) **Génération de mock depuis un export iFlow CPI / package Integration Suite** — XL · chantier majeur · comp. 20
- [`P22`](#P22) **Mock Packs : export/import en un fichier signé + URLs partageables/forkables** — M · 1–2 semaines · comp. 20
- [`P28`](#P28) **Pipeline Studio — éditeur visuel de steps & interceptors (chaînage script/remote + capture)** — XL · chantier majeur · comp. 20
- [`P29`](#P29) **Stateful Mocks Lab — explorateur de stores + recettes stateful (panier, séquence, compteurs)** — L · plusieurs semaines · comp. 19.6
- [`P42`](#P42) **imposter-lab verify — gate CI as-code + export Postman/Playwright** — M · 1–2 semaines · comp. 19.6
- [`P65`](#P65) **DiffViewer custom control + draft collaboratif — comparer/restaurer des ConfigVersions visuellement** — L · plusieurs semaines · comp. 19.3
- [`P07`](#P07) **Diff sémantique de contrat OData/EDMX entre deux versions S/4 (impact CPI)** — M · 1–2 semaines · comp. 19.2
- [`P41`](#P41) **Golden Snapshots & Replay — fige les réponses, rejoue le passé, diff de régression visuel** — L · plusieurs semaines · comp. 19
- [`P48`](#P48) **Environnements (dev/test/prod) avec promotion immuable et gate d'approbation** — L · plusieurs semaines · comp. 19
- [`P52`](#P52) **URLs partageables read-only avec aperçu try-it sandboxé + fork-from-link** — L · plusieurs semaines · comp. 19
- [`P62`](#P62) **Overview Page « Mock Estate » — cartes Insights pilotées par sap.viz** — L · plusieurs semaines · comp. 17.8
- [`P27`](#P27) **Compagnon CLI npx imposter-lab + intégration BAS/VS Code** — M · 1–2 semaines · comp. 17.7
- [`P37`](#P37) **Interceptor Mixboard — middlewares globaux réutilisables (log, capture, kill-switch) en glisser-déposer** — L · plusieurs semaines · comp. 17
- [`P46`](#P46) **RBAC d'équipe XSUAA + draft collaboratif avec verrou de propriétaire** — L · plusieurs semaines · comp. 17
- [`P59`](#P59) **Latency heatmap & sequence diagram — visualiser le comportement temporel des chaînes** — L · plusieurs semaines · comp. 16.7
- [`P40`](#P40) **Chaos Matrix — plan d'expériences latence×panne avec heatmap de résilience** — L · plusieurs semaines · comp. 16.6
- [`P51`](#P51) **Audit log immuable de la gouvernance (qui a déployé/forké/promu quoi, quand)** — M · 1–2 semaines · comp. 16
- [`P23`](#P23) **Mock anonyme par lien magique avec TTL et auto-expiration** — M · 1–2 semaines · comp. 15.3
- [`P67`](#P67) **Event Mesh & CloudEvents Simulator — le mock PUBLIE des business events SAP (AsyncAPI-driven)** — L · plusieurs semaines · comp. 15
- [`P70`](#P70) **Self-Host & Offline Mode — export 'docker-compose up' + devcontainer air-gapped (edge SAP on-prem)** — M · 1–2 semaines · comp. 15
- [`P71`](#P71) **PII Guardrails — classification, masquage et retention RGPD transverses sur tout payload stocke** — M · 1–2 semaines · comp. 15
- [`P50`](#P50) **Commentaires et annotations collaboratifs ancrés sur endpoints (draft FE)** — M · 1–2 semaines · comp. 14.1

### **P4 — vision** · paris long terme à fort moat (events, canvas, catalogue Work Zone, gouvernance d'org).

- [`P60`](#P60) **Distributed trace stitching — corréler le mock dans une trace CPI de bout en bout** — L · plusieurs semaines · comp. 18.9
- [`P64`](#P64) **Mock Designer canvas — « pipeline-as-diagram » en sap.suite ProcessFlow** — XL · chantier majeur · comp. 18.8
- [`P47`](#P47) **Catalogue de mocks publié dans SAP Build Work Zone (cartes sap.ui.integration)** — L · plusieurs semaines · comp. 16.3
- [`P53`](#P53) **Tableau de bord de gouvernance d'organisation (santé, couverture, usage des mocks)** — XL · chantier majeur · comp. 16.3
- [`P38`](#P38) **Multi-Protocol Onboarding — import gRPC (.proto) et WireMock dans le même drop-anything** — L · plusieurs semaines · comp. 15.8
- [`P74`](#P74) **IDoc & Flat-File Partner Mock — simuler un partenaire IDoc/EDI legacy SAP (XML et largeur fixe)** — L · plusieurs semaines · comp. 15
- [`P43`](#P43) **SLA Budgets & Performance Lab — budgets de latence par endpoint et simulation de charge** — L · plusieurs semaines · comp. 14.6

### **Transverse** · fondations et UX socle, en parallèle de toutes les phases.

- [`P54`](#P54) **RequestEvents — le ledger d'événements first-class (la fondation observabilité)** — L · plusieurs semaines · comp. 21 ⭐
- [`P61`](#P61) **Flexible Column Layout : cockpit projet → service → endpoint sans perte de contexte** — M · 1–2 semaines · comp. 19.7
- [`P24`](#P24) **Command Palette UI5 (Ctrl-K) — pilote tout le control-plane au clavier** — M · 1–2 semaines · comp. 17.7
- [`P66`](#P66) **Thème Horizon/dark, mobile & accessibilité WCAG AA — la même app, partout, pour tous** — M · 1–2 semaines · comp. 16.3

---

## 6. Annexe — méthode & garanties

- **Provenance** : 8 agents d'idéation (une lentille chacun) → 1 consolidation/dédup → panel de 3 critiques (doctrine, marché, faisabilité) + 1 critique de complétude → agents d'élaboration des mini-specs.
- **Conformité doctrine** : chaque « comment » nomme le mécanisme natif délégué (Imposter / CAP / lib wrappée en composant UI5). Zéro React, zéro freestyle.
- **Garantie de périmètre** : le produit reste un **mock pur et autonome** — aucune mini-spec n'introduit d'appel à un système ou service externe ; toute valeur est obtenue localement (données synthétiques, templating, scripting, validation de contrat entre artefacts).
- **Limites** : les scores sont des estimations relatives d'aide à la décision, pas des engagements. Les faisabilités ≤ 3 (`P01`, `P21`…) impliquent un prototype de dé-risquage **avant** scope-lock.
- **Prochaine étape suggérée** : valider les 4 paris (§1), prototyper le pari 1 (provider OData boot-mount + CRUD + seed cohérent), démarrer les quick wins (§2.2), inscrire les fondations (§4) au backlog.
