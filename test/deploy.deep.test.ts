/**
 * The Deploy button — BACKEND coverage.
 *
 * The toolbar "Deploy" button issues exactly one thing: the bound OData action
 * `AdminService.deploy` on the selected Service. These tests drive that action
 * end-to-end (the same call the button makes) and assert its full effect:
 * status→live, green criticality, the config-dir actually written to disk,
 * idempotence, 404 on a missing service, and protocol/api-key specifics.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- test helpers access dynamic OData payloads */
import { readdir, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootConfigDir } from './helpers/cds-boot.js';
const CONFIG_ROOT = bootConfigDir('deploy-cfg-');

import { ensureStubDataPlane, startStub } from './dataplane-stub.js';
import cds from '@sap/cds';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import slugify from 'slugify';
import YAML from 'yaml';

const api = cds.test(__dirname + '/..');
const { GET, POST } = api as unknown as {
  GET: (u: string) => Promise<{ data: any; status: number }>;
  POST: (u: string, b?: unknown) => Promise<{ data: any; status: number }>;
};
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

const slugOf = (name: string): string => slugify(name, { lower: true, strict: true });
const post = async (u: string, b?: unknown): Promise<any> => (await POST(u, b)).data;
const statusOf = async (fn: () => Promise<{ status: number }>): Promise<number> => {
  try { return (await fn()).status ?? 200; } catch (e) { return (e as any)?.response?.status ?? 0; }
};
async function readConfigYaml(slug: string): Promise<any> {
  const raw = await readFile(join(CONFIG_ROOT, slug, `${slug}-config.yaml`), 'utf8');
  return YAML.parse(raw);
}

/** Create project + REST service + one endpoint + one 200 response; return ids + slug. */
async function seedRest(name: string): Promise<{ sid: string; slug: string; epid: string }> {
  const pid = (await post('/admin/Projects', { name })).ID;
  const svc = await post('/admin/Services', { name: `${name} svc`, protocol: 'rest', project_ID: pid });
  const epid = (await post('/admin/Endpoints', { path: '/ping', method: 'GET', operationId: 'ping', service_ID: svc.ID })).ID;
  await post('/admin/Responses', { statusCode: 200, contentType: 'application/json', body: '{"ok":true}', endpoint_ID: epid });
  return { sid: svc.ID, slug: slugOf(`${name} svc`), epid };
}

const bankWsdl = readFileSync(join(process.cwd(), 'test/engine/fixtures/mocks/bank.wsdl'), 'utf8');

/** Import a SOAP service from the bank WSDL; return its service id, slug and endpoint ids. */
async function seedSoap(name: string): Promise<{ sid: string; slug: string; ops: Record<string, string> }> {
  const res = await post('/admin/importWsdl', { name, wsdl: bankWsdl });
  const eps = (await GET(`/admin/Endpoints?$filter=service_ID eq ${res.serviceId}&$select=ID,operationId`)).data.value as Array<{ ID: string; operationId: string }>;
  const ops: Record<string, string> = {};
  for (const e of eps) ops[e.operationId] = e.ID;
  return { sid: res.serviceId, slug: slugOf(name), ops };
}

// A reachable data-plane is what lets `deploy` legitimately reach `live`.
before(async () => { await ensureStubDataPlane(); });

describe('Deploy button — backend action AdminService.deploy', () => {
  it('flips a draft service to live and returns green criticality', async () => {
    const { sid } = await seedRest('Deploy A');
    const before = await GET(`/admin/Services(${sid})?$select=status`);
    assert.equal(before.data.status, 'draft');
    const out = await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    assert.equal(out.status, 'live', 'status must become live');
    assert.equal(out.statusCriticality, 3, 'live → green criticality (3) on the action result (U25)');
    const after = await GET(`/admin/Services(${sid})?$select=status,statusCriticality`);
    assert.equal(after.data.status, 'live');
  });

  it('writes the config dir to disk (<slug>/<slug>-config.yaml + response file)', async () => {
    const { sid, slug } = await seedRest('Deploy Disk');
    await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    const cfg = await readConfigYaml(slug);
    assert.equal(cfg.plugin, 'rest', 'config is a rest plugin config');
    assert.ok(Array.isArray(cfg.resources) && cfg.resources.length === 1, 'one resource for the one endpoint');
    assert.equal(cfg.resources[0].path, '/ping');
    const files = await readdir(join(CONFIG_ROOT, slug, 'responses'));
    assert.ok(files.length >= 1, 'at least one response file written');
  });

  it('is idempotent: deploying twice keeps it live without error', async () => {
    const { sid } = await seedRest('Deploy Idem');
    const c1 = await statusOf(() => POST(`/admin/Services(${sid})/AdminService.deploy`, {}));
    const c2 = await statusOf(() => POST(`/admin/Services(${sid})/AdminService.deploy`, {}));
    assert.ok(c1 < 300 && c2 < 300, `both deploys succeed (${c1}, ${c2})`);
    assert.equal((await GET(`/admin/Services(${sid})?$select=status`)).data.status, 'live');
  });

  it('returns 404 for a non-existent service', async () => {
    const code = await statusOf(() => POST('/admin/Services(11111111-1111-1111-1111-111111111111)/AdminService.deploy', {}));
    assert.equal(code, 404);
  });

  it('reflects the current endpoints in the written config', async () => {
    const { sid, slug } = await seedRest('Deploy Reflect');
    const svc = await GET(`/admin/Services(${sid})`);
    await post('/admin/Endpoints', { path: '/extra', method: 'POST', operationId: 'extra', service_ID: sid });
    await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    const cfg = await readConfigYaml(slug);
    const paths = cfg.resources.map((r: any) => r.path).sort();
    assert.deepEqual(paths, ['/extra', '/ping'], 'both endpoints present in the deployed config');
    void svc;
  });

  it('writes a security block when the service has an api key', async () => {
    const pid = (await post('/admin/Projects', { name: 'Deploy Key' })).ID;
    const svc = await post('/admin/Services', { name: 'keyed svc', protocol: 'rest', apiKey: 's3cr3t', project_ID: pid });
    const epid = (await post('/admin/Endpoints', { path: '/p', method: 'GET', service_ID: svc.ID })).ID;
    await post('/admin/Responses', { statusCode: 200, endpoint_ID: epid });
    await post(`/admin/Services(${svc.ID})/AdminService.deploy`, {});
    const cfg = await readConfigYaml(slugOf('keyed svc'));
    assert.ok(cfg.security, 'security block present');
    assert.equal(cfg.security.default, 'Deny');
  });

  it('exposes deploy + generateConfig as bound actions in $metadata (so the button can call them)', async () => {
    const meta = (await GET('/admin/$metadata')).data as string;
    assert.match(meta, /<Action Name="deploy" IsBound="true"/, 'deploy is a bound action');
    assert.match(meta, /<Action Name="generateConfig" IsBound="true"/, 'generateConfig is a bound action');
  });
});

// ── Vague 2.3: SOAP deploy honours edited responses, the api key and /m/<slug> ──
describe('Deploy button — SOAP service (Vague 2.3)', () => {
  it('serves the SOAP mock under the canonical /m/<slug> path (not the WSDL binding)', async () => {
    const { sid, slug } = await seedSoap('Soap Path');
    await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    const cfg = await readConfigYaml(slug);
    assert.equal(cfg.plugin, 'soap');
    assert.equal(cfg.path, `/m/${slug}`, 'SOAP config is pinned under /m/<slug>');
  });

  it('reflects an EDITED Response body in the deployed SOAP response file', async () => {
    const { sid, slug, ops } = await seedSoap('Soap Edited');
    const edited =
      '<?xml version="1.0"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">' +
      '<soapenv:Body><getBalanceResponse><balance>9001</balance></getBalanceResponse></soapenv:Body></soapenv:Envelope>';
    // Edit the auto-derived getBalance response row (importWsdl seeds one per op).
    const rows = (await GET(`/admin/Responses?$filter=endpoint_ID eq ${ops.getBalance}&$select=ID`)).data.value as Array<{ ID: string }>;
    await (api as any).PATCH(`/admin/Responses(${rows[0].ID})`, { body: edited });
    await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    const file = await readFile(join(CONFIG_ROOT, slug, 'responses', 'getBalance-response.xml'), 'utf8');
    assert.match(file, /<balance>9001<\/balance>/, 'deployed SOAP response carries the edited body');
  });

  it('writes a security block when the SOAP service has an api key', async () => {
    const { sid, slug } = await seedSoap('Soap Key');
    await (api as any).PATCH(`/admin/Services(${sid})`, { apiKey: 's0ap-key' });
    await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    const cfg = await readConfigYaml(slug);
    assert.equal(cfg.plugin, 'soap');
    assert.ok(cfg.security, 'security block present on the SOAP config');
    assert.equal(cfg.security.default, 'Deny');
    assert.equal(cfg.security.conditions[0].requestHeaders['X-Api-Key'], 's0ap-key');
  });
});

// ── Honesty: deploy must NOT claim live unless the data-plane truly serves it ──
describe('Deploy button — no cheating (status reflects the real data-plane)', () => {
  it('does NOT go live when no data-plane is configured — it goes to error', async () => {
    const { sid, slug } = await seedRest('Deploy NoDP');
    const saved = process.env.IMPOSTER_URL;
    delete process.env.IMPOSTER_URL; // simulate "no engine reachable"
    try {
      const out = await post(`/admin/Services(${sid})/AdminService.deploy`, {});
      assert.notEqual(out.status, 'live', 'must NOT fake live without a data-plane');
      assert.equal(out.status, 'error', 'honest outcome is error');
      assert.equal(out.statusCriticality, 1, 'error → red criticality');
      // config is still written (control-plane did its job) — only "live" is gated
      const cfg = await readConfigYaml(slug);
      assert.equal(cfg.plugin, 'rest');
    } finally {
      process.env.IMPOSTER_URL = saved;
    }
  });

  it('goes to error when the data-plane is reachable but failing (5xx)', async () => {
    const { sid } = await seedRest('Deploy 5xx');
    const bad = await startStub(503);
    const saved = process.env.IMPOSTER_URL;
    process.env.IMPOSTER_URL = bad.url;
    try {
      const out = await post(`/admin/Services(${sid})/AdminService.deploy`, {});
      assert.equal(out.status, 'error', '5xx data-plane → error, not live');
    } finally {
      process.env.IMPOSTER_URL = saved;
      bad.stop();
    }
  });

  it('goes live only when the data-plane actually responds', async () => {
    const { sid } = await seedRest('Deploy OK');
    const out = await post(`/admin/Services(${sid})/AdminService.deploy`, {}); // stub (200) is set
    assert.equal(out.status, 'live', 'reachable data-plane → genuinely live');
    assert.equal(out.statusCriticality, 3);
  });

  it('treats a 405 (route loaded, method mismatch) as live — not a false negative', async () => {
    const { sid } = await seedRest('Deploy 405');
    const stub = await startStub(405); // route exists but GET not allowed (e.g. a POST-only endpoint)
    const saved = process.env.IMPOSTER_URL;
    process.env.IMPOSTER_URL = stub.url;
    try {
      const out = await post(`/admin/Services(${sid})/AdminService.deploy`, {});
      assert.equal(out.status, 'live', '405 = the mock route IS loaded → live');
    } finally {
      process.env.IMPOSTER_URL = saved;
      stub.stop();
    }
  });
});
