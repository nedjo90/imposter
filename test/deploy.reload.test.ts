/**
 * Pillar 2 — boot-time reload of the Imposter config-dir from the DB.
 *
 * The DB is the source of truth; the config-dir is derived and (on CF/Docker)
 * ephemeral. These tests exercise the two guarantees:
 *   1. regenerateAllConfigs() rebuilds the config-dir from the DB after it is wiped.
 *   2. reconcileDeployed() re-verifies services and resolves a `deploying` orphan
 *      left behind by a crash mid-deploy.
 */
import cds from '@sap/cds';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureStubDataPlane } from './dataplane-stub.js';
import type { DeployedConfig } from '../srv/admin-service.js';

// Inspectable, isolated config-dir for this file.
const CONFIG_DIR = mkdtempSync(join(tmpdir(), 'imp-reload-'));
process.env.IMPOSTER_CONFIG_DIR = CONFIG_DIR;

before(async () => { await ensureStubDataPlane(); });

const api = cds.test(__dirname + '/..');
const { POST, GET } = api;
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

interface Created { ID: string; status?: string }

/** The AdminService instance, exposing the boot-reload methods. */
function admin(): {
  regenerateAllConfigs: () => Promise<DeployedConfig[]>;
  reconcileDeployed: (d: DeployedConfig[]) => Promise<void>;
} {
  return cds.services.AdminService as unknown as ReturnType<typeof admin>;
}

/** Create + deploy a minimal REST service; returns its ID and config-dir slug. */
async function deployService(name: string): Promise<{ ID: string; slug: string }> {
  const project = (await POST('/admin/Projects', { name: `${name} Project` })).data as Created;
  const service = (await POST('/admin/Services', {
    name, protocol: 'rest', project_ID: project.ID,
  })).data as Created;
  const endpoint = (await POST('/admin/Endpoints', {
    service_ID: service.ID, path: '/ping', method: 'GET', operationId: 'ping',
  })).data as Created;
  await POST('/admin/Responses', {
    endpoint_ID: endpoint.ID, statusCode: 200, contentType: 'application/json', body: '{"ok":true}',
  });
  const deployed = (await POST(`/admin/Services(${service.ID})/AdminService.deploy`, {})).data as Created;
  assert.equal(deployed.status, 'live', 'service should be live after deploy against the stub');
  // slug is the slugified service name
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return { ID: service.ID, slug };
}

describe('boot-time config reload (pillar 2)', () => {
  it('regenerateAllConfigs rebuilds the config-dir from the DB after it is wiped', async () => {
    const { slug } = await deployService('Reload Alpha');
    const configFile = join(CONFIG_DIR, slug, `${slug}-config.yaml`);
    assert.ok(existsSync(configFile), 'deploy should have written the config file');

    // Simulate the ephemeral FS losing the config-dir on restart.
    rmSync(CONFIG_DIR, { recursive: true, force: true });
    assert.ok(!existsSync(configFile), 'config-dir wiped');

    // Boot path: rebuild straight from the DB.
    const deployed = await admin().regenerateAllConfigs();
    assert.ok(deployed.some((d) => d.slug === slug), 'service is among the regenerated set');
    assert.ok(existsSync(configFile), 'config file rebuilt from the DB');
  });

  it('reconcileDeployed resolves a service stuck in `deploying` (crash mid-deploy)', async () => {
    const { ID, slug } = await deployService('Reload Beta');

    // Orphan it: a crash between status=deploying and the final verify leaves
    // the service stuck. Write the orphaned status straight to the DB.
    const db = await cds.connect.to('db');
    await db.run(cds.ql.UPDATE.entity('imposter.lab.Services').set({ status: 'deploying' }).where({ ID }));
    let row = (await GET(`/admin/Services(${ID})?$select=status`)).data as Created;
    assert.equal(row.status, 'deploying', 'precondition: orphaned in deploying');

    // Boot path: regenerate (picks up `deploying` services too) + reconcile.
    const deployed = await admin().regenerateAllConfigs();
    const mine = deployed.filter((d) => d.slug === slug);
    assert.equal(mine.length, 1, 'deploying service is regenerated');
    await admin().reconcileDeployed(mine);

    row = (await GET(`/admin/Services(${ID})?$select=status`)).data as Created;
    assert.equal(row.status, 'live', 'orphan reconciled to live against the stub data-plane');
  });
});
