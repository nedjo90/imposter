/**
 * Pre-test transpile step for karma.
 *
 * karma-ui5 (in CDN-`url` mode) serves the `webapp/` tree statically and does NOT
 * run the UI5 Tooling middleware chain — so the project's `ui5-tooling-transpile`
 * middleware never fires and the TypeScript sources (Component.ts, the custom
 * controls and ext handlers) are served raw. The browser then 404s on
 * `…/CodeEditor.js` etc. and the QUnit/OPA run hangs.
 *
 * This script transpiles every `webapp/**\/*.ts` into a sibling `.js` using the
 * SAME transpiler/config the production `ui5 build` uses (so the output is
 * identical to what `ui5 serve` would emit on the fly). It runs as `pretest:opa`
 * so karma finds the `.js` modules. The generated `.js` are gitignored and
 * regenerated fresh on every run. The test files under `webapp/test/**` are
 * already plain `.js` and are left untouched.
 */
const fs = require("fs");
const path = require("path");

const cwd = path.resolve(__dirname, ".."); // app/admin
const webapp = path.join(cwd, "webapp");

// Quiet logger matching the @ui5/logger surface the util touches.
const log = {
  info() {},
  verbose() {},
  warn(...a) { console.warn("[transpile-ts]", ...a); },
  error(...a) { console.error("[transpile-ts]", ...a); },
  isLevelEnabled: () => false,
};

const { createConfiguration, createBabelConfig, transformAsync } =
  require("ui5-tooling-transpile/lib/util")(log);

function findTs(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) findTs(p, acc);
    else if (e.name.endsWith(".ts") && !e.name.endsWith(".d.ts")) acc.push(p);
  }
  return acc;
}

(async () => {
  // Mirror app/admin/ui5.yaml's builder task configuration exactly.
  const config = createConfiguration(
    { configuration: { transformModulesToUI5: { overridesToOverride: true } }, isMiddleware: false },
    cwd
  );
  const babelConfig = await createBabelConfig({ configuration: config, isMiddleware: false }, cwd);

  const files = findTs(webapp);
  for (const ts of files) {
    const source = fs.readFileSync(ts, "utf8");
    const result = await transformAsync(source, Object.assign({}, babelConfig, { filename: ts }));
    fs.writeFileSync(ts.replace(/\.ts$/, ".js"), result.code);
  }
  console.log(`[transpile-ts] transpiled ${files.length} .ts → .js under webapp/`);
})().catch((e) => {
  console.error("[transpile-ts] failed:", e);
  process.exit(1);
});
