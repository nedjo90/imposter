# Imposter Lab — Synthèse d'innovation (1 page)

> Vue de cadrage. Détail complet et 60 mini-specs : **`PROPOSITIONS-INNOVATION.md`**.
> **Principe produit** : un **mock pur et autonome** — reproduit la forme et le comportement des API SAP, sans jamais appeler de système ou service externe.

**Moat** : seul outil REST + OData + SOAP brut + GUI + **SAP-natif BTP**. Aucun concurrent (Microcks, Prism, WireMock, Mockoon) ne couvre cette combinaison.

## Les 4 paris
1. **OData live réel, stateful & bi-version** — `P01` `P02` `P10` · *le moat technique ; seed référentiellement cohérent ; à prototyper en premier.*
2. **Surface de démo qui vend en 60 s** — `P21` try-it + live log rejouable · `P33` rule builder · `P54` ledger RequestEvents.
3. **Niches SAP** — `P34` faults SOAP · `P44` webhooks · `P67` events simulés · `P68` OAuth/JWT *mockés* · `P74` IDoc/EDI · `P69` GraphQL · `P08` import iFlow.
4. **Exploiter tout Imposter en GUI** — `P28` pipeline · `P29` stateful · `P31` scripting · `P35` chaos · `P36` sécurité/CORS · `P37` interceptors.

## Top 12

| # | Proposition | Cat. | Comp. | Taille | Phase |
|---|---|---|:-:|---|---|
| `P01` | Generic OData provider first-class : multiplexeur monté au boot (R1 résolu) + CRUD stateful + V2 | Moat OData/SAP | **23** | L | 2 |
| `P21` | Try-It adaptatif universel REST/OData/SOAP + live log permanent click-to-replay | DX / UX | **22.7** | XL | 1 |
| `P33` | Rule Builder universel REST/OData/SOAP — matcher visuel (jsonPath/xPath/query/header) avec test live | Imposter | **21.6** | L | 1 |
| `P34` | SOAP Fault Forge — génération auto de faults SOAP + try-it SOAP depuis le WSDL | Imposter | **21.3** | L | 1 |
| `P44` | Webhook & Callback Simulator — le mock rappelle votre iFlow (async, OData change events, SOAP one-way) | Test / CI / Chaos | **21.3** | L | 3 |
| `P02` | $expand profond et navigation : associations réelles inférées depuis l'EDMX | Moat OData/SAP | **21** | L | 2 |
| `P10` | Console OData live : try-it adaptatif qui construit $filter/$expand/$batch visuellement | Moat OData/SAP | **21** | L | 2 |
| `P54` | RequestEvents — le ledger d'événements first-class (la fondation observabilité) | Observabilité | **21** | L | transverse |
| `P04` | Presets fake-data SAP métier (BUKRS/WERKS/MATNR/LIFNR/IBAN/EAN) + Value Help OData | Moat OData/SAP | **20.6** | M | 1 |
| `P06` | Scénarios d'intégration end-to-end CPI : le 'banc CPI' multi-service stateful rejouable | Moat OData/SAP | **20.6** | XL | 3 |
| `P45` | Assertion Studio — constructeur d'assertions de contrat sans code, REST + OData + SOAP | Test / CI / Chaos | **20.4** | L | 2 |
| `P58` | Drift & anomaly radar — alerte quand le trafic dévie du contrat | Observabilité | **20.4** | L | 3 |

## Quick wins (à lancer en parallèle)

- `P04` **Presets fake-data SAP métier (BUKRS/WERKS/MATNR/LIFNR/IBAN/EAN) + Value Help OData** — M · F4 · comp. 20.6
- `P22` **Mock Packs : export/import en un fichier signé + URLs partageables/forkables** — M · F4 · comp. 20
- `P63` **Side-effects + Situation Handling : l'UI réagit en temps réel au deploy et aux erreurs** — M · F4 · comp. 20
- `P61` **Flexible Column Layout : cockpit projet → service → endpoint sans perte de contexte** — M · F4.3 · comp. 19.7
- `P07` **Diff sémantique de contrat OData/EDMX entre deux versions S/4 (impact CPI)** — M · F4 · comp. 19.2
- `P26` **Onboarding <60s : empty states actionnables, tours guidés in-app et chrono de promesse** — S · F5 · comp. 19
- `P09` **Validation de contrat S/4 en aval : le mock REFUSE les payloads non conformes** — S · F4.3 · comp. 18.9
- `P25` **Générateur de snippets clients (axios/fetch/CAP remote service/cURL/.http/Postman)** — M · F4 · comp. 18.6
- `P51` **Audit log immuable de la gouvernance (qui a déployé/forké/promu quoi, quand)** — M · F4 · comp. 16
- `P36` **CORS Builder + Security Cockpit — pare-feu visuel (CORS, API-key, conditions de sécurité)** — M · F4 · comp. 15.4

## Roadmap (compte par phase)

- **P0 · MVP** — 1 propositions
- **P1 · make it real** — 11 propositions
- **P2 · le moat** — 12 propositions
- **P3 · team & scale** — 25 propositions
- **P4 · vision** — 7 propositions
- **Transverse** — 4 propositions

## À ne pas oublier — fondations transverses
Persistance durable du store OData · scale-out mono-instance · coffre de secrets (apiKey) · sécurité du proxy public · rétention/PII · tests UI5 des custom controls · SRE du data-plane.
