/**
 * Embedded Imposter data-plane (the co-container pattern, design §3.3).
 *
 * To get ONE topology everywhere — same locally and on CF — the CAP control-plane
 * owns the Imposter engine as a managed child process in the SAME container,
 * sharing the SAME config dir. `deploy` writes the config then asks the engine to
 * reload (Imposter has no hot-reload, so reload = restart the JVM child), after
 * which the mock is genuinely served. No more "two apps, separate filesystems".
 *
 * Enabled when a Java runtime + jar are present and no EXTERNAL IMPOSTER_URL is
 * configured (tests/prod-with-separate-dataplane keep using the external URL).
 */
import cds from '@sap/cds';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

/** Always-present minimal config so Imposter boots even with no deployed mocks
 * (an empty configDir makes it exit at startup) and so readiness has a stable
 * probe route. */
// Served under /m/ so it's reachable both directly (readiness probe) and through
// the control-plane's /m proxy (deploy smoke test).
const SYSTEM_HEALTH_PATH = '/m/__system/health';
const SYSTEM_CONFIG = [
  'plugin: rest',
  'basePath: /m/__system',
  'resources:',
  '  - method: GET',
  '    path: /health',
  '    response:',
  '      statusCode: 200',
  '',
].join('\n');

export interface EngineRuntime {
  java: string;
  jar: string;
}

/** Locate the Java binary + Imposter jar (env override, else the dev defaults). */
export function findEngineRuntime(): EngineRuntime | null {
  const java = process.env.IMPOSTER_JAVA ?? '/tmp/jdk-21.0.11+10-jre/bin/java';
  const jar = process.env.IMPOSTER_JAR ?? '/tmp/imposter-4.9.2.jar';
  return existsSync(java) && existsSync(jar) ? { java, jar } : null;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Imposter scans the directory containing its jar as the plugin path; sibling
 * files there break bundled-plugin discovery. Keep the jar ALONE in its own dir.
 */
function isolateJar(jar: string): string {
  const dir = join(os.tmpdir(), 'imposter-embedded-jar');
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, 'imposter.jar');
  if (!existsSync(dest)) copyFileSync(jar, dest);
  return dest;
}

export class EngineController {
  private child?: ChildProcess;
  private readonly jar: string;
  readonly url: string;

  constructor(
    private readonly rt: EngineRuntime,
    private readonly configDir: string,
    private readonly port: number,
  ) {
    this.jar = isolateJar(rt.jar);
    this.url = `http://127.0.0.1:${port}`;
  }

  private ensurePlaceholder(): void {
    const dir = join(this.configDir, '__system');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, '__system-config.yaml'), SYSTEM_CONFIG, 'utf8');
  }

  private spawnChild(): void {
    this.ensurePlaceholder();
    // Cap the JVM heap so the engine + the Node control-plane fit in one
    // container (the CF trial quota is tight). Override via IMPOSTER_JAVA_OPTS.
    const javaOpts = (process.env.IMPOSTER_JAVA_OPTS ?? '-Xmx512m').split(/\s+/).filter(Boolean);
    // Surface engine output for diagnosis: IMPOSTER_ENGINE_LOG=inherit pipes the
    // JVM's stdout/stderr to the control-plane's; default stays quiet ('ignore').
    // Log level is overridable too (default WARN) — set IMPOSTER_LOG_LEVEL=DEBUG
    // to see which config files Imposter actually discovers and loads.
    const stdio = process.env.IMPOSTER_ENGINE_LOG === 'inherit' ? 'inherit' : 'ignore';
    cds.log('engine').info(`spawning Imposter: configDir=${this.configDir} port=${this.port}`);
    this.child = spawn(
      this.rt.java,
      [...javaOpts, '-jar', this.jar, '--configDir', this.configDir, '--listenPort', String(this.port)],
      {
        env: {
          ...process.env,
          IMPOSTER_CONFIG_SCAN_RECURSIVE: 'true',
          IMPOSTER_LOG_LEVEL: process.env.IMPOSTER_LOG_LEVEL ?? 'WARN',
        },
        stdio,
      },
    );
  }

  /** Boot the engine and point IMPOSTER_URL at it (so the /m proxy + verify hit it). */
  async start(): Promise<boolean> {
    this.spawnChild();
    process.env.IMPOSTER_URL = this.url;
    return this.waitReady();
  }

  stop(): void {
    this.child?.kill('SIGTERM');
    this.child = undefined;
  }

  /** Restart so a freshly-written config is picked up (Imposter has no hot-reload). */
  async reload(): Promise<boolean> {
    this.stop();
    await sleep(250);
    this.spawnChild();
    return this.waitReady();
  }

  /**
   * Poll the always-present system route until it is actually SERVED (HTTP 200).
   *
   * The HTTP server starts listening *before* Imposter has loaded the config dir
   * and registered routes — during that window every path (including the system
   * health route) answers **404**. Treating any `< 500` as ready (the old check)
   * was a false positive: `waitReady()` returned while no service route existed
   * yet, so the deploy/boot verify probed into the gap and marked every service
   * `error`. Require **200** from the system route — Imposter registers all routes
   * in one batch after loading all configs, so once `__system` serves 200 the
   * service routes are live too.
   */
  async waitReady(timeoutMs = 30000): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${this.url}${SYSTEM_HEALTH_PATH}`, { signal: AbortSignal.timeout(1500) });
        if (res.status === 200) return true;
      } catch {
        /* not up yet */
      }
      await sleep(300);
    }
    return false;
  }
}

// ── Process-wide singleton (server.ts creates it; admin-service reloads it) ────
let engine: EngineController | undefined;
export function setEngine(e: EngineController | undefined): void {
  engine = e;
}
export function getEngine(): EngineController | undefined {
  return engine;
}
