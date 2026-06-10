# Front-end test harness (QUnit + OPA5 via karma)

`npm run test:opa --prefix app/admin` runs the QUnit unit tests and the OPA5
integration journey headless, against a real in-memory CAP backend
(`karma/cap-server.js` boots CAP + seed and proxies `/admin`).

## Two things karma-ui5 does NOT do for us

### 1. TypeScript transpilation (`pretest:opa`)

The app sources are TypeScript (`webapp/Component.ts`, the custom controls and
`ext/` handlers). In CDN-`url` mode, **karma-ui5 serves the `webapp/` tree
statically and does not run the UI5 Tooling middleware chain**, so the
`ui5-tooling-transpile` middleware never fires and the browser 404s on
`…/CodeEditor.js` etc. (the run then hangs to timeout).

`pretest:opa` → `karma/transpile-ts.cjs` transpiles every `webapp/**/*.ts` to a
sibling `.js` using the **same** transpiler + config as the production
`ui5 build` (so the output matches what `ui5 serve` emits on the fly). npm runs
it automatically before `test:opa`. The generated `.js` are gitignored build
artifacts (the `.ts` are the source); `ext/vendor/**` and `test/**` `.js` stay
tracked.

### 2. Chromium system libraries (headless hosts only)

Puppeteer downloads a Chromium binary but **not** its system shared libraries.
In Docker/CI the system `chromium` (and deps) are installed, so nothing to do.
On a minimal headless host the bundled Chromium fails to start with e.g.
`libnspr4.so: cannot open shared object file`.

If you hit that without root, extract the libs from `.deb`s into a local dir and
point karma at them via `CHROME_LIB_PATH` (karma.conf prepends it to
`LD_LIBRARY_PATH`):

```sh
# user-space apt (no root): populate an index and download the closure
APTDIR=/tmp/uapt; mkdir -p $APTDIR/lists/partial $APTDIR/cache/archives; : > $APTDIR/status
APTOPT="-o Dir::State::Lists=$APTDIR/lists -o Dir::Cache=$APTDIR/cache \
        -o Dir::State::status=$APTDIR/status -o Dir::Etc::SourceList=/dev/null \
        -o Dir::Etc::SourceParts=/etc/apt/sources.list.d -o Acquire::Languages=none"
apt-get $APTOPT update
SEED="libgtk-3-0t64 libnss3 libnspr4 libgbm1 libasound2t64 libcups2t64 \
      libatk1.0-0t64 libatk-bridge2.0-0t64 libatspi2.0-0t64 libxkbcommon0 \
      libpango-1.0-0 libpangocairo-1.0-0 libcairo2 libxcomposite1 libxdamage1 \
      libxrandr2 libxtst6 libxshmfence1 libxfixes3 libxext6 libxi6 libxrender1 \
      libxcb1 libx11-6 libdrm2 libexpat1 libdbus-1-3 libepoxy0 fonts-liberation"
cd $APTDIR/cache/archives
apt-cache $APTOPT depends --recurse --no-recommends --no-suggests --no-conflicts \
  --no-breaks --no-replaces --no-enhances $SEED | grep -v '^\s' | grep -vE '^<' | sort -u \
  | xargs -r apt-get $APTOPT download
PREFIX=$HOME/.cache/chrome-deps; rm -rf "$PREFIX"; mkdir -p "$PREFIX"
for d in *.deb; do dpkg -x "$d" "$PREFIX"; done

# then run:
CHROME_NO_SANDBOX=1 CHROME_LIB_PATH=$HOME/.cache/chrome-deps/usr/lib/x86_64-linux-gnu \
  npm run test:opa --prefix app/admin
```

`CHROME_NO_SANDBOX=1` is needed when Chrome runs as root in a container
(selects the `--no-sandbox` launcher in `karma.conf.js`).

## Clean log

`test:opa` runs karma with `NODE_OPTIONS=--disable-warning=DEP0060` to mute the one
third-party `util._extend` deprecation emitted by the unmaintained `http-proxy`
lib (used by `cap-server.js`) — it's a single, targeted Node warning code, not a
blanket `--no-deprecation`. The OPA cap-server also runs with `NODE_ENV=test` so
`@cap-js/console` doesn't open its fixed-port websocket. Result: the run prints
only test progress + `TOTAL: 29 SUCCESS`.
