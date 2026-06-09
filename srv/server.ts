import cds from '@sap/cds';
import express from 'express';
import path from 'node:path';
import type { Request, Response } from 'express';
import { proxyToImposter } from './lib/imposter-proxy.js';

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
const IMPOSTER_URL = process.env.IMPOSTER_URL;
const IMPOSTER_API_KEY = process.env.IMPOSTER_API_KEY;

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
    res.status(200).json({ status: 'ok', dataPlane: IMPOSTER_URL ?? null });
  });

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
    if (!IMPOSTER_URL) {
      res
        .status(503)
        .json({ error: 'data_plane_not_configured', hint: 'set IMPOSTER_URL' });
      return;
    }
    proxyToImposter(req, res, IMPOSTER_URL, { apiKey: IMPOSTER_API_KEY });
  });
});

export default cds.server;
