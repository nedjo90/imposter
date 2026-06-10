/**
 * Extra generators for the demoniac batteries — builds on monkey-lib primitives.
 * NOT a test file (runner glob ignores it).
 */
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { int, pick, chance, type Rng } from './monkey-lib.js';
import type { CsnElement, CsnLike } from '../srv/lib/edmx.js';

// ─── random CSN (for synthesizeRows / createMockStore) ───────────────────────
const CDS_TYPES = [
  'cds.String', 'cds.LargeString', 'cds.Integer', 'cds.Integer64', 'cds.Int32',
  'cds.Int16', 'cds.UInt8', 'cds.Decimal', 'cds.Double', 'cds.Boolean',
  'cds.Date', 'cds.DateTime', 'cds.Timestamp', 'cds.Bogus', 'cds.UUID',
];

export function randomElements(r: Rng): Record<string, CsnElement> {
  const els: Record<string, CsnElement> = {};
  // always at least one integer key so a store could be deployed
  els.ID = { key: true, type: pick(r, ['cds.Integer', 'cds.String', 'cds.UUID']) };
  const n = int(r, 0, 5);
  for (let i = 0; i < n; i += 1) {
    els[`f${i}`] = { type: pick(r, CDS_TYPES), ...(chance(r, 0.1) ? { key: true } : {}) };
  }
  return els;
}

/** A small, deploy-able CSN with one or two simple entities (Integer key). */
export function randomSimpleCsn(r: Rng, ns = 'mock'): CsnLike {
  const defs: Record<string, { kind: string; elements: Record<string, CsnElement> }> = {};
  const count = int(r, 1, 2);
  for (let e = 0; e < count; e += 1) {
    const els: Record<string, CsnElement> = { ID: { key: true, type: 'cds.Integer' } };
    const props = int(r, 0, 4);
    for (let p = 0; p < props; p += 1) {
      els[`p${p}`] = { type: pick(r, ['cds.String', 'cds.Integer', 'cds.Boolean', 'cds.Decimal']) };
    }
    defs[`${ns}.E${e}`] = { kind: 'entity', elements: els };
  }
  return { definitions: defs };
}

// ─── fake child process / spawner for the supervisor ─────────────────────────
export class FakeChild extends EventEmitter {
  killed = false;
  signal?: string;
  kill(sig?: string): boolean {
    this.killed = true;
    this.signal = sig;
    return true;
  }
}
export function fakeSpawner(): { spawn: (c: string, a: string[]) => ChildProcess; children: FakeChild[] } {
  const children: FakeChild[] = [];
  return {
    children,
    spawn: () => {
      const c = new FakeChild();
      children.push(c);
      return c as unknown as ChildProcess;
    },
  };
}
export const tick = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms));

// ─── recursively list every file under a dir (to assert containment) ─────────
export async function walkFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  async function rec(d: string): Promise<void> {
    let entries: string[];
    try {
      entries = await readdir(d);
    } catch {
      return;
    }
    for (const name of entries) {
      const p = join(d, name);
      const s = await stat(p);
      if (s.isDirectory()) await rec(p);
      else out.push(p);
    }
  }
  await rec(dir);
  return out;
}
export function isUnder(root: string, p: string): boolean {
  const r = resolve(root);
  const t = resolve(p);
  return t === r || t.startsWith(r + sep);
}

/** A YAML alias bomb ("billion laughs" for YAML anchors). */
export function yamlBomb(): string {
  return [
    'a: &a ["lol","lol","lol","lol","lol","lol","lol","lol","lol"]',
    'b: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a]',
    'c: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b]',
    'd: &d [*c,*c,*c,*c,*c,*c,*c,*c,*c]',
    'e: &e [*d,*d,*d,*d,*d,*d,*d,*d,*d]',
    'f: &f [*e,*e,*e,*e,*e,*e,*e,*e,*e]',
    'paths: *f',
  ].join('\n');
}
