/**
 * Live Imposter engine harness for the integration batteries.
 *
 * Boots the REAL Imposter jar (JVM) against a config directory and waits until
 * its HTTP server answers, so the tests assert genuine mock behaviour — not just
 * generated config.
 *
 * Runtime layout (matches `deploy/deploy.sh` → stage_embedded_runtime, and the
 * embedded EngineController in production):
 *
 *   .imposter-runtime/imposter.jar        the Imposter 4.9.2 jar (jar ALONE here)
 *   .imposter-runtime/jre/bin/java        a bundled JRE 21 (Imposter needs 11-21)
 *
 * Both are gitignored and provisioned by the deploy staging step. Unlike the old
 * harness, `findRuntime()` does NOT silently return null / auto-skip when they
 * are absent: it THROWS a clear, actionable error so a missing engine in CI is a
 * red signal (non-zero exit), never a false green. Run with `npm run test:engine`.
 *
 * Override the defaults with:
 *   IMPOSTER_JAVA  path to a Java 11-21 binary
 *   IMPOSTER_JAR   path to imposter-4.9.2.jar
 */
import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { existsSync, mkdirSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';

export interface Runtime {
  java: string;
  jar: string;
}

/** Repo-local runtime root (gitignored). Everything the engine tests write lives
 *  under here, never in /tmp, so it's isolated per-checkout and easy to clean. */
export const RUNTIME_ROOT = path.resolve(process.cwd(), '.imposter-runtime');

/** Default runtime artefact paths inside .imposter-runtime/ (env-overridable). */
const DEFAULT_JAVA = path.join(RUNTIME_ROOT, 'jre', 'bin', 'java');
const DEFAULT_JAR = path.join(RUNTIME_ROOT, 'imposter.jar');

/**
 * Locate the Java binary + Imposter jar, or FAIL LOUDLY.
 *
 * Returns the runtime when both are present; otherwise throws with the expected
 * paths and the exact command that provisions them. Because the engine test
 * files call this at module load, the throw aborts the run with a non-zero exit
 * — `npm run test:engine` can never go falsely green on a missing engine.
 */
export function findRuntime(): Runtime {
  const java = process.env.IMPOSTER_JAVA ?? DEFAULT_JAVA;
  const jar = process.env.IMPOSTER_JAR ?? DEFAULT_JAR;
  const missing: string[] = [];
  if (!existsSync(java)) missing.push(`  JRE  not found at: ${java}`);
  if (!existsSync(jar)) missing.push(`  jar  not found at: ${jar}`);
  if (missing.length) {
    throw new Error(
      [
        'Imposter engine runtime is missing — the live engine tests cannot run.',
        ...missing,
        '',
        'Provision the jar + bundled JRE 21 into .imposter-runtime/ via the deploy',
        "staging step (stage_embedded_runtime in deploy/deploy.sh, which downloads",
        '  imposter-4.9.2.jar  ->  .imposter-runtime/imposter.jar',
        '  Temurin JRE 21      ->  .imposter-runtime/jre/',
        'and runs as part of):',
        '',
        '    bash deploy/deploy.sh cap',
        '',
        'Or point IMPOSTER_JAVA / IMPOSTER_JAR at an existing Java 11-21 + jar.',
      ].join('\n'),
    );
  }
  return { java, jar };
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Per-run scratch root under .imposter-runtime/test/ (created lazily, cleaned on
 *  process exit) — keeps concurrent/repeat runs from colliding. */
let testRoot: string | undefined;
function ensureTestRoot(): string {
  if (!testRoot) {
    const base = path.join(RUNTIME_ROOT, 'test');
    mkdirSync(base, { recursive: true });
    testRoot = mkdtempSync(path.join(base, 'run-'));
    process.once('exit', () => {
      try {
        rmSync(testRoot!, { recursive: true, force: true });
      } catch {
        /* best-effort cleanup */
      }
    });
  }
  return testRoot;
}

/** A fresh, isolated scratch directory under the per-run test root. */
export function runtimeTmpDir(prefix: string): string {
  return mkdtempSync(path.join(ensureTestRoot(), `${prefix}-`));
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

/**
 * Imposter scans the directory containing its jar as the plugin path; sibling
 * files break bundled-plugin discovery. Keep the jar ALONE in an isolated dir
 * under the per-run test root.
 */
function isolatedJar(jar: string): string {
  const dir = path.join(ensureTestRoot(), 'jar');
  mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, 'imposter.jar');
  if (!existsSync(dest)) copyFileSync(jar, dest);
  return dest;
}

export interface ImposterHandle {
  baseUrl: string;
  stop: () => void;
}

export interface StartOptions {
  apiKey?: string;
  readyPath?: string; // a path that returns < 500 once routes are live
  env?: Record<string, string>; // extra env (e.g. IMPOSTER_CONFIG_SCAN_RECURSIVE)
}

export async function startImposter(
  configDir: string,
  opts: StartOptions = {},
): Promise<ImposterHandle> {
  const rt = findRuntime();
  const jar = isolatedJar(rt.jar);
  const port = await freePort();
  const env: NodeJS.ProcessEnv = { ...process.env, IMPOSTER_LOG_LEVEL: 'WARN', ...opts.env };
  if (opts.apiKey) env.IMPOSTER_API_KEY = opts.apiKey;

  const child: ChildProcess = spawn(
    rt.java,
    ['-jar', jar, '--configDir', configDir, '--listenPort', String(port)],
    { env, stdio: 'ignore' },
  );

  const baseUrl = `http://127.0.0.1:${port}`;
  let exited = false;
  child.on('exit', () => {
    exited = true;
  });

  // Poll until the HTTP server answers anything (connection accepted).
  const probe = `${baseUrl}${opts.readyPath ?? '/'}`;
  for (let i = 0; i < 120; i += 1) {
    if (exited) throw new Error('Imposter exited during startup');
    try {
      await fetch(probe, { method: 'GET' });
      return { baseUrl, stop: () => child.kill('SIGTERM') };
    } catch {
      await sleep(500);
    }
  }
  child.kill('SIGTERM');
  throw new Error('Imposter did not become ready in time');
}
