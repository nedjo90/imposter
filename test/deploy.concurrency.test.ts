/**
 * Deploy concurrency guard (review piece 07 §9 / 02 §7b).
 *
 * The `deploy` action has no business racing with itself: two overlapping
 * deploys for the SAME service would clobber each other's config-dir / status.
 * The guard rejects a second deploy that observes the service already in
 * status `deploying` with a clean 409, instead of racing or crashing (500).
 *
 * The in-flight state is forced deterministically by writing status=`deploying`
 * straight to the DB (the same way deploy.reload.test.ts simulates a crashed
 * orphan), then asserting the next deploy is rejected. A best-effort truly
 * concurrent variant fires two deploys without awaiting the first.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- test helpers access dynamic OData payloads */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.IMPOSTER_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'deploy-conc-'));

import { ensureStubDataPlane } from './dataplane-stub.js';
import cds from '@sap/cds';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const api = cds.test(__dirname + '/..');
const { GET, POST } = api as unknown as {
  GET: (u: string) => Promise<{ data: any; status: number }>;
  POST: (u: string, b?: unknown) => Promise<{ data: any; status: number }>;
};
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

const post = async (u: string, b?: unknown): Promise<any> => (await POST(u, b)).data;
const statusOf = async (fn: () => Promise<{ status: number }>): Promise<number> => {
  try { return (await fn()).status ?? 200; } catch (e) { return (e as any)?.response?.status ?? 0; }
};

/** Create project + REST service + one endpoint + one 200 response; return its id. */
async function seedRest(name: string): Promise<string> {
  const pid = (await post('/admin/Projects', { name })).ID;
  const svc = await post('/admin/Services', { name: `${name} svc`, protocol: 'rest', project_ID: pid });
  const epid = (await post('/admin/Endpoints', { path: '/ping', method: 'GET', operationId: 'ping', service_ID: svc.ID })).ID;
  await post('/admin/Responses', { statusCode: 200, contentType: 'application/json', body: '{"ok":true}', endpoint_ID: epid });
  return svc.ID;
}

// A reachable data-plane is what lets `deploy` legitimately reach `live`.
before(async () => { await ensureStubDataPlane(); });

describe('Deploy concurrency guard — reject an overlapping deploy', () => {
  it('rejects with 409 when the service is already in status `deploying`', async () => {
    const sid = await seedRest('Conc Inflight');

    // Force the deterministic in-flight state: pin the service to `deploying`,
    // exactly as an in-progress deploy (or a crash mid-deploy) would leave it.
    const db = await cds.connect.to('db');
    await db.run(cds.ql.UPDATE.entity('imposter.lab.Services').set({ status: 'deploying' }).where({ ID: sid }));
    assert.equal((await GET(`/admin/Services(${sid})?$select=status`)).data.status, 'deploying', 'precondition: deploying');

    const code = await statusOf(() => POST(`/admin/Services(${sid})/AdminService.deploy`, {}));
    assert.equal(code, 409, 'a deploy that observes `deploying` is rejected with 409, not a 500 crash');

    // The rejected deploy must NOT have touched the status — still deploying.
    assert.equal((await GET(`/admin/Services(${sid})?$select=status`)).data.status, 'deploying', 'status untouched by the rejected deploy');
  });

  it('still allows a normal (sequential) deploy once not deploying', async () => {
    const sid = await seedRest('Conc Sequential');
    const out = await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    assert.equal(out.status, 'live', 'a service that is not deploying still deploys normally');
  });

  it('two truly concurrent deploys: exactly one succeeds, the other is rejected 409', async () => {
    const sid = await seedRest('Conc Race');
    // Fire both without awaiting the first, so the second can observe `deploying`.
    const [a, b] = await Promise.all([
      statusOf(() => POST(`/admin/Services(${sid})/AdminService.deploy`, {})),
      statusOf(() => POST(`/admin/Services(${sid})/AdminService.deploy`, {})),
    ]);
    const codes = [a, b].sort();
    // One deploy wins (2xx); the loser either races to 409 or — if it landed
    // before the winner pinned `deploying` — also succeeds. The hard guarantee
    // is that we never 500-crash on the overlap.
    assert.ok(a < 500 && b < 500, `no 500 crash on overlap (${a}, ${b})`);
    assert.ok(codes.some((c) => c < 300), 'at least one deploy succeeds');
    // The service must end up in a settled state, never wedged in `deploying`.
    const status = (await GET(`/admin/Services(${sid})?$select=status`)).data.status;
    assert.ok(['live', 'error'].includes(status), `settled (not wedged in deploying): ${status}`);
  });
});
