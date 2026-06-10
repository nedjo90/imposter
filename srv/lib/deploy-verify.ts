/**
 * Honest deploy verification.
 *
 * Writing the config dir does NOT make a mock live — the separate Imposter
 * data-plane (at IMPOSTER_URL) must pick it up and actually serve it. The
 * control-plane proves this by probing the data-plane after writing; only a
 * reachable, responding engine flips the service to `live`. Otherwise the
 * service is honestly `error` (config written, but not serving).
 */

export interface VerifyResult {
  ok: boolean;
  reason?: string;
}

export interface VerifyOptions {
  /** Injectable fetch (tests). Defaults to global fetch. */
  fetchImpl?: typeof fetch;
  retries?: number;
  delayMs?: number;
  /** Per-attempt timeout. */
  timeoutMs?: number;
  /** HTTP method to probe with (the endpoint's own method, e.g. POST). */
  method?: string;
  /**
   * The endpoint's own modelled status code. A mock that deliberately serves a
   * 5xx (chaos / error mock) is still LIVE when it returns exactly this status —
   * so an expected 5xx is treated as "route loaded", not "engine error".
   */
  expectedStatus?: number;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Probe the data-plane for the just-deployed mock. Returns ok if the engine is
 * reachable AND the route is loaded — proven by ANY HTTP response other than 404
 * (404 = route not loaded → NOT live; 2xx/3xx/401/403/405/… = route exists, the
 * config was picked up → live). Probe with the endpoint's OWN method, so a POST-only
 * endpoint isn't falsely judged dead by a GET (405). Retries cover reload latency.
 */
export async function verifyDataPlane(
  baseUrl: string | undefined,
  probePath: string,
  opts: VerifyOptions = {},
): Promise<VerifyResult> {
  if (!baseUrl) {
    return { ok: false, reason: 'data-plane not configured (IMPOSTER_URL is unset)' };
  }
  const f = opts.fetchImpl ?? fetch;
  const retries = opts.retries ?? 3;
  const delayMs = opts.delayMs ?? 250;
  const timeoutMs = opts.timeoutMs ?? 2000;
  const method = opts.method ?? 'GET';
  const expectedStatus = opts.expectedStatus;
  const url = baseUrl.replace(/\/+$/, '') + (probePath.startsWith('/') ? probePath : `/${probePath}`);

  let lastReason = `data-plane did not serve ${url}`;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await f(url, { method, signal: ctrl.signal });
      clearTimeout(t);
      // Route loaded ⇒ any non-5xx, non-404 response (2xx/3xx/401/403/405/…).
      // 404 = route not loaded; 5xx = engine erroring → not live — UNLESS the
      // mock deliberately models that exact status (a chaos / error mock that
      // returns e.g. 500 on purpose is genuinely live when it serves that 500).
      if (res.status === expectedStatus) return { ok: true };
      if (res.status < 500 && res.status !== 404) return { ok: true };
      lastReason = `data-plane returned ${res.status} for ${method} ${url} (route not loaded / engine error)`;
    } catch (err) {
      clearTimeout(t);
      lastReason = `data-plane unreachable at ${url}: ${(err as Error).message}`;
    }
    if (attempt < retries - 1) await sleep(delayMs);
  }
  return { ok: false, reason: lastReason };
}
