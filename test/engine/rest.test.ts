import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { findRuntime, startImposter, type ImposterHandle } from './harness.js';

// Tests run from the project root (npm scripts), so resolve fixtures from cwd.
const CONFIG = path.join(process.cwd(), 'test', 'engine', 'fixtures', 'mocks');
const runtime = findRuntime();

if (!runtime) {
  test('REST engine battery (skipped: set IMPOSTER_JAVA / IMPOSTER_JAR)', { skip: true }, () => {});
} else {
  let mock: ImposterHandle;
  let base: string;

  before(async () => {
    mock = await startImposter(CONFIG, { readyPath: '/api/orders' });
    base = mock.baseUrl;
  });
  after(() => mock?.stop());

  test('GET /api/orders returns the full array', async () => {
    const res = await fetch(`${base}/api/orders`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as unknown[];
    assert.equal(body.length, 3);
  });

  test('GET /api/orders/{id} returns the single matching item (type:array)', async () => {
    const res = await fetch(`${base}/api/orders/2`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { id: number; customer: string };
    assert.equal(body.id, 2);
    assert.equal(body.customer, 'Bob');
  });

  test('POST /api/orders returns 201 + Location and honours the 300ms chaos delay', async () => {
    const t0 = Date.now();
    const res = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ customer: 'Carol', total: 88 }),
    });
    const elapsed = Date.now() - t0;
    assert.equal(res.status, 201);
    assert.equal(res.headers.get('location'), '/api/orders/3');
    assert.ok(elapsed >= 250, `expected >=250ms delay, got ${elapsed}ms`);
    const body = (await res.json()) as { status: string };
    assert.equal(body.status, 'created');
  });

  test('PUT /api/orders/{id} → 200, DELETE → 204 (no body)', async () => {
    const put = await fetch(`${base}/api/orders/9`, { method: 'PUT' });
    assert.equal(put.status, 200);
    const del = await fetch(`${base}/api/orders/9`, { method: 'DELETE' });
    assert.equal(del.status, 204);
    assert.equal((await del.text()).length, 0);
  });

  // Imposter serves the matched resource's file; when a resource's condition is
  // NOT met it returns an empty body — that empty-vs-content difference is how we
  // prove the condition actually discriminates.
  test('query-param matching: ?status=shipped returns content, mismatch returns empty', async () => {
    const ok = await fetch(`${base}/api/orders-by-status?status=shipped`);
    assert.equal(ok.status, 200);
    const arr = (await ok.json()) as unknown[];
    assert.equal(arr.length, 1);
    const miss = await fetch(`${base}/api/orders-by-status?status=open`);
    assert.equal((await miss.text()).length, 0);
    const none = await fetch(`${base}/api/orders-by-status`);
    assert.equal((await none.text()).length, 0);
  });

  test('header matching: X-Tenant: acme returns content, otherwise empty', async () => {
    const ok = await fetch(`${base}/api/tenant`, { headers: { 'X-Tenant': 'acme' } });
    assert.equal(ok.status, 200);
    const body = (await ok.json()) as { tenant: string };
    assert.equal(body.tenant, 'acme');
    const miss = await fetch(`${base}/api/tenant`, { headers: { 'X-Tenant': 'other' } });
    assert.equal((await miss.text()).length, 0);
  });

  test('JSON body matching: JsonPath $.action == cancel → 202 content, else empty', async () => {
    const ok = await fetch(`${base}/api/commands`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'cancel' }),
    });
    assert.equal(ok.status, 202);
    const body = (await ok.json()) as { accepted: boolean };
    assert.equal(body.accepted, true);
    const miss = await fetch(`${base}/api/commands`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'ship' }),
    });
    assert.equal((await miss.text()).length, 0);
  });

  test('failure injection: GET /api/flaky yields no usable response', async () => {
    let failed = false;
    try {
      const res = await fetch(`${base}/api/flaky`);
      const text = await res.text();
      if (text.length === 0) failed = true; // empty response
    } catch {
      failed = true; // connection closed / reset
    }
    assert.ok(failed, 'EmptyResponse failure should yield an empty/broken response');
  });

  // ---- SOAP / WSDL (two different WSDLs in the same data-plane) ----
  const soap = (bodyInner: string): string =>
    `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
  <soapenv:Header/><soapenv:Body>${bodyInner}</soapenv:Body>
</soapenv:Envelope>`;
  const postSoap = (path: string, inner: string, soapAction?: string): Promise<Response> =>
    fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'text/xml',
        ...(soapAction ? { SOAPAction: soapAction } : {}),
      },
      body: soap(inner),
    });

  test('WSDL #1 (pet): getPet returns the canned SOAP envelope', async () => {
    const res = await postSoap('/soap/pet', '<getPetRequest xmlns="urn:petsvc"><id>7</id></getPetRequest>');
    assert.equal(res.status, 200);
    const xml = await res.text();
    assert.match(xml, /<name>Rex<\/name>/);
    assert.match(xml, /getPetResponse/);
  });

  test('WSDL #2 (bank): getBalance returns balance (operation matching)', async () => {
    const res = await postSoap('/soap/bank', '<getBalanceRequest xmlns="urn:bank"><account>ACC-100</account></getBalanceRequest>');
    assert.equal(res.status, 200);
    const xml = await res.text();
    assert.match(xml, /<balance>1337.42<\/balance>/);
  });

  test('WSDL #2 (bank): transfer returns a SOAP fault (status 500)', async () => {
    const res = await postSoap(
      '/soap/bank',
      '<transferRequest xmlns="urn:bank"><from>A</from><to>B</to><amount>5</amount></transferRequest>',
    );
    assert.equal(res.status, 500);
    const xml = await res.text();
    // Imposter generates the fault body from the WSDL fault element type.
    assert.match(xml, /insufficientFunds/);
  });

  test('SOAP operations are isolated per WSDL/namespace', async () => {
    // a bank request to the pet endpoint must NOT yield a pet response
    const res = await postSoap('/soap/pet', '<getBalanceRequest xmlns="urn:bank"><account>X</account></getBalanceRequest>');
    const xml = await res.text();
    assert.doesNotMatch(xml, /<name>Rex<\/name>/);
  });

  // ---- OpenAPI plugin (responses generated from the schema) ----
  test('OpenAPI plugin: GET /catalog/items is generated from the schema', async () => {
    const res = await fetch(`${base}/catalog/items`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Array<{ sku: string }>;
    assert.ok(Array.isArray(body));
    assert.equal(body[0]?.sku, 'SKU-001');
  });

  test('OpenAPI plugin: GET /catalog/items/{id} returns a single generated object', async () => {
    const res = await fetch(`${base}/catalog/items/SKU-001`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { sku: string; price: number };
    assert.equal(body.sku, 'SKU-001');
    assert.equal(typeof body.price, 'number');
  });
}
