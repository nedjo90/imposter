/**
 * MONKEY (front) — 40 seeded fuzz cases against the OData surface the Fiori UI
 * actually drives: random $select/$filter/$orderby/$expand/$count queries, CRUD,
 * bound actions, and garbage fed to the import pipeline.
 *
 * CORE INVARIANT: the front must NEVER be able to crash the server (5xx) with an
 * input it can construct. A 2xx or a clean 4xx is fine; a 5xx (or no HTTP
 * response at all) is a bug. Seeds are printed for reproduction.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Route generated config writes to a throwaway dir so deploy() doesn't touch the repo.
process.env.IMPOSTER_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'monkey-cfg-'));

import cds from '@sap/cds';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rng, int, pick, chance, nastyString, randomContent, randomWsdl, randomEdmx, type Rng } from './monkey-lib.js';

const api = cds.test(__dirname + '/..');
const { GET, POST, DELETE } = api as unknown as {
  GET: (u: string) => Promise<{ data: unknown; status: number }>;
  POST: (u: string, b?: unknown) => Promise<{ data: unknown; status: number }>;
  DELETE: (u: string) => Promise<{ data: unknown; status: number }>;
};
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

/** HTTP status of a call: a real response (any code) → its status; a thrown
 * error with no `.response` means the server crashed/aborted → 0. */
async function statusOf(fn: () => Promise<{ status: number }>): Promise<number> {
  try {
    const r = await fn();
    return r.status ?? 200;
  } catch (e) {
    const s = (e as { response?: { status?: number } })?.response?.status;
    return typeof s === 'number' ? s : 0;
  }
}
const noServerError = (c: number, where: string): void =>
  assert.ok(c >= 200 && c < 500, `${where} → expected 2xx/4xx, got ${c === 0 ? 'NO RESPONSE (crash)' : c}`);

// Persisted, query-safe scalar fields per entity (what the FilterBar/p13n drive).
const FIELDS: Record<string, string[]> = {
  Projects: ['slug', 'name', 'description', 'createdAt', 'modifiedAt'],
  Services: ['name', 'protocol', 'source', 'status', 'basePath', 'sourceUri', 'apiKey'],
  Endpoints: ['path', 'method', 'operationId', 'summary'],
  Responses: ['statusCode', 'contentType', 'isTemplate', 'delayMs', 'priority', 'fail'],
  ConfigVersions: ['revision', 'note', 'createdAt'],
};
const ENTITIES = Object.keys(FIELDS);
const EXPANDS: Record<string, string> = {
  Projects: 'services',
  Services: 'endpoints',
  Endpoints: 'responses',
  Responses: 'endpoint',
  ConfigVersions: 'service',
};

const ids: Record<string, string[]> = {};
async function someId(entity: string): Promise<string | undefined> {
  if (!ids[entity]) {
    try {
      const r = await GET(`/admin/${entity}?$select=ID&$top=50`);
      ids[entity] = ((r.data as { value: { ID: string }[] }).value ?? []).map((x) => x.ID);
    } catch {
      ids[entity] = [];
    }
  }
  return ids[entity].length ? pick(rng(ids[entity].length), ids[entity]) : undefined;
}

/** Build a syntactically-valid OData $filter with arbitrary (escaped) content. */
function randomFilter(r: Rng, fields: string[]): string {
  const f = pick(r, fields);
  if (['statusCode', 'delayMs', 'priority', 'revision'].includes(f)) return `${f} ${pick(r, ['eq', 'gt', 'lt', 'ge'])} ${int(r, -10, 600)}`;
  if (f === 'isTemplate') return `${f} eq ${chance(r, 0.5)}`;
  const v = nastyString(r, 12).replace(/'/g, "''"); // OData escapes ' by doubling
  return `${f} ${pick(r, ['eq', 'ne'])} '${v}'`;
}

function randomQuery(r: Rng, entity: string): string {
  const fields = FIELDS[entity];
  const parts: string[] = [];
  if (chance(r, 0.7)) parts.push(`$top=${int(r, 0, 30)}`);
  if (chance(r, 0.4)) parts.push(`$skip=${int(r, 0, 5)}`);
  if (chance(r, 0.6)) {
    const sel = [...new Set(Array.from({ length: int(r, 1, 3) }, () => pick(r, fields)))];
    parts.push(`$select=${sel.join(',')}`);
  }
  if (chance(r, 0.5)) parts.push(`$orderby=${pick(r, fields)} ${pick(r, ['asc', 'desc'])}`);
  if (chance(r, 0.5)) parts.push(`$filter=${randomFilter(r, fields)}`);
  if (chance(r, 0.3)) parts.push('$count=true');
  if (chance(r, 0.3)) parts.push(`$expand=${EXPANDS[entity]}`);
  return parts.join('&');
}

async function runFront(seed: number, r: Rng): Promise<void> {
  const w = (m: string): string => `[seed ${seed}] ${m}`;
  const kind = pick(r, ['query', 'query', 'query', 'byKey', 'expand', 'create', 'svcAction', 'respAction', 'import', 'import']);

  switch (kind) {
    case 'query': {
      const e = pick(r, ENTITIES);
      const q = randomQuery(r, e);
      const c = await statusOf(() => GET(`/admin/${e}?${q}`));
      noServerError(c, w(`GET ${e}?${q}`));
      break;
    }
    case 'byKey': {
      const e = pick(r, ENTITIES);
      const id = await someId(e);
      if (!id) return;
      const sel = chance(r, 0.5) ? `?$select=${pick(r, FIELDS[e])}` : '';
      const c = await statusOf(() => GET(`/admin/${e}(${id})${sel}`));
      noServerError(c, w(`GET ${e}(${id})`));
      break;
    }
    case 'expand': {
      // valid nested $expand chains the Fiori object pages issue
      const chain = pick(r, [
        'services',
        'services($expand=endpoints)',
        'services($expand=endpoints($expand=responses))',
        'services($top=2;$select=name,status)',
      ]);
      const c = await statusOf(() => GET(`/admin/Projects?$expand=${chain}&$top=5`));
      noServerError(c, w(`GET Projects $expand=${chain}`));
      break;
    }
    case 'create': {
      const name = `M${seed}-${nastyString(r, 16)}`.slice(0, 110);
      let createdId: string | undefined;
      const c = await statusOf(async () => {
        const res = await POST('/admin/Projects', { name, description: nastyString(r, 40) });
        const row = res.data as { ID: string; slug: string };
        createdId = row.ID;
        // pertinent invariant: derived slug is filesystem/URL-safe
        assert.match(row.slug ?? '', /^[a-z0-9-]*$/, w(`unsafe slug "${row.slug}" from name "${name}"`));
        return res;
      });
      noServerError(c, w('POST Projects'));
      if (createdId) noServerError(await statusOf(() => DELETE(`/admin/Projects(${createdId})`)), w('DELETE Projects'));
      break;
    }
    case 'svcAction': {
      const id = await someId('Services');
      if (!id) return;
      const act = pick(r, ['generateConfig', 'deploy', 'applySpec', 'applyWsdl']);
      const body = act === 'applySpec' ? { spec: randomContent(r) } : act === 'applyWsdl' ? { wsdl: randomWsdl(r) } : {};
      const c = await statusOf(() => POST(`/admin/Services(${id})/AdminService.${act}`, body));
      noServerError(c, w(`Services.${act}`));
      break;
    }
    case 'respAction': {
      const id = await someId('Responses');
      if (!id) return;
      const act = pick(r, ['duplicate', 'toggleTemplate', 'moveUp', 'moveDown', 'addErrorVariant']);
      const body = act === 'addErrorVariant' ? { statusCode: pick(r, [400, 404, 409, 422, 500, 503, 200, 999]) } : {};
      const c = await statusOf(() => POST(`/admin/Responses(${id})/AdminService.${act}`, body));
      noServerError(c, w(`Responses.${act}`));
      break;
    }
    case 'import': {
      const act = pick(r, ['importSpec', 'importOpenApi', 'importWsdl', 'importEdmx', 'convertWsdlToOpenApi']);
      const content = pick(r, [randomContent(r), randomWsdl(r), randomEdmx(r), nastyString(r, 80), '']);
      const body =
        act === 'convertWsdlToOpenApi'
          ? { wsdl: content }
          : act === 'importWsdl'
            ? { name: `M${seed}`, wsdl: content }
            : act === 'importEdmx'
              ? { name: `M${seed}`, edmx: content }
              : act === 'importOpenApi'
                ? { name: `M${seed}`, spec: content }
                : { name: `M${seed}`, content };
      const c = await statusOf(() => POST(`/admin/${act}`, body));
      noServerError(c, w(`${act} (garbage)`));
      break;
    }
  }
}

describe('MONKEY (front) — OData surface fuzz, invariant: never 5xx', () => {
  for (let i = 0; i < 40; i += 1) {
    it(`monkey-front #${i}`, async () => {
      await runFront(i, rng(i * 40503 + 7));
    });
  }
});
