/**
 * Generic OData provider (the design's pivotal R1 capability): take a CSN derived
 * from an uploaded EDMX, deploy it into a transient in-memory store seeded with
 * synthetic data, and let CAP's query engine serve $filter/$top/$skip/$orderby/
 * key/navigation *for real* — no hand-written query interpreter.
 */

import cds from '@sap/cds';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { entitiesOf, type CsnElement, type CsnLike } from './edmx.js';

const { INSERT } = cds.ql;

// `cds.deploy` lives in the runtime but is not in the published cds types.
const deploy = (cds as unknown as {
  deploy: (model: unknown) => { to: (db: cds.Service) => Promise<unknown> };
}).deploy;

let storeSeq = 0;

export interface MockStore {
  db: cds.Service;
  entities: string[];
}

const INT_TYPES = new Set([
  'cds.Integer',
  'cds.Integer64',
  'cds.Int16',
  'cds.Int32',
  'cds.Int64',
  'cds.UInt8',
]);

/** Deterministic synthetic value for one element of a given index. */
function synthValue(name: string, el: CsnElement, i: number): unknown {
  if (el.key) return INT_TYPES.has(el.type ?? '') ? i + 1 : `${name}-${i + 1}`;
  switch (el.type) {
    case 'cds.Integer':
    case 'cds.Integer64':
    case 'cds.Int16':
    case 'cds.Int32':
    case 'cds.Int64':
    case 'cds.UInt8':
    case 'cds.Decimal':
    case 'cds.Double':
      return (i + 1) * 10;
    case 'cds.Boolean':
      return i % 2 === 0;
    case 'cds.Date':
      return '2024-01-01';
    case 'cds.DateTime':
    case 'cds.Timestamp':
      return '2024-01-01T00:00:00Z';
    case 'cds.String':
    case 'cds.LargeString':
      return `${name}-${i + 1}`;
    default:
      return null;
  }
}

/** Generate `count` deterministic synthetic rows for an entity's elements. */
export function synthesizeRows(
  elements: Record<string, CsnElement>,
  count: number,
): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i += 1) {
    const row: Record<string, unknown> = {};
    for (const [name, el] of Object.entries(elements)) {
      row[name] = synthValue(name, el, i);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Deploy a CSN into a fresh in-memory SQLite store, seeded with synthetic data.
 * The returned `db` honours OData query options via CAP's query engine.
 */
export async function createMockStore(csn: CsnLike, rowsPerEntity = 20): Promise<MockStore> {
  const dir = await mkdtemp(join(tmpdir(), 'mockcsn-'));
  const file = join(dir, 'model.csn.json');
  await writeFile(file, JSON.stringify(csn), 'utf8');
  const model = await cds.load(file);

  storeSeq += 1;
  const db = (await cds.connect.to(`mockstore-${storeSeq}`, {
    kind: 'sqlite',
    credentials: { url: ':memory:' },
  })) as cds.Service;
  await deploy(model).to(db);

  const entities = entitiesOf(csn);
  for (const entity of entities) {
    const elements = csn.definitions[entity].elements;
    if (!elements) continue;
    await db.run(INSERT.into(entity).entries(synthesizeRows(elements, rowsPerEntity)));
  }
  return { db, entities };
}
