RAPPORT VÉRITÉ TERRAIN — /home/user/projects/imposter-lab/poc (2026-06-10, 13h03)

## 1. Suite principale (`npm test`)

| Métrique | Run 1 | Run 2 (contrôle flakiness) |
|---|---|---|
| Tests | 690 | 690 |
| Pass / Fail / Skip / Cancelled | 690 / 0 / 0 / 0 | 690 / 0 / 0 / 0 |
| Suites | 16 | 16 |
| Durée (duration_ms runner) | 35,0 s (real 35,3 s) | 32,9 s (real 33,2 s) |

**Tests rouges : aucun.** Aucun `not ok` dans les 3627 lignes de TAP.

**5 fichiers les plus lents** (mesure par relance individuelle de chacun des 34 fichiers, démarrage tsx+CDS inclus ; cumul 37,2 s, tous verts) :
1. `test/demoniac.front.test.ts` — 5,30 s
2. `test/deploy.deep.test.ts` — 2,74 s
3. `test/AdminService.ux.test.ts` — 2,29 s
4. `test/monkey.front.test.ts` — 2,15 s
5. `test/AdminService.test.ts` — 2,08 s

**Bruit console** :
- `/> successfully deployed to in-memory database.` × 40 (un par boot CDS — le plus gros parasite)
- `There are no entities in the OData model` × 4
- `WARNING: Key element cannot be Nullable.` × 3
- **2 × `MaxListenersExceededWarning: 11 shutdown listeners added to [cds]. MaxListeners is 10`** (PIDs 123561 et 123585) — signe d'accumulation de listeners shutdown sur l'objet cds entre tests d'un même fichier.

## 2. Suite engine (`npm run test:engine`)

Préconditions OK : `.imposter-runtime/jre/bin/java` existe, exécutable, **Temurin 21.0.11 LTS** ; `imposter.jar` présent. Conforme à la contrainte JRE 11-21.

- **32 tests, 32 pass, 0 fail, 0 skip** — durée 35,0 s (real 35,4 s). Aucun échec de démarrage moteur.
- Tests les plus lents (= coût de boot du jar, ~3-5 s par démarrage froid) : `embedded Imposter engine — live reload` 10,9 s ; `nested per-slug config is NOT discovered without recursive scan` 5,1 s ; `nested config IS served with IMPOSTER_CONFIG_SCAN_RECURSIVE=true` 3,7 s ; `generated config loads and serves the response file` 3,7 s ; `no API key → 401` 2,7 s.
- Bruit : 3 lignes `[engine] - spawning Imposter: configDir=/tmp/engine-reload-* port=...`.
- **Pas d'orphelin java créé par les tests** (ports aléatoires, configDirs /tmp nettoyés). Nota : un process java pré-existant tourne depuis 12:54 (avant mes runs) : `/tmp/jdk-21.0.11+10-jre/bin/java -jar /tmp/imposter-embedded-jar/imposter.jar --configDir .../.imposter-config --listenPort 8082` (PID 119453) — instance embedded laissée par autre chose ; n'a pas perturbé les suites.

## 3. Flakiness

Aucune observée : 0 rouge sur 2 runs complets de la suite principale + 1 run engine + 34 relances fichier-par-fichier (34/34 verts). Rien à relancer côté échec.

## 4. `--test-force-exit` : nécessaire ? OUI, prouvé

- `test/AdminService.test.ts` lancé **sans** le flag : suite verte en 7,7 s mais **le process ne se termine jamais** (tué par `timeout 45`, exit 124). Les handles CDS (serveur HTTP / listeners / sqlite) ne sont pas fermés.
- `test/detect.test.ts` (pure lib) sans le flag : exit 0 propre en 0,33 s.
- Conclusion : la fuite vient des fichiers qui bootent CDS ; le `MaxListenersExceededWarning` (11 shutdown listeners) corrobore. `--test-force-exit` masque le problème mais est indispensable en l'état.

## 5. Tests FRONT (non lancés)

- `buildah` : **présent** (`/extbin/bin/buildah`). `docker` : **absent**.
- `/home/user/projects/imposter-lab/poc/app/admin/test/run-in-container.sh` est conçu pour s'exécuter **à l'intérieur** d'un conteneur : repo bind-mount sur `/repo`, node 22 dans `/opt/node`, chromium système (`PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`). Il boote `cds-serve` sur le port 4044 (in-memory, `IMPOSTER_EMBEDDED=false`), attend `server listening` (60 s max), puis lance `qunit-runner.mjs` sur `unitTests.qunit.html` (timeout 120 s) et `opaTests.qunit.html` (timeout 240 s), exit code agrégé.
- Verdict : exécutables ici **via buildah uniquement**, à condition de disposer/construire une image contenant chromium + node 22 et de bind-mounter le repo sur `/repo`. Pas exécutables nativement (pas de chromium garanti hors conteneur) ni via docker.

## 6. Santé globale

- Suite rapide (~35 s), 100 % verte, déterministe sur les runs effectués, bien parallélisable par fichier mais bridée `--test-concurrency=1`.
- Deux vrais points de dette : (1) handles CDS non fermés → dépendance dure à `--test-force-exit`, (2) bruit console (40 logs de déploiement in-memory + warning MaxListeners) qui pollue le TAP.
- Contrainte respectée : contenu de `test/sample/` non lu.