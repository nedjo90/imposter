# Imposter Lab — Élever l'UI/UX de l'existant au niveau stratosphérique

> 📝 **Note (2026-06-10)** — catalogue de propositions UI/UX (backlog de référence). L'**état d'implémentation** est suivi dans [`ui-ux-status.md`](./ui-ux-status.md). ⚠️ Le fichier `PROPOSITIONS-INNOVATION.md` cité ci-dessous **n'existe plus** dans le dépôt (référence historique).

> **Objet** : session dédiée, **indépendante** du catalogue des 60 propositions (`PROPOSITIONS-INNOVATION.md`). On ne crée pas de nouvelle fonctionnalité produit : on **prend les écrans et contrôles qui existent déjà** (List Report Projects, Object Pages, custom section *API — source & Swagger*, contrôles `CodeEditor`/`ApiExplorer`, dialog d'import) et on les **pousse au niveau best-in-class Fiori Elements**. Emphase forte sur le **List Report actuel**, encore minimal.
>
> **Doctrine (inchangée)** : 100 % **Fiori Elements annotation-driven + extensions UI5 par composant, TypeScript** — zéro React, zéro freestyle. Backend **CAP** uniquement pour *servir* l'UI (champs virtuels, value-help, `$apply`, side-effects). **Mock pur et autonome** : zéro IA, zéro connexion externe.
>
> **Garantie de non-duplication** : chaque proposition a été vérifiée comme **non couverte** par les 60 existantes (les chevauchements — ALP, KPI header, FCL, Overview « Mock Estate », command palette, Situation Handling, DiffViewer, thème/a11y/mobile — ont été écartés).

---

## 1. La vision — du « ça marche » au « waouh, c'est du Fiori de référence »

L'app fait déjà tourner le CRUD via Fiori Elements. Mais elle n'exploite qu'une fraction du moteur : le List Report Projects se limite à 3 colonnes et 2 filtres, les Object Pages ont un en-tête nu, les enums s'éditent sans value help, rien ne réagit en direct après un *deploy*, et les empty states sont vides. **Tout le levier d'excellence est dans les annotations et les Building Blocks qu'on n'a pas encore posés.** Quatre directions :

- **Le List Report comme cockpit** (priorité) — filter bar riche + value helps + dates sémantiques, variants multiples, **vues par onglets**, lignes enrichies (criticité, micro-charts, status sémantique, smart links), mass actions, personnalisation/export. *On ne voit plus une table : on pilote un parc de mocks.*
- **Des Object Pages qui parlent** — en-tête à KPI/DataPoints + ObjectStatus + micro-charts, header facets, side content, navigation fluide, actions à criticité dynamique. *L'utilisateur sait en un coup d'œil l'état d'un service.*
- **La sémantique annotée à fond** — value helps natifs sur protocol/status/method/fail, criticité partout, `@Common.SideEffects` pour un rafraîchissement **live** après generate/deploy, smart links d'intent navigation. *Zéro code, effet maximal.*
- **La finition qui fait la différence** — empty states actionnables, rapport d'import en MessageStrip, feedback déterministe, glow-up des contrôles Monaco/Swagger existants (thème synchronisé, plein écran, validation). *Le détail qui fait « best-in-class ».*

---

## 2. Priorisation & index

Score : `W` wow UX · `I` impact · `F` faisabilité FE (1–5). **Composite = W×2 + I×2 + F** (max 25).

### 2.1 Spécial List Report (priorité du demandeur)

| # | Amélioration | W | I | F | Comp. | Taille |
|---|---|:-:|:-:|:-:|:-:|---|
| [`U03`](#U03) | Vues multiples par onglets (quickVariantSelection) sur Services : Tous / Draft / Live / Erreur avec compteurs | 4.3 | 5 | 4.3 | **22.9** | M |
| [`U06`](#U06) | Mass actions de cycle de vie : Generate config & Deploy en lot avec multi-selection et MessagePopover de bilan | 4 | 5 | 3.7 | **21.7** | M |
| [`U04`](#U04) | Colonnes de portee (serviceCount/endpointCount) + micro-chart de mix de statut dans le LineItem Projects | 5 | 4.3 | 2.7 | **21.3** | L |
| [`U01`](#U01) | FilterBar best-in-class : dropdowns ValueListWithFixedValues sur tous les enums + SelectionFields enrichis + Adapt Filters | 3.3 | 5 | 4.3 | **20.9** | M |
| [`U05`](#U05) | Criticite de ligne (rowHighlight) + ObjectStatus a icone sur Services, Projects et Responses | 4 | 4 | 4.7 | **20.7** | S |
| [`U07`](#U07) | SemanticKey + SemanticObject : slug/name cliquables, QuickView au survol, navigation intra-app | 4 | 4 | 3.7 | **19.7** | M |
| [`U02`](#U02) | Semantic date ranges sur l aspect managed (createdAt/modifiedAt) + tri par recence + colonne Modifie | 3.7 | 4 | 4 | **19.4** | S |
| [`U08`](#U08) | Personnalisation table complete : p13n, grouping/aggregation, export tableur, sticky header, compteur de titre | 3 | 4 | 4.7 | **18.7** | M |
| [`U09`](#U09) | Variant management avance : variantes nommees partagees, defaut par role, SelectionPresets metier | 3.3 | 3.7 | 3.3 | **17.3** | M |
| [`U10`](#U10) | Creation guidee par dialog (Create-with-dialog) Projet & Service avec value help inline et slug auto | 3 | 3.7 | 3.7 | **17.1** | M |
| [`U11`](#U11) | Empty states IllustratedMessage actionnables sur le List Report (table vide / filtre sans resultat / erreur) + skeleton | 3 | 3 | 4 | **16** | S |
| [`U12`](#U12) | Capabilities explicites : ConfigVersions vraiment immuable (NonInsertable/Updatable/Deletable) | 2 | 3 | 5 | **15** | S |
| [`U13`](#U13) | Filtres derives sur Projects : serviceCount (range) et protocole present | 3 | 3 | 2.7 | **14.7** | M |

### 2.2 Top 12 toutes zones

| # | Amélioration | Zone | W | I | F | Comp. | Taille |
|---|---|---|:-:|:-:|:-:|:-:|---|
| [`U22`](#U22) | Formulaire Response structure en 4 groupes (Identite/Corps/Matching/Chaos) avec CodeEditor Monaco pour body et matchRule | Object Pages | 5 | 5 | 3.7 | **23.7** | L |
| [`U03`](#U03) | Vues multiples par onglets (quickVariantSelection) sur Services : Tous / Draft / Live / Erreur avec compteurs | List Report | 4.3 | 5 | 4.3 | **22.9** | M |
| [`U25`](#U25) | SideEffects cibles : recalcul des compteurs/criticite et refresh des tables apres applySpec/generateConfig/deploy | Annotations | 4.3 | 5 | 4 | **22.6** | M |
| [`U54`](#U54) | Overview Page 'Control Room' : hub d action quotidienne (files d attente cliquables, zero analytique) | Overview Page & cartes | 5 | 5 | 2.3 | **22.3** | XL |
| [`U40`](#U40) | Confirmation des actions destructrices (applySpec/fork) : Dialog avec apercu d impact chiffre | Object Pages | 4 | 5 | 4 | **22** | M |
| [`U06`](#U06) | Mass actions de cycle de vie : Generate config & Deploy en lot avec multi-selection et MessagePopover de bilan | List Report | 4 | 5 | 3.7 | **21.7** | M |
| [`U14`](#U14) | Text + TextArrangement : libelles humains pour les codes enum et les cles techniques | Annotations | 3.7 | 5 | 4.3 | **21.7** | S |
| [`U21`](#U21) | Object Pages autonomes Endpoints & Responses : drill-down complet Projet>Service>Endpoint>Response | Object Pages | 3.3 | 5 | 5 | **21.6** | M |
| [`U04`](#U04) | Colonnes de portee (serviceCount/endpointCount) + micro-chart de mix de statut dans le LineItem Projects | List Report | 5 | 4.3 | 2.7 | **21.3** | L |
| [`U28`](#U28) | Actions contextuelles sur Responses : Dupliquer, Ajouter variante d erreur 4xx/5xx, Convertir en template | Tables enfants | 4.3 | 4.3 | 4 | **21.2** | M |
| [`U01`](#U01) | FilterBar best-in-class : dropdowns ValueListWithFixedValues sur tous les enums + SelectionFields enrichis + Adapt Filters | List Report | 3.3 | 5 | 4.3 | **20.9** | M |
| [`U05`](#U05) | Criticite de ligne (rowHighlight) + ObjectStatus a icone sur Services, Projects et Responses | List Report | 4 | 4 | 4.7 | **20.7** | S |

### 2.3 Quick wins (faisabilité ≥ 4, S/M)

| # | Amélioration | Zone | W | F | Comp. |
|---|---|---|:-:|:-:|:-:|
| [`U03`](#U03) | Vues multiples par onglets (quickVariantSelection) sur Services : Tous / Draft / Live / Erreur avec compteurs | List Report | 4.3 | 4.3 | 22.9 |
| [`U25`](#U25) | SideEffects cibles : recalcul des compteurs/criticite et refresh des tables apres applySpec/generateConfig/deploy | Annotations | 4.3 | 4 | 22.6 |
| [`U40`](#U40) | Confirmation des actions destructrices (applySpec/fork) : Dialog avec apercu d impact chiffre | Object Pages | 4 | 4 | 22 |
| [`U14`](#U14) | Text + TextArrangement : libelles humains pour les codes enum et les cles techniques | Annotations | 3.7 | 4.3 | 21.7 |
| [`U21`](#U21) | Object Pages autonomes Endpoints & Responses : drill-down complet Projet>Service>Endpoint>Response | Object Pages | 3.3 | 5 | 21.6 |
| [`U28`](#U28) | Actions contextuelles sur Responses : Dupliquer, Ajouter variante d erreur 4xx/5xx, Convertir en template | Tables enfants | 4.3 | 4 | 21.2 |
| [`U01`](#U01) | FilterBar best-in-class : dropdowns ValueListWithFixedValues sur tous les enums + SelectionFields enrichis + Adapt Filters | List Report | 3.3 | 4.3 | 20.9 |
| [`U05`](#U05) | Criticite de ligne (rowHighlight) + ObjectStatus a icone sur Services, Projects et Responses | List Report | 4 | 4.7 | 20.7 |
| [`U15`](#U15) | Criticite semantique generalisee : ObjectStatus colore sur delayMs, fail, statusCode et reponses sans body | Annotations | 4 | 4 | 20 |
| [`U41`](#U41) | Rapport d import partiel riche : MessagePopover avec la raison par operation ignoree | Expérience | 3.7 | 4 | 20 |
| [`U02`](#U02) | Semantic date ranges sur l aspect managed (createdAt/modifiedAt) + tri par recence + colonne Modifie | List Report | 3.7 | 4 | 19.4 |
| [`U37`](#U37) | Indicateur de completude du mock : ObjectStatus 'deployable ?' + MessageStrip d aide quand le service n est pas pret | Object Pages | 3.3 | 4 | 19.2 |
| [`U08`](#U08) | Personnalisation table complete : p13n, grouping/aggregation, export tableur, sticky header, compteur de titre | List Report | 3 | 4.7 | 18.7 |
| [`U45`](#U45) | Sync du theme Monaco <-> theme UI5 (Horizon/Quartz/dark/HCB) dans toutes les instances de CodeEditor, live | Custom controls | 3.3 | 4.7 | 18.7 |
| [`U19`](#U19) | Object Page Service : ObjectStatus de status header + MessageStrip d etat du deploiement (deployState/revision) | Object Pages | 3.3 | 4 | 18.6 |
| [`U20`](#U20) | Visibilite/criticite dynamiques des actions header generateConfig/deploy (OperationAvailable) | Object Pages | 3.3 | 4 | 18.6 |
| [`U26`](#U26) | Highlight de criticite + groupement/tri natif sur les tables enfants (Services/Endpoints/Responses) | Tables enfants | 3.3 | 4 | 18.6 |
| [`U43`](#U43) | MessagePopover global + MessageManager : journal consultable des erreurs serveur (generateConfig/deploy/applySpec/import) | Expérience | 3 | 4.3 | 18.3 |
| [`U52`](#U52) | Lecture seule conditionnelle de CodeEditor selon le status du service (protection des contrats live) | Custom controls | 3 | 4.3 | 18.3 |
| [`U39`](#U39) | Empty states actionnables differencies par section/niveau (Projects/Services/Endpoints/Responses/Config) | Expérience | 3 | 4 | 18 |
| [`U44`](#U44) | Feedback deterministe sur generateConfig/deploy/applySpec : busy local, anti-double-clic, toasts revision-aware + note de revision | Object Pages | 3 | 4 | 18 |
| [`U11`](#U11) | Empty states IllustratedMessage actionnables sur le List Report (table vide / filtre sans resultat / erreur) + skeleton | List Report | 3 | 4 | 16 |
| [`U24`](#U24) | Paginator inter-services + anchored navigation ordonnee sur l Object Page Service | Object Pages | 3 | 4 | 16 |
| [`U38`](#U38) | Disclosure progressive du formulaire Service/Response : Essentials toujours visibles, Advanced replie | Object Pages | 3 | 4 | 16 |
| [`U47`](#U47) | Barre d etat CodeEditor (ligne:colonne, langue, dirty Modifie/Applique) + raccourcis clavier (Save->Apply, Find, Format) | Custom controls | 3 | 4 | 16 |
| [`U50`](#U50) | Formatage/conversion multi-format + Copier/Telecharger le spec depuis l ApiSection | Custom controls | 3 | 4 | 16 |
| [`U12`](#U12) | Capabilities explicites : ConfigVersions vraiment immuable (NonInsertable/Updatable/Deletable) | List Report | 2 | 5 | 15 |

---

## 3. Mini-specs phares (dont le List Report en profondeur)

Améliorations au plus fort composite (List Report garanti), élaborées en mini-spec : état actuel → cible UX → mécanisme FE exact (annotations / extension / manifest) → support backend → critères d'acceptation → lots.

---

### U22 — Formulaire Response structure en 4 groupes (Identite/Corps/Matching/Chaos) avec CodeEditor Monaco pour body et matchRule

#### 1. Pitch
Le contenu le plus édité de toute l'app — le corps d'une réponse mock, sa règle de matching et son profil de chaos — est aujourd'hui noyé dans **un seul FieldGroup plat**, avec `body` en `textarea` brut et `matchRule` totalement **invisible**. U22 éclate la Response Object Page en **4 ReferenceFacets sémantiques** (Identité, Corps, Matching, Chaos), branche le **CodeEditor Monaco existant** sur `body` (coloration auto déduite du `contentType`) et sur `matchRule` (JSON), et ajoute une **lecture de risque immédiate** sur le chaos (criticité `delayMs`/`fail`). Le cœur du mock obtient enfin un éditeur de qualité IDE — par pure réutilisation doctrine.

#### 2. État actuel (précis)
- **Écran** : Responses n'a **pas encore d'Object Page** (manifest n'expose que `ObjectPage`=Projects et `ServicesObjectPage`=Services). U22 **dépend de U21** (ajout de la cible `ResponsesObjectPage`).
- **Annotations** (`app/annotations.cds`) : Responses ne définit que `UI.LineItem` + `UI.FieldGroup#General` **plat** = `[statusCode, contentType, delayMs, fail, isTemplate, body]`. Pas de `Facets`. 
- **`body`** = `@UI.MultiLineText` → `sap.m.TextArea` monochrome, aucune coloration, aucun pliage.
- **`matchRule`** (LargeString JSON, cœur du matching côté moteur Imposter) n'apparaît **dans AUCUNE annotation** → non éditable, non visible.
- **Contrôle réutilisable disponible** : `ext/control/CodeEditor.ts` — propriétés `value`/`language`/`height`/`editable`, événement `change{value}`, fallback `<textarea>`, pretty-print JSON intégré. Pattern de section custom = `ext/fragment/ApiSection.ts` (résolution du contrôle via `getContentAreas()`, `getBindingContext()`).

#### 3. Cible UX
À l'ouverture d'une Response, l'utilisateur voit **4 sections d'Object Page** (`sap.uxap` AnchorBar) :
1. **Identité** — `statusCode`, `contentType`, `isTemplate` (formulaire compact).
2. **Corps** — éditeur Monaco plein cadre pour `body`, **langage choisi automatiquement** d'après `contentType` (`application/json`→json, `text/xml`/`application/xml`→xml, `text/html`→html, sinon plaintext) ; bascule **live** si on change le `contentType`. Bouton **« Format body »** (réutilise le pretty-print JSON du CodeEditor).
3. **Matching** — éditeur Monaco **JSON** pour `matchRule`, enfin éditable, avec libellé explicatif (« Conditions de correspondance évaluées par le moteur »).
4. **Chaos** — `delayMs`, `fail`, surmontés d'un **`ObjectStatus`** coloré + **`@UI.DataPoint` de criticité** sur `delayMs` (vert/jaune/rouge) → lecture de risque instantanée.

Ressenti : on passe d'un « formulaire anonyme » à un **mini-IDE structuré** où chaque aspect du mock a sa place et son éditeur dédié.

#### 4. Mécanisme FE

##### 4.1 Annotations CDS exactes (`app/annotations.cds`)
Remplacer le `FieldGroup#General` de Responses par 4 groupes + Facets + DataPoint :
```cds
annotate AdminService.Responses with @(
  UI: {
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'Identity', Label: 'Identité', Target: '@UI.FieldGroup#Identity' },
      { $Type: 'UI.ReferenceFacet', ID: 'Body',     Label: 'Corps',    Target: '@UI.FieldGroup#Body' },     // hôte du CodeEditor
      { $Type: 'UI.ReferenceFacet', ID: 'Matching', Label: 'Matching', Target: '@UI.FieldGroup#Matching' }, // hôte du CodeEditor
      { $Type: 'UI.ReferenceFacet', ID: 'Chaos',    Label: 'Chaos',    Target: '@UI.FieldGroup#Chaos' }
    ],
    FieldGroup #Identity: { Data: [ { Value: statusCode }, { Value: contentType }, { Value: isTemplate } ] },
    FieldGroup #Body:     { Data: [ { Value: contentType, Label: 'Type (pilote le langage)' } ] }, // placeholder remplacé par la section custom
    FieldGroup #Matching: { Data: [ ] },
    FieldGroup #Chaos: {
      Data: [
        { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Delay', Label: 'Latence' },
        { Value: delayMs }, { Value: fail }
      ]
    },
    DataPoint #Delay: { Value: delayMs, Title: 'Latence (ms)', Criticality: delayCriticality }
  }
) {
  statusCode @title:'Status'; contentType @title:'Content-Type';
  isTemplate @title:'Template'; delayMs @title:'Délai (ms)'; fail @title:'Mode d''échec';
  matchRule  @title:'Règle de matching';  // exposer matchRule (jusqu'ici absent des annotations)
};
```

##### 4.2 Extensions TS (custom sections) — `controlConfiguration` dans `manifest.json`
Doctrine : pas de freestyle. Les facets **Corps** et **Matching** sont rendues par **deux instances d'une même custom section réutilisable** branchée sur la cible `ResponsesObjectPage` (créée en U21) :
```json
"controlConfiguration": {
  "@com.sap.vocabularies.UI.v1.FieldGroup#Body": {
    "fragmentName": "imposter.lab.admin.ext.fragment.ResponseBodyEditor"
  }
}
```
- **`ext/fragment/ResponseBodyEditor.fragment.xml`** : un `imposter.lab.admin.ext.control.CodeEditor` (le contrôle Monaco **existant**, zéro nouveau composant rich) + `OverflowToolbar` avec bouton « Format body ». Hauteur responsive `calc(100vh - 22rem)` (calque ApiSection).
- **`ext/fragment/ResponseBodyEditor.ts`** (handler, `@namespace imposter.lab.admin.ext.fragment`) : 
  - **lecture** : `value="{body}"` (resp. `"{matchRule}"`), `language` initial dérivé de `contentType`.
  - **dérivation langage** : fonction front légère `langFromContentType(ct)` (mime → monaco language) — pur calcul UI dans le handler/contrôle.
  - **write-back** : sur l'événement `change` du CodeEditor → `context.setProperty("body", value)` (resp. `matchRule`) via `getBindingContext()`, **exactement le calque de `ApiSection.onApplySpec`** mais en write direct (pas d'action OData) → marque le draft *dirty*, persiste au Save standard FE.
  - **commutation live** : écoute du binding `contentType` → `codeEditor.setLanguage(langFromContentType(...))` (le `change` Monaco n'est pas refiré, pas de boucle).
  - **Format body** : `codeEditor.format()` (réutilise le pretty-print JSON déjà présent dans `CodeEditor.prepared()`, exposé en méthode publique).
- Le contrôle `CodeEditor.ts` reste **inchangé sauf** : ajout d'un setter `setLanguage()` qui relayoute le modèle Monaco, et d'une méthode `format()` (réutilisant `prepared()`). Aucun nouveau contrôle rich.

##### 4.3 Fonctionnalités sap.fe/sap.m/sap.uxap exploitées
`sap.fe.templates.ObjectPage` (AnchorBar 4 sections), `UI.ReferenceFacet`/`FieldGroup`/`DataFieldForAnnotation`/`DataPoint` (criticité couleur), `sap.uxap.ObjectPageLayout`, `sap.m.ObjectStatus`, custom section via `controlConfiguration.fragmentName`, contrôle `CodeEditor` (Monaco) réutilisé.

#### 5. Support backend CAP minimal
- **Champ virtuel `delayCriticality`** (calque du `statusCriticality` Services existant), SQL pur, self-contained :
```cds
extend projection AdminService.Responses with {
  virtual ( case when fail is not null then 1
                 when delayMs >= 3000 then 2
                 when delayMs >= 1000 then 3   // vert/attention modérée
                 else 3 end ) as delayCriticality : Integer
};
```
- **Optionnel** : `srv` `before('UPDATE', 'Responses')` validant `JSON.parse(body)` quand `contentType='application/json'` et `JSON.parse(matchRule)` si non vide → `req.error(400,…)`. Aucune IA, aucun appel externe.
- Pas de value-help ni $apply nécessaires. **Aucun** autre backend.

#### 6. Parcours
1. List Report Projects → Service → Endpoint → **ligne Response** → ouverture **ResponsesObjectPage** (U21).
2. **Identité** : règle `statusCode`/`contentType` ; passe `contentType` à `application/json`.
3. **Corps** : l'éditeur **bascule en coloration JSON** ; tape le payload, clique **« Format body »** → pretty-print.
4. **Matching** : édite `matchRule` (JSON) dans un vrai éditeur — *première fois possible dans l'app*.
5. **Chaos** : règle `delayMs=4000`, `fail=CloseConnection` → l'`ObjectStatus`/DataPoint passe **rouge** instantanément.
6. **Save** (draft FE) : `body`/`matchRule` persistés via `setProperty` ; validation JSON optionnelle bloque si malformé.

#### 7. Critères d'acceptation
- La Response Object Page affiche **4 sections** Identité/Corps/Matching/Chaos dans l'AnchorBar.
- `body` rendu par **CodeEditor Monaco** ; coloration = json/xml/html/plaintext selon `contentType`, **bascule live** au changement de `contentType` sans perdre le contenu.
- **`matchRule` est éditable** via CodeEditor JSON (régression vs. invisibilité totale).
- Édition du body/matchRule rend le draft **dirty** et **persiste au Save** (write-back `setProperty`).
- Bouton **« Format body »** pretty-print un JSON valide ; no-op silencieux sinon.
- Section **Chaos** : `delayMs` colorée par `delayCriticality` (rouge si `fail` ou délai élevé).
- **Fallback** : si Monaco indisponible (offline/CSP), `<textarea>` éditable et write-back fonctionnels.
- Doctrine : **0 React**, **0 freestyle hors extension FE**, **0 IA/ERP** ; `CodeEditor` réutilisé (pas de second contrôle rich) ; TypeScript, CLI-first.

#### 8. Lots S/M/L
- **S** — Annotations seules : 4 `ReferenceFacet` + `FieldGroup#Identity/#Body/#Matching/#Chaos`, exposition de `matchRule`, `DataPoint#Delay` + virtuel `delayCriticality`. `body`/`matchRule` encore en `MultiLineText`. Valeur immédiate : structure + matchRule visible.
- **M** — Custom section `ResponseBodyEditor` (fragment + handler) branchée sur `#Body` et `#Matching` via `controlConfiguration`, write-back `setProperty`, dérivation langage depuis `contentType`. CodeEditor Monaco sur les deux champs.
- **L** — Commutation **live** du langage au changement de `contentType`, bouton **« Format body »** (U50), validation backend JSON `before('UPDATE')`, `ObjectStatus` + libellés i18n FR/EN, hauteurs responsive, a11y/densité.

> Dépendance : **U21** (cible `ResponsesObjectPage`). Non couvert ailleurs : P32 (Templating `${…}`) et P33 (Rule Builder visuel) sont des sujets distincts — U22 ne traite que la **structuration + éditeur IDE** du formulaire Response.

---

### U03 — Vues multiples par onglets (quickVariantSelection) sur Services : Tous / Draft / Live / Erreur avec compteurs

#### 1. Pitch
Un control-plane de mocks vit autour du cycle **draft → live → error**. Aujourd'hui aucun écran ne donne une vue transverse des services, et « voir les services en erreur » impose de re-filtrer à la main. On expose **Services en List Report autonome** avec une barre d'onglets *Tous | Draft | Live | Erreur*, chacun affichant son **compteur live** (`$count`). On transforme le cycle de vie en navigation à un clic, façon *My Inbox* — l'accélérateur de triage qui manque le plus. Pur Fiori Elements multi-vues : zéro freestyle, zéro backend.

#### 2. État actuel (précis)
- **Manifest** (`app/admin/webapp/manifest.json`) : routes `List` (ListReport `Projects`), `ObjectPage` (`Projects`), `ServicesObjectPage` (ObjectPage `Services`). **Aucune cible List Report `Services`**.
- `status` (enum `draft|live|error`) n'existe qu'en colonne colorée via la virtuelle `statusCriticality` (live=3 vert, error=1 rouge, sinon 2 jaune), dans `Services/@UI.LineItem` (`app/annotations.cds` l.52-59).
- `SelectionFields: [name, protocol, status]` posés, mais **aucun `SelectionVariant`** ni `quickVariantSelection`. Aucune vue à onglets nulle part dans l'app.
- `Services` est une projection top-level (`srv/admin-service.cds` l.21), donc une cible List Report autonome est triviale (pas de navigation parente requise).

#### 3. Cible UX
À l'ouverture du nouveau List Report **Services**, une **barre d'onglets** (IconTabBar FE) sous le titre :
`Tous (N) · Draft (n₁) · Live (n₂) · Erreur (n₃)`
- Chaque onglet = un filtre pré-appliqué ; le **compteur** se rafraîchit en temps réel (clic, refresh, après `deploy`).
- Onglet **Erreur** mis en exergue : libellé/badge **rouge critique** + icône `sap-icon://error`, pour qu'il « crie » quand un mock casse.
- La table conserve `statusCriticality` (lignes colorées), la FilterBar et la personnalisation (p13n) standard. Navigation ligne → `ServicesObjectPage` existante.
- Variante miroir sur **Responses** (lot L) : *Toutes | Templates | Statiques* (ou *2xx | 4xx | 5xx*).

#### 4. Mécanisme FE (annotations + manifest)
**A. Annotations CDS** — dans `app/annotations.cds`, sur `AdminService.Services` :
```cds
annotate AdminService.Services with @(
  UI.SelectionVariant #Draft : {
    Text         : 'Draft',
    SelectOptions: [ { PropertyName: status, Ranges: [ { Sign: #I, Option: #EQ, Low: 'draft' } ] } ]
  },
  UI.SelectionVariant #Live : {
    Text         : 'Live',
    SelectOptions: [ { PropertyName: status, Ranges: [ { Sign: #I, Option: #EQ, Low: 'live' } ] } ]
  },
  UI.SelectionVariant #Error : {
    Text         : 'Erreur',
    SelectOptions: [ { PropertyName: status, Ranges: [ { Sign: #I, Option: #EQ, Low: 'error' } ] } ]
  }
);
```
> Note : l'onglet « Tous » est généré automatiquement par FE quand `quickVariantSelection` est actif ; ne pas déclarer de `#All`. Le filtre status reste **purement annotation** — chaque SelectOptions ne porte qu'une `Range #EQ`.

**B. Manifest** — ajouter route + cible (template FE, **pas** de freestyle) :
```jsonc
// routes[]
{ "pattern": "Services:?query:", "name": "ServicesList", "target": "ServicesList" }
// targets
"ServicesList": {
  "type": "Component", "id": "ServicesList", "name": "sap.fe.templates.ListReport",
  "options": { "settings": {
    "entitySet": "Services",
    "variantManagement": "Page",
    "initialLoad": "Enabled",
    "navigation": { "Services": { "detail": { "route": "ServicesObjectPage" } } },
    "controlConfiguration": {
      "@com.sap.vocabularies.UI.v1.LineItem": {
        "tableSettings": {
          "type": "ResponsiveTable",
          "quickVariantSelection": {
            "showCounts": true,
            "paths": [
              { "annotationPath": "com.sap.vocabularies.UI.v1.SelectionVariant#Draft" },
              { "annotationPath": "com.sap.vocabularies.UI.v1.SelectionVariant#Live" },
              { "annotationPath": "com.sap.vocabularies.UI.v1.SelectionVariant#Error" }
            ]
          }
        }
      }
    }
  } }
}
```
- `quickVariantSelection.paths` + `showCounts:true` → onglets natifs `sap.m.IconTabBar` avec `$count` par vue.
- `ServicesOP` réutilisé en cible de détail : il faut adapter son `pattern` pour accepter aussi `Services({key})` direct (route enfant). Ajouter route `"Services({key}):?query:"` → `ServicesObjectPage`, sans toucher la route imbriquée existante (les deux coexistent).

**C. Wow « onglet Erreur rouge »** (option, doctrine-safe) : `quickVariantSelection` ne stylise pas l'onglet. Pour le badge critique → **controller extension** légère `app/admin/webapp/ext/ServicesListController.ts` (type *controller extension* sur `onAfterRendering`/`onAfterBinding`) qui cible l'`IconTabFilter` de l'onglet *Erreur* et applique `setIconColor("Critical")` + `setIcon("sap-icon://error")` sur le contrôle UI5 standard. **Aucun freestyle de page** : on décore un contrôle FE existant. Si jugé trop intrusif, lot reporté.

#### 5. Support backend CAP
**Aucun.** Compteurs fournis nativement par FE via `$count` sur chaque `SelectionVariant`. `status`/`statusCriticality` déjà projetés. La cohérence des compteurs après `deploy()` est couverte par un `@Common.SideEffects` existant/à ajouter (hors périmètre U03, voir P63) ; sinon le refresh manuel/onglet recalcule `$count`.

#### 6. Parcours
1. L'utilisateur ouvre **Services** (tuile/route `#/Services` ou intent nav depuis Projects).
2. Lit immédiatement la répartition : `Tous 24 · Draft 9 · Live 13 · Erreur 2`.
3. L'onglet **Erreur (2)** rouge attire l'œil → un clic → table filtrée sur les 2 services cassés (lignes rouges via `statusCriticality`).
4. Ouvre un service → `ServicesObjectPage`, corrige, **Deploy** → retour : compteur Erreur retombe à `1`, Live monte à `14`.
5. Bascule *Draft* pour reprendre le backlog de mise en ligne.

#### 7. Critères d'acceptation
- Route `#/Services` rend un **List Report `sap.fe.templates.ListReport`** (template FE, pas freestyle) avec FilterBar, p13n, export standard.
- Barre d'onglets **Tous / Draft / Live / Erreur** ; chaque onglet (sauf Tous) filtre exactement sur `status` correspondant.
- `showCounts:true` : chaque libellé d'onglet affiche un `$count` correct et **se met à jour** après refresh / changement d'onglet / `deploy`.
- Clic sur une ligne navigue vers `ServicesObjectPage` du service.
- Colonnes `statusCriticality` (lignes colorées) préservées dans toutes les vues.
- (Lot M) Onglet **Erreur** : icône + couleur `Critical` rouge via controller extension, sans casser les onglets standard.
- Build `cds build` + `cds-typer` OK ; TypeScript strict pour toute extension ; zéro React, zéro IA/ERP.

#### 8. Lots S / M / L
- **S** — Annotations `SelectionVariant #Draft/#Live/#Error` + `quickVariantSelection.paths` + `showCounts` + nouvelle route/target `ServicesList` + route détail `Services({key})`. Onglets fonctionnels avec compteurs. *Cœur livrable.*
- **M** — Controller extension `ServicesListController.ts` : badge **Erreur rouge critique** (icône + `IconColor`). Entrée i18n FR/EN des libellés d'onglets. Tuile/intent nav vers `#/Services`.
- **L** — Vues miroir sur **Responses** (`SelectionVariant #Templates/#Static` ou `#2xx/#4xx/#5xx` via `Ranges` sur `statusCode`) ; et capitaliser ces `SelectionVariant` comme **variantes nommées partageables** (lien avec U09) pour qu'un onglet devienne une vue sauvegardable/partageable.

> **Hors périmètre / limites connues** : `quickVariantSelection` ne fait varier **que le filtre** (pas de colonnes ni `PresentationVariant` par onglet) ; chaque onglet déclenche un `$count` à chaque rafraîchissement (coût réseau minime, self-contained). Aucune analytique de trafic. Doctrine respectée : FE multi-vues pur annotation+manifest, seule décoration = controller extension sur contrôle UI5 standard.

---

### U40 — Confirmation des actions destructrices (applySpec/fork) : Dialog avec apercu d impact chiffre

#### 1. Pitch
`onApplySpec` (ApiSection.ts l.58-76) exécute aujourd'hui `applySpec` qui, côté serveur, fait un **deep UPDATE remplaçant la composition** `endpoints` (admin-service.ts l.170-171 : *« deletes old endpoints/responses, inserts new »*). Un clic réflexe sur « Apply changes » **détruit silencieusement toutes les réponses éditées à la main**. `fork(targetSlug)` n'a aucun garde-fou UI (slug en collision = échec serveur opaque). On insère deux confirmations déterministes et **chiffrées** (« remplacera N endpoint(s) ») qui transforment un geste dangereux en décision informée. Front-only, zéro IA, zéro ERP.

#### 2. État actuel (précis)
- **Service Object Page → section custom « API »** (`ext/fragment/ApiSection.fragment.xml/.ts`). Bouton « Apply changes » → `onApplySpec` : lit `editor.getValue()`, `bindContext("AdminService.applySpec(...)")`, `.setParameter("spec", …)`, **`.execute()` immédiat** → `context.refresh()` → MessageToast. **Aucune confirmation, aucun comptage d'impact.**
- **Backend** : `applySpec` → `UPDATE.entity(Services, ID).with({ spec, source:'openapi', endpoints })` = remplacement profond destructeur des endpoints + responses.
- **`fork`** : action **bound `Projects`** (`action fork(targetSlug : String) returns Projects;`), deep-copy services→endpoints→responses. **Non exposée en UI** ; si exposée brute, collision de slug → 500 non guidé.
- Modèle Services : `virtual statusCriticality` déjà présent (annotations.cds l.85-93) → patron direct pour un `endpointCount` virtuel.

#### 3. Cible UX
- **applySpec** : au clic, un `sap.m.Dialog` modal **stop** apparaît : `MessageStrip` type `Warning` « Cette opération **remplacera N endpoint(s)** et toutes leurs réponses éditées. » + texte secondaire « M réponse(s) personnalisée(s) seront perdues » (si détectable). Boutons : **« Remplacer »** (`type=Reject`, rouge, à droite) / **« Annuler »** (`Default`, autofocus). Aucune exécution sans confirmation explicite.
- **fork** : Dialog dédié avec `Input` « Slug de la copie », **validation d'unicité live** : `valueState=Error` + « Ce slug existe déjà » dès qu'un projet porte ce slug ; bouton **« Forker »** désactivé tant que slug vide/invalide. Préremplissage `slug-copy`.
- L'utilisateur qui a peaufiné des réponses **ne les écrase plus** par un Apply réflexe ; le chiffre rend la perte tangible.

#### 4. Mécanisme FE

##### 4a. applySpec — confirmation chiffrée (extension de l'existant)
- **Fragment** `app/admin/webapp/ext/fragment/ConfirmApply.fragment.xml` : `sap.m.Dialog` (`type=Message`, `state=Warning`) → `MessageStrip` (`type=Warning`, `showIcon`), `ObjectNumber`/`Text` liés à un `JSONModel "impact"` (`{ count, edited }`), `beginButton` « Remplacer » (`type=Reject`), `endButton` « Annuler ».
- **`ApiSection.ts onApplySpec`** : on **n'exécute plus directement**. On :
  1. lit `context.getObject()` ; obtient N via le champ virtuel `endpointCount` (cf. §5) — fallback `context.requestProperty("endpoints/$count")` ou binding `…/endpoints` length.
  2. `loadFragment`/`Fragment.load` du Dialog, `setModel(new JSONModel({count:N, edited:M}), "impact")`, `dialog.open()`.
  3. **Sur « Remplacer »** uniquement : le code `bindContext` + `setParameter("spec", …)` + `.execute()` + `context.refresh()` **actuel** (l.69-75) est déplacé dans le callback. Sur « Annuler » : `close()`, aucun effet.
- `sap.fe`/`sap.m` exploités : `Dialog`, `MessageStrip`, `Button(type=Reject)`, `JSONModel`, `Fragment`, ExtensionAPI (contexte OData V4 V4 `Context`).

##### 4b. fork — custom action + handler avec garde-fou unicité
- **Annotation** `app/admin/annotations.cds` (Projects, List Report + Object Page) : `UI.Identification`/`LineItem` reçoit
  `{ $Type:'UI.DataFieldForAction', Action:'AdminService.fork', Label:'Fork…', Invocation:{$Type:'Core.OperationInvocationConfiguration', GroupId:'fork'} }` — OU action custom manifest pour ouvrir un dialog **avant** envoi du paramètre (recommandé pour la validation live).
- **`manifest.json` controlConfiguration** : sous la cible `ListReport`/`Projects` ObjectPage, `actions: { "fork": { press:"imposter.lab.admin.ext.ForkHandler.onFork", text:"{i18n>fork}", enabled:true, requiresSelection:true } }` (List) et action header (Object Page).
- **Handler** `app/admin/webapp/ext/ForkHandler.ts` (module standalone, `this = ExtensionAPI`, patron `ImportHandler.ts`) :
  - `loadFragment("imposter.lab.admin.ext.fragment.ForkDialog")` : `sap.m.Dialog` + `Input` (`liveChange`).
  - **Unicité live** : sur `liveChange`, `model.bindList("/Projects", undefined, undefined, new Filter("slug", FilterOperator.EQ, value))` → `requestContexts(0,1)` ; si non vide → `input.setValueState(Error)` + `setValueStateText`. Debounce léger.
  - **Sur « Forker »** : `model.bindContext("AdminService.fork(...)", selectedContext)` (action **bound**), `setParameter("targetSlug", value)`, `.execute()`, puis `api.refresh()` + navigation/MessageToast.

#### 5. Support backend CAP minimal
- **Recommandé (cosmétique perf)** : champ **virtuel `endpointCount`** sur la projection Services, calculé sans round-trip lourd. Patron `statusCriticality` déjà en place (annotations.cds l.85-93). Implémentation : `@cds.on.read`/handler `after('READ', Services)` peuplant `endpointCount` via `$count` des endpoints, OU annotation `@Aggregation`/`$apply`. Permet `MessageStrip` « remplacera 14 endpoints » **sans appel supplémentaire**.
- **Détection « édité main » (M, optionnel, push-wow)** : flag dérivable self-contained — p.ex. `Responses.modifiedAt > endpoint.createdAt` (aspect `managed`) ou comparer au dernier `ConfigVersions`. Si non implémenté, masquer la ligne « M réponses » (le `count` N suffit). **Aucune nouvelle capture de trafic.**
- Sans le virtuel : **aucun** backend requis — N via `endpoints/$count` côté client. Tout est self-contained.

#### 6. Parcours
1. **Apply** : l'utilisateur édite l'OpenAPI, clique « Apply changes » → Dialog Warning « remplacera **14** endpoint(s) et leurs réponses » → « Annuler » (rien) **ou** « Remplacer » → `applySpec` s'exécute, refresh, toast.
2. **Fork** : sélection d'un projet → « Fork… » → Dialog, saisie slug ; collision → `valueState=Error` live, bouton grisé ; slug libre → « Forker » → `fork(targetSlug)`, copie créée, refresh.

#### 7. Critères d'acceptation
- AC1 — **Aucun** appel `applySpec` n'est émis sans clic sur « Remplacer » (vérif réseau : 0 POST au clic « Apply », 1 POST après « Remplacer », 0 après « Annuler »).
- AC2 — Le Dialog affiche le **compte réel N** d'endpoints du service courant (cohérent avec `endpoints/$count`).
- AC3 — Bouton destructeur « Remplacer » = `type=Reject` (rouge) ; « Annuler » a l'autofocus.
- AC4 — Fork : `Input` vide ou slug déjà existant ⇒ bouton « Forker » désactivé et `valueState=Error` ; slug unique ⇒ action `fork` exécutée avec `targetSlug` exact.
- AC5 — La validation d'unicité est **live** (avant submit), via `$filter slug eq …`, sans 500 serveur.
- AC6 — Doctrine : `ForkHandler.ts`/`ConfirmApply.fragment.xml`/`ForkDialog.fragment.xml` en **TS + fragments XML UI5**, zéro React, zéro freestyle hors `ext/`. Compile cds-typer/ts.
- AC7 — i18n FR/EN pour tous les libellés (Remplacer/Annuler/Fork/Slug existe déjà).

#### 8. Lots S / M / L
- **S** (cœur garde-fou applySpec) : `ConfirmApply.fragment.xml` + refactor `onApplySpec` (déplacer l'`execute()` derrière confirmation), N via `endpoints/$count` côté client. Élimine déjà la perte silencieuse. **Aucun backend.**
- **M** (fork sécurisé) : `ForkHandler.ts` + `ForkDialog.fragment.xml` + custom action manifest/annotation, validation d'unicité slug live (`bindList`/Filter). i18n.
- **L** (raffinement) : champ virtuel `endpointCount` (suppression du round-trip), affichage « M réponses éditées main » (heuristique `managed`/ConfigVersions), `MessageStrip` enrichi listant les paths impactés, et application du même patron de confirmation aux autres remplacements (re-`importSpec` sur service existant si pertinent).

---

### U06 — Mass actions de cycle de vie : Generate config & Deploy en lot avec multi-selection et MessagePopover de bilan

#### 1. Pitch
Après un `fork` ou un import en masse, on a N services en `draft`. Aujourd'hui chaque passage en `live` = 1 clic `generateConfig` + 1 clic `deploy` PAR ligne. Cette amélioration ajoute, sur la table Services, la **multi-sélection** et trois actions de masse de toolbar — *Generate config (sélection)*, *Deploy (sélection)*, et l'enchaînement signature *Promote (sélection)* (generate → deploy) — qui bouclent sur la sélection, font basculer les lignes au vert sous les yeux de l'utilisateur (SideEffects) et agrègent un **bilan auditable** dans un MessagePopover. Geste de cockpit d'exploitation, zéro IA, zéro ERP.

#### 2. État actuel (écran/contrôle concerné)
- `app/annotations.cds` : `Services.@UI.LineItem` contient deux `UI.DataFieldForAction` (`AdminService.generateConfig`, `AdminService.deploy`) → boutons **par ligne**. `UI.Identification` rejoue ces deux actions dans le header de l'Object Page Service.
- Les Services **n'ont pas de List Report propre** : ils apparaissent (a) dans la section *Services* de la **Projects Object Page** (`Facets → services/@UI.LineItem`, table gérée par `sap.fe.macros.Table`), et (b) comme **ServicesObjectPage** (`manifest.json` target, `entitySet: Services`).
- `manifest.json` : aucune `controlConfiguration` sur la table Services → **`selectionMode` par défaut (None/Single)**, pas de mode multi.
- Actions `generateConfig()` / `deploy()` : **bound, déjà présentes** dans `srv/admin-service.cds` (retournent `Services`).
- Extensions de référence déjà en place : `ext/ImportHandler.ts` (custom action toolbar, `this = ExtensionAPI`, boucle de fichiers + bilan `MessageToast`) et `ext/fragment/ApiSection.ts`. Pattern strictement réutilisable.

#### 3. Cible UX (ce que voit/ressent l'utilisateur)
- Dans la section *Services* de l'Object Page Projet, des **cases à cocher** apparaissent (mode multi). L'utilisateur coche 10 services `draft`.
- Trois boutons de toolbar, **désactivés tant que rien n'est sélectionné** (`requiresSelection`) : *Generate config*, *Deploy*, *Promote* (icône `sap-icon://shipping-status`).
- Au clic sur *Promote*, un `BusyDialog`/indicateur de progression affiche **n/total** pendant la boucle. À chaque succès, la ligne correspondante **passe au vert** (colonne *Status* via `statusCriticality`, rafraîchie par `@Common.SideEffects`).
- En fin de boucle : un **MessagePopover** (ancré sur un bouton « Bilan » de la toolbar, badge count) liste **n réussis / n échoués**, une ligne par service avec nom + raison d'échec, types `Success`/`Error`. Le compteur d'erreurs reste visible jusqu'à acquittement → opération **fiable et auditable**.

#### 4. Mécanisme FE

##### 4.1 Annotations CDS (`app/annotations.cds`)
Les actions bound existent déjà dans le `LineItem`. On les **réexpose en actions de toolbar** de la table Services via `@UI.LineItem` n'est pas le bon vecteur pour la toolbar custom — on passe par le **manifest** (§4.3). Côté CDS, ajouter **uniquement** `@Common.SideEffects` sur `deploy` (et `generateConfig`) pour invalider le statut/criticité après exécution :

```cds
annotate AdminService.Services with @(
  Common.SideEffects #afterDeploy : {
    SourceProperties      : [],                       // déclenché par l'action bound
    TargetProperties      : [ 'status' ],
    TargetEntities        : [ ]
  }
);
// SideEffects portées par l'action elle-même (refresh status + virtual statusCriticality) :
annotate AdminService.Services actions {
  deploy         @(Common.SideEffects #onDeploy : { TargetProperties : [ '_it/status', '_it/statusCriticality' ] });
  generateConfig @(Common.SideEffects #onGen    : { TargetProperties : [ '_it/status', '_it/statusCriticality' ] });
}
```

> Note : `statusCriticality` est un champ **virtual** (calculé `case status … end`). Le re-fetch de `status` par les SideEffects ré-évalue la criticité ; si l'invalidation virtuelle ne suit pas, l'extension fait un `context.refresh()` ciblé par ligne (cf. §4.2). On garde le `LineItem` actuel inchangé (les `DataFieldForAction` par ligne restent pour l'unitaire).

##### 4.2 Extension : controller extension TS
Nouveau composant `app/admin/webapp/ext/MassLifecycleHandler.ts` — **module standalone d'event handlers** (même forme que `ImportHandler.ts`, `this = ExtensionAPI` de l'Object Page). Trois fonctions exportées : `onMassGenerate`, `onMassDeploy`, `onMassPromote`.

Mécanique commune (réutilisée) :
- `const contexts = this.getSelectedContexts()` (ou via l'API table FE) → liste de `Context` v4.
- Boucle séquentielle : pour chaque `ctx`, `model.bindContext("generateConfig(...)", ctx)` / `"deploy(...)"`, puis `await action.execute()`. *Promote* = `generate` puis `deploy` sur le même `ctx`.
- Progression live : `BusyDialog` ou `sap.m.ProgressIndicator` dans un petit `Dialog` (fragment `ext/fragment/MassProgress.fragment.xml`), maj `n/total` via `JSONModel`.
- Agrégation : pour chaque résultat, `push` dans le **Messaging model** via `sap.ui.core.message.Message` (`type: Success|Error`, `message`, `additionalText = service name`) → `Messaging.addMessages(...)`.
- Bilan : ouverture d'un **`sap.m.MessagePopover`** (fragment `ext/fragment/MassResult.fragment.xml`) lié au `messaging>/` model, ancré sur le bouton « Bilan ».
- Rafraîchissement : SideEffects basculent le statut ; sinon `this.refresh()` ou `ctx.refresh()` par ligne réussie pour faire verdir la criticité.

Contrôle réutilisable & testable seul : encapsuler la boucle + l'agrégation dans une classe `MassActionRunner` (UI5 `ManagedObject` ou simple module testé en isolation) → conforme à la doctrine « chaque extension = un custom control réutilisable et testable seul ».

##### 4.3 Réglages manifest (`controlConfiguration`)
Sur la table Services de l'**Object Page Projet** (`ObjectPage` target, `entitySet: Projects`), cibler la section `services/@UI.LineItem` :

```jsonc
"ObjectPage": { "options": { "settings": {
  "controlConfiguration": {
    "services/@com.sap.vocabularies.UI.v1.LineItem": {
      "tableSettings": { "type": "ResponsiveTable", "selectionMode": "Multi" },
      "actions": {
        "MassPromote":  { "press": "imposter.lab.admin.ext.MassLifecycleHandler.onMassPromote",  "text": "Promote",         "requiresSelection": true, "enabled": true },
        "MassDeploy":   { "press": "imposter.lab.admin.ext.MassLifecycleHandler.onMassDeploy",   "text": "Deploy",          "requiresSelection": true },
        "MassGenerate": { "press": "imposter.lab.admin.ext.MassLifecycleHandler.onMassGenerate", "text": "Generate config", "requiresSelection": true }
      }
    }
  }
}}}
```

Idem, si un List Report Services natif est introduit plus tard, répliquer le bloc sous le target `List`/`@…UI.LineItem`. Briques sap.fe/sap.m exploitées : `sap.fe.macros.Table` (multi-select + toolbar actions `requiresSelection`), `ExtensionAPI.getSelectedContexts`, `sap.m.MessagePopover`, `sap.ui.core.message.Messaging`, `sap.m.BusyDialog`/`ProgressIndicator`.

#### 5. Support backend CAP minimal
- Actions bound `generateConfig()` / `deploy()` : **déjà présentes** (`srv/admin-service.cds`). Aucune nouvelle action.
- Ajout d'annotations `@Common.SideEffects` sur `deploy`/`generateConfig` pour invalider `status` (et donc la criticité virtuelle) après exécution — **déclaratif, sans IA ni ERP**.
- Pas d'action OData batch native : la boucle reste **N round-trips** côté client (assumé ; mitigé par la progression live). Optionnel (lot L) : une action unbound `deployMany(serviceIds: many UUID)` côté CAP pour un seul round-trip — **hors périmètre minimal**.

#### 6. Parcours
1. L'utilisateur `fork` un projet → N services en `draft`.
2. Object Page Projet → section *Services* → coche les services à promouvoir (multi-sélection).
3. Clic *Promote (sélection)*.
4. Dialog de progression `n/total` ; les lignes verdissent au fur et à mesure (SideEffects).
5. Fin → MessagePopover s'ouvre : « 9 réussis, 1 échoué » + détail par service.
6. L'utilisateur acquitte ; le projet est `live` en deux clics.

#### 7. Critères d'acceptation
- La table Services (section Object Page Projet) est en **multi-sélection** ; cases à cocher visibles.
- Les actions *Generate config*, *Deploy*, *Promote* sont **désactivées sans sélection** (`requiresSelection`) et actives dès ≥1 ligne cochée.
- *Promote* exécute `generateConfig` **puis** `deploy` sur chaque contexte sélectionné, en séquence.
- Un indicateur **n/total** s'affiche pendant la boucle.
- Chaque ligne réussie voit sa colonne *Status* basculer (criticité verte) **sans rechargement manuel** de page.
- Un **MessagePopover** agrège `n réussis` / `n échoués`, une entrée par service, type `Success`/`Error`, avec le nom du service ; un échec n'interrompt pas la boucle.
- Aucune régression sur les `DataFieldForAction` unitaires existants (`LineItem` + `Identification`).
- Zéro React, zéro freestyle hors extension FE, zéro appel IA/ERP. TypeScript only (`MassLifecycleHandler.ts`).

#### 8. Lots S / M / L
- **S** — `selectionMode: Multi` + actions de toolbar *Generate config* / *Deploy* (`requiresSelection`) ; `MassLifecycleHandler.ts` bouclant `getSelectedContexts()` + `execute()` ; bilan minimal en `MessageToast` (`n réussis / n échoués`), à la manière de `ImportHandler.importFiles`.
- **M** — `MassActionRunner` réutilisable + **MessagePopover** détaillé (Messaging model, une ligne/service, raison d'échec) ; `@Common.SideEffects` sur `deploy`/`generateConfig` pour verdir les lignes live ; bouton « Bilan » avec badge count.
- **L** — action *Promote* (generate→deploy chaînée) + **ProgressIndicator n/total** dans un dialog ; réplication sur un futur List Report Services ; option backend `deployMany` unbound (un seul round-trip) si la latence N×round-trips devient gênante.

##### Fichiers concernés
- `/home/user/projects/imposter-lab/poc/app/annotations.cds` (ajout `@Common.SideEffects` sur actions `deploy`/`generateConfig`)
- `/home/user/projects/imposter-lab/poc/app/admin/webapp/manifest.json` (target `ObjectPage` → `controlConfiguration` `services/@…LineItem` : `selectionMode: Multi` + 3 actions de toolbar)
- `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/MassLifecycleHandler.ts` (nouveau, pattern `ImportHandler.ts`)
- `/home/user/projects/imposter-lab/poc/app/admin/webapp/ext/fragment/MassProgress.fragment.xml` et `MassResult.fragment.xml` (nouveaux)

Note de réalité (non bloquante) : il n'existe **pas** de List Report Services natif ; la cible primaire de l'action de masse est la **table Services de l'Object Page Projet** (`services/@UI.LineItem`), exactement là où l'on arrive après un `fork`.

---

### U14 — Text + TextArrangement : libelles humains pour les codes enum et les cles techniques

#### 1. Pitch
Aujourd'hui l'app affiche des **codes techniques nus** partout : `rest`, `live`, `GET`, `EmptyResponse`, et un **UUID** pour le projet d'un service. Une seule passe d'annotations `@Common.Text` + `@Common.TextArrangement` transforme chaque code en **libellé métier** (« OData V4 », « En production », « Réponse vide… ») et remplace l'UUID par `project.name` — simultanément sur **listes, filtres, formulaires et headers**. Coût marginal, effet « produit fini » immédiat. Pur annotation, zéro freestyle, zéro IA.

#### 2. État actuel (précis)
- **Services LineItem** (List Report ServicesObjectPage / table Endpoints) : colonne `protocol` = `rest`, `status` = `live`/`draft`/`error` brut (criticité via virtual `statusCriticality` mais texte = code).
- **Services HeaderInfo** : `Description=protocol` → l'Object Page Service affiche `rest` sous le titre.
- **Services FieldGroup#General** : champs `protocol`, `source`, `status` rendus en code par `sap.fe.macros.Field`.
- **Services.project** : association vers Projects, mais aucune annotation `Text` → l'objet/colonne affiche le **GUID** du projet.
- **Endpoints LineItem / form** : `method` = `GET`, `POST`… code nu.
- **Responses form** : `fail` = `EmptyResponse` / `CloseConnection` code nu.
- **SelectionFields** (FilterBar Services : `protocol`, `status`) : les valeurs du filtre s'affichent en code.
- Aucun `@Common.Text` nulle part dans `app/annotations.cds`.

#### 3. Cible UX
- En liste : colonne Protocole affiche **« REST API »**, Statut affiche **« En production »** (toujours avec la pastille de criticité existante).
- En filtre : le dropdown propose des libellés lisibles ; la jeton de filtre montre le texte, pas le code.
- En formulaire (Object Page Service / Responses) : `Source`, `Échec` lisent **« Réponse vide (EmptyResponse) »** (TextFirst → power-user garde le code).
- En header Service : sous le titre, **« OData V4 »** au lieu de `rest`.
- Colonne / champ **Projet** d'un Service : **« SmartyPro »** au lieu de `7f3c…-…`.
- Densité préservée : `#TextOnly` dans les LineItems denses, `#TextFirst` dans les forms.

#### 4. Mécanisme FE (annotations CDS EXACTES + manifest)
Source du texte = **entités de value-help (code+text) de U01** (`ProtocolVH`, `StatusVH`, `SourceVH`, `MethodVH`, `FailVH`), réutilisées telles quelles. Le `@Common.Text` pointe vers le champ `text` de la VH résolue via la `@Common.ValueList`/association de U01 (clé `code`). Pour `project`, le texte vient de l'association native `project.name` (aucune VH).

##### 4.1 Texte des enums (Services)
Dans `app/annotations.cds`, sur l'entité projetée `Services` (service admin) :
```cds
annotate AdminService.Services with {
  protocol @Common.Text: protocol.text @Common.TextArrangement: #TextOnly;
  status   @Common.Text: status.text   @Common.TextArrangement: #TextOnly;
  source   @Common.Text: source.text   @Common.TextArrangement: #TextFirst;
};
```
> `protocol.text` suppose l'**association de navigation vers la VH** introduite par U01 (ex. `protocol` redéfini en association managed `to ProtocolVH` ou champ `protocol_text` exposé). Si U01 expose plutôt un champ texte plat (`protocolText`), utiliser `@Common.Text: protocolText`. **Dépendance dure : séquencer U14 juste après U01.**

##### 4.2 Enums Endpoints / Responses
```cds
annotate AdminService.Endpoints with {
  method @Common.Text: method.text @Common.TextArrangement: #TextOnly;
};
annotate AdminService.Responses with {
  fail @Common.Text: fail.text @Common.TextArrangement: #TextFirst;
};
```

##### 4.3 Projet (UUID → name) — immédiat, sans VH
```cds
annotate AdminService.Services with {
  project @Common.Text: project.name @Common.TextArrangement: #TextOnly;
};
```
L'association `Services.project -> Projects` existe déjà ; `project.name` est navigable. Indépendant de U01 → **livrable en lot S même si U01 glisse**.

##### 4.4 HeaderInfo Services
`Description` reste `Description: { $Type:'UI.DataField', Value: protocol }` : grâce au `@Common.Text` + `#TextOnly` posé sur `protocol`, `sap.fe.macros.Field` rend automatiquement **le texte** dans le header. **Aucune modif structurelle du HeaderInfo** nécessaire.

##### 4.5 Manifest
Aucune `controlConfiguration` requise : le rendu Texte est natif `sap.fe.macros.Field` (Field/Table FE résolvent `@Common.Text`/`TextArrangement` côté liste, filtre et form). `autoExpandSelect` (déjà actif dans le model) assure l'expand de `project`/des VH dans le `$select`/`$expand`. **Aucune extension TS** — pas de nouveau composant dans `app/admin/webapp/ext/*`.

#### 5. Support backend CAP minimal
- **Aucun champ nouveau.** Réutilise strictement les entités VH (code+text) de **U01**.
- Vérifier que la projection `AdminService` **expose** les entités VH et l'association de navigation enum→VH (sinon `protocol.text` ne résout pas). C'est porté par U01.
- `project.name` : déjà exposé via l'association existante ; s'assurer que `Projects` est dans le service admin (c'est le cas).
- Pas de side-effect, pas de `$apply`, pas de virtual field. Self-contained.

#### 6. Parcours
1. L'utilisateur ouvre le **List Report Projects**, descend dans un Projet → **Services** : la colonne Protocole dit « REST API », Statut « En production » (+ pastille verte).
2. Il filtre la table Services par Statut : le dropdown liste des libellés ; le jeton affiche « En erreur ».
3. Il ouvre une **Service Object Page** : header montre « OData V4 » ; le champ **Projet** montre « SmartyPro ».
4. Il déroule **Endpoints** : méthode « GET » (déjà lisible) inchangée, cohérence visuelle ; ouvre une **Response** : champ Échec « Réponse vide (EmptyResponse) ».
5. Aucun écran ne montre plus de code nu involontaire ni d'UUID.

#### 7. Critères d'acceptation
- AC1 : Dans Services LineItem, `protocol`/`status` affichent le **texte** (TextOnly), la pastille de criticité reste pilotée par `statusCriticality`.
- AC2 : FilterBar Services : les valeurs `protocol`/`status` s'affichent et se filtrent par libellé.
- AC3 : Service Object Page header : `Description` affiche le libellé protocole, pas `rest`.
- AC4 : Champ **Projet** d'un Service affiche `project.name`, jamais l'UUID, en liste comme en form.
- AC5 : Forms : `source`/`fail` en **TextFirst** → « Texte (code) ».
- AC6 : Endpoints `method` en TextOnly cohérent.
- AC7 : Zéro régression réseau (un seul round-trip ; `$expand` auto), zéro erreur console FE sur résolution `@Common.Text`.
- AC8 : Pur annotation : aucun fichier ajouté sous `ext/`, aucune `controlConfiguration` ajoutée.

#### 8. Lots S / M / L
- **Lot S (indépendant, livrable seul)** : `@Common.Text: project.name #TextOnly` sur `Services.project` (UUID → name) + correction HeaderInfo implicite. Aucune dépendance à U01.
- **Lot M (après U01)** : `@Common.Text`/`#TextOnly` sur `protocol`, `status` (Services) et `method` (Endpoints) — listes, filtres, headers. Réutilise les VH de U01.
- **Lot L (polish)** : `#TextFirst` sur `source` (Services) et `fail` (Responses) dans les forms + revue i18n FR/EN des libellés VH (cohérence avec U53), passe a11y (lecteur d'écran lit le libellé, pas le code).

> **Note de durcissement (critique)** : trancher la **source du texte** — si les libellés viennent d'i18n plutôt que d'entités VH dédiées, aligner avec U53 et éviter une entité VH purement décorative ; sinon réutiliser les VH de U01. Le lot S (`project.name`) ne dépend d'aucune des deux et peut partir immédiatement.

---

### U21 — Object Pages autonomes Endpoints & Responses : drill-down complet Projet>Service>Endpoint>Response

#### 1. Pitch
Aujourd'hui la hiérarchie meurt à 2 niveaux : on navigue Projet -> Service, puis Endpoints et Responses ne sont que des **tables enfant aveugles** (ReferenceFacet) où cliquer une ligne ne mène nulle part. On ajoute deux **cibles Object Page Fiori Elements full-blown** — `EndpointObjectPage` (niveau 3) et `ResponseObjectPage` (niveau 4) — avec routes à patterns imbriqués, en-têtes `HeaderInfo` et facets. Résultat : une vraie épine dorsale navigable, bookmarkable par niveau, qui débloque toutes les autres propositions Object Page (U22 formulaire Response riche, U31 header Endpoint, U32 micro-charts). 100 % template FE, zéro freestyle.

#### 2. État actuel (précis)
- `app/admin/webapp/manifest.json` `sap.ui5.routing` : **3 routes / 3 targets seulement** — `List` (ListReport Projects), `ObjectPage` (Projects), `ServicesObjectPage` (Services). Pattern le plus profond : `Projects({key})/services({key2}):?query:`.
- `app/annotations.cds` : `AdminService.Endpoints` (l.98) possède `UI.LineItem` [method, path, operationId, summary], `UI.Facets` [General FieldGroup, Responses ReferenceFacet -> `responses/@UI.LineItem`] et `UI.Identification` — **mais pas de `UI.HeaderInfo`**. `AdminService.Responses` (l.129) possède `UI.LineItem` [statusCode, contentType, delayMs, isTemplate] et `FieldGroup#General` — **ni `HeaderInfo` ni `Facets`**.
- Conséquence : la table Endpoints sous le Service et la table Responses (visible seulement si on imaginait un OP Endpoint) sont des culs-de-sac. Le `body` (champ MultiLineText) est édité à l'étroit dans une table dense ; aucun écran de détail, aucune URL par endpoint/réponse.

#### 3. Cible UX
- Clic sur une ligne de la table **Endpoints** (sur la Service OP) -> ouverture d'une **Endpoint Object Page** : en-tête « GET /orders » (TypeName *Endpoint*, Title = path, Description = method + operationId), facet *General* (form édition) + facet *Responses* (table).
- Clic sur une ligne **Responses** (table de l'Endpoint OP) -> ouverture d'une **Response Object Page** : en-tête « 200 · application/json » (TypeName *Response*, Title = statusCode), formulaire riche avec **place confortable pour éditer le `body`** (socle de U22).
- L'utilisateur ressent une **profondeur de 4 niveaux cohérente** : fil d'Ariane (breadcrumb FE auto), back navigation, et **URL bookmarkable** à chaque niveau (`#/Projects(..)/services(..)/endpoints(..)/responses(..)`). Édition directe non-draft (mode déjà en place), boutons Save/Cancel standard FE.

#### 4. Mécanisme FE

##### 4.1 Annotations CDS exactes (`app/annotations.cds`)
Ajouter `UI.HeaderInfo` à **Endpoints** (à fusionner dans le bloc `annotate AdminService.Endpoints`) :
```cds
HeaderInfo: {
  $Type         : 'UI.HeaderInfoType',
  TypeName      : 'Endpoint',
  TypeNamePlural: 'Endpoints',
  Title         : { $Type: 'UI.DataField', Value: path },
  Description   : { $Type: 'UI.DataField', Value: method }
},
```
Ajouter `UI.HeaderInfo` **et** `UI.Facets` à **Responses** :
```cds
HeaderInfo: {
  $Type         : 'UI.HeaderInfoType',
  TypeName      : 'Response',
  TypeNamePlural: 'Responses',
  Title         : { $Type: 'UI.DataField', Value: statusCode },
  Description   : { $Type: 'UI.DataField', Value: contentType }
},
Facets: [
  { $Type: 'UI.ReferenceFacet', ID: 'General', Label: 'General',
    Target: '@UI.FieldGroup#General' }
],
```
(Le `FieldGroup#General` Responses [statusCode, contentType, delayMs, fail, isTemplate, body] existe déjà ; U22 l'enrichira. `body @UI.MultiLineText` déjà posé.) Le `FieldGroup#General` Endpoints existant sert de facet *General*.

##### 4.2 Routing manifest (`app/admin/webapp/manifest.json`, `sap.ui5.routing`)
Ajouter **2 routes** (patterns imbriqués key3/key4) :
```json
{ "pattern": "Projects({key})/services({key2})/endpoints({key3}):?query:",
  "name": "EndpointObjectPage", "target": "EndpointObjectPage" },
{ "pattern": "Projects({key})/services({key2})/endpoints({key3})/responses({key4}):?query:",
  "name": "ResponseObjectPage", "target": "ResponseObjectPage" }
```
Ajouter **2 targets** `sap.fe.templates.ObjectPage` :
```json
"EndpointObjectPage": { "type": "Component", "id": "EndpointObjectPage",
  "name": "sap.fe.templates.ObjectPage",
  "options": { "settings": { "editableHeaderContent": false, "entitySet": "Endpoints",
    "navigation": { "responses": { "detail": { "route": "ResponseObjectPage" } } } } } },
"ResponseObjectPage": { "type": "Component", "id": "ResponseObjectPage",
  "name": "sap.fe.templates.ObjectPage",
  "options": { "settings": { "editableHeaderContent": false, "entitySet": "Responses" } } }
```
Câbler la **navigation descendante** :
- Dans `ServicesObjectPage.settings`, ajouter `"navigation": { "endpoints": { "detail": { "route": "EndpointObjectPage" } } }` (à côté de la section `ApiSection` existante, ne pas l'écraser).
- Dans `EndpointObjectPage.settings`, la `navigation.responses.detail.route` (ci-dessus) rend la table Responses cliquable.

##### 4.3 Fonctionnalités sap.fe exploitées
`sap.fe.templates.ObjectPage` (header dynamique `sap.uxap.ObjectPageLayout`, breadcrumbs auto, edit flow non-draft, `sap.fe.macros.Table`/`Form`), routing FE multi-niveaux avec deep-link / `_routing` deep-create, `sap.fe.core` navigation contextuelle. **Aucune extension freestyle** : tout est template + annotations + manifest. Le `dist/manifest.json` sera régénéré au build (ne pas éditer à la main).

#### 5. Support backend CAP
**Aucun.** `Endpoints` et `Responses` sont déjà projetés top-level dans `AdminService` avec clés `cuid`, donc directement adressables par `entitySet`. Édition directe non-draft = mode actuel. Self-contained, zéro IA, zéro ERP, zéro nouveau champ.

#### 6. Parcours
1. List Report Projects -> clic ligne -> Project OP.
2. Facet *Services* -> clic ligne -> Service OP (inchangée, garde sa custom section API).
3. Facet *Endpoints* -> **clic ligne -> Endpoint OP** : header « POST /orders », form General éditable, facet Responses.
4. Facet *Responses* -> **clic ligne -> Response OP** : header « 201 · application/json », form avec body au large.
5. Back / breadcrumb reviennent niveau par niveau ; copier l'URL à n'importe quel niveau et la rouvrir restaure exactement l'écran.

#### 7. Critères d'acceptation
- Les 2 routes et 2 targets existent ; `cds build` + démarrage app sans erreur de routing ; `dist/manifest.json` régénéré cohérent.
- Cliquer une ligne Endpoints ouvre l'Endpoint OP avec header « path / method+operationId » et les facets General + Responses ; cliquer une ligne Responses ouvre la Response OP avec header « statusCode / contentType ».
- URL de chaque niveau (key3, key4) **bookmarkable** : collée dans une nouvelle session, elle ouvre le bon objet (pas de redirection vers la List).
- Édition du `body` possible depuis la Response OP (Save/Cancel FE) sans table dense.
- Back / breadcrumb naviguent niveau-1 ; aucune régression sur Project OP, Service OP ni la custom section API/ImportSpec.
- Zéro contrôle freestyle ajouté ; lint TS vert ; densités compact+cozy OK.

#### 8. Lots S / M / L
- **Lot S (socle navigable, ~½ j)** : `HeaderInfo` Endpoints + Responses ; `Facets` Responses (-> General) ; 2 routes + 2 targets manifest ; navigation `endpoints.detail` (Service OP) et `responses.detail` (Endpoint OP). Critère minimal : drill-down 4 niveaux cliquable et bookmarkable.
- **Lot M (confort & robustesse)** : titres `@title` manquants sur champs Endpoints/Responses des nouveaux OP ; vérif breadcrumbs/back ; édition `body` confortable ; tests deep-link (key3/key4) en session vierge ; i18n FR/EN des TypeName via `i18n` plutôt que littéraux.
- **Lot L (extensions branchées — autres specs)** : socle prêt pour **U22** (formulaire Response riche : CodeEditor Monaco pour `body`, value-help `fail`/`statusCode`), **U31** (header Endpoint enrichi DataPoint/ObjectStatus), **U32** (micro-charts), `@Common.SideEffects` (refresh après deploy). Hors périmètre U21 mais hébergés par ces deux OP.

---

### U04 — Colonnes de portee (serviceCount/endpointCount) + micro-chart de mix de statut dans le LineItem Projects

#### 1. Pitch
Transformer la List Report Projects (aujourd'hui `name | slug | description`) en **tableau de bord scannable** : chaque ligne révèle d'un coup d'œil la **taille** (nb de services, nb d'endpoints) et la **santé** d'un projet (vert si tout est `live`, rouge si au moins un `error`), avec un **micro-chart Harvey-Ball** du mix `draft/live/error`. Premier usage de `sap.suite.ui.microchart` du brief, 100% self-contained, zéro IA/ERP.

#### 2. État actuel (précis)
- **Écran** : List Report `Projects` (target `List`, `sap.fe.templates.ListReport`, `ResponsiveTable`), route `list`.
- **Contrôle** : table `@UI.LineItem` = `[name, slug, description]` (`app/annotations.cds` l.16-20). Aucune métrique, aucun micro-chart nulle part.
- **Précédent réutilisable** : le pattern « champ virtuel piloté annotation » fonctionne déjà — `statusCriticality` est un virtual **de projection CDS pure** (`extend projection AdminService.Services`, l.85-93) consommé par `Criticality`. On le généralise, mais les COUNT exigent un handler READ-after (le DB ne calcule pas l'agrégat par ligne).
- Sur `Services` LineItem : pas de `endpointCount`, `responseCount`, ni révision courante.

#### 3. Cible UX (ce que voit/ressent l'utilisateur)
- Nouvelles colonnes numériques **Services** et **Endpoints** (alignées à droite), lisibles sans ouvrir l'Object Page.
- Une colonne **Santé** = `ObjectStatus` à icône + criticité (vert `Positive` / rouge `Negative` / jaune `Critical`), texte « 3/4 live ».
- Une colonne **Mix de statut** = Harvey-Ball micro-chart inline (part `live` remplie en vert ; tooltip « live 3 · draft 1 · error 0 »). La liste « respire » comme un cockpit.
- Sur **Services** LineItem : `endpointCount`, `responseCount`, `currentRevision` (n° de la dernière ConfigVersion).
- **Honnêteté UX** : les colonnes calculées sont d'**affichage seul** (non triables/filtrables côté DB) → on les marque `sortable:false, filterable:false` pour éviter une promesse trompeuse.

#### 4. Mécanisme FE

##### 4.1 Annotations CDS (`app/annotations.cds`)
DataPoint santé + ajout des colonnes (les `Value` pointent sur des virtuals exposés par `srv`) :
```cds
annotate AdminService.Projects with @(
  UI: {
    DataPoint #Health: {
      Value      : healthText,        // ex. "3/4 live"
      Criticality: healthCriticality, // 1 rouge / 2 jaune / 3 vert
      Title      : 'Health'
    },
    LineItem: [
      { Value: name,        Label: 'Name' },
      { Value: slug,        Label: 'Slug' },
      { Value: serviceCount,  Label: 'Services' },
      { Value: endpointCount, Label: 'Endpoints' },
      { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Health', Label: 'Health' }
      // la colonne micro-chart est injectée en custom column (4.3)
    ]
  }
) {
  serviceCount  @title: 'Services';
  endpointCount @title: 'Endpoints';
};
```
Exploite : `UI.DataPoint` + `Criticality` (ObjectStatus auto rendu par sap.fe), `DataFieldForAnnotation`.

##### 4.2 Custom control TS réutilisable (doctrine : composant UI5 isolé/testable)
- `app/admin/webapp/ext/control/StatusMixMicroChart.ts` — wrapper d'un `sap.suite.ui.microchart.HarveyBallMicroChart` (alternative `ComparisonMicroChart` si N parts). Propriétés `live:int`, `draft:int`, `error:int`, `total:int` (liées au contexte de ligne). Couleurs `Good/Critical/Error`. Tooltip composé. Testable seul (fixtures de comptes), aucun React.
- `app/admin/webapp/ext/fragment/StatusMixColumn.fragment.xml` — héberge le control, binde `{live}/{draft}/{error}/{total}` du contexte de ligne.
- **Dépendance** : ajouter `sap.suite.ui.microchart` à `manifest.json > sap.ui5/dependencies/libs` (déjà autorisé par le brief).

##### 4.3 Réglages manifest (`controlConfiguration`)
Sous `targets.List … controlConfiguration["@com.sap.vocabularies.UI.v1.LineItem"]` (à côté du bloc `actions.ImportSpec` existant), ajouter `columns` :
```json
"columns": {
  "StatusMixCol": {
    "header": "Status mix",
    "template": "imposter.lab.admin.ext.fragment.StatusMixColumn",
    "position": { "placement": "After", "anchor": "DataField::endpointCount" },
    "availability": "Default",
    "width": "8rem",
    "horizontalAlign": "Center"
  }
}
```
sap.fe injecte une **custom column** hébergeant le fragment → micro-chart inline annotation-driven hors-annotation (custom column FE, jamais freestyle).

##### 4.4 Services LineItem (`app/annotations.cds`)
Ajouter `endpointCount`, `responseCount`, `currentRevision` à `@UI.LineItem` de `Services` (mêmes virtuals exposés par `srv`).

#### 5. Support backend CAP minimal
- **Projets** : exposer en virtuels lus par un handler `srv.after('READ', 'Projects', …)` dans `app/admin-service.ts` (fichier `srv/admin-service.ts`). Pour chaque ligne, **sous-requêtes COUNT scalaires** (durcissement de la critique : éviter `$apply`/GROUP BY non triviaux par ligne en OData v4) :
  - `serviceCount` = `SELECT count() FROM Services WHERE project_ID = :ID`
  - `endpointCount` = `count()` via jointure `Endpoints`→`Services` du projet
  - mix : `SELECT status, count() … GROUP BY status` filtré par projet → `live/draft/error`
  - dérivés : `healthCriticality` (3 si `error=0 && live=total`, 1 si `error>0`, sinon 2), `healthText` = `"<live>/<total> live"`.
  - **Anti N+1** : un seul `GROUP BY project_ID, status` pour tout le jeu de pages, indexé en mémoire par `project_ID` (pas une requête par ligne).
- **Services** : virtuels `endpointCount`/`responseCount`/`currentRevision` par sous-requêtes COUNT / `MAX(revision)`, même handler-after.
- Virtuels déclarés dans la **projection** `AdminService` (`virtual … : Integer/String`). Self-contained, zéro nouvelle capture.

#### 6. Parcours
1. L'utilisateur ouvre la List Report → `initialLoad: Enabled` charge Projects.
2. Chaque ligne montre `Services`, `Endpoints`, ObjectStatus santé coloré et le Harvey-Ball mix.
3. Repérage immédiat d'un projet rouge (≥1 service `error`) sans clic.
4. Clic ligne → Object Page Projects ; clic facet Services → liste Services désormais enrichie (`endpointCount/responseCount/currentRevision`).
5. (Évolution U07/lien futur) survol du donut santé → QuickView du service défaillant — hors lot ici.

#### 7. Critères d'acceptation
- [ ] La LineItem Projects affiche `serviceCount` et `endpointCount` corrects (= comptes réels de la BD), alignés à droite.
- [ ] La colonne Santé est un `ObjectStatus` : **vert** si tous services `live`, **rouge** si ≥1 `error`, **jaune** sinon ; texte `n/total live`.
- [ ] Une custom column rend un `HarveyBallMicroChart` reflétant le mix `live/draft/error`, avec tooltip détaillé.
- [ ] `StatusMixMicroChart.ts` est instanciable et testable hors page (props counts → rendu), zéro React.
- [ ] `sap.suite.ui.microchart` déclaré en dépendance ; app démarre sans erreur console.
- [ ] Colonnes calculées **non triables/non filtrables** (pas d'erreur OData sur tri/filtre).
- [ ] Services LineItem affiche `endpointCount`, `responseCount`, `currentRevision`.
- [ ] Aucun appel par-ligne en boucle : un seul GROUP BY par page (vérif logs SQL).
- [ ] Densités compact/cozy et thème Horizon OK ; valeurs `0` rendues (pas de cellule vide).

#### 8. Lots S / M / L
- **S — Colonnes de portée** : virtuals `serviceCount`/`endpointCount` (handler-after avec GROUP BY unique) + ajout LineItem Projects. Mesurable, sans nouvelle lib.
- **M — Santé** : virtuals `healthCriticality`/`healthText` + `DataPoint#Health` + `DataFieldForAnnotation` (ObjectStatus). Étendre Services LineItem (`endpointCount`/`responseCount`/`currentRevision`).
- **L — Micro-chart inline** : `StatusMixMicroChart.ts` + fragment + dépendance `sap.suite.ui.microchart` + custom column `controlConfiguration.columns`. Tests du control isolé. (Note : le geste micro-chart-in-list chevauche P55 — ici topologie **statique** de statut, P55 vise le trafic ; rester sur le mix de statut self-contained.)

---

### U28 — Actions contextuelles sur Responses : Dupliquer, Ajouter variante d erreur 4xx/5xx, Convertir en template

#### 1. Pitch
Construire une matrice de réponses (happy path 200 + variantes 4xx/5xx + variantes matchées) est la boucle d'auteur centrale du mock. Aujourd'hui elle se fait à la saisie répétée. On la transforme en **jeu de boutons** : trois actions *bound* CAP sur `Responses` — `duplicate()`, `addErrorVariant(statusCode)`, `toggleTemplate()` — exposées en `DataFieldForAction` (ligne + toolbar). Un clic « Ajouter une 500 » produit une sœur avec un corps **conforme au protocole** (problem+json pour REST, SOAP Fault XML), un squelette de `matchRule`, et la table se rafraîchit toute seule via SideEffects. Zéro saisie répétitive, zéro IA, zéro ERP : les corps d'erreur sont des **templates statiques embarqués**.

#### 2. État actuel (écran/contrôle concerné)
- Écran : **Endpoints Object Page** (navigation depuis Services), facette « Responses » → `responses/@UI.LineItem` (table responsive enfant, `app/annotations.cds` l.129-155).
- `Responses.@UI.LineItem` = `[statusCode, contentType, delayMs, isTemplate]`. **Aucune** action de ligne, **aucune** toolbar custom (contraste avec `Services.@UI.LineItem` qui porte deux `DataFieldForAction`).
- Créer une variante 500 à partir d'une 200 impose de retaper `statusCode`, `contentType`, `body`, `matchRule`.
- Backend : `srv/admin-service.cds` n'expose **aucune** action sur `Responses` (`entity Responses as projection on db.Responses;`, l.31). Le pattern de référence `onFork` (SELECT.one + INSERT composition, `admin-service.ts` l.176-243) est en place et prouvé.

#### 3. Cible UX (ce que voit/ressent l'utilisateur)
- Sur chaque ligne Responses : un menu d'actions (overflow) **Dupliquer**, **Ajouter variante d'erreur** (avec choix 400/404/409/422/500/503), **Convertir en template / Retirer template**.
- En toolbar de la table Responses : les mêmes actions, activées quand 1 ligne est sélectionnée (`requiresSelection`).
- **Dupliquer** → ligne sœur identique (body/contentType/matchRule/delayMs) sur le même endpoint, prête à éditer.
- **Ajouter une 500** → ligne `statusCode=500`, `contentType` hérité, **body d'erreur conforme** déjà rempli (RFC 7807 `application/problem+json` si REST/JSON ; `<soap:Fault>` si SOAP/XML), et un **squelette de `matchRule`** pré-rempli (matche un cas particulier, pas un override aveugle).
- **Convertir en template** → bascule visible de la colonne `isTemplate` (ObjectStatus), feedback `MessageToast`.
- La table se **rafraîchit immédiatement** après l'action (SideEffects), nouvelle ligne visible sans reload manuel.

#### 4. Mécanisme FE

##### 4a. Annotations CDS (`app/annotations.cds`, bloc Responses)
Ajouter les `DataFieldForAction` au `LineItem` et créer un `FieldGroup`/menu via `UI.Identification` (utilisé par la toolbar) :
```cds
LineItem: [
  { Value: statusCode,  Label: 'Status', Criticality: statusCriticality },
  { Value: contentType, Label: 'Content-Type' },
  { Value: delayMs,     Label: 'Delay (ms)' },
  { Value: isTemplate,  Label: 'Template' },
  { $Type: 'UI.DataFieldForAction', Action: 'AdminService.duplicate',       Label: 'Duplicate' },
  { $Type: 'UI.DataFieldForAction', Action: 'AdminService.toggleTemplate',  Label: 'Toggle template' },
  { $Type: 'UI.DataFieldForAction', Action: 'AdminService.addErrorVariant', Label: 'Add error variant' }
],
Identification: [
  { $Type: 'UI.DataFieldForAction', Action: 'AdminService.duplicate',       Label: 'Duplicate' },
  { $Type: 'UI.DataFieldForAction', Action: 'AdminService.addErrorVariant', Label: 'Add error variant' },
  { $Type: 'UI.DataFieldForAction', Action: 'AdminService.toggleTemplate',  Label: 'Toggle template' }
]
```
Criticité de ligne (cohérence avec statut) — champ virtuel `statusCriticality` (voir §5) consommé par `LineItem` (`Criticality`) et, optionnel, `@UI.Criticality` sur l'entité pour le **highlight de ligne** (`sap.fe` row highlight). `addErrorVariant(statusCode)` ayant un paramètre, Fiori Elements affiche automatiquement une **boîte de dialogue de paramètre d'action** (sap.fe action parameter dialog) ; pour proposer une liste fixe 400/404/…/503, annoter le paramètre avec `@Common.ValueListWithFixedValues` (dropdown). 

##### 4b. SideEffects (refresh de la collection parente)
Sur chaque action bound, déclarer le rafraîchissement de la composition enfant côté Endpoints :
```cds
annotate AdminService.Responses with @(
  Common.SideEffects #afterDuplicate     : { SourceProperties: [], TargetEntities: [ endpoint/responses ] },
  Common.SideEffects #afterErrorVariant  : { TargetEntities: [ endpoint/responses ] },
  Common.SideEffects #afterToggle        : { TargetProperties: [ 'isTemplate' ] }
);
```
(`endpoint/responses` = retour vers la collection parente pour re-fetch ; `sap.fe` recharge la table après l'invocation bound.)

##### 4c. Manifest (`app/admin/webapp/manifest.json`)
Aucune cible/route nouvelle. Sous la cible **Endpoints Object Page**, `controlConfiguration` de `responses/@com.sap.vocabularies.UI.v1.LineItem` :
- `tableSettings.type: ResponsiveTable`, `enableExport: true`, `selectionMode: Single`.
- Optionnel : `actions` custom pour grouper « Dupliquer / Variante d'erreur / Template » dans un **menu** toolbar (sap.m.MenuButton) si l'overflow natif des `DataFieldForAction` ne suffit pas — voir §4d.

##### 4d. Extension FE (optionnelle, lot L)
Si l'on veut une dialog riche de choix de variante (sélecteur 4xx/5xx + aperçu du body généré avant insert) au lieu de la dialog de paramètre standard : **custom action** dans l'app, module standalone style `ImportHandler.ts`.
- Composant : `app/admin/webapp/ext/ResponseVariantHandler.ts` (this = `ExtensionAPI`), ouvrant `ext/fragment/ErrorVariantDialog.fragment.xml` (sap.m.Dialog + sap.m.Select des codes + `ext/control/CodeEditor` réutilisé pour l'aperçu read-only du body, fallback textarea). Au confirm → `extensionAPI.invokeAction('AdminService.addErrorVariant', {...})` ou appel OData direct, puis `extensionAPI.refresh()`.
- Réutilise le **custom control existant** `CodeEditor` (Monaco) sans le dupliquer. Aucun React, aucun freestyle hors-app.

#### 5. Support backend CAP minimal
**Requis** (sinon pas d'action). Dans `srv/admin-service.cds`, actions *bound* sur `Responses` :
```cds
entity Responses as projection on db.Responses actions {
  action duplicate()                       returns Responses;
  action addErrorVariant(statusCode : Integer @Common.ValueListWithFixedValues) returns Responses;
  action toggleTemplate();
};
```
Handlers dans `srv/admin-service.ts`, **exactement le pattern `onFork`** (`SELECT.one` source + `INSERT`/`UPDATE` locaux, `keyOf(req)` pour la clé bound) :
- `onDuplicate` : `SELECT.one.from(Responses, ID)` → `INSERT.into(Responses).entries({ endpoint_ID, statusCode, contentType, body, isTemplate, delayMs, matchRule })` (clone champ-à-champ, comme l.201-217). Retourne la nouvelle ligne.
- `onAddErrorVariant(statusCode)` : `SELECT.one` la source → choisir le **template statique embarqué** selon `contentType` :
  - JSON/`application/json` → `application/problem+json`, body RFC 7807 : `{"type":"about:blank","title":"<reason>","status":<code>,"detail":""}`.
  - XML/SOAP → `<soap:Envelope><soap:Body><soap:Fault><faultcode>…</faultcode><faultstring>…</faultstring></soap:Fault></soap:Body></soap:Envelope>` (Fault générique — **distinct** du P34 SOAP Fault Forge piloté par WSDL).
  - `matchRule` pré-remplie = squelette JSON conditionnel (ex. `{"query":{"forceError":"<code>"}}`) pour que la variante soit **matchée**, pas un override aveugle (tie-in U30 ordering / U32). INSERT, retourne la ligne.
- `onToggleTemplate` : `SELECT.one.columns('isTemplate')` → `UPDATE.entity(Responses, ID).with({ isTemplate: !current })`.
- Enregistrement dans `init()` : `this.on('duplicate', Responses, ...)`, idem `addErrorVariant`, `toggleTemplate` (comme l.68-74).
- **Constantes** : isoler les squelettes problem+json / SOAP Fault et la table code→reason (400 Bad Request, 404 Not Found, 409 Conflict, 422 Unprocessable, 500 Internal Server Error, 503 Service Unavailable) dans `srv/lib/error-templates.ts`. Statiques, **zéro génération « intelligente »**, zéro IA/ERP.

Champ virtuel (cosmétique, lot M) : `statusCriticality` sur `Responses` (`statusCode >= 500 → 1`, `>= 400 → 2`, `else 3`) — même technique que `Services.statusCriticality` (annotations l.85-93) pour colorer/`highlight` la ligne.

#### 6. Parcours
1. Service Object Page → facette Endpoints → ouvrir un endpoint → facette **Responses**.
2. Sur la ligne `200 OK`, menu d'actions → **Dupliquer** → ligne sœur `200` apparaît (table rafraîchie par SideEffects), j'édite son `matchRule`.
3. Toolbar → sélectionner la `200` → **Ajouter variante d'erreur** → dialog paramètre (dropdown fixe) → **500** → ligne `500` insérée, `contentType=application/problem+json`, body RFC 7807 rempli, `matchRule` squelette présent.
4. Sur la `200`, **Convertir en template** → `isTemplate` passe à true, `MessageToast` « Template activé ».
5. La matrice (200 + 404 + 500 + variante matchée) est bâtie sans une seule saisie de body.

#### 7. Critères d'acceptation
- [ ] Les 3 actions apparaissent en menu de ligne ET en toolbar (`requiresSelection`) de la table Responses, et nulle part ailleurs.
- [ ] `duplicate()` crée une ligne sur le **même endpoint**, clonant `statusCode/contentType/body/isTemplate/delayMs/matchRule` ; la nouvelle ligne est visible **sans reload** (SideEffects).
- [ ] `addErrorVariant(500)` sur une réponse JSON insère `contentType=application/problem+json` + body RFC 7807 valide contenant `"status":500` et le bon `title`.
- [ ] `addErrorVariant` sur une réponse XML/SOAP insère un `<soap:Fault>` bien formé.
- [ ] La variante d'erreur porte un `matchRule` squelette non vide (matchée, pas override aveugle).
- [ ] Le paramètre `statusCode` n'offre que les codes 400/404/409/422/500/503 (ValueList fixe).
- [ ] `toggleTemplate()` inverse `isTemplate` et l'UI reflète le changement (SideEffects sur la propriété).
- [ ] Tous les corps d'erreur proviennent de constantes statiques (`error-templates.ts`) — aucun appel réseau/IA/ERP.
- [ ] Lint/typecheck verts ; handlers typés (pas de `.js` main) ; tests unitaires des handlers (SELECT+INSERT/UPDATE) passent.

#### 8. Lots S / M / L
- **S** — `duplicate()` + `toggleTemplate()` bound CAP, `DataFieldForAction` en `LineItem`, SideEffects de refresh. Gain immédiat, risque minimal (clone strict, pas de template).
- **M** — `addErrorVariant(statusCode)` avec `error-templates.ts` (problem+json + SOAP Fault), `@Common.ValueListWithFixedValues` sur le paramètre, `matchRule` squelette, champ virtuel `statusCriticality` + highlight de ligne, actions aussi en toolbar `Identification`.
- **L** — Extension FE `ResponseVariantHandler.ts` + `ErrorVariantDialog.fragment.xml` (sélecteur visuel + **aperçu live du body** via `CodeEditor` Monaco réutilisé), mass-duplicate sur sélection multiple, et accroche U30 (ordre des variantes) / U32 pour rendre le `matchRule` pré-rempli éditable inline.

---

### U01 — FilterBar best-in-class : dropdowns ValueListWithFixedValues sur tous les enums + SelectionFields enrichis + Adapt Filters

#### 1. Pitch
Transformer les filtres « texte libre » du control-plane en une **FilterBar SAP standard** : chaque enum (`protocol`, `source`, `status`, `method`, `fail`) devient un dropdown multi-sélection à valeurs fixes, les `SelectionFields` sont enrichis par entité, et le panneau **Adapt Filters** expose tous les champs filtrables. Recherche instantanée, zéro faute de frappe, parité S/4. C'est la fondation de toute la lentille List Report. Annotation-first pur, zéro composant TS, zéro IA/ERP.

#### 2. État actuel (précis)
- **List Report unique = `Projects`** (`manifest.json` target `List`, entitySet `Projects`). `SelectionFields=[name, slug]` — deux champs texte libre, aucun enum présent sur cet écran.
- `Services`, `Endpoints`, `Responses` sont exposés en standalone dans `AdminService` mais **n'ont aujourd'hui aucune cible List Report** : ils ne sont atteints que par navigation Object Page (sections `services/@UI.LineItem`, `endpoints/@UI.LineItem`, `responses/@UI.LineItem`). Leurs `@UI.SelectionFields` (`Services`=`[name, protocol, status]`) ne sont donc **pas rendus en FilterBar** faute d'écran liste.
- Les enums `protocol`/`source`/`status` (Services), `method` (Endpoints), `fail` (Responses) sont des `type … enum` CDS (schema.cds l.52-65) **sans `@Common.ValueList*`** → rendus en `Input` texte, sans suggestions ni validation.
- `manifest.json` ne définit **aucune** `controlConfiguration` pour `@com.sap.vocabularies.UI.v1.SelectionFields` → pas de réglage Adapt Filters.

#### 3. Cible UX
L'utilisateur, sur chaque List Report :
- Tape dans un filtre enum → **liste déroulante de valeurs fixes** (MultiComboBox / ValueHelp), multi-sélection (`live`, `error`), filtrage immédiat, **impossible de saisir une valeur invalide**.
- Ouvre **« Adapt Filters »** (bouton standard de la FilterBar) → voit tous les champs filtrables au-delà des `SelectionFields` par défaut, peut les épingler, bascule layout compact/étendu.
- Le filtre `Services.project` propose un **value-help navigable** sur les projets existants (nom + slug), pas un champ texte.
- Sur Object Page Service, le `FieldGroup#General` montre désormais `protocol`/`source`/`status` en **dropdown valeur fixe** (le même `ValueListWithFixedValues` sert aussi les formulaires).

#### 4. Mécanisme FE (annotations CDS EXACTES + manifest)

##### 4.1 Value-helps à valeurs fixes sur les enums — `app/annotations.cds`
Les enums étant des `type … enum` CDS, on les annote directement (cds-typer/@sap/cds matérialise les littéraux ; pas de backend). Dropdown rendu par **sap.fe FilterField + ValueHelp `ValueListWithFixedValues`** (MultiComboBox en FilterBar) :

```cds
annotate AdminService.Services with {
  protocol @Common.ValueListWithFixedValues @assert.range;
  source   @Common.ValueListWithFixedValues @assert.range;
  status   @Common.ValueListWithFixedValues @assert.range;
};
annotate AdminService.Endpoints with {
  method   @Common.ValueListWithFixedValues @assert.range;
};
annotate AdminService.Responses with {
  fail       @Common.ValueListWithFixedValues @assert.range;
  isTemplate @Common.ValueListWithFixedValues; // Boolean -> Yes/No fixe
};
```
> `@assert.range` (autorisé pour les enums) garantit la cohérence côté CAP et alimente la value-help. Pas de CSV ici : libellés bruts (`odata`, `live`…). La **traduction FR/EN « OData V4 » / « Live »** est explicitement renvoyée à **U14** (`@Common.Text` + code-list) pour ne pas dupliquer.

##### 4.2 `SelectionFields` enrichis par entité — `app/annotations.cds`
```cds
// Services
SelectionFields: [ name, protocol, status, source, project_ID ],
// Endpoints
SelectionFields: [ method, path, operationId ],
// Responses
SelectionFields: [ statusCode, fail, isTemplate ],
```
> `project_ID` (clé d'association) filtre cross-entity ; rendu via value-help de navigation (4.3).

##### 4.3 Value-help du filtre `Services.project` (cross-entity)
Le filtre projet **n'est pas un enum** : il faut un `@Common.ValueList` pointant l'entité parente.
```cds
annotate AdminService.Services with {
  project @Common.ValueList: {
    CollectionPath: 'Projects',
    Parameters: [
      { $Type:'Common.ValueListParameterInOut', LocalDataProperty: project_ID, ValueListProperty:'ID' },
      { $Type:'Common.ValueListParameterDisplayOnly', ValueListProperty:'name' },
      { $Type:'Common.ValueListParameterDisplayOnly', ValueListProperty:'slug' }
    ]
  };
  project @Common.Text: project.name @Common.TextArrangement: #TextOnly;
};
```

##### 4.4 Adapt Filters + layout — `manifest.json`
Sur **chaque** target List Report, dans `controlConfiguration` :
```json
"@com.sap.vocabularies.UI.v1.SelectionFields": {
  "filterBar": {
    "showClearButton": true,
    "p13nMode": ["Item"],
    "layout": "compact"
  }
}
```
> `p13nMode:["Item"]` active le bouton **Adapt Filters** (sap.fe FilterBar) exposant tous les champs filtrables ; `showClearButton` ajoute « Effacer ».

##### 4.5 Nouvelles cibles List Report (prérequis pour rendre les SelectionFields enrichis)
Pour que les FilterBar de `Services`/`Endpoints`/`Responses` existent, ajouter dans `manifest.json` les targets/routes List Report standalone (`sap.fe.templates.ListReport`, `entitySet` correspondant, `variantManagement:"Page"`, `ResponsiveTable`). Réutilise les `@UI.LineItem` déjà annotés. **Aucun freestyle** : pur générateur FE.

Fonctionnalités sap.fe exploitées : `sap.fe.templates.ListReport`, `sap.fe.macros.FilterBar` / `FilterField` / `ValueHelp`, `sap.m.MultiComboBox` (rendu interne), personalization `sap.ui.mdc` p13n.

#### 5. Support backend CAP minimal
**Quasi aucun.** 
- Enums : value-helps dérivées des `type enum` + `@assert.range` → **zéro entité, zéro CSV**.
- Seul ajout réel : la value-help `project` réutilise l'entité **`Projects` déjà exposée** (aucune nouvelle entité).
- (Optionnel, hors périmètre strict) Champ virtuel `serviceCount` via `$apply`/`COUNT` pour des badges « live (12) » dans la value-help → **renvoyé à U55/micro-charts**, pas requis ici.
- Les libellés FR/EN (`odata` → « OData V4 ») = **U14**, non traité ici.

#### 6. Parcours
1. L'utilisateur ouvre le List Report Services → la FilterBar affiche `Name`, `Protocol`, `Status`, `Source`, `Project`.
2. Il clique `Status` → MultiComboBox `draft / live / error` ; coche `live` + `error` → la table filtre instantanément.
3. Il clique `Project` → value-help, choisit « SmartyPro » par nom/slug.
4. Il ouvre **Adapt Filters** → épingle `Base path`, bascule en layout étendu.
5. Sur Endpoints/Responses, mêmes dropdowns sur `method` / `fail` / `isTemplate`.

#### 7. Critères d'acceptation
- [ ] Chaque enum (`protocol`, `source`, `status`, `method`, `fail`, `isTemplate`) se filtre via **dropdown à valeurs fixes multi-sélection** ; toute saisie hors liste est rejetée/non proposée.
- [ ] `SelectionFields` rendus conformes au §4.2 sur les 3 List Reports.
- [ ] Le filtre `Services.project` ouvre un **value-help navigable** affichant nom + slug.
- [ ] Le bouton **Adapt Filters** est présent et liste tous les champs filtrables ; layout compact/étendu fonctionnel ; bouton « Effacer » présent.
- [ ] **Zéro** composant TS ajouté dans `ext/*` ; **zéro** entité/CSV nouvelle ; build `cds build` + déploiement FE sans erreur d'annotation.
- [ ] Aucune régression sur le List Report Projects existant et la section ApiSection.

#### 8. Lots
- **Lot S** (cœur) : §4.1 `@Common.ValueListWithFixedValues`/`@assert.range` sur tous les enums + §4.4 `controlConfiguration` Adapt Filters sur le List Report Projects existant. Aucun nouvel écran. Effet immédiat sur formulaires Object Page.
- **Lot M** : §4.5 ajout des targets List Report `Services`/`Endpoints`/`Responses` + §4.2 SelectionFields enrichis + §4.3 value-help `project`. La FilterBar best-in-class est complète.
- **Lot L** : raffinements — variants nommés par défaut (lien U-variants), badges `serviceCount` dans la value-help (lien U55), libellés FR/EN (lien U14). Hors périmètre annotation-pur de U01.

---

## 4. Catalogue complet par zone d'écran

### 4.1 List Report (13)

<a id="U03"></a>

#### `U03` — Vues multiples par onglets (quickVariantSelection) sur Services : Tous / Draft / Live / Erreur avec compteurs ⭐

**Scores** : wow 4.3 · impact 5 · faisabilité 4.3 · **composite 22.9** — **M · 1–2 semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : Aucun onglet/vue multiple nulle part. Le statut Services (draft|live|error) n est qu une colonne coloree via statusCriticality. Pour voir 'les services en erreur' l utilisateur doit filtrer manuellement a chaque fois. Aucune cible List Report Services exposee.
- **On ajoute / améliore** : Exposer Services en List Report autonome (nouvelle route) avec barre d onglets Tous | Draft | Live | Erreur, chacun avec son compteur live dans le libelle. Variante similaire sur Responses (Templates vs Statiques, ou 2xx/4xx/5xx).
- **Mécanisme FE** : @UI.SelectionVariant#Draft/#Live/#Error (SelectOptions sur status) + manifest controlConfiguration quickVariantSelection.paths + showCounts:true ; nouvelle target ListReport Services (entitySet Services). Pur FE multi-views, zero freestyle.
- **Effet UX** : Un control-plane de mocks vit autour du cycle draft->live->error : les onglets transforment ce cycle en navigation a un clic avec compteurs temps reel, facon 'My Inbox'. C est l accelerateur de triage qui manque le plus.
- **Support backend** : Aucun pour les vues ; compteurs d onglet fournis nativement par FE via $count sur chaque SelectionVariant.

<a id="U06"></a>

#### `U06` — Mass actions de cycle de vie : Generate config & Deploy en lot avec multi-selection et MessagePopover de bilan ⭐

**Scores** : wow 4 · impact 5 · faisabilité 3.7 · **composite 21.7** — **M · 1–2 semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : generateConfig et deploy existent comme DataFieldForAction PAR LIGNE (LineItem + Identification). Aucune action de masse : deployer 10 services apres un fork = 10 clics. Table Services en selection simple par defaut.
- **On ajoute / améliore** : Sur le List Report Services (et la section Services de l Object Page Projet), activer la multi-selection et ajouter des actions de masse 'Generate config (selection)' et 'Deploy (selection)' dans la toolbar, qui iterent sur la selection et agregent les resultats dans un MessagePopover (n reussis / n echoues).
- **Mécanisme FE** : Actions bound generateConfig/deploy reexposees en toolbar action avec requiresSelection ; manifest controlConfiguration tableSettings selectionMode:Multi ; controller extension TS app/admin/webapp/ext/MassLifecycleHandler.ts (this=ExtensionAPI) bouclant getSelectedContexts() et invoquant les actions bound, puis MessageManager/MessagePopover. @Common.SideEffects sur deploy pour rafraichir status/criticite.
- **Effet UX** : Apres un fork ou un import en masse, on passe tout un projet de draft a live en deux clics au lieu de dizaines. Le bilan agrege en MessagePopover rend l operation fiable et auditable, geste signature des cockpits d exploitation.
- **Support backend** : Actions bound deja presentes ; @Common.SideEffects sur deploy pour invalider status (sans IA ni ERP).

<a id="U04"></a>

#### `U04` — Colonnes de portee (serviceCount/endpointCount) + micro-chart de mix de statut dans le LineItem Projects ⭐

**Scores** : wow 5 · impact 4.3 · faisabilité 2.7 · **composite 21.3** — **L · plusieurs semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : LineItem Projects=[name, slug, description] : aucune idee de la TAILLE ni de la SANTE d un projet sans ouvrir l Object Page. Aucun micro-chart utilise (sap.suite.ui.microchart est un gisement).
- **On ajoute / améliore** : Enrichir chaque ligne Projet : serviceCount, endpointCount (colonnes numeriques calculees), un ObjectStatus 'health' (vert si tous live, rouge si au moins un error) et un HarveyBall/Comparison micro-chart du mix draft/live/error des services. Sur Services LineItem : endpointCount + responseCount + revision courante.
- **Mécanisme FE** : Champs virtuels CAP serviceCount/endpointCount/health via $apply COUNT et GROUP BY status (handler READ after) ; @UI.DataPoint Criticality pour l ObjectStatus ; custom column 'StatusMixChart' = fragment + composant TS app/admin/webapp/ext/control/StatusMixMicroChart.ts (sap.suite.ui.microchart.HarveyBallMicroChart, reutilisable et testable seul), branche via manifest controlConfiguration columns.
- **Effet UX** : La liste devient un tableau de bord scannable : taille et sante de chaque projet lisibles d un coup d oeil avant tout clic. Le micro-chart inline est le geste best-in-class du brief, 100% self-contained.
- **Support backend** : Champs virtuels CAP via $apply/COUNT + GROUP BY status sur la composition services. Self-contained.

<a id="U01"></a>

#### `U01` — FilterBar best-in-class : dropdowns ValueListWithFixedValues sur tous les enums + SelectionFields enrichis + Adapt Filters ⭐

**Scores** : wow 3.3 · impact 5 · faisabilité 4.3 · **composite 20.9** — **M · 1–2 semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : List Report Projects : SelectionFields=[name, slug] en texte libre. Les enums protocol/status/source (Services), method (Endpoints), fail (Responses) sont rendus en champ texte sans valeurs proposees ni panneau Adapt Filters configure.
- **On ajoute / améliore** : Doter chaque enum d un vrai dropdown de filtre multi-selection : Services SelectionFields=[name, protocol, status, source, project], Endpoints filtre method, Responses filtre statusCode+fail+isTemplate. Activer Adapt Filters (manifest filterBar) pour exposer tous les champs filtrables au-dela des SelectionFields par defaut, layout compact/expanded.
- **Mécanisme FE** : @Common.ValueListWithFixedValues:true + @Common.ValueList sur protocol/status/source/method/fail dans app/annotations.cds ; @UI.SelectionFields etendu par entite ; manifest controlConfiguration @com.sap.vocabularies.UI.v1.SelectionFields.filterBar pour Adapt Filters. Annotation-first pur, aucun composant TS.
- **Effet UX** : On passe d une saisie libre fragile a une FilterBar SAP standard avec dropdowns a valeurs fixes, multi-selection et Adapt Filters : recherche instantanee, zero faute de frappe sur les enums, parite avec les meilleures apps S/4. Fondation de toute la lentille List Report.
- **Support backend** : Mini value-help CAP @readonly seedees par db/data CSV (pattern deja en place pour SmartyPro) listant les litteraux des enums ; champ virtuel serviceCount via $apply COUNT.

<a id="U05"></a>

#### `U05` — Criticite de ligne (rowHighlight) + ObjectStatus a icone sur Services, Projects et Responses

**Scores** : wow 4 · impact 4 · faisabilité 4.7 · **composite 20.7** — **S · quelques jours**

- **Aujourd'hui** : statusCriticality (virtual 1/2/3) ne colore que la valeur de la colonne status sur Services. La LIGNE entiere reste neutre, le statut n a ni icone ni semantique d etat. Sur Projects et Responses, aucune criticite.
- **On ajoute / améliore** : Faire porter la criticite a la ligne entiere (bande de couleur a gauche) sur Services ET Projects, transformer la colonne status en ObjectStatus a icone (live=puce verte, error=alerte, draft=brouillon). Propager une criticite de projet (rouge si un service en erreur). Responses : highlight rouge 5xx, orange 4xx.
- **Mécanisme FE** : @UI.Criticality au niveau du LineItem (highlight ResponsiveTable) pointant statusCriticality + @UI.DataFieldForAnnotation -> @UI.DataPoint avec CriticalityRepresentation pour l icone. Virtuals statusCodeCriticality (Responses) et projectCriticality (Projects) derives du modele. Annotation-first.
- **Effet UX** : Les lignes problematiques sautent aux yeux sans lecture : une bande rouge sur un service en erreur ou une reponse 5xx attire l oeil. Capitalise sur statusCriticality deja en place en le faisant enfin travailler au niveau ligne. Accessibilite (forme+position, pas que couleur).
- **Support backend** : Reutilise statusCriticality ; ajout virtuals statusCodeCriticality (Responses) et projectCriticality (Projects). Self-contained.

<a id="U07"></a>

#### `U07` — SemanticKey + SemanticObject : slug/name cliquables, QuickView au survol, navigation intra-app

**Scores** : wow 4 · impact 4 · faisabilité 3.7 · **composite 19.7** — **M · 1–2 semaines**

- **Aujourd'hui** : slug est @assert.unique mais pas declare SemanticKey ; les cellules name/slug ne sont pas des smart links. Navigation uniquement par clic sur ligne. Aucun QuickView, aucun intent, aucune nav directe Service->Projet parent. URLs en UUID techniques.
- **On ajoute / améliore** : Declarer slug SemanticKey de Projects, name SemanticKey de Services, path+method de Endpoints (URLs lisibles, messages en slug et non UUID). Transformer name (Projets/Services) en smart link ouvrant un QuickView (titre, slug, compteurs, bouton Ouvrir). Rendre le projet parent cliquable depuis Services.
- **Mécanisme FE** : @Common.SemanticKey:[slug]/[name]/[path,method] ; @Common.SemanticObject:'ImposterProject'/'ImposterService'/'ImposterEndpoint' + @Common.SemanticObjectMapping ; @UI.QuickViewFacets (reutilise HeaderInfo) ; declaration des inbounds dans manifest crossNavigation. FE smart links + QuickView, annotation + manifest, zero TS.
- **Effet UX** : Chaque nom devient un point d entree riche : survol=apercu, clic=navigation contextuelle, URL d Object Page lisible (slug) partageable. La colle de navigation qui relie Projets/Services/Endpoints en un parcours fluide.
- **Support backend** : Aucun : slug/name/associations existent deja ; QuickViewFacets servis par les champs/compteurs du modele. Self-contained.

<a id="U02"></a>

#### `U02` — Semantic date ranges sur l aspect managed (createdAt/modifiedAt) + tri par recence + colonne Modifie

**Scores** : wow 3.7 · impact 4 · faisabilité 4 · **composite 19.4** — **S · quelques jours**

- **Aujourd'hui** : createdAt/createdBy/modifiedAt/modifiedBy existent sur Projects/Services/ConfigVersions (aspect managed) mais ne sont NI dans les SelectionFields NI dans le LineItem NI en tri. Aucun filtre temporel exploitable, aucune notion de recence.
- **On ajoute / améliore** : Exposer modifiedAt/createdAt en filtres de plage semantiques (Today, Last 7 days, This Month, Last Quarter) sur Projects et Services ; filtre par defaut 'Modifie les 30 derniers jours' ; colonne modifiedAt en format relatif ; tri par defaut modifiedAt desc ; filtre 'createdBy = moi'.
- **Mécanisme FE** : @Common.FilterDefaultValue + @UI.IsSemanticDateRange:true (DynamicDateRange FE) sur createdAt/modifiedAt ; SelectionFields + LineItem etendus ; @UI.PresentationVariant SortOrder modifiedAt desc ; filtre $user resolu par un before-READ CAP. Annotation-first.
- **Effet UX** : Le control-plane devient pilotable par le temps : on retrouve d un clic les mocks recemment modifies avant une demo, on isole le travail d aujourd hui. Active une dimension entiere (managed) aujourd hui dormante, sans capture nouvelle.
- **Support backend** : Aucun champ nouveau (managed deja servi par CAP) ; before-READ optionnel pour le defaut $user. Self-contained.

<a id="U08"></a>

#### `U08` — Personnalisation table complete : p13n, grouping/aggregation, export tableur, sticky header, compteur de titre

**Scores** : wow 3 · impact 4 · faisabilité 4.7 · **composite 18.7** — **M · 1–2 semaines**

- **Aujourd'hui** : List Report Projects en ResponsiveTable sans personnalisation, sans export, sans grouping ni compteur de titre. L utilisateur ne peut ni reordonner/masquer des colonnes de facon persistee, ni grouper, ni exporter, ni voir 'Projects (42)'.
- **On ajoute / améliore** : Activer la personnalisation complete : selection/ordre de colonnes (p13n), tri/groupement persistes, export spreadsheet, sticky header, compteur dans le titre. Groupement par defaut pertinent (Services par protocol/status). Activer enableExport et l auto-binding du count.
- **Mécanisme FE** : manifest controlConfiguration @com.sap.vocabularies.UI.v1.LineItem tableSettings : { personalization:true, enableExport:true, enableFullScreen:true, type:'ResponsiveTable' } + @UI.PresentationVariant avec GroupBy/SortOrder par defaut. FE tableSettings + PresentationVariant, zero custom control.
- **Effet UX** : La table devient un outil d analyse operationnel : on regroupe par protocole pour auditer la couverture, on exporte pour un reporting de gouvernance, on fige l en-tete sur les longues listes. Reglages standard qui separent une demo d une app de production.
- **Support backend** : Aucun pour p13n/export/sticky ; grouping/aggregation/count via $apply/$count CAP. Self-contained.

<a id="U09"></a>

#### `U09` — Variant management avance : variantes nommees partagees, defaut par role, SelectionPresets metier

**Scores** : wow 3.3 · impact 3.7 · faisabilité 3.3 · **composite 17.3** — **M · 1–2 semaines**

- **Aujourd'hui** : variantManagement='Page' (une seule variante implicite). Aucune variante nommee, aucun defaut, aucun partage. L etat filtre/colonnes/tri n est pas capitalisable d une session a l autre ni d un utilisateur a l autre.
- **On ajoute / améliore** : Passer en variant management 'Control' et provisionner des variantes nommees partageables : 'Triage erreurs' (status=error, tri modifiedAt), 'Sortie demo' (modifie <7j, live), 'Audit gouvernance' (groupe par protocol, colonnes compteurs+managed). Defaut differencie par role (editeur vs lecteur).
- **Mécanisme FE** : manifest variantManagement:'Control' ; @UI.SelectionPresets / @UI.SelectionVariant nommes servant de variantes pretes ; flexEnabled deja actif (sap.ui.fl). Defaut par role via scope XSUAA conditionnant la variante standard. Annotation + manifest FE, aucun freestyle.
- **Effet UX** : Chaque persona retrouve SON cockpit a l ouverture (triage, demo, audit) sans reconfigurer. Le partage diffuse les bonnes pratiques d equipe. Levier de productivite recurrent du List Report exploite a fond.
- **Support backend** : Aucun pour la mecanique (sap.ui.fl) ; defaut par role via scopes XSUAA deja prevus. Self-contained.

<a id="U10"></a>

#### `U10` — Creation guidee par dialog (Create-with-dialog) Projet & Service avec value help inline et slug auto

**Scores** : wow 3 · impact 3.7 · faisabilité 3.7 · **composite 17.1** — **M · 1–2 semaines**

- **Aujourd'hui** : La creation passe par le Create standard FE qui ouvre directement une ligne/page editable. Pour un Service il faut connaitre protocol/source/basePath sans assistance, et creer un Service implique un Projet parent prealable : friction a l entree.
- **On ajoute / améliore** : Remplacer le Create par defaut par un dialog compact : Projet (name -> slug auto-suggere, description) ; Service (name, protocol via dropdown valeurs fixes, source, basePath, projet parent en value help). Validation avant POST puis enchainement sur l Object Page creee. Coherent avec le dialog d Import existant.
- **Mécanisme FE** : manifest controlConfiguration createMode:'CreationDialog' pilotant les champs via @UI.FieldGroup#Create ; value helps par @Common.ValueList(WithFixedValues) ; fragment CreateServiceDialog.fragment.xml + handler TS CreateServiceHandler.ts si enrichissement (slug auto). FE creation dialog + value help, pas de freestyle.
- **Effet UX** : L entree devient guidee et sans erreur : dropdowns au lieu de texte libre, slug suggere, parent par value help. Supprime la friction de creation d un Service orphelin, harmonise avec le pattern d Import deja soigne.
- **Support backend** : before('CREATE') Projects existe deja (derivation slug) ; value-help entities reutilisees de U01. Aucun service externe.

<a id="U11"></a>

#### `U11` — Empty states IllustratedMessage actionnables sur le List Report (table vide / filtre sans resultat / erreur) + skeleton ♦

**Scores** : wow 3 · impact 3 · faisabilité 4 · **composite 16** — **S · quelques jours**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : initialLoad:Enabled mais aucun etat vide personnalise : table sans projet ou filtre sans resultat affiche le 'No data' generique. Aucun skeleton/busy pendant le fetch initial.
- **On ajoute / améliore** : Brancher des IllustratedMessage contextuels DANS le List Report : (a) table vide initiale -> illustration + boutons 'Importer une spec' (reutilise ImportHandler) et 'Creer un projet' ; (b) filtre sans resultat -> 'Aucun resultat' + bouton 'Reinitialiser les filtres' ; (c) erreur de chargement -> illustration + relance. Skeleton/busy pendant le fetch.
- **Mécanisme FE** : manifest controlConfiguration noDataText + slot noData custom de la table FE ; composant TS app/admin/webapp/ext/control/ListEmptyState.ts encapsulant sap.m.IllustratedMessage avec boutons cables sur ExtensionAPI (Import/Create/Reset). Cible table+FilterBar no-data/error, distinct d un tour produit.
- **Effet UX** : Le List Report ne montre jamais un cul-de-sac : zero projet propose d agir, un filtre trop strict propose de se reinitialiser, une erreur propose de relancer. Le skeleton supprime le flash vide au chargement.
- **Support backend** : Aucun : purement front ; les boutons reutilisent les actions/Import deja exposees. Self-contained.

<a id="U12"></a>

#### `U12` — Capabilities explicites : ConfigVersions vraiment immuable (NonInsertable/Updatable/Deletable)

**Scores** : wow 2 · impact 3 · faisabilité 5 · **composite 15** — **S · quelques jours**

- **Aujourd'hui** : Aucune annotation @Capabilities posee : FE expose Insertable/Updatable/Deletable par defaut sur toutes les entites, y compris ConfigVersions qui est @readonly cote service (snapshots immuables) -> incoherence ou l UI pourrait offrir des boutons inoperants.
- **On ajoute / améliore** : Poser explicitement les capabilities : ConfigVersions NonInsertable/NonUpdatable/NonDeletable (coherent avec @readonly), et restreindre l edition d Endpoints/Responses derives d un spec selon source. L UI ne propose plus d action impossible.
- **Mécanisme FE** : @Capabilities.InsertRestrictions/UpdateRestrictions/DeleteRestrictions{Insertable:false...} sur ConfigVersions dans app/annotations.cds, alignes sur le @readonly existant. Pur annotation.
- **Effet UX** : L UI ne ment plus sur ce qui est editable (snapshots vraiment immuables) : discipline et coherence, marque d une app mure. Evite les boutons morts.
- **Support backend** : Aucun : Capabilities pur annotation aligne sur le @readonly existant. Self-contained.

<a id="U13"></a>

#### `U13` — Filtres derives sur Projects : serviceCount (range) et protocole present

**Scores** : wow 3 · impact 3 · faisabilité 2.7 · **composite 14.7** — **M · 1–2 semaines**

- **Aujourd'hui** : List Report Projects ne propose aucun filtre sur la composition : impossible d isoler 'les gros projets' ou 'les projets contenant de l OData'. La FilterBar se limite a name/slug.
- **On ajoute / améliore** : Ajouter un filtre serviceCount (plage numerique) et un filtre 'protocole present dans le projet' (REST/SOAP/OData) au FilterBar Projects, exposes via Adapt Filters. Permet de cibler les projets par volume et par technologie sans les ouvrir.
- **Mécanisme FE** : Champ virtuel serviceCount sur projection Projects ($apply COUNT) + @UI.SelectionFields ; filtre protocole derive via un virtuel/agregat hasRest/hasSoap/hasOdata ou une sous-requete EXISTS. @Common.ValueListWithFixedValues sur le filtre protocole. Annotation-first.
- **Effet UX** : Le portefeuille de projets devient filtrable par sa composition reelle, pas seulement par nom : on cible les gros projets ou ceux a moderniser. Exploite la topologie du modele deja disponible.
- **Support backend** : Champs virtuels serviceCount + flags de protocole derives via $apply/EXISTS sur la composition. Self-contained.

### 4.2 Object Pages (14)

<a id="U22"></a>

#### `U22` — Formulaire Response structure en 4 groupes (Identite/Corps/Matching/Chaos) avec CodeEditor Monaco pour body et matchRule ⭐

**Scores** : wow 5 · impact 5 · faisabilité 3.7 · **composite 23.7** — **L · plusieurs semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : Responses n a qu un FieldGroup#General plat [statusCode, contentType, delayMs, fail, isTemplate, body] ; body est un @UI.MultiLineText (textarea brut, pas de coloration). matchRule (LargeString JSON, coeur du matching) n apparait NULLE PART dans l UI.
- **On ajoute / améliore** : Sur la Response Object Page (U21), eclater le formulaire en 4 ReferenceFacets : Identite (statusCode, contentType, isTemplate), Corps (body via CodeEditor existant, langage auto-deduit du contentType), Matching (matchRule via CodeEditor JSON), Chaos (delayMs, fail, avec ObjectStatus/jauge de criticite). DataPoint de criticite sur delayMs.
- **Mécanisme FE** : app/annotations.cds : FieldGroup#Identity/#Body/#Matching/#Chaos + 4 ReferenceFacets. body/matchRule rendus par custom section TS app/admin/webapp/ext/fragment/ResponseBodyEditor.ts reutilisant ext/control/CodeEditor.ts (value='{body}', language derive de contentType) qui pousse via context.setProperty, calque sur ApiSection.onApplySpec. @UI.DataPoint Criticality:delayCriticality.
- **Effet UX** : Le coeur d un mock (corps + chaos + matching) obtient enfin un editeur de qualite IDE et une lecture de risque immediate, au lieu d un textarea anonyme. matchRule devient enfin editable. Le contenu le plus edite de l app devient le plus soigne.
- **Support backend** : Virtual delayCriticality (seuils delayMs/fail). before('UPDATE',Responses) optionnel validant JSON quand contentType=application/json. CodeEditor reutilise. Self-contained.

<a id="U40"></a>

#### `U40` — Confirmation des actions destructrices (applySpec/fork) : Dialog avec apercu d impact chiffre ⭐

**Scores** : wow 4 · impact 5 · faisabilité 4 · **composite 22** — **M · 1–2 semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : onApplySpec fait un UPDATE deep qui REMPLACE la composition endpoints/responses (admin-service.ts supprime les anciens et insere les nouveaux) sans aucune confirmation : un clic sur 'Apply changes' detruit silencieusement toutes les reponses editees a la main. fork(targetSlug) n a pas non plus de garde-fou cote UI.
- **On ajoute / améliore** : Inserer une confirmation deterministe avant tout remplacement destructeur : avant applySpec, un sap.m.Dialog 'Cette operation remplacera N endpoint(s) et leurs reponses' (N lu sur le contexte) avec MessageStrip Warning et boutons 'Remplacer' (Reject/rouge) / 'Annuler'. Idem fork : Dialog demandant le targetSlug avec validation d unicite inline (live).
- **Mécanisme FE** : Fragments app/admin/webapp/ext/fragment/ConfirmApply.fragment.xml et ForkHandler ouverts depuis ext/fragment/ApiSection.ts onApplySpec AVANT action.execute() ; le compteur N vient de context.getObject()/$count endpoints. Fork : custom action -> handler TS app/admin/webapp/ext/ForkHandler.ts ouvrant un Dialog avec Input + check d unicite. ExtensionAPI + sap.m validation.
- **Effet UX** : On supprime la classe entiere des pertes de travail silencieuses : l utilisateur qui a peaufine des reponses ne les ecrase plus par un Apply reflexe. La confirmation chiffre l impact ('remplacera 14 endpoints'), transformant une action dangereuse en decision informee.
- **Support backend** : Optionnel : champ virtuel endpointCount sur Services ($count) pour l impact sans round-trip. Self-contained.

<a id="U21"></a>

#### `U21` — Object Pages autonomes Endpoints & Responses : drill-down complet Projet>Service>Endpoint>Response ⭐

**Scores** : wow 3.3 · impact 5 · faisabilité 5 · **composite 21.6** — **M · 1–2 semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : manifest n a que List/ObjectPage(Projects)/ServicesObjectPage. Endpoints et Responses n existent QUE comme tables ReferenceFacet ; cliquer une ligne ne mene nulle part, pas d ecran de detail, l edition se fait dans une table dense sans place pour le body. Responses n a meme pas de HeaderInfo.
- **On ajoute / améliore** : Ajouter deux cibles ObjectPage FE full-blown : EndpointObjectPage (patterns imbriques key3) et ResponseObjectPage (key4), avec navigation depuis les LineItem enfants. L Endpoint OP : header method+path+operationId + facets General et Responses. La Response OP porte le formulaire riche (U22). Profondeur 4 niveaux navigable.
- **Mécanisme FE** : manifest routing.routes + targets sap.fe.templates.ObjectPage (entitySet Endpoints/Responses), patterns imbriques, navigation.responses.detail.route + navigation.endpoints ; @UI.HeaderInfo (TypeName Endpoint/Response, Title=path/statusCode) + @UI.Facets sur Endpoints/Responses dans app/annotations.cds. 100% FE template, zero freestyle.
- **Effet UX** : On passe d une table enfant aveugle a une vraie hierarchie navigable avec en-tete, facets, URL bookmarkable par niveau et la place pour editer le body confortablement. Colonne vertebrale de toutes les autres propositions Object Page.
- **Support backend** : Aucun : Endpoints/Responses deja projetes top-level (cles cuid existent). Edition directe non-draft, deja le mode actuel. Self-contained.

<a id="U17"></a>

#### `U17` — En-tete Object Page Projet riche : DataPoints de composition + ObjectStatus de sante (derive du modele) ♦

**Scores** : wow 4 · impact 4.7 · faisabilité 3 · **composite 20.4** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : L Object Page Projects n affiche dans son header que Title=name et Description=slug. editableHeaderContent:false. Aucune metrique, aucun statut. Seules Facets : FieldGroup#General + table services.
- **On ajoute / améliore** : Ajouter une bande de header facets (DataPoints) : nb de services, nb total d endpoints, nb de services live/draft/error, et un ObjectStatus de sante agrege (vert si tous live, jaune si des draft, rouge si au moins un error). 4-5 vignettes donnant l etat du projet des l ouverture, sans descendre dans la table.
- **Mécanisme FE** : Champs virtuels CAP sur projection Projects (serviceCount, endpointCount, liveCount, draftCount, errorCount, healthCriticality) calcules par $apply/COUNT dans un READ handler after ; @UI.DataPoint#Services/#Endpoints/#Live + @UI.HeaderFacets (DataFieldForAnnotation -> DataPoint) ; ObjectStatus via @UI.DataPoint{Value:healthLabel, Criticality:healthCriticality}. Full annotation-first.
- **Effet UX** : Le header devient un tableau de bord d identite : l utilisateur saisit instantanement la taille et la sante du perimetre mocke avant toute action. Passage d une fiche administrative a un cockpit de pilotage, niveau S/4.
- **Support backend** : Champs virtuels agreges (count d enfants + mix de status) via $apply/COUNT dans un READ handler after sur Projects. Self-contained, derive du seul modele.

<a id="U23"></a>

#### `U23` — Side content sap.uxap 'Config & revisions' sur l Object Page Service avec apercu YAML read-only

**Scores** : wow 4 · impact 4 · faisabilité 3.7 · **composite 19.7** — **M · 1–2 semaines**

- **Aujourd'hui** : ConfigVersions (revision, configYaml, note, managed) est @readonly exposee mais INVISIBLE : aucune Facet, aucun affichage. L utilisateur genere des revisions sans jamais les voir. L Object Page Service n a pas de side content.
- **On ajoute / améliore** : Ajouter un side content sap.uxap retractable : un panneau lateral listant les ConfigVersions (revision, note, createdAt) et affichant le YAML de la revision selectionnee en lecture seule (CodeEditor Monaco reutilise). L utilisateur voit l historique et le contenu deploye sans quitter la page.
- **Mécanisme FE** : Custom aside TS app/admin/webapp/ext/fragment/ConfigVersionsAside.ts monte en sideContent (ObjectPageLayout), contenant une sap.m.List bindee a versions + le CodeEditor en editable=false pour configYaml. Building Block sap.fe.macros.Table possible pour la liste. Manifest sideContent.
- **Effet UX** : Rend visible l artefact central jusque-la cache : la config generee et son historique deviennent consultables en contexte, side-by-side avec le service. Transparence totale sur ce qui est reellement deploye, sans rupture de navigation.
- **Support backend** : Aucun : ConfigVersions deja exposee @readonly avec composition versions. Reutilise CodeEditor. Self-contained.

<a id="U18"></a>

#### `U18` — Micro-charts d en-tete Projet : donut du mix de protocoles + donut du mix de status (sap.suite.ui.microchart) ♦

**Scores** : wow 4.3 · impact 4 · faisabilité 3 · **composite 19.6** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : L Object Page Projet n a aucune visualisation. Le mix protocol (rest/soap/odata) et le mix status (draft/live/error) des services ne sont visibles qu en parcourant la table services ligne a ligne.
- **On ajoute / améliore** : Deux header facets micro-chart : un Comparison/Harvey MicroChart de la repartition rest/soap/odata des services, et un second pour draft/live/error. Poses a cote des DataPoints (U17), repondant visuellement a 'de quoi est fait ce projet et ou en est-il'.
- **Mécanisme FE** : Custom control TS app/admin/webapp/ext/control/StatusMixMicroChart.ts (sap.suite.ui.microchart.ComparisonMicroChart, reutilisable/testable seul, partage avec U04) instancie dans une custom header facet (manifest content/header/facets), lisant des champs virtuels protocolMix/statusMix. Alternative pure-annotation @UI.Chart#protocolMix (ChartType #Donut) en HeaderFacet. lib sap.suite.ui.microchart ajoutee aux dependencies.
- **Effet UX** : Transforme une donnee tabulaire en signal pre-attentif (forme+couleur). L oeil lit la composition du projet en <1s, comme sur un Overview SAP. Eleve le header au rang d infographie decisionnelle. Micro-charts STATIQUES de topologie, zero trafic.
- **Support backend** : Champs virtuels d agregat (counts par protocole et par status) exposes via $apply groupby. Self-contained.

<a id="U37"></a>

#### `U37` — Indicateur de completude du mock : ObjectStatus 'deployable ?' + MessageStrip d aide quand le service n est pas pret

**Scores** : wow 3.3 · impact 4.3 · faisabilité 4 · **composite 19.2** — **M · 1–2 semaines**

- **Aujourd'hui** : Un Service peut etre en draft sans endpoint, ou avec endpoints sans reponse : deploy partira quand meme et produira un mock vide/incoherent. Rien dans l UI n avertit que le service n est pas en etat d etre deploye ; status reste 'draft' sans expliquer ce qui manque.
- **On ajoute / améliore** : Indicateur de preparation au deploiement dans le header : ObjectStatus 'Pret a deployer' (vert) / 'Incomplet' (orange) calcule sur la presence d au moins un endpoint avec au moins une reponse, double d un MessageStrip contextuel quand incomplet ('Ce service n a pas d endpoint — appliquez une OpenAPI ou ajoutez-en un') avec un lien vers l ApiSection.
- **Mécanisme FE** : Virtual readiness:String (ou isDeployable:Boolean) + readinessCriticality sur Services (agregat $count endpoints/responses) ; @UI.DataPoint#Readiness en @UI.HeaderFacets ; MessageStrip conditionnel via custom header fragment app/admin/webapp/ext/fragment/ReadinessHint.ts lie a readiness, bouton vers l ApiSection.
- **Effet UX** : Le deploy cesse d etre un piege : avant de publier, l utilisateur voit 'Incomplet — pas d endpoint' et le chemin pour corriger. On evite les mocks fantomes mis en ligne par erreur, et 'Pret a deployer' donne la confiance d appuyer.
- **Support backend** : Virtual readiness/readinessCriticality sur Services (agregat $count sur le modele existant). Self-contained.

<a id="U19"></a>

#### `U19` — Object Page Service : ObjectStatus de status header + MessageStrip d etat du deploiement (deployState/revision)

**Scores** : wow 3.3 · impact 4 · faisabilité 4 · **composite 18.6** — **S · quelques jours**

- **Aujourd'hui** : Object Page Services montre Title=name, Description=protocol. statusCriticality n est utilise que pour la colonne status du List Report. Le header ne montre pas le status. Aucun message d etat apres generate/deploy. ConfigVersions invisible.
- **On ajoute / améliore** : 1) Exposer le status en ObjectStatus header (icone + texte + couleur) en reutilisant statusCriticality. 2) Ajouter un sap.m.MessageStrip contextuel : 'Jamais deploye', 'Config generee — deploiement requis (revision N)', 'Live — revision N deployee', 'Erreur de deploiement'. Etat derive de status + presence/revision de ConfigVersions.
- **Mécanisme FE** : ObjectStatus via @UI.DataPoint#Status{Value:status, Criticality:statusCriticality, CriticalityRepresentation} + @UI.HeaderFacets. MessageStrip : custom header content/section TS app/admin/webapp/ext/fragment/ServiceStateStrip.ts lisant des champs virtuels deployState (enum) et currentRevision. Reutilise statusCriticality.
- **Effet UX** : Le service annonce lui-meme son cycle de vie : l utilisateur sait sans cliquer s il doit generer ou deployer. Supprime l ambiguite du couple generateConfig/deploy, geste guide de niveau entreprise. Message statique derive au chargement (complementaire des side-effects).
- **Support backend** : Champs virtuels deployState + currentRevision derives de status et de la derniere ConfigVersions. Self-contained.

<a id="U20"></a>

#### `U20` — Visibilite/criticite dynamiques des actions header generateConfig/deploy (OperationAvailable)

**Scores** : wow 3.3 · impact 4 · faisabilité 4 · **composite 18.6** — **M · 1–2 semaines**

- **Aujourd'hui** : generateConfig et deploy sont poses en @UI.Identification et @UI.LineItem comme DataFieldForAction toujours actifs/visibles, sans logique. On peut cliquer deploy avant d avoir genere, ou regenerer inutilement (aucun endpoint).
- **On ajoute / améliore** : Desactiver deploy tant qu aucune ConfigVersions n existe (rien a deployer) ; mettre deploy en Emphasized/critique quand la config a change depuis le dernier deploy ; rendre generateConfig inactif si aucun endpoint. Les boutons refletent l etat reel et guident la sequence generer -> deployer.
- **Mécanisme FE** : @Core.OperationAvailable sur generateConfig/deploy pointant des virtuels booleens canGenerate (endpointCount>0), canDeploy (currentRevision exists) ; @UI.DataFieldForAction avec Criticality dynamique (deployStale). Annotation + virtuels, pas de freestyle.
- **Effet UX** : Les actions deviennent intelligentes et auto-explicatives : impossible de se tromper de sequence, et l emphase visuelle attire vers la prochaine action utile. UX prescriptive de niveau Fiori guideline.
- **Support backend** : Virtuels booleens derives de endpointCount et de l historique ConfigVersions/status. Self-contained.

<a id="U35"></a>

#### `U35` — macros:Table 'Services' enrichie (Project OP) : DataPoint couverture (ProgressIndicator) + highlight + mass action ♦

**Scores** : wow 4 · impact 4 · faisabilité 2.3 · **composite 18.3** — **L · plusieurs semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : La facet Services rend services/@UI.LineItem=[name, protocol, basePath, status, generateConfig, deploy]. Pas de volumetrie (endpoints/responses par service), pas de highlight de ligne, pas de micro-indicateur : il faut ouvrir chaque service pour savoir s il est plein ou vide.
- **On ajoute / améliore** : Reconstruire la facet en macros:Table avec : (1) colonnes custom DataPoint 'Endpoints'/'Responses' + ProgressIndicator/bullet 'taux de couverture' (endpoints ayant >=1 reponse) ; (2) rowHighlight selon statusCriticality ; (3) action de masse 'Generate + Deploy' sur la selection multiple. Voir d un coup quels services sont prets et lesquels sont des coquilles vides.
- **Mécanisme FE** : Custom section macros:Table metaPath='services/@UI.LineItem' avec <macro:Column> hebergeant <macro:MicroChart> (BulletMicroChart coverage) ; rowHighlight via @UI.Criticality reutilisant statusCriticality ; <macro:Action> + controller extension TS app/admin/webapp/ext/ServicesMassHandler.ts appelant generateConfig puis deploy en boucle. Virtuals endpointCount/responseCount/coveragePct sur projection Services.
- **Effet UX** : La page projet devient un cockpit de preparation : couverture visible par barre, services live surlignes en vert, generation+deploiement en lot. L utilisateur pilote son portefeuille sans cliquer 30 fois. Building Blocks + criticite existante, zero freestyle.
- **Support backend** : Virtuals endpointCount/responseCount/coveragePct sur Services ($apply) ; reutilise generateConfig/deploy. Self-contained.

<a id="U44"></a>

#### `U44` — Feedback deterministe sur generateConfig/deploy/applySpec : busy local, anti-double-clic, toasts revision-aware + note de revision ♦

**Scores** : wow 3 · impact 4 · faisabilité 4 · **composite 18** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Les actions generateConfig/deploy et le bouton Apply (ApiSection.onApplySpec) executent puis affichent un MessageToast statique. Aucun etat visuel pendant l execution : pas de busy cible, pas de 'Application…', l utilisateur peut re-cliquer. onGenerateConfig fixe une note technique fixe ('generated (N endpoints)') sans saisie ni accuse de revision.
- **On ajoute / améliore** : Rendre chaque action deterministe : (1) pendant applySpec, mettre le Splitter en busy et desactiver le bouton ('Application…'), reactiver dans .finally ; (2) toasts differencies citant la revision produite ('Config regeneree — revision N', 'Deploye — mock live', 'Echec du deploiement') ; (3) un Dialog optionnel 'Note de cette revision' avant generateConfig (pre-rempli avec le compte d endpoints) remplacant la note auto.
- **Mécanisme FE** : Enrichir ext/fragment/ApiSection.ts (onApplySpec) avec busy/disable autour de action.execute() ; controller extension TS app/admin/webapp/ext/controller/ServiceActions.controller.ts pour les toasts revision-aware ; fragment RevisionNote.fragment.xml ouvert avant generateConfig ; parametre optionnel note:String sur generateConfig (admin-service.cds) ; @UI.DataPoint#CurrentRevision en HeaderFacet.
- **Effet UX** : Plus de double-clic destructeur ni d attente aveugle : l action affiche 'Application…', le header bascule draft->live et le toast cite la revision produite, qu on peut nommer ('pre-deploiement QA'). Le control-plane devient previsible et trace.
- **Support backend** : Parametre note optionnel sur generateConfig + virtual currentRevision sur Services (max revision). Self-contained.

<a id="U31"></a>

#### `U31` — Object Page Endpoint riche : header ObjectStatus method + DataPoint responseCount + couverture des statuts ♦

**Scores** : wow 3.3 · impact 4 · faisabilité 3.3 · **composite 17.9** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Aucune Object Page Endpoint n existe (cf U21). Meme creee par template, son header serait nu (path titre, method description) et la relation endpoint->reponses resterait une table sans synthese : combien de reponses, quels statuts couverts, y a-t-il un happy path ET une erreur ?
- **On ajoute / améliore** : Enrichir le header : ObjectStatus colore pour la methode (GET bleu, POST vert, DELETE rouge), un @UI.DataPoint responseCount en KPI, et une micro-representation de la couverture des statuts (2xx + 4xx/5xx ?). Header facet listant les classes de statut couvertes en badges. Pilote l oeil vers les endpoints sous-specifies.
- **Mécanisme FE** : app/annotations.cds Endpoints : @UI.HeaderInfo + @UI.HeaderFacets [DataPoint#ResponseCount, FieldGroup#Coverage] ; virtuals responseCount:Integer et hasErrorResponse:Boolean (sous-requetes COUNT sur Responses, READ handler) ; @UI.DataPoint Criticality (responseCount=0 -> 1) ; ObjectStatus method via DataFieldForAnnotation+Criticality.
- **Effet UX** : L Endpoint OP devient une fiche de qualite de mock : d un coup d oeil on sait si l operation est correctement couverte (happy + erreurs) ou anemique. Le header guide vers le travail restant. La methode coloree ancre le contexte a chaque niveau.
- **Support backend** : 2 champs virtuels (responseCount, hasErrorResponse) servis par le READ Endpoints (COUNT sur Responses), agregat local, zero IA/ERP. Depend de U21. Self-contained.

<a id="U24"></a>

#### `U24` — Paginator inter-services + anchored navigation ordonnee sur l Object Page Service

**Scores** : wow 3 · impact 3 · faisabilité 4 · **composite 16** — **S · quelques jours**

- **Aujourd'hui** : En ouvrant un service d un projet, on est enferme : pour le service suivant il faut revenir au parent. Les sections (General, Endpoints, ApiSection 'After Endpoints') n ont pas d ordre explicite optimise ni d ancrage soigne.
- **On ajoute / améliore** : 1) Activer le paginator FE (fleches prev/next) pour naviguer entre services freres du meme projet sans remonter. 2) Ordonner/nommer les sections via anchored navigation : General -> Endpoints -> API source/Swagger (ApiSection) -> Config (aside U23), avec une barre d ancres claire.
- **Mécanisme FE** : Paginator : setting FE navigation activable via manifest ServicesObjectPage (contexte de collection services). Ordre des sections : @UI.Facets ordering + manifest content/body/sections position (deja utilise pour ApiSection). Pure config FE + annotation, zero TS.
- **Effet UX** : Fluidifie le travail repetitif sur plusieurs services d un projet : on enchaine les fiches comme dans un mail client (suivant/precedent). L ancrage clair structure la lecture. Productivite d editeur professionnel.
- **Support backend** : Aucun : navigation entre freres via la composition existante. Self-contained.

<a id="U38"></a>

#### `U38` — Disclosure progressive du formulaire Service/Response : Essentials toujours visibles, Advanced replie

**Scores** : wow 3 · impact 3 · faisabilité 4 · **composite 16** — **S · quelques jours**

- **Aujourd'hui** : FieldGroup#General de Services affiche a plat name/protocol/source/sourceUri/basePath/status — y compris des champs techniques (source/sourceUri pertinents seulement pour openapi/edmx, apiKey absent du form). Un nouvel utilisateur voit 6 champs heterogenes d emblee, sans hierarchie debutant/expert. Idem Responses.
- **On ajoute / améliore** : Structurer par disclosure progressive : Services FieldGroup#Essentials toujours visible (name, protocol, basePath, status) et #Advanced replie (source, sourceUri, apiKey). Idem Responses : Essentials (statusCode, contentType, body) vs Advanced (delayMs, fail, isTemplate, matchRule). Hierarchisation du formulaire d edition lui-meme, distinct de l onboarding global.
- **Mécanisme FE** : Scinder FieldGroup#General en @UI.FieldGroup#Essentials/#Advanced + deux ReferenceFacet, avec @UI.PartOfPreview:false sur la facet Advanced pour le repli FE natif (section collapsible sap.uxap). Toggle transverse optionnel via controller extension TS app/admin/webapp/ext/controller/DisclosureToggle.controller.ts pilotant la visibilite via un JSONModel ui>/advanced.
- **Effet UX** : Le debutant voit 4 champs essentiels et cree un mock sans bruit ; l expert deplie apiKey/sourceUri/fail a la demande. La courbe d apprentissage s aplatit sans amputer la puissance — l ecran respire et guide au lieu d intimider.
- **Support backend** : Aucun : pure reorganisation d annotations + extension de controleur. Self-contained.

### 4.3 Tables enfants (Endpoints / Responses) (5)

<a id="U28"></a>

#### `U28` — Actions contextuelles sur Responses : Dupliquer, Ajouter variante d erreur 4xx/5xx, Convertir en template ⭐

**Scores** : wow 4.3 · impact 4.3 · faisabilité 4 · **composite 21.2** — **M · 1–2 semaines**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : La table Responses n a aucune action de ligne ni toolbar custom (contrairement a Services). Creer une 2e reponse (ex variante 500 a partir d une 200) impose de tout retaper : statusCode, contentType, body, matchRule. Aucun raccourci.
- **On ajoute / améliore** : Trois actions bound sur Responses, exposees en @UI.LineItem DataFieldForAction + toolbar : (1) duplicate() clone la reponse (body/contentType/matchRule) ; (2) addErrorVariant(statusCode) cree une soeur 4xx/5xx avec body d erreur par defaut selon contentType (problem+json REST, SOAP Fault XML) ; (3) toggleTemplate() bascule isTemplate.
- **Mécanisme FE** : admin-service.cds : actions bound sur Responses { duplicate() returns Responses; addErrorVariant(statusCode:Integer) returns Responses; toggleTemplate() }. Handlers admin-service.ts (SELECT.one + INSERT/UPDATE, style onFork). @UI.LineItem DataFieldForAction. Refresh via @Common.SideEffects.TargetEntities sur la collection parente.
- **Effet UX** : Construire une matrice de reponses (happy path + erreurs + variantes matchees) devient un jeu de boutons, pas de la saisie repetitive. 'Ajouter une 500' en un clic avec corps deja conforme au protocole : l utilisateur reste dans le flow.
- **Support backend** : 3 actions bound CAP (SELECT+INSERT/UPDATE locaux), body d erreur par defaut = template statique embarque, zero IA/ERP. Self-contained.

<a id="U30"></a>

#### `U30` — Reorganisation de l ordre des reponses (priorite de matching) par drag & flèches Up/Down

**Scores** : wow 4 · impact 4.7 · faisabilité 3.3 · **composite 20.7** — **M · 1–2 semaines**

- **Aujourd'hui** : Les Responses n ont pas de champ d ordre dans schema.cds. Or l ordre determine la priorite de matching (1re regle qui matche gagne). L ordre d affichage est non deterministe et non modifiable : impossible de dire 'evalue d abord X, sinon le fallback'.
- **On ajoute / améliore** : Ajouter sortOrder:Integer sur Responses, l utiliser comme tri par defaut, et offrir la reorganisation : actions de ligne Monter/Descendre (echangent sortOrder) + drag-and-drop sur la ResponsiveTable. Le fallback (sans matchRule) en dernier. L ordre visible = l ordre d evaluation envoye a Imposter a generateConfig.
- **Mécanisme FE** : schema.cds : sortOrder:Integer + @UI.PresentationVariant SortOrder:[sortOrder]. Actions bound moveUp()/moveDown() (admin-service.ts, UPDATE echange, style onFork) ; drag&drop via sap.ui.core.dnd.DragDropInfo dans un fragment + handler TS app/admin/webapp/ext/ResponseOrder.ts. readEndpoints() ordonne deja par insertion -> ajouter .orderBy('sortOrder') pour que la config respecte la priorite.
- **Effet UX** : L utilisateur controle enfin la PRIORITE de matching de facon visuelle et deterministe : la regle specifique d abord, le fallback ensuite. Ce qu on voit est exactement ce que le moteur evalue. La semantique du mock devient previsible.
- **Support backend** : 1 champ persistant sortOrder + 2 actions bound moveUp/moveDown + orderBy('sortOrder') dans readEndpoints (le generateur existant). Zero IA/ERP. Self-contained.

<a id="U29"></a>

#### `U29` — Creation inline (InlineCreationRows) + palette de presets de reponse/endpoint

**Scores** : wow 4 · impact 4 · faisabilité 3.7 · **composite 19.7** — **M · 1–2 semaines**

- **Aujourd'hui** : Les tables Endpoints/Responses sont des ReferenceFacet standard ; la creation passe par le Create generique FE qui ajoute une ligne vide a remplir entierement. Pas de saisie inline fluide ni de modele pre-rempli metier.
- **On ajoute / améliore** : Activer InlineCreationRows sur la table Responses, plus une toolbar de presets : boutons '200 OK', '201 Created', '400 Bad Request', '404 Not Found', '500 Error' inserant une reponse pre-remplie (statusCode + contentType + squelette de body adapte au protocole). Cote Endpoints : inline-create avec method+path en edition directe et value-help sur method.
- **Mécanisme FE** : manifest controlConfiguration tableSettings.creationMode.name='InlineCreationRows' ; presets = custom toolbar actions cablees sur un handler standalone TS app/admin/webapp/ext/ResponsePresets.ts (this=ExtensionAPI, pattern ImportHandler) faisant api.getModel().bindList(...).create({...}). Squelette body = constantes TS par (statusCode x protocol). 100% FE/OData v4.
- **Effet UX** : Remplir une table de reponses devient aussi rapide qu un tableur : Tab pour la ligne suivante, ou un clic preset pour un cas standard pre-cable. Zero modal qui casse le rythme. L utilisateur compose son scenario d API en quelques secondes.
- **Support backend** : Aucun : InlineCreationRows et bindList.create sont FE/OData v4 sur l aggregate non-draft existant ; presets = constantes front. Self-contained.

<a id="U27"></a>

#### `U27` — LineItem Responses enrichi : criticite statusCode (2xx/4xx/5xx), badges Template/Fail/icone method, micro-chart de latence ♦

**Scores** : wow 4.3 · impact 4 · faisabilité 3 · **composite 19.6** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Responses @UI.LineItem=[statusCode, contentType, delayMs, isTemplate]. statusCode est un Integer nu (200 et 500 meme couleur), delayMs un nombre, isTemplate une case. Rien ne saute aux yeux : impossible de reperer d un coup les reponses d erreur, lentes, ou chaos.
- **On ajoute / améliore** : Colorer statusCode par criticite HTTP (2xx vert/3, 4xx jaune/2, 5xx rouge/1, fail=rouge). Transformer delayMs en micro-chart (Bullet/Comparison) montrant la latence relative. Afficher isTemplate et fail en ObjectStatus/badge a icone. Methode HTTP du parent en colonne avec icone coloree.
- **Mécanisme FE** : Virtual statusCriticality:Integer sur Responses (case statusCode, copie du pattern Services) + @UI.LineItem.Criticality. Latence : custom column hebergeant <micro:BulletMicroChart> dans un fragment ResponseDelayCell.fragment.xml (lib sap.suite.ui.microchart). isTemplate/fail : @UI.DataFieldForAnnotation -> @UI.ObjectStatus avec Criticality.
- **Effet UX** : La table de reponses se lit comme un tableau de bord : rouge=erreur, barre=lenteur, badge=chaos/template. Le testeur identifie la 500 lente templatee vs le happy-path 200. Densite d information maximale sans clic.
- **Support backend** : Un champ virtuel statusCriticality sur Responses (calcul SQL pur, copie conforme du virtual Services). Self-contained. Ajoute sap.suite.ui.microchart aux libs.

<a id="U26"></a>

#### `U26` — Highlight de criticite + groupement/tri natif sur les tables enfants (Services/Endpoints/Responses) ♦

**Scores** : wow 3.3 · impact 4 · faisabilité 4 · **composite 18.6** — **S · quelques jours**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Les tables enfants (services dans Project, endpoints dans Service, responses dans Endpoint) affichent des lignes uniformes sans highlight, sans groupement, sans tri predefini. Une Response en fail, ou un endpoint sans response, ressemble a n importe quelle ligne.
- **On ajoute / améliore** : Bandeau de criticite a gauche des lignes : Responses orange/rouge si fail!=null ou delayMs eleve ; Endpoints jaune si aucune Response (mock incomplet) ; Services par statusCriticality. Pre-grouper Endpoints par method et trier Responses par statusCode via PresentationVariant.
- **Mécanisme FE** : @UI.Criticality au niveau de l annotation LineItem (highlight ResponsiveTable) reutilisant statusCriticality + virtuals failCriticality (Responses) et completenessCriticality (Endpoints, responseCount>0?3:2) ; @UI.PresentationVariant {GroupBy:[method], SortOrder:[statusCode]} ; controlConfiguration tableSettings enableGrouping. Pur annotation + manifest.
- **Effet UX** : Les anomalies sautent aux yeux dans les listes enfants et les longues listes deviennent hierarchisees sans clic : un mock incomplet ou une reponse de chaos se repere a la couleur de ligne, les endpoints se rangent par verbe. Qualite de scan d un outil de monitoring.
- **Support backend** : Virtuals de criticite par ligne (failCriticality, completenessCriticality) + statusCriticality existant ; PresentationVariant pur annotation. Self-contained.

### 4.4 Building Blocks & charts (4)

<a id="U32"></a>

#### `U32` — Editeur visuel de matchRule : Building Block Form/Table pour composer path/query/header/body sans JSON manuel ♦

**Scores** : wow 5 · impact 4 · faisabilité 2.7 · **composite 20.7** — **L · plusieurs semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : matchRule (LargeString JSON : matchers path/query/header/body) choisit QUELLE reponse renvoyer mais n est expose dans AUCUN ecran. Pour matcher une requete il faudrait ecrire du JSON a la main, s il y avait un champ. Aujourd hui c est invisible.
- **On ajoute / améliore** : Dans le facet Matching de la Response OP (U22), a cote du CodeEditor JSON brut, offrir un editeur structure : une mini-Form/Table (sap.fe.macros) listant les conditions (champ path|query|header|body, operateur equals|contains|regex|jsonPath, valeur) en lignes ajoutables. Un bouton 'Tester' evalue la regle contre un exemple de requete colle.
- **Mécanisme FE** : Custom section via fragment MatchRuleEditor.fragment.xml utilisant <macros:Table>/<macros:Form> lies a un JSONModel local 'rule' ; composant TS app/admin/webapp/ext/fragment/MatchRuleEditor.ts avec parse()/serialize() entre le JSONModel et le LargeString matchRule, pousse via context.setProperty (pattern ApiSection.onApplySpec). Le 'Tester' est purement front.
- **Effet UX** : Le matching — coeur de tout mock non trivial — devient accessible aux non-developpeurs : on COMPOSE 'header X-Tenant equals acme' visuellement et la regle JSON se construit en miroir. Le pont entre no-code (Form) et power-user (Monaco) dans le meme facet.
- **Support backend** : Aucun pour edition/affichage (matchRule deja persiste). before('UPDATE') validant le JSON optionnel. Self-contained.

<a id="U33"></a>

#### `U33` — macros:Chart 'Endpoint Anatomy' : verb-mix + classe de statut en section de la Service Object Page avec filtrage croise

**Scores** : wow 4.7 · impact 4 · faisabilité 2.7 · **composite 20.1** — **L · plusieurs semaines**

- **Aujourd'hui** : La Service Object Page n a que FieldGroup#General et la table Endpoints. Aucune visualisation du contenu du service. Le seul indice graphique est la criticite de la colonne status. Aucune annotation @UI.Chart n est posee nulle part.
- **On ajoute / améliore** : En custom section APRES la table Endpoints, un Building Block macros:Chart rendant (1) la repartition des endpoints par method (donut) et (2) la repartition des responses par tranche de statusCode (2xx/4xx/5xx). La section vit DANS l Object Page (pas une ALP). Clic sur un secteur = filtre croise surlignant les lignes correspondantes dans la table Endpoints voisine.
- **Mécanisme FE** : Custom section (manifest content.body.sections, comme ApiSection) -> fragment EndpointAnatomy.fragment.xml avec <macro:Chart metaPath='@UI.Chart#VerbMix' contextPath='/Services'/>. CDS : @UI.Chart#VerbMix {ChartType:#Donut, Dimensions:[method], Measures:[count]} + entite projection EndpointStats avec @Aggregation.ApplySupported / AggregatedProperty count. Controller TS EndpointAnatomy.ts (this=ExtensionAPI) gere onChartSelection pour pousser un filtre sur la table soeur.
- **Effet UX** : Transforme l Object Page d un formulaire plat en tableau de bord contextuel : l utilisateur SAISIT la forme du contrat (mix de verbes, sante des statuts) avant de lire les lignes. Le filtrage croise chart<->table donne une sensation d outil pro vivant.
- **Support backend** : Entite projection EndpointStats sur db.Endpoints avec @Aggregation.ApplySupported + AggregatedProperty count ($apply groupby). Pur agregat OData v4, zero IA. Self-contained.

<a id="U36"></a>

#### `U36` — DataPoint + ProgressIndicator de couverture du Service dans le LineItem et le header (structurel, zero trafic) ♦

**Scores** : wow 3.3 · impact 4 · faisabilité 3 · **composite 17.6** — **L · plusieurs semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Le LineItem Services montre name/protocol/basePath/status + 2 actions, aucun @UI.DataPoint chiffre. Le header Object Page Service (editableHeaderContent:false) n a aucun KPI, alors qu on peut deriver endpointCount, responseCount, % d endpoints avec >=1 reponse, revision courante.
- **On ajoute / améliore** : Colonne DataPoint 'Couverture' = pourcentage d endpoints avec >=1 reponse, rendue en ProgressIndicator colore par criticite, plus un DataPoint endpointCount au LineItem. Dans le header de l Object Page Service, HeaderFacet DataPoint 'Endpoints' et 'Revision courante'. Pur structurel/modele, zero metrique runtime.
- **Mécanisme FE** : Virtuals/agregats CAP endpointCount, coveredPct ($apply) ; @UI.DataPoint#Coverage {Value:coveredPct, Visualization:#Progress, Criticality} et #Endpoints ; DataFieldForAnnotation dans LineItem + HeaderFacet ReferenceFacet. Building Block sap.fe.macros via ReferenceFacet header.
- **Effet UX** : Chaque service affiche sa completude d un regard : une barre de couverture transforme une liste statique en tableau de maturite. Le header devient informatif sans aucune donnee externe.
- **Support backend** : Agregats derives du modele (count endpoints/responses) via virtuals/$apply sur AdminService. Self-contained.

<a id="U34"></a>

#### `U34` — macros:Chart 'Config Versions Timeline' : historique des revisions + action Restaurer en Object Page ♦

**Scores** : wow 4 · impact 3.7 · faisabilité 2 · **composite 17.4** — **L · plusieurs semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : ConfigVersions est genere a chaque generateConfig mais n apparait dans AUCUNE facet de la Service Object Page (ni Facet ni LineItem annote). L historique est invisible cote UI. L aspect managed createdAt/By y est dormant.
- **On ajoute / améliore** : Custom section 'Historique de config' : un macros:Chart (line) montrant le nombre d endpoints par revision dans le temps (croissance/reduction du contrat) + une macros:Table compacte revision/createdAt/createdBy/note avec action 'Restaurer' (regenere depuis cette revision). Vue metier de l evolution, complementaire d un diff ligne-a-ligne.
- **Mécanisme FE** : Custom section -> fragment ConfigTimeline.fragment.xml : <macro:Chart metaPath='versions/@UI.Chart#Timeline'> (ChartType #Line, Dimension revision, Measure endpointCountAtRev) + <macro:Table metaPath='versions/@UI.LineItem'>. @UI.LineItem/@UI.Chart#Timeline sur ConfigVersions ; virtual endpointCountAtRev ; nouvelle action bound rollback(revision) cote CAP ; controller TS ConfigTimelineHandler.ts. semantic date range sur createdAt.
- **Effet UX** : L utilisateur VOIT l evolution de son contrat dans le temps (a-t-il grossi/retreci ?) et peut revenir en arriere, dans l Object Page. Exploite enfin l aspect managed dormant. Sensation de versioning pro a la git, sans quitter Fiori Elements.
- **Support backend** : @UI.LineItem/Chart sur ConfigVersions + virtual endpointCountAtRev + action bound rollback(revision) (reutilise configYaml existant). Self-contained.

### 4.5 Annotations — value help, sémantique, criticité, side effects (5)

<a id="U25"></a>

#### `U25` — SideEffects cibles : recalcul des compteurs/criticite et refresh des tables apres applySpec/generateConfig/deploy ♦

**Scores** : wow 4.3 · impact 5 · faisabilité 4 · **composite 22.6** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : applySpec (bouton Apply de l ApiSection) re-derive endpoints/responses cote serveur mais l UI ne rafraichit que via context.refresh() manuel dans ApiSection.ts ; les tables voisines et les compteurs header ne se mettent pas a jour seuls. Aucun @Common.SideEffects.
- **On ajoute / améliore** : Declarer des SideEffects precis : applySpec rafraichit endpoints (et responses), status, compteurs derives et endpointCount du header ; generateConfig rafraichit versions/revision courante ; deploy rafraichit status + statusCriticality. Apres Apply, la table Endpoints se re-peuple seule et le header repasse au bon statut, sans F5. Permet de simplifier le context.refresh() manuel.
- **Mécanisme FE** : @Common.SideEffects#ApplySpec sur Services {SourceProperties:[spec], TargetEntities:[endpoints, endpoints/responses], TargetProperties:[status, statusCriticality, endpointCount]} + TriggerAction sur les actions bound. FE re-fetch automatiquement les Building Blocks lies ; ajustement leger d ext/fragment/ApiSection.ts.
- **Effet UX** : L ecran reste coherent en permanence : editer le spec et cliquer Apply repeuple la liste d endpoints sous les yeux de l utilisateur. La boucle edition->effet devient magique, FE-natif, zero polling.
- **Support backend** : Aucun nouveau backend : les actions existent ; on declare seulement les SideEffects. Self-contained.

<a id="U14"></a>

#### `U14` — Text + TextArrangement : libelles humains pour les codes enum et les cles techniques ⭐

**Scores** : wow 3.7 · impact 5 · faisabilité 4.3 · **composite 21.7** — **S · quelques jours**  
*→ mini-spec détaillée en §3.*

- **Aujourd'hui** : protocol affiche 'rest', status 'live', method 'GET', fail 'EmptyResponse'. HeaderInfo Services utilise Description=protocol ('rest' brut). Services.project s affiche en UUID. Partout le code technique nu, jamais un libelle lisible ni 'Texte (code)'.
- **On ajoute / améliore** : Associer a chaque code un texte affiche (REST API, OData V4, En production, En erreur, Reponse vide...) avec l arrangement choisi : TextOnly pour status/protocol dans LineItem/HeaderInfo, TextFirst pour fail dans les forms. @Common.Text sur Services.project pour afficher project.name au lieu de l UUID.
- **Mécanisme FE** : @Common.Text:<vh>.text @Common.TextArrangement:#TextOnly|#TextFirst sur protocol/status/source/method/fail (texte fourni par les entites VH de U01) ; @Common.Text:project.name @Common.TextArrangement:#TextOnly sur project. app/annotations.cds, rendu Text natif de sap.fe.macros.Field. Pur annotation.
- **Effet UX** : Fini les codes techniques : chaque ecran parle un langage metier sur TOUS les ecrans simultanement (listes, filtres, formulaires, headers). L app passe d un outil d ingenieur a un produit fini.
- **Support backend** : Reutilise les entites VH (code+text) de U01 ; aucun champ supplementaire. Self-contained.

<a id="U15"></a>

#### `U15` — Criticite semantique generalisee : ObjectStatus colore sur delayMs, fail, statusCode et reponses sans body ♦

**Scores** : wow 4 · impact 4 · faisabilité 4 · **composite 20** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Seul Services.status est colore (statusCriticality). Dans les LineItem Responses, delayMs et isTemplate sont neutres, fail n apparait pas en colonne, rien ne signale une reponse vide (body null) ni une latence dangereuse.
- **On ajoute / améliore** : Etendre la coloration semantique : virtual delayCriticality (vert <300ms, jaune 300-1000ms, rouge >1000ms) ; virtual responseCriticality (rouge si fail defini ou statusCode>=500, jaune body vide, vert 2xx avec body). Ajouter fail et un ObjectStatus 'Health' au LineItem Responses. La table devient un tableau de bord de sante.
- **Mécanisme FE** : Virtuals CAP dans extend projection AdminService.Responses (case sur delayMs/fail/statusCode/body) sur le pattern exact de statusCriticality. @UI.LineItem Criticality sur delayMs et statusCode + @UI.Criticality niveau ligne. app/annotations.cds. Pur annotation + virtuals.
- **Effet UX** : Le scan visuel remplace l analyse : un mock lent ou casse saute aux yeux en rouge. La criticite, amorcee sur status, devient un systeme coherent sur toute la donnee derivable du modele.
- **Support backend** : 3 champs virtuels Integer (case ... end), zero persistance. Self-contained.

<a id="U53"></a>

#### `U53` — i18n FR/EN systematique : externalisation du bundle + labels @Common.Label et messages d extension

**Scores** : wow 3 · impact 4 · faisabilité 3.7 · **composite 17.7** — **L · plusieurs semaines**

- **Aujourd'hui** : i18n.properties ne contient QUE appTitle/appDescription. Tous les labels sont codes en dur en anglais dans annotations.cds (@title:'Name', Label:'Generate config') et tous les messages d action en dur dans les .ts (MessageToast.show('Imported — …'), titres de Dialog). Aucun bundle FR, aucune cle i18n pour les extensions.
- **On ajoute / améliore** : Externaliser integralement : (1) remplacer chaque @title/Label CDS par une cle {i18n>} ; (2) creer i18n_en.properties + i18n_fr.properties couvrant labels d entites, libelles d actions (generateConfig/deploy/applySpec/fork/import), titres de fragments et TOUS les messages des .ts (succes/erreur/busy) ; (3) basculer les .ts pour lire via le ResourceModel i18n au lieu de litteraux. Fallback EN.
- **Mécanisme FE** : annotations.cds : @Common.Label/@title:'{i18n>...}' (FE resout les cles i18n dans les annotations) ; bundles i18n/i18n.properties (defaut EN) + i18n/i18n_fr.properties ; dans ImportHandler.ts/ApiSection.ts, this.getModel('i18n').getResourceBundle().getText('msg.importPartial',[ok,total]) (le model i18n est deja declare au manifest).
- **Effet UX** : L app parle reellement la langue de l utilisateur (FR pour l equipe, EN pour l international) jusque dans les toasts et les dialogs — pas seulement le titre. Coherence terminologique totale, prete pour de nouvelles langues sans toucher au code.
- **Support backend** : Aucun : bundles + annotations + lecture ResourceModel dans les extensions. Self-contained.

<a id="U16"></a>

#### `U16` — FieldControl dynamique : sourceUri obligatoire si source != scratch ; csn/edmx readonly ; apiKey contextuel

**Scores** : wow 3 · impact 4 · faisabilité 3.3 · **composite 17.3** — **M · 1–2 semaines**

- **Aujourd'hui** : Dans FieldGroup#General de Services, sourceUri est toujours libre/optionnel meme pour source=openapi/wsdl/edmx ou une source est attendue. apiKey n est ni affiche ni controle. csn/edmx editables alors qu ils sont derives. Rien ne guide : on peut creer un service openapi sans source -> mock vide.
- **On ajoute / améliore** : Rendre sourceUri obligatoire (champ rouge etoile) quand source vaut openapi/wsdl/edmx et masque/optionnel quand source=scratch ; rendre csn/edmx readonly (derives a l ingestion) ; afficher apiKey en lecture seule avec un ObjectStatus 'Gated/Public'. Le formulaire s adapte au type de source choisi.
- **Mécanisme FE** : Virtual sourceUriControl (case source when 'scratch' then 0 else 7 end) lie via @Common.FieldControl ; @Common.FieldControl:#ReadOnly sur csn/edmx ; ajout apiKey au FieldGroup avec virtual gatedCriticality. FieldControl recalcule par side-effect (cf. U25). Annotation-driven.
- **Effet UX** : Le formulaire devient intelligent et defensif : impossible de creer un mock source-based sans source. L obligation contextuelle guide sans bloquer, fidele a 'drop a spec, get a mock'.
- **Support backend** : Un virtual Integer FieldControl calcule sur source ; aucune persistance. Self-contained.

### 4.6 Custom controls (CodeEditor / ApiExplorer / ApiSection) (7)

<a id="U46"></a>

#### `U46` — Validation live dans CodeEditor : marqueurs JSON Schema OpenAPI / WSDL / EDMX / YAML + badge d erreurs gouvernant 'Apply'

**Scores** : wow 4 · impact 4 · faisabilité 3.3 · **composite 19.3** — **M · 1–2 semaines**

- **Aujourd'hui** : CodeEditor monte Monaco en JSON/YAML sans aucun diagnostic : on peut taper un JSON casse ou un OpenAPI invalide et cliquer 'Apply changes' (ApiSection.onApplySpec) qui n echoue qu au backend via un MessageToast laconique. L ImportDialog accepte aussi un contenu invalide jusqu a l echec serveur.
- **On ajoute / améliore** : Activer la validation Monaco selon le langage : JSON via json worker + schema OpenAPI/Swagger injecte, XML/WSDL/EDMX via bien-forme, YAML via parse. Afficher les marqueurs (squiggles + gutter), un badge 'N erreurs / M warnings' dans la toolbar de l ApiSection, et desactiver 'Apply changes' tant qu il y a des erreurs de structure. Exposer un event 'validation'.
- **Mécanisme FE** : ext/control/CodeEditor.ts : monaco.languages.json.jsonDefaults.setDiagnosticsOptions({schemas:[{uri,fileMatch,schema}]}) pour OpenAPI ; monaco.editor.onDidChangeMarkers + getModelMarkers pour le compte ; nouvel event 'validation'. ext/fragment/ApiSection.ts branche l event pour piloter Button.setEnabled et un ObjectStatus dans l OverflowToolbar. Schema embarque cote front.
- **Effet UX** : Erreur attrapee a la frappe, au bon endroit (ligne+colonne), avant tout aller-retour serveur : l utilisateur corrige son OpenAPI dans le flux, le bouton Apply ne ment plus, sentiment d un IDE de contrat plutot que d un champ texte.
- **Support backend** : Aucun (schema OpenAPI embarque cote front ; applySpec/importSpec inchanges). Self-contained.

<a id="U51"></a>

#### `U51` — ApiExplorer Fiori-natif : Try-It neutralise + restyle Horizon + busy/skeleton + IllustratedMessage 'pas de spec' actionnable ♦

**Scores** : wow 4 · impact 4 · faisabilité 3.3 · **composite 19.3** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : ApiExplorer injecte Swagger UI brut dans une iframe (police/violet Swagger), tryItOutEnabled:true (trompeur, pointe les serveurs du spec pas le mock interne), et un simple <p>'No OpenAPI document stored' en cas d absence. CodeEditor charge Monaco du CDN en laissant un div vide (flash). Aucun skeleton, aucun empty state Fiori.
- **On ajoute / améliore** : 1) Restyler le Swagger embarque pour epouser Horizon (police 72/var(--sap...), couleurs des verbes alignees SAP, densite compacte, masquer le bandeau de serveurs) et desactiver/retirer 'Try it out' (ou le rendre informatif). 2) BusyIndicator/skeleton pendant l init de Monaco et de Swagger ; MessageStrip 'Editeur de secours actif' au lieu d un fallback silencieux. 3) Quand pas de spec, un sap.m.IllustratedMessage avec bouton ('Importer un OpenAPI', 'Ajouter un endpoint') ouvrant l ImportDialog ou create.
- **Mécanisme FE** : ext/control/ApiExplorer.ts : enrichir buildDocument() avec un <style> derive des CSS custom properties UI5, tryItOutEnabled:false + supportedSubmitMethods:[] ; setBusy jusqu au onload de l iframe ; IllustratedMessage hors iframe avec Button remontant un event emptyAction au fragment ApiSection.ts (route vers ImportHandler.onImportSpec/create). ext/control/CodeEditor.ts : placeholder/busy pendant loadMonaco + MessageStrip sur le chemin fallback.
- **Effet UX** : La reference d API ne ressemble plus a un widget etranger : meme police, meme langage couleur, meme densite que Fiori, et plus de 'Try it out' trompeur. Plus de page morte pendant 1-2s sur reseau lent, et un service sans contrat devient un point de depart guide.
- **Support backend** : Aucun. Self-contained.

<a id="U45"></a>

#### `U45` — Sync du theme Monaco <-> theme UI5 (Horizon/Quartz/dark/HCB) dans toutes les instances de CodeEditor, live

**Scores** : wow 3.3 · impact 3.7 · faisabilité 4.7 · **composite 18.7** — **S · quelques jours**

- **Aujourd'hui** : CodeEditor.ts cree Monaco avec le theme par defaut clair code en dur (monaco.editor.create sans 'theme') et ne reagit jamais au theme UI5 actif. En dark/HCB l app passe en sombre mais Monaco reste blanc -> contraste casse dans l ApiSection et l ImportDialog. Le fallback <textarea> est aussi en couleurs natives.
- **On ajoute / améliore** : Mapper le theme UI5 courant vers un theme Monaco ('vs'/'vs-dark'/'hc-black') au montage ET le re-appliquer dynamiquement au changement de theme, pour TOUTES les instances de CodeEditor (deux de l ApiSection + ImportDialog) sans recreer l editeur. Idem fallback textarea (variables CSS). Propriete 'theme' optionnelle (auto par defaut).
- **Mécanisme FE** : Extension du custom control existant ext/control/CodeEditor.ts : lire sap.ui.core.Theming.getTheme(), s abonner via Theming.attachApplied, calculer le theme Monaco et appeler monaco.editor.setTheme(...) (API globale, pas de recreate). Fallback lit les CSS custom properties --sapBackgroundColor/--sapTextColor. Controle pur enveloppant Monaco.
- **Effet UX** : L editeur cesse d etre un rectangle blanc aveuglant en dark/HCB : coherence visuelle totale, lisibilite WCAG en sombre et contraste eleve, sensation 'natif Fiori' au lieu d un widget etranger. Probleme specifique aux libs tierces que le theme UI5 n atteint pas.
- **Support backend** : Aucun. Self-contained.

<a id="U52"></a>

#### `U52` — Lecture seule conditionnelle de CodeEditor selon le status du service (protection des contrats live) ♦

**Scores** : wow 3 · impact 4 · faisabilité 4.3 · **composite 18.3** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : CodeEditor a une propriete 'editable' mais elle est codee en dur a true dans ApiSection.fragment.xml, quel que soit le statut. On peut donc casser un contrat live par megarde en editant et appliquant le spec.
- **On ajoute / améliore** : Rendre 'editable' conditionnel au status : spec en lecture seule visuelle quand status=live (tant qu on n a pas explicitement deverrouille) ou pour les services OData pilotes par EDMX ou le spec est derive. Afficher un MessageStrip d aide expliquant pourquoi c est en lecture seule, avec un bouton 'Deverrouiller'.
- **Mécanisme FE** : Liaison de la prop editable du CodeEditor a une expression sur status dans ApiSection.fragment.xml (editable="{= ${status} !== 'live'}") ou via un champ virtuel specEditable:Boolean sur Services (derive de status/protocol). MessageStrip dans le fragment ApiSection ; bouton de deverrouillage gere par ApiSection.ts.
- **Effet UX** : On ne casse plus un contrat live par megarde : l edition est protegee par defaut sur les services en production, avec une explication claire et un deverrouillage explicite. Confiance restauree, chaque affordance fait ce qu elle promet.
- **Support backend** : Champ virtuel optionnel specEditable sur Services (derive de status/protocol) ; sinon aucun. Self-contained.

<a id="U49"></a>

#### `U49` — Outline/breadcrumbs d operations dans CodeEditor + deep-link Swagger, synchronises bidirectionnellement

**Scores** : wow 4.3 · impact 3 · faisabilité 2.3 · **composite 16.9** — **L · plusieurs semaines**

- **Aujourd'hui** : CodeEditor ne montre aucune structure : dans un gros OpenAPI on scrolle a l aveugle. ApiExplorer monte Swagger avec deepLinking:false en dur, impossible de cibler/partager une operation. Les deux panes du Splitter sont muets l un vis-a-vis de l autre.
- **On ajoute / améliore** : Ajouter une barre breadcrumbs/outline (sap.m.Breadcrumbs ou Select 'Aller a l operation') listant paths.operations ; selectionner deplace le curseur Monaco (revealLine). Activer deepLinking dans Swagger et ecouter le hash : ouvrir une operation dans l ApiExplorer surligne/scrolle la ligne correspondante dans CodeEditor (index operationId->ligne, bidirectionnel).
- **Mécanisme FE** : ext/fragment/ApiSection.ts construit l index operation->ligne (parse JSON/YAML + Monaco findMatches) ; ext/control/CodeEditor.ts : methode revealOperation(line) (revealLineInCenter + setPosition) ; ext/control/ApiExplorer.ts : deepLinking=true + postMessage de l iframe vers le parent au changement de hash, relaye au CodeEditor. sap.m.Breadcrumbs/Select dans l OverflowToolbar.
- **Effet UX** : Le couple editeur/doc devient un duo synchronise : je clique 'POST /pets' dans Swagger, l editeur saute pile sur la definition ; je partage un lien d operation. Navigation dans des specs enormes en quelques secondes.
- **Support backend** : Aucun. Self-contained.

<a id="U47"></a>

#### `U47` — Barre d etat CodeEditor (ligne:colonne, langue, dirty Modifie/Applique) + raccourcis clavier (Save->Apply, Find, Format) ♦

**Scores** : wow 3 · impact 3 · faisabilité 4 · **composite 16** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : CodeEditor n a aucune barre d etat ni indicateur : l utilisateur ne sait pas s il a modifie le spec depuis le dernier Apply, ni ou est son curseur, ni le format detecte. onApplySpec ne donne aucun feedback de dirty. Monaco est monte nu (pas de Ctrl+F expose, pas de raccourci Apply).
- **On ajoute / améliore** : Ajouter sous l editeur une fine barre d etat UI5 (ligne:colonne, langue detectee json/yaml/xml, nb caracteres, pastille 'Modifie' vs 'Applique'). Memoriser la valeur appliquee pour le dirty ; remettre 'Applique' apres onApplySpec reussi. Cabler Cmd/Ctrl+S -> Apply (si valide), Ctrl+F -> find natif, Alt+Shift+F -> format.
- **Mécanisme FE** : ext/control/CodeEditor.ts : editor.onDidChangeCursorPosition pour ligne:colonne ; propriete appliedValue + event requestApply ; editor.addCommand(CtrlCmd|KeyS, ...). Statut rendu via sap.m.OverflowToolbar/ObjectStatus dans le DOM du controle ou expose en aggregation. ApiSection.ts ecoute requestApply pour reutiliser onApplySpec ; reset du baseline au succes.
- **Effet UX** : L utilisateur sait en permanence s il a du non-enregistre (plus de perte silencieuse), pilote au clavier comme un editeur pro, et obtient un feedback d etat Fiori-natif au lieu d un trou noir.
- **Support backend** : Aucun. Self-contained.

<a id="U50"></a>

#### `U50` — Formatage/conversion multi-format + Copier/Telecharger le spec depuis l ApiSection ♦

**Scores** : wow 3 · impact 3 · faisabilité 4 · **composite 16** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : CodeEditor.prepared() prettifie seulement le JSON a l affichage et laisse YAML/XML tels quels ; aucune action de reformat a la demande, aucune conversion JSON<->YAML, aucun moyen de copier ou telecharger le document depuis l ApiSection. Si le JSON est invalide, prepared() retombe en yaml sans reformater.
- **On ajoute / améliore** : Ajouter dans l OverflowToolbar : 'Formater' (pretty-print JSON/XML/EDMX, indentation YAML), 'Convertir JSON<->YAML' (basculer la representation du meme OpenAPI), 'Copier' et 'Telecharger' (.json/.yaml/.xml selon le format). Le reformat ne s active que si parseable (respecte la validation U46).
- **Mécanisme FE** : ext/control/CodeEditor.ts : methodes format() (editor.getAction('editor.action.formatDocument').run() + formatters XML/YAML via js-yaml deja charge par l ApiExplorer, mutualise), toJSON()/toYAML(). Boutons sap.m.Button/MenuButton dans ext/fragment/ApiSection.fragment.xml cables sur ApiSection.ts. Telecharger via Blob+createObjectURL ; Copier via navigator.clipboard.
- **Effet UX** : Un OpenAPI bien indente, basculable JSON/YAML selon la preference d equipe, copiable/exportable en un clic : l editeur devient un atelier de contrat soigne plutot qu un champ qui se contente de minifier.
- **Support backend** : Aucun. Self-contained.

### 4.7 Overview Page & cartes (2)

<a id="U54"></a>

#### `U54` — Overview Page 'Control Room' : hub d action quotidienne (files d attente cliquables, zero analytique) ♦

**Scores** : wow 5 · impact 5 · faisabilité 2.3 · **composite 22.3** — **XL · chantier majeur**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Le point d entree unique est le List Report Projects (ResponsiveTable brute). Aucune page d accueil orientee action ; l utilisateur arrive sur une table et doit filtrer/naviguer manuellement.
- **On ajoute / améliore** : Ajouter une app Overview Page SEPAREE comme premiere cible de route. Chaque carte est une FILE D ATTENTE D ACTION cliquable (zero chart) : (1) 'Brouillons a deployer' (List/Table Card Services status=draft, tri modifiedAt, deploy inline + multi-select 'Deployer la selection' qui vide la file via side-effect) ; (2) 'Erreurs a corriger' (Services status=error, intent vers la Service OP) ; (3) 'Projets recents' (modifiedAt desc) ; (4) 'Quick create / Import' (rouvre ImportDialog, nouveau projet, fork) ; (5) 'Dernieres ConfigVersions' (revision+note+createdAt, apercu YAML read-only au clic via CodeEditor).
- **Mécanisme FE** : App ovp generee par @sap/generator-fiori (template ovp) ; cartes sap.ovp.cards.list/table sur Services/Projects/ConfigVersions reutilisant @UI.HeaderInfo/@UI.LineItem deja poses + filterBy {status:'draft'} ; navigation via crossNavigation (semanticObject Project/Service de U07) ; deploy embarque via DataFieldForAction deja annote ; deploy de masse via controller extension TS DeployQueueCard.controller.ts (boucle bindContext('AdminService.deploy(...)') + rebind) ; QuickStartCard.controller.ts reutilisant ext/fragment/ImportDialog.fragment.xml via Fragment.load ; apercu YAML via le CodeEditor existant en editable=false dans un Popover. @Common.SideEffects sur deploy. Aucune annotation @Analytics requise.
- **Effet UX** : Transforme un control-plane 'base de donnees navigable' en cockpit de prise de decision : l utilisateur voit en 1 ecran ce qui requiert son action (deployer, reparer, reprendre) et agit (deploy de masse, import, fork) sans construire un seul filtre. La promesse Fiori 'l info vient a toi'.
- **Support backend** : Aucun nouveau backend : agrege sur le modele via $filter/$orderby OData v4 ; @Common.SideEffects sur deploy pour vider la file. Self-contained.

<a id="U55"></a>

#### `U55` — Empty states actionnables sur les cartes du hub (zero brouillon -> 'Tout est deploye', zero erreur -> ecran de succes) ♦

**Scores** : wow 3 · impact 3 · faisabilité 3.7 · **composite 15.7** — **S · quelques jours**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Aucun etat vide soigne sur l accueil (il n y a pas d accueil) ; les cartes FE afficheraient le 'No data' generique. Une carte OVP sans donnees afficherait un vide muet.
- **On ajoute / améliore** : Donner a chaque carte du hub (U54) un etat vide porteur de sens et d action : 'Brouillons a deployer' vide -> IllustratedMessage 'Tout est deploye' + lien 'Importer une spec' ; 'Erreurs' vide -> 'Aucune erreur — tout est sain' (illustration de succes) ; 'Projets recents' vide -> 'Creez votre premier projet' + bouton create. Le vide devient une recompense ou un appel a l action, jamais un cul-de-sac.
- **Mécanisme FE** : Custom card content TS app/admin/webapp/ext/control/EmptyStateCard.ts enveloppant un sap.m.IllustratedMessage (NoData/SuccessScreen) avec bouton lie aux actions importSpec/create. Reutilise le ImportDialog et les routes create existants. Distinct des empty states de table (U39) : ici par carte du hub, persistants et lies aux files d action.
- **Effet UX** : Les etats vides cessent d etre des messages d erreur deguises : ils guident, felicitent et relancent l action. Signature d un produit qui prend soin de l utilisateur meme quand il n y a 'rien a montrer'.
- **Support backend** : Aucun. Self-contained.

### 4.8 Expérience — empty states, messages, feedback, i18n (5)

<a id="U41"></a>

#### `U41` — Rapport d import partiel riche : MessagePopover avec la raison par operation ignoree

**Scores** : wow 3.7 · impact 4.3 · faisabilité 4 · **composite 20** — **M · 1–2 semaines**

- **Aujourd'hui** : ImportHandler.ts affiche un unique MessageToast 'Imported — N operation(s)'. Le backend (openapi-to-imposter) calcule pourtant report.skipped[] = {method, path, reason} par operation ignoree, mais admin-service.cds aplatit ImportResult en un simple compteur 'skipped' : les RAISONS sont jetees.
- **On ajoute / améliore** : Transformer le resultat en rapport navigable : apres importSpec, ouvrir un MessagePopover listant chaque operation importee (Success) et ignoree (Warning) avec 'METHOD path' en titre et 'reason' en sous-texte, plus un MessageStrip de synthese 'X/Y importees, Z ignorees'. Le multi-fichiers agrege un MessageItem par fichier. Le toast reste pour le cas 100% OK.
- **Mécanisme FE** : Backend : enrichir ImportResult (admin-service.cds) avec 'skippedItems : many {method;path;reason;}' alimente depuis report.skipped + req.warn par operation ignoree. Front : composant TS app/admin/webapp/ext/control/ImportReportPopover.ts (sap.m.MessagePopover bindee sur un JSONModel + messages sap.fe), cable dans ImportHandler.ts a la place du toast d echec partiel.
- **Effet UX** : L utilisateur passe d un 'Imported — 12' opaque a un diagnostic exploitable : il voit EXACTEMENT quelle operation a ete refusee et pourquoi ('no 2xx response', 'unsupported $ref') et peut corriger sa spec avant de re-dropper. Le rapport partiel devient une feature.
- **Support backend** : CAP : etendre ImportResult avec skippedItems (mapping direct de report.skipped deja calcule) + req.warn par skip. Self-contained.

<a id="U42"></a>

#### `U42` — ImportDialog auto-diagnostiquant : detection live du type, comptage d operations, nom auto-derive, garde-fou de slug

**Scores** : wow 4 · impact 4 · faisabilité 3.3 · **composite 19.3** — **M · 1–2 semaines**

- **Aujourd'hui** : ImportDialog embarque un CodeEditor de collage + un FileUploader, mais l utilisateur clique 'Import' a l aveugle : aucune detection du type (OpenAPI/Swagger/WSDL/EDMX) affichee, aucun comptage, le 'Mock name' doit etre saisi a la main, et le retour n arrive qu apres l appel serveur via MessageToast.
- **On ajoute / améliore** : Dans l ImportDialog, analyser le contenu en direct : un MessageStrip/ObjectStatus 'Detecte : OpenAPI 3.0 / Swagger 2.0 / WSDL / EDMX', un compteur 'N operations / M entites' estime, pre-remplir 'Mock name' depuis info.title (OpenAPI) ou le nom du service WSDL/EDMX, et avertir si le slug derive existe deja. Desactiver Import si non reconnu ou nom vide. Lister chaque fichier de l upload avec son type detecte.
- **Mécanisme FE** : Enrichir ImportDialog.fragment.xml avec un MessageStrip lie a import>/diag et beginButton.enabled lie a import>/valid. Logique dans ImportHandler.ts : liveChange sur Input/CodeEditor recalculant le type via un sniffer client leger (heuristique du backend importSpec), et check de doublon de slug par read OData ($filter slug eq) via api.getModel(). detectSpecKind reste l autorite serveur.
- **Effet UX** : L import cesse d etre un saut dans le vide : avant de cliquer, l utilisateur voit 'OpenAPI 3.0 detecte, pret' ou 'Type non reconnu', est prevenu d un conflit de nom et beneficie d un nom intelligent par defaut. Zero aller-retour serveur perdu.
- **Support backend** : Aucun (heuristique front + read OData natif pour l unicite) ; detectSpecKind reste source de verite. Self-contained.

<a id="U48"></a>

#### `U48` — ApiSection v2 : plein ecran/maximize, ratio du Splitter persiste, onglet CSN/EDMX pour services odata, header ObjectStatus ♦

**Scores** : wow 4.3 · impact 4 · faisabilité 2.7 · **composite 19.3** — **L · plusieurs semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : ApiSection est figee a calc(100vh - 14rem) dans un Splitter ; le SegmentedButton bascule source/Split/Swagger via tailles de SplitterLayoutData (onModeChange). Le ratio n est pas memorise, pas de plein ecran, pas de header de statut. Pour un service odata (edmx/csn remplis) Swagger n a aucun sens — la section reste inadaptee.
- **On ajoute / améliore** : Elever ApiSection : (1) header ObjectStatus 'Spec OK / 12 endpoints / source: openapi' colore par criticite ; (2) bouton 'Maximize' detachant le Splitter en plein ecran (sap.m.Dialog stretch) puis restaure ; (3) persistance du ratio par utilisateur (flex/personalization) et du mode/minimap ; (4) un SEGMENT 'CSN/EDMX' affiche UNIQUEMENT si protocol=odata montrant edmx (xml) et csn (json) cote a cote dans deux CodeEditor, Swagger masque pour odata.
- **Mécanisme FE** : Evolution d ext/fragment/ApiSection.fragment.xml + ApiSection.ts. Header ObjectStatus lie a des virtuels endpointCount + specCriticality ; segment conditionnel via visible='{= ${protocol} === \'odata\' }' ; Maximize via sap.m.Dialog stretch hebergeant le meme Splitter (reutilise CodeEditor/ApiExplorer) ; ratio persiste via sap.ui.fl (flexEnabled deja actif) ; onglet odata = deux <editor:CodeEditor value='{edmx}' language='xml'/> et value='{csn}' language='json'.
- **Effet UX** : La section signature du produit devient adaptative : un service REST montre Swagger, un service OData montre son EDMX/CSN — fini la zone vide. Le plein ecran et le ratio memorise donnent un confort d IDE. Le header de statut ancre l utilisateur.
- **Support backend** : Virtuels endpointCount + specCriticality sur Services ; edmx/csn deja au schema. Self-contained, zero IA.

<a id="U43"></a>

#### `U43` — MessagePopover global + MessageManager : journal consultable des erreurs serveur (generateConfig/deploy/applySpec/import) ♦

**Scores** : wow 3 · impact 4 · faisabilité 4.3 · **composite 18.3** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Le backend rejette proprement (req.reject(400,'no OpenAPI paths'), 404, 'EDMX conversion failed', ...) mais cote UI ces messages sont avales dans des MessageToast .catch ephemeres qui disparaissent en 3s, sans historique, sans regroupement, sans detail technique.
- **On ajoute / améliore** : Brancher un MessagePopover persistant dans la barre de titre/shell collectant TOUTES les erreurs/avertissements du MessageManager : echecs de generateConfig/deploy/applySpec/import, validations. Bouton message-indicator avec compteur et criticite dominante, popover groupe par type, chaque item portant le message serveur complet + l entite concernee. Les toasts restent pour le succes.
- **Mécanisme FE** : Composant TS app/admin/webapp/ext/control/AppMessagePopover.ts (sap.m.MessagePopover bindee sur Messaging.getMessageModel()), monte via controller extension d app ou footer custom action. Backend deja conforme au protocole de messages OData v4 (req.reject/req.error atterrissent dans le MessageModel). FE lie automatiquement les messages OData v4 au MessageManager.
- **Effet UX** : Les erreurs cessent de clignoter et disparaitre : l utilisateur garde un journal consultable de ce qui a echoue et pourquoi, regroupe, avec le texte serveur exact. Un deploy rate a 9h reste lisible a 9h05 — diagnostic au lieu de devinette.
- **Support backend** : Aucun ajout : req.reject/req.error deja conformes. req.warn optionnel pour les cas non bloquants. Self-contained.

<a id="U39"></a>

#### `U39` — Empty states actionnables differencies par section/niveau (Projects/Services/Endpoints/Responses/Config) ♦

**Scores** : wow 3 · impact 4 · faisabilité 4 · **composite 18** — **M · 1–2 semaines**
  
*♦ Recoupe un thème déjà esquissé dans le catalogue d'innovation (`PROPOSITIONS-INNOVATION.md`) — inclus ici car appliqué **concrètement à un écran existant**, avec des données structurelles (pas de trafic).*

- **Aujourd'hui** : Le List Report Projects et chaque table de facet affichent le 'No data' generique. Un service scratch neuf ou un endpoint sans reponse affiche une table vide sans guidance. ConfigVersions est invisible. L utilisateur ne sait pas quoi faire ensuite.
- **On ajoute / améliore** : Doter CHAQUE niveau d un IllustratedMessage contextuel actionnable : Projects vide -> 'Importez une spec' (ImportHandler) ; Services vide -> 'Ce projet n a pas de service' ; Endpoints vide -> 'Appliquez une OpenAPI ou ajoutez-en un' (ApiSection/inline-create) ; Responses vide -> 'Ajoutez une reponse 200' (presets U29) ; aside Config vide -> 'Lancez Generate config'.
- **Mécanisme FE** : Slot noData custom des tables FE via fragments (EmptyEndpoints.fragment.xml, etc.) avec sap.m.IllustratedMessage + Button ; composant TS app/admin/webapp/ext/EmptyStateHandler.ts liant les press aux actions existantes (onImportSpec, generateConfig, navigation ApiSection, inline-create). Cible section par section, branche sur les actions reelles, distinct d un tour scenarise.
- **Effet UX** : Chaque cul-de-sac devient une rampe de lancement : l utilisateur n est jamais bloque devant un 'No data' muet, il est guide vers le geste suivant. Onboarding contextuel diffus, l app enseigne son propre flux en suivant les CTA.
- **Support backend** : Aucun : relie des actions/handlers existants (generateConfig, importSpec, inline-create). Self-contained.

---

## 5. Annexe

- **Méthode** : 8 agents d'idéation (une lentille FE/UX chacun) → consolidation → panel de critiques (doctrine + non-chevauchement, faisabilité FE, wow UX) → scoring → mini-specs phares. Chevauchements avec les 60 propositions existantes **écartés automatiquement**.
- **Périmètre** : uniquement l'élévation UI/UX de l'existant ; aucune nouvelle fonctionnalité produit, aucun appel externe (mock pur et autonome).
- **Marquées ♦** (22) : recoupent un *thème* déjà esquissé dans les 60 propositions, mais **conservées** car elles l'appliquent concrètement à un écran existant avec des données structurelles du modèle (zéro trafic, zéro nouvelle fonctionnalité produit). À fusionner avec leur pendant le moment venu.
- **Angles complémentaires signalés** : Aucune proposition ne couvre l'i18n COTE BACKEND: les messages req.reject/req.error de admin-service.ts sont des litteraux anglais en dur (ex: 'Service ${ID} not found', 'The spec has no OpenAPI paths') — meme avec U53 cote front, les erreurs serveur remontees au MessagePopover (U43) resteront monolingues. Manque une externalisation i18n des messages CAP (req.error avec cles de bundle). · Manque une proposition d'accessibilite/keyboard CIBLEE sur les custom controls tierces (Monaco/Swagger iframe/dnd de U30): la doctrine impose a11y WCAG mais ApiExplorer (iframe srcdoc) et le drag&drop de reorganisation (U30) sont des trous a11y classiques (focus trap iframe, dnd non operable au clavier). P66 reste generique; aucune ne durcit l'operabilite clavier/lecteur d'ecran de ces widgets non-natifs. · Manque la gestion explicite du mode densite (compact/cozy) reclamee par le brief: contentDensities compact+cozy est declare au manifest mais aucune proposition n'expose un toggle utilisateur ni ne traite la densite des custom sections (ApiSection, futures Building Blocks) — point 'densite' du gisement non adresse. · Manque une proposition sur le comportement RESPONSIVE/mobile reel des custom controls plein-ecran (ApiSection Splitter, future Maximize de U48, side content uxap de U23) sur phone/tablet — le brief cite sap.f FlexibleColumnLayout et mobile; les sections riches risquent d'etre inutilisables sur petit ecran sans adaptation dediee..
- **Rappel gotchas front** (à respecter dans l'implémentation) : view-cache désactivé (`data-sap-ui-xx-view-cache=false`) ; `CSSSize` accepte `vh`/`vw`/`calc` ; `core:require` sur le même élément que le `press`/`selectionChange` ; handler de custom action = module standalone (`this`=ExtensionAPI) ; jamais de pixels en dur (utiliser `vh`/`calc`/`%`).
