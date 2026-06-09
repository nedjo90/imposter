import http from 'node:http';
import https from 'node:https';
import { URL } from 'node:url';
import type { IncomingMessage, ServerResponse, OutgoingHttpHeaders } from 'node:http';

/**
 * A request that may carry Express's `originalUrl` (the full, un-stripped path).
 * When the handler is mounted under `app.use('/m', ...)`, Express rewrites
 * `req.url` to drop the mount prefix, but `originalUrl` keeps `/m/...` — which
 * is exactly what the Imposter data-plane expects.
 */
type ProxyableRequest = IncomingMessage & { originalUrl?: string };

export interface ProxyOptions {
  /**
   * When set, injected as the `X-Api-Key` request header. The data-plane gates
   * its REST mock behind this key (default-Deny), so only the control-plane —
   * which holds the key — can reach a publicly-routed Imposter.
   */
  apiKey?: string;
}

/**
 * Reverse-proxy a control-plane request to the Imposter data-plane.
 *
 * Streams the method, headers and body straight through (no buffering), so both
 * REST `POST` and SOAP `POST` bodies are forwarded intact. The control-plane
 * stays pure Node; the JVM mock engine lives in its own process/container.
 */
export function proxyToImposter(
  req: ProxyableRequest,
  res: ServerResponse,
  target: string,
  opts: ProxyOptions = {},
): void {
  const upstream = new URL(target);
  const client = upstream.protocol === 'https:' ? https : http;
  const path = req.originalUrl ?? req.url ?? '/';

  // Re-point Host at the upstream; forward every other header verbatim; inject
  // the data-plane API key when configured.
  const headers: OutgoingHttpHeaders = { ...req.headers, host: upstream.host };
  if (opts.apiKey) headers['x-api-key'] = opts.apiKey;

  const proxyReq = client.request(
    {
      protocol: upstream.protocol,
      hostname: upstream.hostname,
      port: upstream.port || (upstream.protocol === 'https:' ? 443 : 80),
      path,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', (err: Error) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'application/json' });
    }
    res.end(JSON.stringify({ error: 'bad_gateway', detail: err.message }));
  });

  req.pipe(proxyReq);
}
