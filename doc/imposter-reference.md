# Inventaire exhaustif — Imposter (imposter.sh)

> Source : doc officielle clonée dans `imposter/docs/` (v4.x / v5.x). Établi pour décider ce qu'on construit comme front.

---

## 1. TYPES DE MOCK (plugins)

| Plugin | Entrée acceptée | Génère la réponse depuis | Intégré ? |
|---|---|---|---|
| `openapi` | OpenAPI 3.x + Swagger 2.0 (fichier, URL http(s), `s3://`) | examples du spec ; sinon fake-data par nom de champ | ✅ built-in |
| `rest` | fichiers statiques (JSON/XML/binaire) | fichier servi tel quel ; `type: array` → accès par `{id}` | ✅ built-in |
| `soap` | WSDL 1.x **et** 2.0 + XSD du dossier auto-chargés | types XSD du WSDL (génération auto d'XML) ; faults auto | ✅ built-in |
| `grpc` | `.proto` (pas de `protoc`) | JSON → wire protobuf ; HTTP/2 (h2/h2c) | externe (v5) |
| `hbase` | — | get/scan factices | externe |
| `sfdc` | — | SObject create/update/get factices (TLS requis) | externe |
| `wiremock` | mappings WireMock (`mappings/` + `__files/`) | compat WireMock | externe |

**Chargement plugins externes** : `IMPOSTER_EXTERNAL_PLUGINS=true` + `IMPOSTER_PLUGIN_DIR`, ou `imposter plugin install -d <nom>`, ou `plugins: [..]` dans `.imposter.yaml`.

---

## 2. CONFIG — clés racine

`plugin`, `path`, `basePath`, `method`, `contentType`, `response`, `resources[]`,
`defaultsFromRootResponse`, `vars`, `security`, `interceptors`, `upstreams`, `steps`,
`capture`, `log`, `validation`, `system`.

Fichiers : `*-config.yaml|json|yml`. Découverte récursive : `IMPOSTER_CONFIG_SCAN_RECURSIVE=true` (+ `.imposterignore`, `IMPOSTER_AUTO_BASE_PATH`).

---

## 3. RÉPONSE — clés
`statusCode` (def 200), `content`, `file`, `dir` (réponses répertoire, path en `*`), `headers`, `template` (bool), `delay`, `fail`, `exampleName` (openapi), `soapFault` (soap).

---

## 4. MATCHING DE REQUÊTE
Dimensions : `path` (avec `{param}` et `*`), `method`, `pathParams`, `queryParams`, `formParams`, `requestHeaders`, `requestBody`.
Corps : `jsonPath` (JSON), `xPath` + `xmlNamespaces` (XML), ou brut `value`.
Combinateurs : `allOf`, `anyOf`. Expressions : `expression: ${...}`.
**Opérateurs** : `EqualTo` (def), `NotEqualTo`, `Exists`, `NotExists`, `Contains`, `NotContains`, `Matches` (regex), `NotMatches`.

---

## 5. TEMPLATING (`template: true`)
- Requête : `${context.request.pathParams.X|queryParams.X|headers.X|formParams.X|body|path|uri}`
- Date/heure : `${datetime.now.iso8601_date|iso8601_datetime|millis|nanos}`
- Aléatoire : `${random.alphabetic|alphanumeric|numeric|uuid|any(chars=..,length=..,uppercase=..)}`
- Stores : `${stores.<store>.<item>}` + JsonPath `${stores.X.item:$.champ}`
- Système : `${system.server.port|url}`
- Env : `${env.VAR:-defaut}` ; Vars (v5) : `${var.NOM:-defaut}`
- **Fake data** : `${fake.Name.firstName}`, `${fake.Internet.emailAddress}`, etc. (lib **Datafaker**)

---

## 6. SCRIPTING (JS GraalVM par défaut, ou Groovy ; `IMPOSTER_JS_PLUGIN=js-nashorn` pour legacy)
Objets : `context.request` (path/method/pathParams/queryParams/formParams/uri/headers/normalisedHeaders/body), `config`, `env`, `logger`, `stores`, `respond()`.
`respond()` : `.withStatusCode .withFile .withContent .withExampleName(openapi) .withHeader .withEmpty .template .skipDefaultBehaviour .usingDefaultBehaviour .continueToNext .withDelay/.withDelayRange .withFailure .withSoapFault`.

---

## 7. SÉCURITÉ
`security.default: Deny|Permit` + `conditions[]` (`effect`, `queryParams|formParams|requestHeaders` + opérateurs). Override par ressource. Secrets via `${env.X}`. Deny → HTTP 401.

---

## 8. STEPS (chaîne d'exécution)
- `type: script` (inline `code:` ou `file:`, `lang: javascript|groovy`)
- `type: remote` (`url`, `method`, `capture` depuis `${remote.response.body|statusCode|headers.X}`)

## 9. INTERCEPTEURS
Mêmes règles de matching que les ressources. `continue: true` = passthrough (sinon court-circuit). Peuvent `capture`, exécuter `steps`, `log`.

## 10. PASSTHROUGH / UPSTREAM (mock partiel)
`upstreams: {nom: {url}}` + ressource `passthrough: nom`. Forward verbatim. 502 si upstream KO. `IMPOSTER_PASSTHROUGH_TIMEOUT` (def 30s), `IMPOSTER_PASSTHROUGH_FORWARDED_HEADERS`.

## 11. VALIDATION OpenAPI
`validation.request: true|fail|log|ignore` + `levels:` (ERROR/WARN). Défaut : `IMPOSTER_OPENAPI_VALIDATION_DEFAULT_BEHAVIOUR`.

---

## 12. SIMULATION
- **Latence** : `delay.exact` ou `delay.min/max` (ms) ; script `.withDelay/.withDelayRange`.
- **Panne** : `fail: EmptyResponse | CloseConnection` ; script `.withFailure(...)`.
- **Rate limiting (v5)** : `concurrency: [{threshold, response}]` (paliers progressifs, REST + SOAP). `IMPOSTER_RATE_LIMITER_TTL`.

## 13. DATA CAPTURE
`capture[nom]` : sources `pathParam|queryParam|formParam|requestHeader|requestBody(jsonPath/xPath+xmlNamespaces)|expression|const`. Options : `store`, `phase: REQUEST_RECEIVED|RESPONSE_SENT`, `enabled`, clé dynamique `key.pathParam|key.expression`. `$` = corps entier.

## 14. STORES (état)
Backends : `store-inmem` (def), `store-redis`, `store-dynamodb` (via `IMPOSTER_STORE_DRIVER`).
API REST : `GET/PUT/POST/DELETE /system/store/<store>[/<clé>]` (+ `?keyPrefix=`).
Script : `stores.open().save/load/delete/loadAll/hasItemWithKey/loadAsJson`.
Préchargement : `system.stores.<nom>.preloadFile|preloadData`. Store spécial `request` (éphémère).
GraphQL : `POST /system/store/graphql` (plugin `store-graphql`).

## 15. CORS
`cors.allowOrigins (all|*|liste) / allowHeaders / allowMethods / maxAge / allowCredentials`.

---

## 16. CLI (`imposter ...`)
- **`up [dir]`** : démarre. `-p/--port`, `-t/--engine-type (native|docker|docker-all|jvm|jvm-all)`, `-e VAR=val`, `--version`, `--recursive-config-scan`, `--auto-restart`. **⚡ Auto-reload : la CLI redémarre le moteur quand un fichier de config/réponse change.**
- **`down`** : arrête (`-t`).
- **`scaffold`** : ⚡ **génère le `*-config.yaml` depuis OpenAPI / WSDL / proto** (auto-détection dans le dossier).
- **`proxy <url>`** : enregistre un endpoint réel en fichiers de mock (`--capture-request-body`, `--capture-request-headers`).
- **`bundle -t awslambda|docker -o <sortie>`** : package config + moteur.
- **`plugin install -d <nom>`** ; **`workspace new|show`** ; **`remote set-type|config|deploy`** (Lambda).

## 17. EXÉCUTION JAR (v4)
`java -jar imposter-all.jar --plugin X --configDir Y` + `--listenPort -l`, `--host -b`, `--tlsEnabled -t`, `--keystorePath/Password`, `--serverUrl -u`, `--pluginArg`. **Pas d'auto-reload (JAR/Docker)** — seulement la CLI `up`.

## 18. DOCKER
Images : `outofcoffee/imposter` (core: openapi+rest+soap), `imposter-all` (tous plugins), `imposter-distroless`. Config montée sur `/opt/imposter/config`. Port 8080.

## 19. ENDPOINTS SYSTÈME
`GET /system/status` (health), `GET /system/metrics` (Prometheus), `/system/store/...` (state), `/_spec` (sandbox OpenAPI, `IMPOSTER_OPENAPI_EXPOSE_SPEC`), `/_wsdl` (UI WSDL v5).

## 20. ENV VARS clés
Config : `IMPOSTER_CONFIG_DIR`, `_CONFIG_SCAN_RECURSIVE`, `_AUTO_BASE_PATH`, `_PORT`, `_SERVER_URL`.
Log : `IMPOSTER_LOG_LEVEL`, `_LOG_SUMMARY[_PRETTY]`, `_LOG_REQUEST/RESPONSE_BODY/HEADERS`.
OpenAPI : `_OPENAPI_EXPOSE_SPEC`, `_SPEC_PATH_PREFIX`, `_ALLOW_FILE/REMOTE_REFS`, `_REMOTE_FILE_CACHE`, `_VALIDATION_DEFAULT_BEHAVIOUR`.
Stores : `_STORE_DRIVER`, `_STORE_KEY_PREFIX`, `_STORE_INMEMORY_TTL`, `_STORE_DYNAMODB_*`, `_STORE_REDIS_EXPIRY`.
Perf : `_SCRIPT_PRECOMPILE`, `_SCRIPT_CACHE_ENTRIES`, `_RESPONSE_FILE_CACHE_ENTRIES`, `_FEATURES (metrics=,stores=)`.
TLS (v5) : `_TLS_CERT_FILE`, `_TLS_KEY_FILE`. Divers : `_HTTP2_ENABLED`, `_JS_PLUGIN`, `_IGNORE_CONFIG_ERRORS`, `_YAML_CODE_POINT_LIMIT`.

---

## CE QUI MANQUE (honnête)
- **Pas de GUI web** (seulement `/_spec` et `/_wsdl` en lecture).
- **Pas de sémantique OData** native ($filter/$top/$expand/$batch) — réponses jetables conformes seulement.
- Plugins externes hbase/sfdc/wiremock = niche.
