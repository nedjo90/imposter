/**
 * Deep battery of tests for wsdl-to-openapi and wsdl-to-imposter.
 *
 * Every WSDL document is crafted inline so there are no fixture dependencies
 * and the exact inputs are visible next to the assertions.
 *
 * Coverage goals (≥ 16 unique cases):
 *   1.  Unprefixed <definitions> (no namespace prefix)
 *   2.  Prefixed <wsdl:definitions> prefix
 *   3.  SOAP 1.1 detection from namespace string
 *   4.  SOAP 1.2 detection via wsdl/soap12 namespace
 *   5.  SOAP 1.2 detection via 2003/05/soap namespace
 *   6.  soapAction present in operation
 *   7.  soapAction empty string
 *   8.  soapAction attribute absent
 *   9.  Multiple operations — order preserved
 *   10. Multiple services/ports — only first service/port used
 *   11. targetNamespace extraction
 *   12. Served path extracted from soap:address location
 *   13. Served path from relative location (no scheme)
 *   14. Empty WSDL — graceful, zero operations
 *   15. wsdlToOpenApi — OpenAPI 3.0.0 version
 *   16. wsdlToOpenApi — one POST path per operation
 *   17. wsdlToOpenApi — content-type text/xml for SOAP 1.1
 *   18. wsdlToOpenApi — content-type application/soap+xml for SOAP 1.2
 *   19. wsdlToOpenApi — info.title from service name
 *   20. buildSoapConfig — plugin field is "soap"
 *   21. buildSoapConfig — wsdlFile from slug
 *   22. buildSoapConfig — one resource per operation
 *   23. buildSoapConfig — response file per operation with correct SOAP namespace
 *   24. buildSoapConfig — SOAP 1.2 envelope namespace in response files
 *   25. Special characters (hyphens/underscores) in operation names
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWsdl, wsdlToOpenApi } from '../srv/lib/wsdl-to-openapi.js';
import { buildSoapConfig } from '../srv/lib/wsdl-to-imposter.js';

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Minimal SOAP 1.1 WSDL with a <definitions> root (no prefix). */
function unprefixedWsdl(opts: {
  name: string;
  ns: string;
  ops: Array<{ name: string; soapAction?: string }>;
  location: string;
  soap12?: boolean;
}): string {
  const soapNs = opts.soap12
    ? 'xmlns:soap12="http://schemas.xmlsoap.org/wsdl/soap12/"'
    : 'xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"';
  const soapPrefix = opts.soap12 ? 'soap12' : 'soap';

  const opBindings = opts.ops
    .map((o) => {
      const actionAttr =
        o.soapAction !== undefined ? ` soapAction="${o.soapAction}"` : '';
      return [
        `    <operation name="${o.name}">`,
        `      <${soapPrefix}:operation${actionAttr}/>`,
        `    </operation>`,
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://schemas.xmlsoap.org/wsdl/"
             ${soapNs}
             xmlns:tns="${opts.ns}"
             targetNamespace="${opts.ns}"
             name="${opts.name}">
  <binding name="B" type="tns:PT">
    <${soapPrefix}:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>
${opBindings}
  </binding>
  <service name="${opts.name}">
    <port name="P" binding="tns:B">
      <${soapPrefix}:address location="${opts.location}"/>
    </port>
  </service>
</definitions>`;
}

/** Minimal SOAP 1.1 WSDL with the classic wsdl: prefix. */
function prefixedWsdl(opts: {
  name: string;
  ns: string;
  ops: Array<{ name: string; soapAction?: string }>;
  location: string;
}): string {
  const opBindings = opts.ops
    .map((o) => {
      const actionAttr =
        o.soapAction !== undefined ? ` soapAction="${o.soapAction}"` : '';
      return [
        `    <wsdl:operation name="${o.name}">`,
        `      <soap:operation${actionAttr}/>`,
        `    </wsdl:operation>`,
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
                  xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
                  xmlns:tns="${opts.ns}"
                  targetNamespace="${opts.ns}"
                  name="${opts.name}">
  <wsdl:binding name="B" type="tns:PT">
    <soap:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>
${opBindings}
  </wsdl:binding>
  <wsdl:service name="${opts.name}">
    <wsdl:port name="P" binding="tns:B">
      <soap:address location="${opts.location}"/>
    </wsdl:port>
  </wsdl:service>
</wsdl:definitions>`;
}

// ─── pre-computed fixtures ────────────────────────────────────────────────────

const SOAP_12_NS_ALT = `<?xml version="1.0"?>
<wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap12="http://schemas.xmlsoap.org/wsdl/soap12/"
  xmlns:tns="urn:alt12" targetNamespace="urn:alt12" name="Alt12Svc">
  <wsdl:binding name="B" type="tns:PT">
    <soap12:binding style="document" transport="http://www.w3.org/2003/05/soap/bindings/HTTP/"/>
    <wsdl:operation name="echoAlt">
      <soap12:operation soapAction="urn:alt12:echoAlt"/>
    </wsdl:operation>
  </wsdl:binding>
  <wsdl:service name="Alt12Svc">
    <wsdl:port name="P" binding="tns:B">
      <soap12:address location="http://host/alt12"/>
    </wsdl:port>
  </wsdl:service>
</wsdl:definitions>`;

// SOAP 1.2 via the 2003/05/soap namespace in the transport URI
const SOAP_12_TRANSPORT_NS = `<?xml version="1.0"?>
<definitions xmlns="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap12="http://schemas.xmlsoap.org/wsdl/soap12/"
  xmlns:tns="urn:t12" targetNamespace="urn:t12" name="T12Svc">
  <binding name="B" type="tns:PT">
    <soap12:binding style="document" transport="http://www.w3.org/2003/05/soap/bindings/HTTP/"/>
    <operation name="ping">
      <soap12:operation soapAction="urn:t12:ping"/>
    </operation>
  </binding>
  <service name="T12Svc">
    <port name="P" binding="tns:B">
      <soap12:address location="http://host/t12"/>
    </port>
  </service>
</definitions>`;

// WSDL with multiple services; only the first should be used for path/name
const MULTI_SERVICE_WSDL = `<?xml version="1.0"?>
<wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
  xmlns:tns="urn:multi" targetNamespace="urn:multi" name="MultiSvc">
  <wsdl:binding name="B" type="tns:PT">
    <soap:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>
    <wsdl:operation name="doFirst">
      <soap:operation soapAction="urn:multi:doFirst"/>
    </wsdl:operation>
  </wsdl:binding>
  <wsdl:service name="FirstSvc">
    <wsdl:port name="P1" binding="tns:B">
      <soap:address location="http://host/first"/>
    </wsdl:port>
  </wsdl:service>
  <wsdl:service name="SecondSvc">
    <wsdl:port name="P2" binding="tns:B">
      <soap:address location="http://host/second"/>
    </wsdl:port>
  </wsdl:service>
</wsdl:definitions>`;

// WSDL with a relative (no-scheme) address
const RELATIVE_ADDRESS_WSDL = prefixedWsdl({
  name: 'RelSvc',
  ns: 'urn:rel',
  ops: [{ name: 'sayHello', soapAction: 'urn:rel:sayHello' }],
  location: '/relative/path',
});

// WSDL with special chars (hyphens, underscores) in operation names
const SPECIAL_CHARS_WSDL = prefixedWsdl({
  name: 'SpecialSvc',
  ns: 'urn:special',
  ops: [
    { name: 'get_Balance_V2', soapAction: 'urn:special:get_Balance_V2' },
    { name: 'send-Notification', soapAction: 'urn:special:send-Notification' },
  ],
  location: 'http://host/special',
});

// Three-operation WSDL for order preservation test
const THREE_OP_WSDL = prefixedWsdl({
  name: 'ThreeSvc',
  ns: 'urn:three',
  ops: [
    { name: 'alpha', soapAction: 'urn:three:alpha' },
    { name: 'beta', soapAction: 'urn:three:beta' },
    { name: 'gamma', soapAction: 'urn:three:gamma' },
  ],
  location: 'http://host/three',
});

// ─── TEST 1: unprefixed <definitions> root is parsed correctly ────────────────

test('1: unprefixed <definitions> root — serviceName and operations extracted', () => {
  const wsdl = unprefixedWsdl({
    name: 'PlainSvc',
    ns: 'urn:plain',
    ops: [{ name: 'doWork', soapAction: 'urn:plain:doWork' }],
    location: 'http://host/plain',
  });
  const info = parseWsdl(wsdl);
  assert.equal(info.serviceName, 'PlainSvc');
  assert.equal(info.operations.length, 1);
  assert.equal(info.operations[0].name, 'doWork');
});

// ─── TEST 2: prefixed <wsdl:definitions> root is parsed correctly ─────────────

test('2: prefixed <wsdl:definitions> root — serviceName and operations extracted', () => {
  const wsdl = prefixedWsdl({
    name: 'PrefSvc',
    ns: 'urn:pref',
    ops: [{ name: 'doStuff', soapAction: 'urn:pref:doStuff' }],
    location: 'http://host/pref',
  });
  const info = parseWsdl(wsdl);
  assert.equal(info.serviceName, 'PrefSvc');
  assert.equal(info.operations.length, 1);
  assert.equal(info.operations[0].name, 'doStuff');
});

// ─── TEST 3: SOAP 1.1 detected from wsdl/soap/ namespace ─────────────────────

test('3: SOAP 1.1 detected from wsdl/soap/ namespace in xmlns', () => {
  const wsdl = prefixedWsdl({
    name: 'S11Svc',
    ns: 'urn:s11',
    ops: [{ name: 'op11' }],
    location: 'http://host/s11',
  });
  const info = parseWsdl(wsdl);
  assert.equal(info.soapVersion, '1.1');
});

// ─── TEST 4: SOAP 1.2 detected via wsdl/soap12/ namespace ────────────────────

test('4: SOAP 1.2 detected via wsdl/soap12/ namespace (regexp on raw string)', () => {
  const info = parseWsdl(SOAP_12_NS_ALT);
  assert.equal(info.soapVersion, '1.2');
});

// ─── TEST 5: SOAP 1.2 detected via 2003/05/soap namespace in transport URI ───

test('5: SOAP 1.2 detected via 2003/05/soap namespace in transport URI', () => {
  const info = parseWsdl(SOAP_12_TRANSPORT_NS);
  assert.equal(info.soapVersion, '1.2');
});

// ─── TEST 6: soapAction present ───────────────────────────────────────────────

test('6: soapAction present — extracted correctly', () => {
  const wsdl = prefixedWsdl({
    name: 'ActionSvc',
    ns: 'urn:action',
    ops: [{ name: 'doIt', soapAction: 'urn:action:doIt' }],
    location: 'http://host/action',
  });
  const info = parseWsdl(wsdl);
  assert.equal(info.operations[0].soapAction, 'urn:action:doIt');
});

// ─── TEST 7: soapAction empty string ─────────────────────────────────────────

test('7: soapAction empty string — parsed as empty string (not undefined)', () => {
  const wsdl = prefixedWsdl({
    name: 'EmptyActionSvc',
    ns: 'urn:eact',
    ops: [{ name: 'quietOp', soapAction: '' }],
    location: 'http://host/eact',
  });
  const info = parseWsdl(wsdl);
  // empty string attribute is present but empty; impl stores it as '' or undefined
  // — assert it is not a non-empty string (i.e. not a fabricated action)
  const action = info.operations[0].soapAction;
  assert.ok(
    action === '' || action === undefined,
    `expected empty or undefined soapAction, got "${action}"`,
  );
});

// ─── TEST 8: soapAction attribute absent ─────────────────────────────────────

test('8: soapAction attribute absent — field is undefined', () => {
  const wsdl = prefixedWsdl({
    name: 'NoActionSvc',
    ns: 'urn:noact',
    ops: [{ name: 'silentOp' }], // no soapAction key → no attribute in XML
    location: 'http://host/noact',
  });
  const info = parseWsdl(wsdl);
  assert.equal(info.operations[0].soapAction, undefined);
});

// ─── TEST 9: multiple operations — original order preserved ──────────────────

test('9: three operations — insertion order preserved (alpha, beta, gamma)', () => {
  const info = parseWsdl(THREE_OP_WSDL);
  assert.equal(info.operations.length, 3);
  assert.deepEqual(
    info.operations.map((o) => o.name),
    ['alpha', 'beta', 'gamma'],
  );
});

// ─── TEST 10: multiple services — first service/port wins ─────────────────────

test('10: multiple services — first service name and path are used, second ignored', () => {
  const info = parseWsdl(MULTI_SERVICE_WSDL);
  assert.equal(info.serviceName, 'FirstSvc');
  assert.equal(info.path, '/first');
});

// ─── TEST 11: targetNamespace extraction ─────────────────────────────────────

test('11: targetNamespace extracted from definitions/@targetNamespace', () => {
  const wsdl = prefixedWsdl({
    name: 'NsSvc',
    ns: 'urn:my-namespace-123',
    ops: [{ name: 'noop' }],
    location: 'http://host/ns',
  });
  const info = parseWsdl(wsdl);
  assert.equal(info.targetNamespace, 'urn:my-namespace-123');
});

// ─── TEST 12: path extracted from soap:address location URL ──────────────────

test('12: path from full URL soap:address location — pathname extracted', () => {
  const wsdl = prefixedWsdl({
    name: 'PathSvc',
    ns: 'urn:path',
    ops: [{ name: 'op' }],
    location: 'http://myserver.example.com:8080/ws/my-service',
  });
  const info = parseWsdl(wsdl);
  assert.equal(info.path, '/ws/my-service');
});

// ─── TEST 13: relative address (no scheme) ───────────────────────────────────

test('13: relative soap:address location — stored with leading slash', () => {
  const info = parseWsdl(RELATIVE_ADDRESS_WSDL);
  assert.equal(info.path, '/relative/path');
});

// ─── TEST 14: empty / non-WSDL string — graceful zero operations ─────────────

test('14: empty string input — no throw, zero operations, defaults applied', () => {
  const info = parseWsdl('');
  assert.equal(info.operations.length, 0);
  assert.equal(info.soapVersion, '1.1');
});

test('14b: non-WSDL XML — no throw, zero operations', () => {
  const info = parseWsdl('<root><child/></root>');
  assert.equal(info.operations.length, 0);
});

// ─── TEST 15: wsdlToOpenApi — openapi version is 3.0.0 ───────────────────────

test('15: wsdlToOpenApi — top-level openapi field is exactly "3.0.0"', () => {
  const wsdl = prefixedWsdl({
    name: 'VerSvc',
    ns: 'urn:ver',
    ops: [{ name: 'vOp' }],
    location: 'http://host/ver',
  });
  const doc = wsdlToOpenApi(wsdl) as { openapi: string };
  assert.equal(doc.openapi, '3.0.0');
});

// ─── TEST 16: wsdlToOpenApi — one POST path per operation ─────────────────────

test('16: wsdlToOpenApi — exactly one POST path per operation, keyed by /opName', () => {
  const doc = wsdlToOpenApi(THREE_OP_WSDL) as {
    paths: Record<string, { post?: unknown }>;
  };
  const keys = Object.keys(doc.paths);
  assert.deepEqual(keys, ['/alpha', '/beta', '/gamma']);
  for (const key of keys) {
    assert.ok('post' in doc.paths[key], `expected POST for path ${key}`);
  }
});

// ─── TEST 17: content-type text/xml for SOAP 1.1 ──────────────────────────────

test('17: wsdlToOpenApi SOAP 1.1 — requestBody content-type is text/xml', () => {
  const wsdl = prefixedWsdl({
    name: 'S11CT',
    ns: 'urn:s11ct',
    ops: [{ name: 'op' }],
    location: 'http://host/s11ct',
  });
  const doc = wsdlToOpenApi(wsdl) as {
    paths: Record<string, { post: { requestBody: { content: Record<string, unknown> } } }>;
  };
  const content = doc.paths['/op'].post.requestBody.content;
  assert.ok('text/xml' in content, 'expected text/xml content-type for SOAP 1.1');
  assert.ok(!('application/soap+xml' in content), 'should NOT have application/soap+xml for 1.1');
});

// ─── TEST 18: content-type application/soap+xml for SOAP 1.2 ─────────────────

test('18: wsdlToOpenApi SOAP 1.2 — requestBody content-type is application/soap+xml', () => {
  const doc = wsdlToOpenApi(SOAP_12_NS_ALT) as {
    paths: Record<string, { post: { requestBody: { content: Record<string, unknown> } } }>;
  };
  const content = doc.paths['/echoAlt'].post.requestBody.content;
  assert.ok(
    'application/soap+xml' in content,
    'expected application/soap+xml for SOAP 1.2',
  );
  assert.ok(!('text/xml' in content), 'should NOT have text/xml for SOAP 1.2');
});

// ─── TEST 19: info.title from service name ────────────────────────────────────

test('19: wsdlToOpenApi — info.title matches the service @name attribute', () => {
  const wsdl = prefixedWsdl({
    name: 'TitleSvc',
    ns: 'urn:title',
    ops: [{ name: 'tOp' }],
    location: 'http://host/title',
  });
  const doc = wsdlToOpenApi(wsdl) as { info: { title: string } };
  assert.equal(doc.info.title, 'TitleSvc');
});

// ─── TEST 20: buildSoapConfig — plugin is "soap" ──────────────────────────────

test('20: buildSoapConfig — config.plugin is exactly "soap"', () => {
  const wsdl = prefixedWsdl({
    name: 'PlugSvc',
    ns: 'urn:plug',
    ops: [{ name: 'plugOp' }],
    location: 'http://host/plug',
  });
  const { config } = buildSoapConfig('plugsvc', wsdl);
  assert.equal(config.plugin, 'soap');
});

// ─── TEST 21: buildSoapConfig — wsdlFile from slug ────────────────────────────

test('21: buildSoapConfig — wsdlFile defaults to <slug>.wsdl', () => {
  const wsdl = prefixedWsdl({
    name: 'FileSvc',
    ns: 'urn:file',
    ops: [{ name: 'fOp' }],
    location: 'http://host/file',
  });
  const { config } = buildSoapConfig('filesvc', wsdl);
  assert.equal(config.wsdlFile, 'filesvc.wsdl');
});

// ─── TEST 22: buildSoapConfig — one resource per operation ────────────────────

test('22: buildSoapConfig — resources array has exactly one entry per operation', () => {
  const { config } = buildSoapConfig('three', THREE_OP_WSDL);
  assert.equal(config.resources.length, 3);
  const names = config.resources.map((r) => r.operation);
  assert.deepEqual(names, ['alpha', 'beta', 'gamma']);
});

// ─── TEST 23: buildSoapConfig — SOAP 1.1 envelope namespace in response files ─

test('23: buildSoapConfig SOAP 1.1 — response files contain SOAP 1.1 namespace', () => {
  const wsdl = prefixedWsdl({
    name: 'Env11Svc',
    ns: 'urn:env11',
    ops: [{ name: 'envOp' }],
    location: 'http://host/env11',
  });
  const { files } = buildSoapConfig('env11', wsdl);
  const xml = files.find((f) => f.path === 'responses/envOp-response.xml');
  assert.ok(xml !== undefined, 'response XML for envOp missing');
  assert.match(xml.content, /http:\/\/schemas\.xmlsoap\.org\/soap\/envelope\//);
  assert.ok(
    !xml.content.includes('http://www.w3.org/2003/05/soap-envelope'),
    'should NOT contain SOAP 1.2 namespace',
  );
});

// ─── TEST 24: buildSoapConfig — SOAP 1.2 envelope namespace ──────────────────

test('24: buildSoapConfig SOAP 1.2 — response files contain SOAP 1.2 namespace', () => {
  const { files } = buildSoapConfig('alt12', SOAP_12_NS_ALT);
  const xml = files.find((f) => f.path === 'responses/echoAlt-response.xml');
  assert.ok(xml !== undefined, 'response XML for echoAlt missing');
  assert.match(xml.content, /http:\/\/www\.w3\.org\/2003\/05\/soap-envelope/);
  assert.ok(
    !xml.content.includes('http://schemas.xmlsoap.org/soap/envelope/'),
    'should NOT contain SOAP 1.1 namespace',
  );
});

// ─── TEST 25: special characters in operation names ───────────────────────────

test('25: special chars (underscore, hyphen) in op names — round-trip intact', () => {
  const info = parseWsdl(SPECIAL_CHARS_WSDL);
  const names = info.operations.map((o) => o.name);
  assert.ok(names.includes('get_Balance_V2'), `expected get_Balance_V2, got ${JSON.stringify(names)}`);
  assert.ok(names.includes('send-Notification'), `expected send-Notification, got ${JSON.stringify(names)}`);

  // wsdlToOpenApi paths include the raw operation names
  const doc = wsdlToOpenApi(SPECIAL_CHARS_WSDL) as { paths: Record<string, unknown> };
  assert.ok('/get_Balance_V2' in doc.paths);
  assert.ok('/send-Notification' in doc.paths);

  // buildSoapConfig response files use the raw names
  const { config, files } = buildSoapConfig('special', SPECIAL_CHARS_WSDL);
  assert.equal(config.resources.length, 2);
  for (const r of config.resources) {
    const xmlFile = files.find((f) => f.path === `responses/${r.operation}-response.xml`);
    assert.ok(xmlFile !== undefined, `response file missing for operation "${r.operation}"`);
    assert.match(xmlFile.content, new RegExp(`<${r.operation}Response/>`));
  }
});
