/**
 * Shared boot helper for the backend `cds.test` suites.
 *
 * Every test file that boots the AdminService (`cds.test(...)`) needs the
 * generated Imposter config-dir routed to a throwaway location. When
 * `IMPOSTER_CONFIG_DIR` is unset, `srv/server.ts` / `srv/admin-service.ts`
 * default it to `<repo>/.imposter-config` — so a `deploy`, `generateConfig`,
 * `applySpec` or `regenerateAllConfigs` during a test would write generated
 * YAML into the repo working tree (gitignored, but still pollution).
 *
 * `bootConfigDir()` creates a unique temp dir via `fs.mkdtemp`, points
 * `IMPOSTER_CONFIG_DIR` at it, and registers a best-effort cleanup on process
 * exit. Call it ONCE, at module scope, BEFORE `cds.test(...)` so the service
 * reads the env var at boot. It returns the dir path for files that inspect the
 * written config on disk.
 *
 * Usage:
 *   import { bootConfigDir } from './helpers/cds-boot.js';
 *   const CONFIG_DIR = bootConfigDir();        // sets IMPOSTER_CONFIG_DIR
 *   const api = cds.test(__dirname + '/..');   // boots with the temp dir
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Create a fresh temp config-dir, set `process.env.IMPOSTER_CONFIG_DIR` to it,
 * and schedule its removal on process exit.
 *
 * @param prefix optional mkdtemp prefix (purely cosmetic — for `os.tmpdir()`
 *               readability when debugging a specific suite).
 * @returns the absolute path of the temp config-dir.
 */
export function bootConfigDir(prefix = 'imposter-cfg-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  process.env.IMPOSTER_CONFIG_DIR = dir;
  // Best-effort cleanup: keep the temp dir out of /tmp once the run ends.
  // `process.on('exit')` is the only hook guaranteed to fire for every test
  // file regardless of how its `cds.test` instance tears down.
  process.on('exit', () => {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore — process is exiting anyway */
    }
  });
  return dir;
}
