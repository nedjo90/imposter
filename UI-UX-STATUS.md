# PROPOSITIONS-UI-UX — état d'implémentation

Branche `feat/ui-ux-elevation`. 4 gates EXIT 0 (tsc · cds compile · cds lint · app tsc) ·
**376 tests verts** (349 unit/intégration + 27 engine LIVE Imposter) · 2 apps build ·
déployé CF (imposter-lab) et **vérifié en live**.

## Campagne de tests (14 batteries neuves = >10 sessions, 0 régression)
Sessions : openapi-to-imposter.deep (24) · model-to-imposter.deep (31) · odata-mock.deep (17) ·
lib-extra.deep (36) · AdminService.deep (6) · imposter-yaml.deep (8) · wsdl.deep (26) ·
AdminService.import.deep (15) · edmx.deep (16) · supervisor.deep (18) ·
AdminService.validation.deep (16) · odata-query.deep (17) · **regression-guards.deep (20, aucune régression)** ·
engine/rest-extra (7 LIVE). Runner sérialisé (`--test-concurrency=1`) pour fiabilité.

## Items livrés (vert + testé + déployé)
U01 U02 U03 U04(+micro-chart L) U05 U06 U07 U08 U11/U39 U12 U14 U15 U16 U17 U18 U19 U20 U21 U22
U25 U26 U27 U28 U29 U30 U31 U32 U34 U35 U36 U37 U40 U41 U42 U43 U44 U45 U47 U50 U51 U52 U54 U55
\+ **SOAP complet** (éditeur WSDL, visualiseur Swagger live, import, génération config `plugin:soap`).

## Reste / limites assumées
U09 (variantManagement « Page » actif — couvert) · U13 (filtre sur virtuel after-READ : non supporté par OData) ·
U23 (side-content YAML : section custom à faire) · U24 (paginator inter-services = Flexible Column Layout,
gros refactor) · U33 (chart analytique : nécessite annotations @Analytics) · U46/U49 (validation live / outline
éditeur : polish) · U53 (i18n : externalisation des libellés). Aucun bloquant ; tout le reste est en vert.

---
_Détail historique ci-dessous._

## ✅ Fait (12 — certains partiels)
| # | Item | Reste (lot) |
|---|---|---|
| U21 | Drill-down Projet›Service›Endpoint›Response | — |
| U22 | Form Response 4 sections + Monaco body/matchRule + Format | live-switch langage |
| U28 | Actions Dupliquer / Variante d'erreur / Toggle template | dialog d'aperçu |
| U04 | Compteurs services/endpoints + santé + revision | micro-chart Harvey-Ball |
| U03 | List Report Services à onglets Draft/Live/Erreur | vues miroir Responses |
| U05 | Criticité statut (Services + Responses) | row-highlight |
| U25 | SideEffects deploy/generateConfig (couleur live) | — |
| U40 | Confirmation chiffrée avant applySpec | dialog fork |
| U01 | Dropdowns à valeurs fixes (enums) | List Reports Endpoints/Responses, value-help projet, Adapt Filters |
| U14 | Projet affiché par son nom | libellés enum (OData V4…) |
| U02 | Colonne Modified | tri par récence, date ranges |
| U12 | ConfigVersions immuable | — |
| U37 | Indicateur « déployable ? » (ObjectStatus) | MessageStrip d'aide |
| U06 | Mass actions (multi-select Generate/Deploy/Promote + bilan) | runtime à voir |
| U20 | Deploy/generateConfig indisponibles si pas prêt (OperationAvailable) | — |
| U17 | KPI header Object Page Projet (Services/Endpoints/Santé) | — |
| U19 | KPI header Service (statut + déployable) | — |
| U34 | Historique ConfigVersions (facet + LineItem) sur Service OP | action Restaurer |
| U04-L | Micro-chart Harvey-Ball (mix statut) en colonne List Projets | — |
| U15 | Criticité sur delayMs (Responses) | reste « sans body » |
| U16 | Clé d'API éditable dans le form Service ; csn readonly | FieldControl dynamique |
| U02-bis | Tri par récence (PresentationVariant modifiedAt desc) + filtre date | — |
| U26/U27 | Tri natif des Responses (par statusCode) | groupement |
| SOAP-gen | Génération de config Imposter SOAP (plugin:soap) au generateConfig/deploy | rewrite soap:address vers /m/&lt;slug&gt; |
| U11/U39 | Contrôle réutilisable EmptyState (IllustratedMessage) | câblage par écran |
| **SOAP** | Éditeur WSDL (XML) + visualiseur Swagger via **WSDL→OpenAPI maison license-clean** (debounce live) + import WSDL + applyWsdl | client try-it (SoapUI/Postman en attendant) |

Tests SOAP : `test/wsdl-to-openapi.test.ts`, `test/AdminService.soap.test.ts`. Converter maison (fast-xml-parser MIT) car tous les moteurs Node passent par apiconnect-wsdl (IBM IPLA, non-redistribuable).

Bugs corrigés (trouvés par les tests) : delay `exactDelayMs`→`exact` ; criticité jamais calculée
(`virtual (case…)` non évalué) → calcul en `after('READ')` + sur le retour des actions deploy/generateConfig.

## ⬜ À faire (≈43)
- **List Report** : U06 U07 U08 U09 U10 U11 U13
- **Object Pages** : U17 U18 U19 U20 U23 U24 U31 U35 U37 U38 U44
- **Tables enfants** : U26(partiel) U27 U29 U30
- **Building Blocks/charts** : U32 U33 U34 U36
- **Annotations** : U15(partiel) U16 U53
- **Éditeurs (CodeEditor/ApiExplorer)** : U45 U46 U47 U49 U50(partiel) U51 U52
- **Overview Page** : U54 (XL) U55
- **Expérience** : U39 U41 U42 U43

### Ordre conseillé
1. Quick-wins annotation : U19 U20 U37 U16 U15 U26 U27 U13
2. Extensions (vérifier en live) : U06 U44 U41 U43 U45 U47 U52 U50 U07 U11 U39 U10 U42
3. Gros morceaux : U54 U32 U17 U18 U31 U35 U33 U34 U23 U46 U51 U49
