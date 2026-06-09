# PROPOSITIONS-UI-UX — état d'implémentation

Branche `feat/ui-ux-elevation`. Gates EXIT 0 · 65 tests verts · déployé CF (imposter-lab) et vérifié en live.
Tests : `test/AdminService.ux.test.ts`, `test/error-templates.test.ts`.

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
