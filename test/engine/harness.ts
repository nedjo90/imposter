/**
 * Live Imposter engine harness for the integration batteries.
 *
 * Boots the REAL Imposter jar (JVM) against a config directory and waits until
 * its HTTP server answers, so the tests assert genuine mock behaviour — not just
 * generated config. Auto-skips (findRuntime → null) when the jar/JRE aren't
 * present, so the hermetic `npm test` is unaffected; run with `npm run test:engine`.
 *
 *   IMPOSTER_JAVA  path to a Java 11-21 binary (default: bundled JRE 21 in /tmp)
 *   IMPOSTER_JAR   path to imposter-4.9.2.jar
 */
import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { existsSync, mkdirSync, copyFileSync } from 'node:fs';

export interface Runtime {
  java: string;
  jar: string;
}

export function findRuntime(): Runtime | null {
  const java = process.env.IMPOSTER_JAVA ?? '/tmp/jdk-21.0.11+10-jre/bin/java';
  const jar = process.env.IMPOSTER_JAR ?? '/tmp/imposter-4.9.2.jar';
  return existsSync(java) && existsSync(jar) ? { java, jar } : null;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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
 * files break bundled-plugin discovery. Keep the jar ALONE in an isolated dir.
 */
function isolatedJar(jar: string): string {
  const dir = path.join(os.tmpdir(), 'imposter-engine-jar');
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
  if (!rt) throw new Error('Imposter runtime not found (set IMPOSTER_JAVA / IMPOSTER_JAR)');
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
