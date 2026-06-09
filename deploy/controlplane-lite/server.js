'use strict';
// Minimal control-plane (pure Node, zero deps) used to prove the CF topology:
// it fronts the Imposter data-plane, reachable only via the internal route.
//   - /health  -> JSON liveness
//   - /m/**    -> reverse-proxied (method + headers + body) to IMPOSTER_URL
//   - else     -> 404
// The full product control-plane is the CAP app (../.. , see deploy/README.md);
// this lite proxy carries the same /m/** logic for a fast, dependency-free proof.
const http = require('http');
const https = require('https');
const { URL } = require('url');

const PORT = Number(process.env.PORT) || 4000;
const IMPOSTER_URL = process.env.IMPOSTER_URL || 'http://localhost:8080';
const IMPOSTER_API_KEY = process.env.IMPOSTER_API_KEY;
const upstream = new URL(IMPOSTER_URL);
const client = upstream.protocol === 'https:' ? https : http;

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', upstream: IMPOSTER_URL }));
    return;
  }
  if (req.url === '/m' || req.url.startsWith('/m/')) {
    const headers = { ...req.headers, host: upstream.host };
    if (IMPOSTER_API_KEY) headers['x-api-key'] = IMPOSTER_API_KEY;
    const proxyReq = client.request(
      {
        hostname: upstream.hostname,
        port: upstream.port || (upstream.protocol === 'https:' ? 443 : 80),
        path: req.url,
        method: req.method,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
      }
    );
    proxyReq.on('error', (err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'bad_gateway', detail: err.message }));
    });
    req.pipe(proxyReq);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not_found', hint: 'mock endpoints live under /m/**' }));
});

server.listen(PORT, () => {
  console.log(`[controlplane-lite] on :${PORT} -> ${IMPOSTER_URL} (mock paths: /m/**)`);
});
