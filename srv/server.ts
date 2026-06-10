import cds from '@sap/cds';
import express from 'express';
import path from 'node:path';
import type { Request, Response } from 'express';
import { proxyToImposter } from './lib/imposter-proxy.js';
import { findEngineRuntime, EngineController, setEngine, getEngine } from './lib/engine-controller.js';
import { getOdataRegistry } from './lib/odata-mount.js';
import type { DeployedConfig } from './admin-service.js';

/**
 * Custom CAP bootstrap. Beyond the standard OData/Fiori serving, the
 * control-plane exposes:
 *   - GET /healthz  liveness probe (used by the Cloud Foundry health-check)
 *   - ALL /m/**     reverse-proxy to the Imposter data-plane (IMPOSTER_URL)
 *
 * Keeping the proxy here makes the deployed CAP app the single public entry
 * point: it serves the admin UI + OData, and fronts the mock engine under /m.
 * The JVM mock engine stays in its own app/container (one language per runtime).
 */
const IMPOSTER_API_KEY = process.env.IMPOSTER_API_KEY;

// Embedded data-plane: one topology everywhere. When a Java runtime + Imposter jar
// are present and no EXTERNAL IMPOSTER_URL is configured, the control-plane runs
// Imposter as a managed child in THIS container, sharing the config dir — so a
// deploy genuinely makes the mock live, locally and on CF alike. Disable with
// IMPOSTER_EMBEDDED=false (to use a separate data-plane via IMPOSTER_URL instead).
const EMBED_ENGINE = process.env.IMPOSTER_EMBEDDED !== 'false' && !process.env.IMPOSTER_URL;
const CONFIG_ROOT = process.env.IMPOSTER_CONFIG_DIR ?? path.join(cds.root, '.imposter-config');
const ENGINE_PORT = Number(process.env.IMPOSTER_ENGINE_PORT ?? 8082);

// Mount the generic OData provider (Vague 2.2). OData mocks are served by THIS
// CAP process (Imposter has no OData plugin), under the canonical `/od/<slug>`
// path. The dispatcher is installed at bootstrap; here — once the AdminService
// is served and the DB (source of truth) is reachable — we (re)build a mock
// store from every non-draft OData service's persisted CSN and mount it. This is
// the OData analogue of regenerateAllConfigs/reconcileDeployed, and runs
// regardless of the embedded-engine toggle (OData never goes through Imposter).
cds.on('served', async () => {
  const admin = cds.services.AdminService as unknown as {
    mountOdataServices?: () => Promise<void>;
  };
  try {
    await admin.mountOdataServices?.();
  } catch (err) {
    cds.log('odata-mock').error('OData mount from DB failed at boot', err);
  }
});

cds.on('served', async () => {
  if (!EMBED_ENGINE) return;
  const rt = findEngineRuntime();
  if (!rt) {
    cds.log('engine').warn('embedded Imposter disabled — no Java runtime / jar found (set IMPOSTER_JAVA + IMPOSTER_JAR, or IMPOSTER_URL for a separate data-plane)');
    return;
  }
  const ctrl = new EngineController(rt, CONFIG_ROOT, ENGINE_PORT);
  setEngine(ctrl);

  // The DB is the source of truth and the config-dir is derived: on an ephemeral
  // filesystem (CF/Docker) a restart loses the dir, so rebuild it from the DB
  // BEFORE the engine boots — this is what makes the container disposable.
  const admin = cds.services.AdminService as unknown as {
    regenerateAllConfigs: () => Promise<DeployedConfig[]>;
    reconcileDeployed: (deployed: DeployedConfig[]) => Promise<void>;
  };
  let deployed: DeployedConfig[] = [];
  try {
    deployed = await admin.regenerateAllConfigs();
  } catch (err) {
    cds.log('engine').error('config regeneration from DB failed at boot', err);
  }

  // Start in the background so boot isn't blocked by JVM startup; start() sets
  // process.env.IMPOSTER_URL synchronously before awaiting readiness. Once up,
  // reconcile each service's status against the live engine — which also resolves
  // any service left stuck in `deploying` by a crash mid-deploy.
  void ctrl.start().then(async (ok) => {
    cds.log('engine').info(`embedded Imposter ${ok ? 'up' : 'starting'} at ${ctrl.url}`);
    if (ok && deployed.length) {
      try {
        await admin.reconcileDeployed(deployed);
      } catch (err) {
        cds.log('engine').error('status reconciliation failed at boot', err);
      }
    }
  });
});

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    getEngine()?.stop();
    process.exit(0);
  });
}

// In-memory SQLite is auto-deployed by `cds watch` in dev, but NOT in a
// production profile. When deploying the PoC with an in-memory DB, set
// DEPLOY_IN_MEMORY=true to create the schema and load the CSV seed once at boot.
if (process.env.DEPLOY_IN_MEMORY === 'true') {
  // `cds.deploy` is not in the published type surface — reach it via a narrow cast.
  const deploy = (cds as unknown as {
    deploy: (model: string) => { to: (db: unknown) => Promise<unknown> };
  }).deploy;
  cds.on('served', async () => {
    // Pass a glob (not cds.model): cds.deploy reloads + minifies the SOURCES,
    // avoiding a double association→foreign-key flattening of the already
    // inferred cds.model. CSV seed data under db/data is included.
    await deploy('*').to(cds.db);
  });
}

cds.on('bootstrap', (app) => {
  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', dataPlane: process.env.IMPOSTER_URL ?? null, embedded: EMBED_ENGINE });
  });

  // Install the `/od/:slug/**` OData dispatcher once. Per-service routers are
  // swapped into the registry at `served` (boot) and on deploy/import; until a
  // slug is mounted the dispatcher falls through (404), so this never shadows
  // other routes. Mounted at bootstrap so the route exists before the engine.
  getOdataRegistry().install(app);

  // Serve the built Fiori app statically. In dev, cds-plugin-ui5 mounts and
  // transpiles /admin-ui live; that plugin is dev-only, so for a production
  // deployment we serve the `ui5 build` output instead (SERVE_UI_DIST=true).
  if (process.env.SERVE_UI_DIST === 'true') {
    app.use('/admin-ui', express.static(path.join(process.cwd(), 'app', 'admin', 'dist')));
    // U54 — the Overview Page "Control Room" app.
    app.use('/overview-ui', express.static(path.join(process.cwd(), 'app', 'overview', 'dist')));
  }

  // Mounted early (bootstrap) so the raw request body reaches Imposter intact,
  // before any OData body parser further down the middleware chain.
  app.use('/m', (req: Request, res: Response) => {
    // Read dynamically: the embedded engine sets IMPOSTER_URL once it's up.
    const url = process.env.IMPOSTER_URL;
    if (!url) {
      res
        .status(503)
        .json({ error: 'data_plane_not_ready', hint: 'embedded engine starting, or set IMPOSTER_URL' });
      return;
    }
    proxyToImposter(req, res, url, { apiKey: IMPOSTER_API_KEY });
  });
});

export default cds.server;
