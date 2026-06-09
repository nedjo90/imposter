/**
 * Supervises the Imposter engine as a child process (the co-container pattern,
 * §3.3): one entrypoint owns both CAP and `imposter up`, restarts the engine
 * with back-off on crash, and propagates termination.
 *
 * The spawner is injectable so the supervision logic can be tested without the
 * real native binary.
 */

import { spawn as nodeSpawn, type ChildProcess } from 'node:child_process';

export type Spawner = (command: string, args: string[]) => ChildProcess;

export type SupervisorState =
  | 'starting'
  | 'running'
  | 'restarting'
  | 'stopped'
  | 'failed';

export interface SupervisorOptions {
  command: string;
  args?: string[];
  /** Injectable spawn (defaults to node:child_process.spawn). */
  spawn?: Spawner;
  /** Max consecutive restarts before giving up. */
  maxRestarts?: number;
  /** Base back-off; the nth restart waits `backoffMs * n`. */
  backoffMs?: number;
  onState?: (state: SupervisorState) => void;
}

export class ImposterSupervisor {
  private readonly command: string;
  private readonly args: string[];
  private readonly spawnFn: Spawner;
  private readonly maxRestarts: number;
  private readonly backoffMs: number;
  private readonly onState?: (state: SupervisorState) => void;

  private child?: ChildProcess;
  private stopping = false;
  private restartCount = 0;
  private currentState: SupervisorState = 'stopped';

  constructor(opts: SupervisorOptions) {
    this.command = opts.command;
    this.args = opts.args ?? [];
    this.spawnFn = opts.spawn ?? nodeSpawn;
    this.maxRestarts = opts.maxRestarts ?? 5;
    this.backoffMs = opts.backoffMs ?? 500;
    this.onState = opts.onState;
  }

  get state(): SupervisorState {
    return this.currentState;
  }

  get restarts(): number {
    return this.restartCount;
  }

  start(): void {
    this.stopping = false;
    this.restartCount = 0;
    this.spawnChild('starting');
  }

  /** Send SIGTERM and stop supervising (no further restarts). */
  stop(): void {
    this.stopping = true;
    this.child?.kill('SIGTERM');
    this.setState('stopped');
  }

  private setState(state: SupervisorState): void {
    this.currentState = state;
    this.onState?.(state);
  }

  private spawnChild(initial: SupervisorState): void {
    this.setState(initial);
    const child = this.spawnFn(this.command, this.args);
    this.child = child;
    this.setState('running');
    child.on('exit', () => this.handleExit());
  }

  private handleExit(): void {
    if (this.stopping) {
      this.setState('stopped');
      return;
    }
    if (this.restartCount >= this.maxRestarts) {
      this.setState('failed');
      return;
    }
    this.restartCount += 1;
    this.setState('restarting');
    setTimeout(() => {
      if (!this.stopping) this.spawnChild('restarting');
    }, this.backoffMs * this.restartCount);
  }
}
