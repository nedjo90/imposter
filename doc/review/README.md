# Dossier de review & refinement — Imposter Lab (POC)

Revue critique complète de `poc/`, réalisée le **2026-06-10** sur la branche `feat/ui-ux-elevation`.
Objectif : donner de l'ordre, de la structure et de la robustesse au projet **sans toucher à la stack**
(CAP Node.js + Fiori Elements V4 + moteur Imposter + déploiement Cloud Foundry restent figés ; seul
l'outillage de **test** peut être enrichi). Ce dossier **ne contient aucun développement** — il prépare une
future session de dev.

## Méthode

8 audits parallèles en **lecture seule**, chacun suivi d'une **contre-expertise adversariale** (56 assertions
porteuses attaquées pour être réfutées), plus une **vérité-terrain** des tests établie par exécution réelle
des suites. Résultat de la contre-expertise : **0 constat réfuté** — uniquement *confirmés* ou *nuancés*
(vrais avec une précision). Chaque constat porte une référence `fichier:ligne` réellement lue, une sévérité
et un effort (S/M/L).

## Plan du dossier

| Pièce | Fichier | Contenu |
|---|---|---|
| **00** | [`00-SYNTHESE.md`](00-SYNTHESE.md) | **Commencer ici.** Thèse centrale, top 10 actions, lecture transverse |
| 01 | [`01-architecture-backend.md`](01-architecture-backend.md) | Architecture & qualité du code backend, refactorisations |
| 02 | [`02-tests-backend.md`](02-tests-backend.md) | Qualité réelle des tests backend, doublons, **catalogue** à écrire |
| 03 | [`03-extensions-frontend.md`](03-extensions-frontend.md) | Extensions Fiori : **garder / remplacer / supprimer** (tableau) |
| 04 | [`04-tests-frontend.md`](04-tests-frontend.md) | Tests front **QUnit + OPA** : critique + catalogue large |
| 05 | [`05-tests-e2e.md`](05-tests-e2e.md) | Stratégie **E2E** (un test = front + back + moteur), corpus `test/sample` |
| 06 | [`06-ux-overview.md`](06-ux-overview.md) | UX globale & **refonte de l'Overview** en point d'entrée |
| 07 | [`07-fonctionnalites.md`](07-fonctionnalites.md) | Fonctionnalités **négligées ou ambiguës** (dont `configure`/`generate`) |
| 08 | [`08-hygiene-repo.md`](08-hygiene-repo.md) | Hygiène du dépôt, fichiers polluants, **arborescence cible** |
| **09** | [`09-plan-action.md`](09-plan-action.md) | **Plan d'action consolidé**, séquencé en 7 vagues |
| — | [`annexes/`](annexes/) | Verdicts adversariaux détaillés + vérité-terrain des tests |

## Les 4 messages à retenir

1. **Un control-plane en trompe-l'œil.** Code propre, mais l'UI promet un éditeur de mocks complet alors
   qu'un seul chemin est câblé de bout en bout (OpenAPI→REST→1ʳᵉ réponse). Matching/priorité/template, OData
   et SOAP-édité sont décoratifs ou en impasse. → **trancher partout : implémenter ou retirer** (pièces 01, 07).
2. **L'IA a sur-produit le frontend.** ~890 LOC d'extensions mortes ; plusieurs contrôles réinventent du
   natif Fiori Elements. + 1 XSS et 1 bug de câblage à corriger d'urgence (pièce 03).
3. **Les tests donnent une fausse confiance.** 690 tests verts, mais la moitié du modèle n'atteint jamais la
   config déployée sans qu'un test ne le voie ; on teste du code mort et pas le code de prod ; **aucun E2E**
   ne traverse UI→moteur (pièces 02, 04, 05).
4. **L'Overview n'est pas un point d'entrée.** Vitrine en lecture seule, moteur invisible, URL du mock
   introuvable. À reconstruire (pièce 06).

> Note : `test/sample/` (1,1 Go de specs) n'est **pas** du déchet — c'est le corpus destiné à la batterie de
> tests (exploitation à 3 étages, pièce 05). Il doit sortir du dépôt versionné, pas disparaître.
