# Documentation — Imposter Lab

Toute la doc du projet, rangée ici. Point d'entrée : **[`state.md`](./state.md)**.

| Document | Rôle | Fraîcheur |
|---|---|---|
| **[SESSION-HANDOFF.md](./SESSION-HANDOFF.md)** | **Reprise de session** : ce qui est fait/vérifié, le bug corrigé, les points ouverts, commandes, environnement. À transmettre à la prochaine session. | ✅ 2026-06-10 |
| **[state.md](./state.md)** | **État courant** : architecture réelle, persistance, déploiement, tests, points ouverts. Commence ici. | ✅ à jour (2026-06-10) |
| [architecture.md](./architecture.md) | Design d'origine (le « pourquoi » : positionnement, décisions, risques). Bannière de réconciliation en tête. | 🟡 design + addendum |
| [imposter-reference.md](./imposter-reference.md) | Inventaire des capacités d'Imposter (plugins, config, matching, templating, CLI…). Référence. | ✅ référence stable |
| [ui-ux-proposals.md](./ui-ux-proposals.md) | Backlog des propositions UI/UX (Fiori Elements best-in-class). | 🟡 backlog |
| [ui-ux-status.md](./ui-ux-status.md) | Journal d'implémentation UI/UX + correctifs (par date). | 🟡 changelog |
| [legacy-handoff.md](./legacy-handoff.md) | Ancien handoff. **Périmé**, conservé pour l'historique. | ⛔️ superseded |

## Conventions

- Le **« pourquoi »** vit dans `architecture.md` ; l'**« où on en est »** dans `state.md`.
  Quand l'implémentation diverge du design, `state.md` fait foi.
- Doc de déploiement Docker/buildah : [`../deploy/docker/README.md`](../deploy/docker/README.md).
- Doc de déploiement legacy (buildpack CF) : [`../deploy/README.md`](../deploy/README.md).
