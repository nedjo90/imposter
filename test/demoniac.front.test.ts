/**
 * DEMONIAC (front) — ~70 seeded STATEFUL scenarios against the live OData
 * service. Each builds an isolated project, runs a random sequence of the
 * mutations the Fiori UI issues, and asserts a SEMANTIC invariant on top of the
 * "never 5xx" rule: computed counts stay consistent, config versions increment
 * monotonically, cascade-delete is complete, a rejected applySpec destroys
 * nothing, unique-slug holds, import is self-consistent.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- test helpers access dynamic OData payloads */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.IMPOSTER_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'demon-front-'));

import cds from '@sap/cds';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { rng, int, pick, nastyString, type Rng } from './monkey-lib.js';
import { ensureStubDataPlane } from './dataplane-stub.js';

// the 'lifecycle' scenario asserts deploy → live, which needs a reachable data-plane.
before(async () => { await ensureStubDataPlane(); });

const api = cds.test(__dirname + '/..');
const { GET, POST, DELETE } = api as unknown as {
  GET: (u: string) => Promise<{ data: any; status: number }>;
  POST: (u: string, b?: unknown) => Promise<{ data: any; status: number }>;
  DELETE: (u: string) => Promise<{ data: any; status: number }>;
};
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

async function statusOf(fn: () => Promise<{ status: number }>): Promise<number> {
  try {
    return (await fn()).status ?? 200;
  } catch (e) {
    const s = (e as { response?: { status?: number } })?.response?.status;
    return typeof s === 'number' ? s : 0;
  }
}
const post = async (u: string, b?: unknown): Promise<any> => (await POST(u, b)).data;
const get = async (u: string): Promise<any> => (await GET(u)).data;
const countOf = async (entity: string, filter: string): Promise<number> =>
  (await get(`/admin/${entity}?$filter=${filter}&$top=0&$count=true`))['@odata.count'];
const cleanup = async (pid?: string): Promise<void> => {
  if (pid) await statusOf(() => DELETE(`/admin/Projects(${pid})`));
};

async function mkService(seed: string, r: Rng, protocol = 'rest'): Promise<{ pid: string; sid: string }> {
  const pid = (await post('/admin/Projects', { name: `D-${seed}-${int(r, 0, 1e6)}` })).ID;
  const sid = (await post('/admin/Services', { name: `svc-${seed}`, protocol, project_ID: pid })).ID;
  return { pid, sid };
}
function validSpec(r: Rng, tag: string): { paths: Record<string, unknown> } {
  const paths: Record<string, unknown> = {};
  const n = int(r, 1, 4);
  for (let i = 0; i < n; i += 1) {
    paths[`/${tag}_${i}`] = {
      [pick(r, ['get', 'post', 'put'])]: { responses: { '200': { content: { 'application/json': { example: { i } } } } } },
    };
  }
  return { paths };
}

const SCENARIOS = ['counts', 'respActions', 'reorder', 'lifecycle', 'cascade', 'uniqueSlug', 'import', 'applyGuard'] as const;

async function run(seed: number, r: Rng): Promise<void> {
  const w = (m: string): string => `[seed ${seed}] ${m}`;
  const tag = `s${seed}`;
  switch (pick(r, SCENARIOS)) {
    case 'counts': {
      const { pid, sid } = await mkService(tag, r);
      try {
        const k = int(r, 1, 4);
        let totalResp = 0;
        for (let e = 0; e < k; e += 1) {
          const epid = (await post('/admin/Endpoints', { path: `/p${e}`, method: 'GET', service_ID: sid })).ID;
          const j = int(r, 0, 3);
          totalResp += j;
          for (let n = 0; n < j; n += 1) {
            await post('/admin/Responses', { statusCode: 200, contentType: 'application/json', body: '{}', endpoint_ID: epid });
          }
        }
        const svc = await get(`/admin/Services(${sid})?$select=endpointCount,responseCount,coverage`);
        assert.equal(svc.endpointCount, k, w(`endpointCount ${svc.endpointCount}≠${k}`));
        assert.equal(svc.responseCount, totalResp, w(`responseCount ${svc.responseCount}≠${totalResp}`));
        assert.ok(svc.coverage >= 0 && svc.coverage <= 100, w(`coverage out of range ${svc.coverage}`));
      } finally {
        await cleanup(pid);
      }
      break;
    }
    case 'respActions': {
      const { pid, sid } = await mkService(tag, r);
      try {
        const epid = (await post('/admin/Endpoints', { path: '/a', method: 'GET', service_ID: sid })).ID;
        const rid = (await post('/admin/Responses', { statusCode: 200, contentType: 'application/json', body: '{}', endpoint_ID: epid })).ID;
        let expected = 1;
        let toggles = 0;
        const L = int(r, 1, 6);
        for (let i = 0; i < L; i += 1) {
          const act = pick(r, ['duplicate', 'addErrorVariant', 'toggleTemplate']);
          if (act === 'duplicate') { await post(`/admin/Responses(${rid})/AdminService.duplicate`, {}); expected += 1; }
          else if (act === 'addErrorVariant') { await post(`/admin/Responses(${rid})/AdminService.addErrorVariant`, { statusCode: pick(r, [400, 404, 500, 503]) }); expected += 1; }
          else { await post(`/admin/Responses(${rid})/AdminService.toggleTemplate`, {}); toggles += 1; }
        }
        assert.equal(await countOf('Responses', `endpoint_ID eq ${epid}`), expected, w('response count drift'));
        const final = await get(`/admin/Responses(${rid})?$select=isTemplate`);
        assert.equal(final.isTemplate, toggles % 2 === 1, w(`isTemplate parity (toggles=${toggles})`));
      } finally {
        await cleanup(pid);
      }
      break;
    }
    case 'reorder': {
      const { pid, sid } = await mkService(tag, r);
      try {
        const epid = (await post('/admin/Endpoints', { path: '/a', method: 'GET', service_ID: sid })).ID;
        const ids: string[] = [];
        for (let i = 0; i < 3; i += 1) ids.push((await post('/admin/Responses', { statusCode: 200 + i, endpoint_ID: epid })).ID);
        const M = int(r, 1, 6);
        for (let i = 0; i < M; i += 1) {
          const c = await statusOf(() => POST(`/admin/Responses(${pick(r, ids)})/AdminService.${pick(r, ['moveUp', 'moveDown'])}`, {}));
          assert.ok(c >= 200 && c < 500, w(`reorder action ${c}`));
        }
        const rows = (await get(`/admin/Responses?$filter=endpoint_ID eq ${epid}&$select=priority&$orderby=priority`)).value as { priority: number }[];
        // Real contract: reorder never loses a row and keeps priorities integral.
        // (U30 is intentionally a naive ±1 shift — priorities need NOT be distinct.)
        assert.equal(rows.length, 3, w('lost a response during reorder'));
        for (const x of rows) assert.ok(Number.isInteger(x.priority), w(`non-integer priority ${x.priority}`));
      } finally {
        await cleanup(pid);
      }
      break;
    }
    case 'lifecycle': {
      const { pid, sid } = await mkService(tag, r);
      try {
        const epid = (await post('/admin/Endpoints', { path: '/a', method: 'GET', service_ID: sid })).ID;
        await post('/admin/Responses', { statusCode: 200, endpoint_ID: epid });
        const before = await countOf('ConfigVersions', `service_ID eq ${sid}`);
        const G = int(r, 1, 3);
        for (let i = 0; i < G; i += 1) await post(`/admin/Services(${sid})/AdminService.generateConfig`, {});
        const after = await countOf('ConfigVersions', `service_ID eq ${sid}`);
        assert.equal(after - before, G, w(`config versions +${after - before}≠+${G}`));
        await post(`/admin/Services(${sid})/AdminService.deploy`, {});
        assert.equal((await get(`/admin/Services(${sid})?$select=status`)).status, 'live', w('not live after deploy'));
        assert.ok((await statusOf(() => POST(`/admin/Services(${sid})/AdminService.deploy`, {}))) < 500, w('second deploy 5xx'));
      } finally {
        await cleanup(pid);
      }
      break;
    }
    case 'cascade': {
      const { pid, sid } = await mkService(tag, r);
      const epid = (await post('/admin/Endpoints', { path: '/a', method: 'GET', service_ID: sid })).ID;
      const rid = (await post('/admin/Responses', { statusCode: 200, endpoint_ID: epid })).ID;
      assert.ok((await statusOf(() => DELETE(`/admin/Projects(${pid})`))) < 300, w('delete project failed'));
      assert.equal(await statusOf(() => GET(`/admin/Services(${sid})`)), 404, w('service survived cascade'));
      assert.equal(await statusOf(() => GET(`/admin/Endpoints(${epid})`)), 404, w('endpoint survived cascade'));
      assert.equal(await statusOf(() => GET(`/admin/Responses(${rid})`)), 404, w('response survived cascade'));
      break;
    }
    case 'uniqueSlug': {
      const name = `Uniq-${tag}-${int(r, 0, 1e6)}`;
      const p1 = await post('/admin/Projects', { name });
      let c2: number;
      let data2: { ID?: string; slug?: string } | undefined;
      try {
        const res = await POST('/admin/Projects', { name });
        c2 = res.status;
        data2 = res.data as { ID: string; slug: string };
      } catch (e) {
        c2 = (e as { response?: { status?: number } })?.response?.status ?? 0;
      }
      assert.ok(c2 >= 200 && c2 < 500, w(`unique-slug clash → ${c2} (must be 2xx/4xx, not 5xx)`));
      // If the duplicate create was ACCEPTED, the slug must have been disambiguated.
      if (c2 < 300 && data2) assert.notEqual(data2.slug, p1.slug, w(`duplicate name "${name}" produced duplicate slug "${data2.slug}"`));
      await cleanup(p1.ID);
      await cleanup(data2?.ID);
      break;
    }
    case 'import': {
      const spec = validSpec(r, tag);
      const res = await post('/admin/importOpenApi', { name: `Imp-${tag}`, spec: JSON.stringify(spec) });
      try {
        assert.ok(res.imported >= 1, w(`imported ${res.imported} < 1`));
        const created = await countOf('Endpoints', `service_ID eq ${res.serviceId}`);
        assert.equal(created, res.imported, w(`endpoints created ${created} ≠ reported imported ${res.imported}`));
      } finally {
        await cleanup(res.projectId);
      }
      break;
    }
    case 'applyGuard': {
      const { pid, sid } = await mkService(tag, r);
      try {
        await post(`/admin/Services(${sid})/AdminService.applySpec`, { spec: JSON.stringify(validSpec(r, tag)) });
        const n = (await get(`/admin/Services(${sid})?$select=endpointCount`)).endpointCount;
        assert.ok(n >= 1, w('valid applySpec derived no endpoints'));
        // garbage must be REJECTED and must NOT wipe the existing endpoints
        const garbage = pick(r, ['not a spec', '{"no":"paths"}', nastyString(r, 40), '<xml/>', '']);
        const c = await statusOf(() => POST(`/admin/Services(${sid})/AdminService.applySpec`, { spec: garbage }));
        assert.ok(c >= 400 && c < 500, w(`garbage applySpec → ${c} (want 4xx)`));
        const n2 = (await get(`/admin/Services(${sid})?$select=endpointCount`)).endpointCount;
        assert.equal(n2, n, w(`garbage applySpec destroyed endpoints: ${n}→${n2}`));
      } finally {
        await cleanup(pid);
      }
      break;
    }
  }
}

describe('DEMONIAC (front) — stateful invariants, never 5xx', () => {
  for (let i = 0; i < 70; i += 1) {
    it(`demoniac-front #${i}`, async () => {
      await run(i, rng(i * 1000003 + 17));
    });
  }
});
