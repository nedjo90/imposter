/**
 * Tiny stub of the Imposter data-plane for tests. Deploy now flips a service to
 * `live` ONLY if a data-plane at IMPOSTER_URL actually responds — so tests that
 * exercise the live path point IMPOSTER_URL at this stub. NOT a test file.
 */
import http from 'node:http';

export interface StubHandle {
  url: string;
  stop: () => void;
}

/** Start a stub data-plane that answers every request with `status`. */
export function startStub(status = 200): Promise<StubHandle> {
  const server = http.createServer((_req, res) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end('{"stub":true}');
  });
  server.unref();
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ url: `http://127.0.0.1:${port}`, stop: () => server.close() });
    });
  });
}

let singleton: string | undefined;
/**
 * Idempotently start a 200-OK stub data-plane for this process and point
 * IMPOSTER_URL at it, so `deploy` can legitimately reach `live`. Call before
 * `cds.test(...)`.
 */
export async function ensureStubDataPlane(): Promise<string> {
  if (singleton) {
    process.env.IMPOSTER_URL = singleton;
    return singleton;
  }
  const { url } = await startStub(200);
  singleton = url;
  process.env.IMPOSTER_URL = url;
  return url;
}
