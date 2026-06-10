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
import { spawn as nodeSpawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

/** Injectable spawn (defaults to node:child_process.spawn) so the supervision
 * logic can be unit-tested without spawning a real JVM. */
export type Spawner = (command: string, args: string[], options: object) => ChildProcess;

/** Supervision tuning. Ported from the (now-deleted) ImposterSupervisor, with an
 * exponential back-off + crash-loop breaker. */
export interface SupervisionOptions {
  /** Injectable spawn (defaults to node:child_process.spawn). Tests pass a fake. */
  spawnImpl?: Spawner;
  /** Auto-restart the child on an unexpected (non-intentional) exit. Default true. */
  superviseRestart?: boolean;
  /** Max consecutive rapid restarts before giving up (crash-loop breaker). Default 5. */
  maxRestarts?: number;
  /** Base back-off; the nth consecutive restart waits `backoffBaseMs * 2^(n-1)`. Default 500. */
  backoffBaseMs?: number;
  /** Cap on the back-off delay. Default 30000. */
  backoffMaxMs?: number;
  /** A child that stays up at least this long is considered "healthy" and resets
   * the consecutive-restart counter (so a much-later crash isn't treated as part
   * of the same loop). Default 60000. */
  healthyMs?: number;
}

/** Engine lifecycle state surfaced for diagnostics. `fatal` = crash-loop breaker
 * tripped (gave up restarting); the data-plane is down until a manual reload. */
export type EngineState = 'stopped' | 'starting' | 'running' | 'restarting' | 'fatal';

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

  // ── supervision state ──────────────────────────────────────────────────────
  private readonly spawnFn: Spawner;
  private readonly superviseRestart: boolean;
  private readonly maxRestarts: number;
  private readonly backoffBaseMs: number;
  private readonly backoffMaxMs: number;
  private readonly healthyMs: number;

  /** Set while an intentional stop()/reload() is in flight so the resulting child
   * exit is NOT mistaken for a crash and does not trigger a restart. */
  private stopping = false;
  /** Consecutive rapid-restart counter (the crash-loop breaker). Reset after a
   * sustained healthy period or an explicit start(). */
  private restartCount = 0;
  /** When the current child was spawned (to measure the healthy window). */
  private spawnedAt = 0;
  /** Pending back-off timer, so stop() can cancel a scheduled restart. */
  private restartTimer?: ReturnType<typeof setTimeout>;
  private currentState: EngineState = 'stopped';

  constructor(
    private readonly rt: EngineRuntime,
    private readonly configDir: string,
    private readonly port: number,
    supervision: SupervisionOptions = {},
  ) {
    this.jar = isolateJar(rt.jar);
    this.url = `http://127.0.0.1:${port}`;
    this.spawnFn = supervision.spawnImpl ?? nodeSpawn;
    this.superviseRestart = supervision.superviseRestart ?? true;
    this.maxRestarts = supervision.maxRestarts ?? 5;
    this.backoffBaseMs = supervision.backoffBaseMs ?? 500;
    this.backoffMaxMs = supervision.backoffMaxMs ?? 30000;
    this.healthyMs = supervision.healthyMs ?? 60000;
  }

  /** Current supervision state (diagnostics; `fatal` = crash-loop breaker tripped). */
  get state(): EngineState {
    return this.currentState;
  }

  /** Consecutive rapid restarts since the last healthy run / start(). */
  get restarts(): number {
    return this.restartCount;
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
    const child = this.spawnFn(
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
    this.child = child;
    this.spawnedAt = Date.now();
    this.currentState = 'running';
    // A failed spawn (EACCES/ENOMEM) emits 'error' with no listener → would crash
    // the whole control-plane. Treat it as an unexpected exit so the supervisor
    // can back off / give up cleanly.
    child.on('error', (err) => {
      cds.log('engine').error('Imposter child process error', err);
      this.handleUnexpectedExit(null, null);
    });
    // 'exit' fires when the process ends; restart unless we asked it to stop.
    child.on('exit', (code, signal) => this.handleUnexpectedExit(code, signal));
  }

  /**
   * Decide whether a child exit is a crash that warrants a restart, and if so
   * schedule one with exponential back-off — giving up (fatal) once the crash-loop
   * breaker (maxRestarts consecutive rapid restarts) trips. An intentional
   * stop()/reload() sets `this.stopping`, so those exits never restart.
   */
  private handleUnexpectedExit(code: number | null, signal: NodeJS.Signals | null): void {
    if (this.stopping || this.child === undefined) {
      // Either an intentional stop, or an exit from an already-replaced child.
      return;
    }
    this.child = undefined;

    // A child that stayed up for a sustained healthy window is not part of a
    // crash loop: reset the consecutive-restart counter so its back-off starts low.
    if (Date.now() - this.spawnedAt >= this.healthyMs) this.restartCount = 0;

    if (!this.superviseRestart) {
      this.currentState = 'stopped';
      return;
    }

    const how = signal ? `signal ${signal}` : `code ${code}`;
    if (this.restartCount >= this.maxRestarts) {
      cds.log('engine').error(
        `Imposter crashed (${how}); crash-loop breaker tripped after ${this.restartCount} restarts — giving up`,
      );
      this.currentState = 'fatal';
      return;
    }

    this.restartCount += 1;
    const delay = Math.min(this.backoffBaseMs * 2 ** (this.restartCount - 1), this.backoffMaxMs);
    cds.log('engine').warn(
      `Imposter crashed (${how}); restart attempt ${this.restartCount}/${this.maxRestarts} in ${delay}ms`,
    );
    this.currentState = 'restarting';
    this.restartTimer = setTimeout(() => {
      this.restartTimer = undefined;
      if (this.stopping) return;
      this.spawnChild();
      void this.waitReady();
    }, delay);
  }

  /** Boot the engine and point IMPOSTER_URL at it (so the /m proxy + verify hit it). */
  async start(): Promise<boolean> {
    this.stopping = false;
    this.restartCount = 0;
    this.currentState = 'starting';
    this.spawnChild();
    process.env.IMPOSTER_URL = this.url;
    return this.waitReady();
  }

  stop(): void {
    // Mark the stop as intentional FIRST so the child's 'exit' is not treated as
    // a crash, and cancel any pending back-off restart.
    this.stopping = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = undefined;
    }
    this.child?.kill('SIGTERM');
    this.child = undefined;
    this.currentState = 'stopped';
  }

  /** Restart so a freshly-written config is picked up (Imposter has no hot-reload). */
  async reload(): Promise<boolean> {
    this.stop();
    await sleep(250);
    // A reload is an intentional restart: clear the stopping flag and re-arm
    // supervision for the fresh child.
    this.stopping = false;
    this.currentState = 'starting';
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
