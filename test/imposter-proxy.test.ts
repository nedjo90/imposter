import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { proxyToImposter } from '../srv/lib/imposter-proxy.js';

// A fake "Imposter" upstream that echoes the method, the (un-stripped) URL and
// the request body, and tags responses so we can prove the hop happened.
let upstream: http.Server;
let proxy: http.Server;
let upstreamUrl: string;
let proxyBase: string;

before(async () => {
  upstream = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      res.writeHead(req.method === 'POST' ? 201 : 200, {
        'content-type': 'application/json',
        'x-upstream': 'imposter',
      });
      res.end(
        JSON.stringify({
          method: req.method,
          url: req.url,
          body,
          apiKey: req.headers['x-api-key'] ?? null,
        }),
      );
    });
  });
  await new Promise<void>((r) => upstream.listen(0, () => r()));
  upstreamUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;

  proxy = http.createServer((req, res) => proxyToImposter(req, res, upstreamUrl));
  await new Promise<void>((r) => proxy.listen(0, () => r()));
  proxyBase = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((r) => upstream.close(() => r()));
  await new Promise<void>((r) => proxy.close(() => r()));
});

test('forwards a GET with the full path and relays status + upstream headers', async () => {
  const res = await fetch(`${proxyBase}/m/petstore/pets`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-upstream'), 'imposter');
  const json = (await res.json()) as { method: string; url: string };
  assert.equal(json.method, 'GET');
  assert.equal(json.url, '/m/petstore/pets');
});

test('forwards a POST body intact (so REST + SOAP POST work) and relays 201', async () => {
  const payload = '<getPetRequest xmlns="urn:petsoap"><id>3</id></getPetRequest>';
  const res = await fetch(`${proxyBase}/m/petsoap`, {
    method: 'POST',
    headers: { 'content-type': 'text/xml' },
    body: payload,
  });
  assert.equal(res.status, 201);
  const json = (await res.json()) as { method: string; body: string };
  assert.equal(json.method, 'POST');
  assert.equal(json.body, payload);
});

test('injects the X-Api-Key header when an apiKey is configured', async () => {
  const keyed = http.createServer((req, res) =>
    proxyToImposter(req, res, upstreamUrl, { apiKey: 's3cr3t-key' }),
  );
  await new Promise<void>((r) => keyed.listen(0, () => r()));
  const base = `http://127.0.0.1:${(keyed.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${base}/m/petstore/pets`);
    const json = (await res.json()) as { apiKey: string | null };
    assert.equal(json.apiKey, 's3cr3t-key');
  } finally {
    await new Promise<void>((r) => keyed.close(() => r()));
  }
});

test('does not set X-Api-Key when no apiKey is configured', async () => {
  const res = await fetch(`${proxyBase}/m/petstore/pets`);
  const json = (await res.json()) as { apiKey: string | null };
  assert.equal(json.apiKey, null);
});

test('returns 502 when the data-plane is unreachable', async () => {
  // Port 1 is privileged/unused → connection refused.
  const broken = http.createServer((req, res) =>
    proxyToImposter(req, res, 'http://127.0.0.1:1'),
  );
  await new Promise<void>((r) => broken.listen(0, () => r()));
  const base = `http://127.0.0.1:${(broken.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${base}/m/petstore/pets`);
    assert.equal(res.status, 502);
    const json = (await res.json()) as { error: string };
    assert.equal(json.error, 'bad_gateway');
  } finally {
    await new Promise<void>((r) => broken.close(() => r()));
  }
});
