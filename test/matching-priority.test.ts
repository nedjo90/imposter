/**
 * Matching / priority / template — Vague 2.1 IMPLEMENTED.
 *
 * Review dossier piece 01 §2 / 07 §1: the UI exposes response "matching priority
 * / order" actions on Responses (moveUp / moveDown / matchRule / priority /
 * isTemplate). These used to be DECORATIVE — the generator
 * (`srv/lib/model-to-imposter.ts buildConfigFromModel`) only ever read
 * `endpoint.responses?.[0]` and emitted exactly ONE Imposter resource per
 * endpoint, never a matcher, never ordering by `priority`, and `readEndpoints`
 * didn't `orderBy('priority')`.
 *
 * Now the generator emits ONE Imposter resource PER Response row:
 *   - ordered by `priority` ascending (lower = tried first; matches `onMove`);
 *   - conditional matchers (from `matchRule`) ordered BEFORE the unconditional
 *     fallback, which is always last;
 *   - `isTemplate` → `response.template: true`.
 * `readEndpoints` selects `matchRule`/`isTemplate`/`priority` and orders by
 * priority, so `moveUp`/`moveDown` change which response is served first.
 *
 * This file proves the end-to-end behaviour (integration, via the service) and
 * pins the matcher/template translation (focused, via the pure transform).
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- test helpers access dynamic OData payloads */
import cds from '@sap/cds';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import YAML from 'yaml';
import { buildConfigFromModel } from '../srv/lib/model-to-imposter.js';
import { bootConfigDir } from './helpers/cds-boot.js';

// Route any generated config-dir writes to a throwaway temp dir, keeping the
// generated Imposter config out of the repo working tree.
bootConfigDir('matching-priority-');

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

interface Scenario {
  service: string;
  endpoint: string;
  primary: string;
  secondary: string;
}

/**
 * One REST service → one endpoint → 2 plain responses (a 200 and a 404). These
 * two unconditional candidates are enough to demonstrate priority ordering.
 */
async function seedScenario(name: string): Promise<Scenario> {
  const project = await post('/admin/Projects', { name });
  const service = await post('/admin/Services', { name: `${name} svc`, protocol: 'rest', project_ID: project.ID });
  const endpoint = await post('/admin/Endpoints', {
    path: '/pets', method: 'GET', operationId: 'listPets', service_ID: service.ID,
  });
  const primary = await post('/admin/Responses', {
    statusCode: 200, contentType: 'application/json', body: '[{"id":1,"name":"first"}]', endpoint_ID: endpoint.ID,
  });
  const secondary = await post('/admin/Responses', {
    statusCode: 404, contentType: 'application/json', body: '{"error":"not found"}', endpoint_ID: endpoint.ID,
  });
  return { service: service.ID, endpoint: endpoint.ID, primary: primary.ID, secondary: secondary.ID };
}

/** generateConfig, then read back the newest snapshot's parsed Imposter config. */
async function regenAndReadConfig(serviceID: string): Promise<any> {
  await post(`/admin/Services(${serviceID})/AdminService.generateConfig`, {});
  const versions = (await GET(
    `/admin/ConfigVersions?$filter=service_ID eq ${serviceID}&$orderby=revision desc&$top=1&$select=configYaml`,
  )).data;
  const yaml = versions.value?.[0]?.configYaml as string;
  assert.ok(yaml, 'a config snapshot must exist after generateConfig');
  return YAML.parse(yaml);
}

/** Imposter resources the generator emits for our /pets endpoint, in order. */
function resourcesForPets(config: any): any[] {
  const resources: any[] = Array.isArray(config?.resources) ? config.resources : [];
  return resources.filter((r) => r.path === '/pets');
}

/** The status code of the candidate Imposter would serve first. */
function firstServedStatus(config: any): number | undefined {
  return resourcesForPets(config)[0]?.response?.statusCode;
}

describe('matching / priority is REAL (pieces 01 §2, 07 §1)', () => {
  test('an endpoint with 2 responses generates 2+ candidate Imposter resources', async () => {
    const s = await seedScenario('Prio Candidates');
    const config = await regenAndReadConfig(s.service);
    const candidates = resourcesForPets(config);
    assert.ok(
      candidates.length >= 2,
      `expected 2+ candidate resources for /pets, got ${candidates.length}`,
    );
    // Each candidate carries its own response (one resource per Response row).
    for (const c of candidates) assert.ok(c.response, 'each resource has a response');
  });

  test('moveUp on the second response changes which response is served first', async () => {
    const s = await seedScenario('Prio Order');

    const before = await regenAndReadConfig(s.service);
    const servedBefore = firstServedStatus(before);
    assert.equal(servedBefore, 200, 'the 200 response is served first to begin with');

    // Promote the 404 (secondary) above the 200. The 200 was created first
    // (priority 0), the 404 second (priority 1); two moveUps bring the 404 to
    // priority -1, ahead of the 200.
    await post(`/admin/Responses(${s.secondary})/AdminService.moveUp`, {});
    await post(`/admin/Responses(${s.secondary})/AdminService.moveUp`, {});

    const after = await regenAndReadConfig(s.service);
    const servedAfter = firstServedStatus(after);
    assert.notEqual(servedAfter, servedBefore, 'after moveUp the first-served response must change');
    assert.equal(servedAfter, 404, 'the promoted 404 response should now be served first');
  });
});

describe('matchRule → Imposter matchers, fallback ordering, templates (pure transform)', () => {
  test('a conditional matchRule yields a queryParam matcher + the fallback is ordered LAST', () => {
    const { config } = buildConfigFromModel('/m/pets', [
      {
        method: 'GET', path: '/pets', operationId: 'listPets',
        responses: [
          // Unconditional fallback (no matchRule), authored FIRST on purpose.
          { statusCode: 200, contentType: 'application/json', body: '[]', priority: 0 },
          // Conditional: only when ?error=true, authored second.
          {
            statusCode: 500, contentType: 'application/json', body: '{"error":1}',
            matchRule: JSON.stringify({ queryParams: { error: 'true' } }), priority: 1,
          },
        ],
      },
    ]);

    const pets = config.resources.filter((r) => r.path === '/pets');
    assert.equal(pets.length, 2, 'one Imposter resource per Response row');

    // The conditional matcher must come BEFORE the unconditional fallback so
    // Imposter evaluates it first; the catch-all is always last.
    const first = pets[0] as any;
    const last = pets[1] as any;
    assert.deepEqual(first.queryParams, { error: 'true' }, 'conditional resource carries the queryParam matcher');
    assert.equal(first.response.statusCode, 500);
    assert.equal(last.queryParams, undefined, 'the fallback has no matcher (unconditional)');
    assert.equal(last.response.statusCode, 200, 'the 200 fallback is ordered last');
  });

  test('requestHeaders + pathParams + body matchers are translated', () => {
    const { config } = buildConfigFromModel('/m/x', [
      {
        method: 'GET', path: '/x/{id}', operationId: 'getX',
        responses: [
          {
            statusCode: 200, body: '{}',
            matchRule: JSON.stringify({
              requestHeaders: { 'X-Tier': 'gold' },
              pathParams: { id: '42' },
              requestBody: { jsonPath: '$.kind', value: 'vip' },
            }),
          },
          { statusCode: 404, body: '{}' }, // fallback
        ],
      },
    ]);
    const cond = config.resources[0] as any;
    assert.deepEqual(cond.requestHeaders, { 'X-Tier': 'gold' });
    assert.deepEqual(cond.pathParams, { id: '42' });
    assert.deepEqual(cond.requestBody, { jsonPath: '$.kind', value: 'vip' });
  });

  test('isTemplate emits response.template: true so placeholders are evaluated', () => {
    const { config } = buildConfigFromModel('/m/t', [
      {
        method: 'GET', path: '/now', operationId: 'now',
        responses: [
          { statusCode: 200, contentType: 'application/json', body: '{"at":"${datetime.now.iso8601_datetime}"}', isTemplate: true },
        ],
      },
    ]);
    assert.equal(config.resources[0].response.template, true);
  });

  test('a non-template response does NOT carry template (no regression)', () => {
    const { config } = buildConfigFromModel('/m/t', [
      { method: 'GET', path: '/x', operationId: 'x', responses: [{ statusCode: 200, body: '{}' }] },
    ]);
    assert.equal(config.resources[0].response.template, undefined);
  });

  test('priority orders unconditional candidates ascending (lower tried first)', () => {
    const { config } = buildConfigFromModel('/m/p', [
      {
        method: 'GET', path: '/pets', operationId: 'listPets',
        responses: [
          { statusCode: 200, body: 'a', priority: 5 },
          { statusCode: 404, body: 'b', priority: 1 },
        ],
      },
    ]);
    const pets = config.resources.filter((r) => r.path === '/pets');
    assert.equal(pets[0].response.statusCode, 404, 'priority 1 is tried before priority 5');
    assert.equal(pets[1].response.statusCode, 200);
  });

  test('single-response endpoint still yields exactly one resource (no regression)', () => {
    const { config, files } = buildConfigFromModel('/m/s', [
      { method: 'GET', path: '/x', operationId: 'getX', responses: [{ statusCode: 200, contentType: 'application/json', body: '{}' }] },
    ]);
    assert.equal(config.resources.length, 1);
    assert.equal(config.resources[0].response.file, 'responses/getX-200.json');
    assert.equal(files.length, 1);
  });
});
