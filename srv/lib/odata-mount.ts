/**
 * Mount the generic OData provider at runtime (Vague 2.2).
 *
 * SOAP/REST mocks are served by the Imposter data-plane behind `/m/<slug>`, but
 * Imposter has NO OData plugin — so an OData mock is served by THIS CAP process.
 * `onImportEdmx` persists a CSN (`Services.csn`); this module turns that CSN into
 * a live, queryable OData endpoint:
 *
 *   - the store: `createMockStore` deploys the CSN into a fresh in-memory SQLite
 *     db seeded with synthetic data — CAP's query engine then serves
 *     `$filter/$top/$skip/$orderby/key` for real (see `odata-mock.ts`).
 *   - the wire: a tiny, self-contained OData v4 router exposes the golden smoke —
 *     the service document, `$metadata`, and entity-set collection GETs — under
 *     the canonical mock path `/od/<slug>`.
 *
 * Why a hand-rolled router rather than CAP's full `cds.serve(...).in(app)`
 * protocol adapter: that adapter's `$metadata` middleware resolves the service
 * against the GLOBAL `cds.model` (the AdminService model here), so an
 * EDMX-derived service — absent from `cds.model` — makes it throw/hang. A
 * dedicated router keeps each mock self-contained, disposable and swappable on
 * model change, and depends only on the per-service CSN + its own store.
 *
 * Route scheme: `/od/<slug>` (not `/m/<slug>`). `/m/**` is consumed wholesale by
 * the Imposter reverse-proxy mounted at bootstrap; a distinct prefix keeps the
 * two data-planes from colliding, matching the architecture review's
 * recommendation (doc/review/01-architecture-backend.md §2).
 */

import cds from '@sap/cds';
import express from 'express';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Application, Request, Response, Router } from 'express';
import { createMockStore, type MockStore } from './odata-mock.js';
import { entitiesOf, type CsnLike } from './edmx.js';

const { SELECT } = cds.ql;

/** The canonical mount prefix for OData mocks (kept distinct from `/m`). */
export const ODATA_MOUNT_PREFIX = '/od';

/** The public mock path for one OData service. */
export function odataPath(slug: string): string {
  return `${ODATA_MOUNT_PREFIX}/${slug}`;
}

/** One live OData mock: its store, compiled metadata and entity-set mapping. */
interface MountedOData {
  slug: string;
  store: MockStore;
  edmx: string;
  /** entity-set name (e.g. `Products`) → fully-qualified CSN entity (`svc.Products`). */
  sets: Map<string, string>;
  router: Router;
}

/** The compiled-EDMX surface of cds (not on the published type surface). */
const compileEdmx = (cds as unknown as {
  compile: { to: { edmx: (model: unknown, opts: { service: string }) => string } };
}).compile.to.edmx;

/**
 * Build the in-memory store + OData router for one persisted CSN. The service
 * definition's name is the slug's namespace (see `onImportEdmx`); entity sets are
 * its entities with that prefix stripped (`svc.Products` → `Products`).
 */
async function buildMount(slug: string, csn: CsnLike, rowsPerEntity = 20): Promise<MountedOData> {
  const store = await createMockStore(csn, rowsPerEntity);

  const serviceName = Object.entries(csn.definitions).find(([, d]) => d.kind === 'service')?.[0];
  if (!serviceName) throw new Error(`CSN for '${slug}' has no service definition`);

  const sets = new Map<string, string>();
  for (const entity of entitiesOf(csn)) {
    const setName = entity.startsWith(`${serviceName}.`) ? entity.slice(serviceName.length + 1) : entity;
    sets.set(setName, entity);
  }

  // Compile the EDMX from the per-service model (standalone — no dependency on
  // the global cds.model, so an EDMX-derived service serves $metadata cleanly).
  const dir = await mkdtemp(join(tmpdir(), 'odmeta-'));
  const file = join(dir, 'model.csn.json');
  await writeFile(file, JSON.stringify(csn), 'utf8');
  const model = await cds.load(file);
  const edmx = compileEdmx(model, { service: serviceName });

  const mount: MountedOData = { slug, store, edmx, sets, router: express.Router() };
  wireRouter(mount);
  return mount;
}

/** Parse a non-negative integer query option (`$top`/`$skip`); undefined if absent/invalid. */
function intOption(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

/** Attach the service-document, `$metadata` and entity-set GET handlers. */
function wireRouter(mount: MountedOData): void {
  const { router, slug } = mount;

  // Service document — lists the entity sets (OData v4 JSON shape).
  router.get('/', (_req: Request, res: Response) => {
    res.set('OData-Version', '4.0');
    res.json({
      '@odata.context': `${odataPath(slug)}/$metadata`,
      value: [...mount.sets.keys()].map((name) => ({ name, kind: 'EntitySet', url: name })),
    });
  });

  // $metadata — the compiled EDMX (the OData contract for the entity sets).
  router.get('/\\$metadata', (_req: Request, res: Response) => {
    res.set('OData-Version', '4.0');
    res.type('application/xml').send(mount.edmx);
  });

  // Entity-set collection GET — delegate to the store so CAP's query engine
  // applies $top/$skip for real against the disposable SQLite db.
  router.get('/:set', (req: Request, res: Response) => {
    void handleCollection(mount, req, res);
  });
}

/** Serve an entity-set collection GET from the mock store. */
async function handleCollection(mount: MountedOData, req: Request, res: Response): Promise<void> {
  const setName = String(req.params.set);
  const entity = mount.sets.get(setName);
  if (!entity) {
    res.status(404).json({ error: { code: '404', message: `No entity set '${setName}'` } });
    return;
  }
  try {
    let query = SELECT.from(entity);
    const top = intOption(req.query.$top);
    const skip = intOption(req.query.$skip);
    if (top !== undefined || skip !== undefined) query = query.limit(top ?? 1000, skip ?? 0);
    const rows = (await mount.store.db.run(query)) as unknown[];
    res.set('OData-Version', '4.0');
    res.json({
      '@odata.context': `${odataPath(mount.slug)}/$metadata#${setName}`,
      value: rows,
    });
  } catch (err) {
    cds.log('odata-mock').error(`collection read failed for ${mount.slug}/${setName}`, err);
    res.status(500).json({ error: { code: '500', message: (err as Error).message } });
  }
}

/**
 * Registry of mounted OData mocks. A SINGLE dispatcher is installed on the app
 * (`/od/:slug`); per-slug routers are swapped in/out of a Map so a model change
 * disposes the old store and remounts without re-touching express. Idempotent:
 * boot-reload and deploy both call `mount()` for the same slug safely.
 */
export class OdataMockRegistry {
  private readonly mounts = new Map<string, MountedOData>();
  private installed = false;

  /** Install the `/od/:slug/**` dispatcher on the express app exactly once. */
  install(app: Application): void {
    if (this.installed) return;
    this.installed = true;
    app.use(`${ODATA_MOUNT_PREFIX}/:slug`, (req: Request, res: Response, next: express.NextFunction) => {
      const mount = this.mounts.get(String(req.params.slug));
      if (!mount) return next();
      return mount.router(req, res, next);
    });
  }

  /** (Re)mount an OData service for `slug` from its persisted CSN. */
  async mount(slug: string, csn: CsnLike, rowsPerEntity = 20): Promise<void> {
    const next = await buildMount(slug, csn, rowsPerEntity);
    const prev = this.mounts.get(slug);
    this.mounts.set(slug, next);
    if (prev) await disposeStore(prev.store);
  }

  /** Remove and dispose the OData mock for `slug` (no-op if absent). */
  async unmount(slug: string): Promise<void> {
    const prev = this.mounts.get(slug);
    if (!prev) return;
    this.mounts.delete(slug);
    await disposeStore(prev.store);
  }

  /** True when an OData mock is live for `slug`. */
  has(slug: string): boolean {
    return this.mounts.has(slug);
  }
}

/** Best-effort disposal of a store's in-memory db (frees the SQLite handle). */
async function disposeStore(store: MockStore): Promise<void> {
  try {
    await (store.db as unknown as { disconnect?: () => Promise<void> }).disconnect?.();
  } catch {
    /* in-memory db — disposed with the process anyway */
  }
}

/** Process-wide registry (one OData data-plane per CAP process). */
let registry: OdataMockRegistry | undefined;

/** The singleton OData mock registry, created on first use. */
export function getOdataRegistry(): OdataMockRegistry {
  registry ??= new OdataMockRegistry();
  return registry;
}
