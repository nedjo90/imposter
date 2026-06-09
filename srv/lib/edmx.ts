/**
 * EDMX → deployable CSN.
 *
 * `cds.import` (from `@sap/cds-dk`, an ingestion-time dependency — never on the
 * hot path) turns an OData EDMX document into CSN, but marks every entity
 * `@cds.external` + `@cds.persistence.skip` (it assumes you *consume* the
 * service). For the "generic provider" we want the opposite: persist the
 * entities into a transient store so CAP's query engine serves them. So we
 * strip those two annotations — the entity becomes a real table.
 */

import cds from '@sap/cds';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface CsnElement {
  key?: boolean;
  type?: string;
  notNull?: boolean;
}

export interface CsnDef {
  kind?: string;
  elements?: Record<string, CsnElement>;
  '@cds.external'?: boolean;
  '@cds.persistence.skip'?: boolean;
}

export interface CsnLike {
  definitions: Record<string, CsnDef>;
}

let dkLoaded = false;
async function ensureDk(): Promise<void> {
  if (!dkLoaded) {
    await import('@sap/cds-dk');
    dkLoaded = true;
  }
}

/**
 * Convert an EDMX document into a CSN whose entities are persistable.
 * @param namespace controls the generated entity namespace (`<namespace>.<Set>`).
 */
export async function importEdmx(edmx: string, namespace = 'mock'): Promise<CsnLike> {
  await ensureDk();
  // `cds.import` reads a file; the file's basename becomes the namespace.
  const dir = await mkdtemp(join(tmpdir(), 'edmx-'));
  const file = join(dir, `${namespace}.edmx`);
  await writeFile(file, edmx, 'utf8');

  const cdsImport = (cds as unknown as { import: (f: string) => Promise<CsnLike> }).import;
  const csn = await cdsImport(file);

  for (const def of Object.values(csn.definitions)) {
    delete def['@cds.external'];
    delete def['@cds.persistence.skip'];
  }
  return csn;
}

/** List the entity definitions (with elements) in a CSN. */
export function entitiesOf(csn: CsnLike): string[] {
  return Object.entries(csn.definitions)
    .filter(([, def]) => def.kind === 'entity' && def.elements)
    .map(([name]) => name);
}
