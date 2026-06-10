/**
 * Writes the canonical Imposter config-dir that the engine watches.
 *
 * Two invariants from the design (§3.3):
 *  - **Atomic writes** (temp file + rename) so the watcher never sees a
 *    half-written file and restarts on garbage.
 *  - **DB is the source of truth**; the config-dir is regenerated from it at
 *    (re)boot — the FS on CF is ephemeral.
 */

import { mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { join, dirname, resolve, sep } from 'node:path';
import { toImposterYaml } from './imposter-yaml.js';
import type { ImposterConfig, ResponseFile } from './types.js';
import type { SoapConfig } from './wsdl-to-imposter.js';

let tmpCounter = 0;

/** Reject any path that resolves outside `base` (defence-in-depth against a
 * traversal sequence in a slug or a generated file name reaching the FS sink). */
function resolveWithin(base: string, ...segments: string[]): string {
  const target = resolve(join(base, ...segments));
  const root = resolve(base);
  if (target !== root && !target.startsWith(root + sep)) {
    throw new Error(`refusing to write outside config dir: ${join(...segments)}`);
  }
  return target;
}

/** Write a file atomically: write to a sibling temp file, then rename. */
async function atomicWrite(filePath: string, content: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp-${process.pid}-${tmpCounter++}`;
  await writeFile(tmp, content, 'utf8');
  await rename(tmp, filePath);
}

export interface ServiceConfigInput {
  slug: string;
  config: ImposterConfig | SoapConfig;
  files: ResponseFile[];
}

/**
 * Write one service's config under `<rootDir>/<slug>/`:
 *  - `<slug>-config.yaml` (Imposter discovers `*-config.yaml`)
 *  - response files referenced by the resources
 */
export async function writeServiceConfig(
  rootDir: string,
  input: ServiceConfigInput,
): Promise<string> {
  const dir = resolveWithin(rootDir, input.slug);
  await mkdir(dir, { recursive: true });
  await atomicWrite(resolveWithin(dir, `${input.slug}-config.yaml`), toImposterYaml(input.config));
  for (const file of input.files) {
    await atomicWrite(resolveWithin(dir, file.path), file.content);
  }
  return dir;
}

/**
 * Restore path: write a service's config from a PRE-RENDERED YAML string (a
 * stored `ConfigVersions.configYaml` snapshot) rather than re-serialising a
 * config object. The accompanying `files` (response bodies referenced by the
 * snapshot's `file:` keys, regenerated from the current model) are written
 * alongside so the restored config has no dangling file references. Same
 * `<rootDir>/<slug>/<slug>-config.yaml` layout and atomic-write guarantees as
 * `writeServiceConfig`.
 */
export async function writeServiceConfigYaml(
  rootDir: string,
  slug: string,
  yaml: string,
  files: ResponseFile[] = [],
): Promise<string> {
  const dir = resolveWithin(rootDir, slug);
  await mkdir(dir, { recursive: true });
  await atomicWrite(resolveWithin(dir, `${slug}-config.yaml`), yaml);
  for (const file of files) {
    await atomicWrite(resolveWithin(dir, file.path), file.content);
  }
  return dir;
}

/** Remove one service's config dir (e.g. on delete). */
export async function removeServiceConfig(rootDir: string, slug: string): Promise<void> {
  await rm(join(rootDir, slug), { recursive: true, force: true });
}

/**
 * Boot/regeneration contract: wipe the config-dir and re-write every active
 * service from the source of truth. A single bad service must not block the
 * others — it is collected and reported, not thrown.
 */
export async function regenerateConfigDir(
  rootDir: string,
  services: ServiceConfigInput[],
): Promise<{ written: string[]; failed: { slug: string; error: string }[] }> {
  await rm(rootDir, { recursive: true, force: true });
  await mkdir(rootDir, { recursive: true });

  const written: string[] = [];
  const failed: { slug: string; error: string }[] = [];
  for (const service of services) {
    try {
      await writeServiceConfig(rootDir, service);
      written.push(service.slug);
    } catch (err) {
      failed.push({ slug: service.slug, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return { written, failed };
}

/**
 * Collapse a burst of rapid saves into a single trailing call — the design's
 * ~300-500ms debounce that turns a multi-file save into one engine restart.
 */
export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  ms: number,
): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
