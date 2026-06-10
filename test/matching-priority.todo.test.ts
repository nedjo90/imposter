/**
 * Matching / priority / template is DECORATIVE — documented as a TODO test.
 *
 * Review dossier piece 02 §3: the UI exposes response "matching priority / order"
 * actions on Responses (moveUp / moveDown / matchRule / priority / isTemplate),
 * but the Imposter config generation is a NO-OP for serving order. The generator
 * (`srv/lib/model-to-imposter.ts buildConfigFromModel`) only ever reads
 * `endpoint.responses?.[0]` and emits exactly ONE Imposter resource/response per
 * endpoint — it never emits multiple candidate responses, never emits matchers,
 * and never orders by `priority`. `readEndpoints` doesn't even `orderBy('priority')`.
 * So `moveUp` (which flips `priority`) can never change which response is served.
 *
 * This test ENCODES THE DESIRED behavior (multiple candidate responses +
 * moveUp changes which one is served first). Those assertions currently FAIL —
 * that is the point. They are marked node:test `todo`, so the suite stays green
 * in CI (a failing todo is reported under "todo", exit code stays 0) while still
 * recording the gap.
 *
 * Pending the Vague 2.1 product decision:
 *   - If 2.1 is IMPLEMENTED (multiple Imposter resources + matchers + orderBy on
 *     priority), remove the `todo` marker and this should pass.
 *   - If the feature is REMOVED, delete this file.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- test helpers access dynamic OData payloads */
import cds from '@sap/cds';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import YAML from 'yaml';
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
 * One REST service → one endpoint → 2 responses (a 200 and a 404), then
 * addErrorVariant(500) to create a third error candidate. This is exactly the
 * shape that SHOULD yield 2+ candidate Imposter responses for the endpoint.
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
  // An error candidate — the variant the UI lets you attach to an endpoint.
  // (Tolerated if the bound action isn't resolvable in this run context: the two
  //  plain responses above are already enough to demonstrate the no-op.)
  try {
    await post(`/admin/Responses(${primary.ID})/AdminService.addErrorVariant`, { statusCode: 500 });
  } catch {
    /* addErrorVariant is exercised elsewhere; the gap is the same with 2 responses */
  }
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

/** Candidate responses the generator emits for our /pets endpoint. */
function candidatesForPets(config: any): any[] {
  const resources: any[] = Array.isArray(config?.resources) ? config.resources : [];
  const forPets = resources.filter((r) => r.path === '/pets');
  // Today: exactly one resource, each with a single `response`. The DESIRED model
  // is either multiple resources for /pets, or one resource carrying multiple
  // candidate responses — accept either shape as "2+ candidates".
  if (forPets.length > 1) return forPets.map((r) => r.response ?? r);
  const single = forPets[0];
  if (!single) return [];
  const responses = single.responses ?? single.response;
  return Array.isArray(responses) ? responses : [responses];
}

/** The status code of the candidate that Imposter would serve first. */
function firstServedStatus(config: any): number | undefined {
  return candidatesForPets(config)[0]?.statusCode;
}

describe('matching / priority is decorative (piece 02 §3) — desired behavior', () => {
  test(
    'an endpoint with 2 responses + an error variant generates 2+ candidate responses',
    { todo: 'matching/priority is decorative — see Vague 2 decision 2.1' },
    async () => {
      const s = await seedScenario('Prio Candidates');
      const config = await regenAndReadConfig(s.service);
      const candidates = candidatesForPets(config);
      // DESIRED: the generator surfaces multiple candidates for the endpoint so a
      // matcher/priority can pick between them. TODAY it emits exactly one
      // (responses?.[0]), so this assertion fails → recorded as todo.
      assert.ok(
        candidates.length >= 2,
        `expected 2+ candidate responses for /pets, got ${candidates.length} ` +
          `(generator only emits responses[0] — matching/priority is a no-op)`,
      );
    },
  );

  test(
    'moveUp on the second response changes which response is served first',
    { todo: 'matching/priority is decorative — see Vague 2 decision 2.1' },
    async () => {
      const s = await seedScenario('Prio Order');

      const before = await regenAndReadConfig(s.service);
      const servedBefore = firstServedStatus(before);
      assert.equal(servedBefore, 200, 'the 200 response is served first to begin with');

      // Promote the 404 (secondary) above the 200 — priority "lower = tried first".
      const moved = await post(`/admin/Responses(${s.secondary})/AdminService.moveUp`, {});
      assert.equal(moved.priority, -1, 'moveUp lowers priority so the response is tried first');

      const after = await regenAndReadConfig(s.service);
      const servedAfter = firstServedStatus(after);
      // DESIRED: reordering changes which candidate is served first. TODAY the
      // generated config is byte-identical (priority is ignored), so the served
      // status does not change → recorded as todo.
      assert.notEqual(
        servedAfter,
        servedBefore,
        'after moveUp the first-served response must change (currently it does not — no-op)',
      );
      assert.equal(servedAfter, 404, 'the promoted 404 response should now be served first');
    },
  );
});
