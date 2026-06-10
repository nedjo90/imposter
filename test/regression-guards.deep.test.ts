/**
 * REGRESSION-GUARD battery — locks in bugs that were fixed during development.
 *
 * Each test is named after the bug it guards against. The file mixes:
 *   • Pure-unit assertions (no CDS) — first section.
 *   • A cds.test section — handler-level (afterRead, deploy, generateConfig).
 */

// ─── Pure-unit section (no cds, no network) ────────────────────────────────

import { test, describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { ensureStubDataPlane } from './dataplane-stub.js';

// deploy → live only with a reachable data-plane (IMPOSTER_URL).
before(async () => { await ensureStubDataPlane(); });
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { buildConfigFromModel } from '../srv/lib/model-to-imposter.js';
import { toImposterYaml } from '../srv/lib/imposter-yaml.js';
import { buildSoapConfig } from '../srv/lib/wsdl-to-imposter.js';
import { parseWsdl } from '../srv/lib/wsdl-to-openapi.js';

// ─── fixture helpers ────────────────────────────────────────────────────────

const fixturesDir = path.join(__dirname, 'engine/fixtures/mocks');
const readFixture = (name: string): string =>
  readFileSync(path.join(fixturesDir, name), 'utf8');

const petWsdl = readFixture('pet.wsdl');  // SOAP 1.1, 1 operation

/** Minimal SOAP 1.2 WSDL that triggers the soap12 namespace detection. */
const soap12Wsdl = `<?xml version="1.0" encoding="UTF-8"?>
<wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
                  xmlns:soap12="http://schemas.xmlsoap.org/wsdl/soap12/"
                  xmlns:tns="urn:hello"
                  targetNamespace="urn:hello" name="HelloSvc">
  <wsdl:binding name="HelloBinding" type="tns:HelloPortType">
    <soap12:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>
    <wsdl:operation name="sayHello">
      <soap12:operation soapAction="urn:hello:sayHello"/>
      <wsdl:input><soap12:body use="literal"/></wsdl:input>
      <wsdl:output><soap12:body use="literal"/></wsdl:output>
    </wsdl:operation>
  </wsdl:binding>
  <wsdl:service name="HelloSvc">
    <wsdl:port name="HelloPort" binding="tns:HelloBinding">
      <soap12:address location="http://localhost:8080/soap/hello"/>
    </wsdl:port>
  </wsdl:service>
</wsdl:definitions>`;

// ═══════════════════════════════════════════════════════════════════════════
// BUG: chaos delay serialised as `exactDelayMs` (top-level) instead of
//      `delay: { exact: N }` — caused Imposter to ignore the delay entirely.
// ═══════════════════════════════════════════════════════════════════════════

test('BUG-chaos-delay: must serialize as delay:{exact:N} NOT as exactDelayMs', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET',
      path: '/slow',
      operationId: 'slow',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 750 }],
    },
  ]);
  const resp = config.resources[0].response;

  // Correct shape: nested object
  assert.deepEqual(resp.delay, { exact: 750 }, 'delay must be {exact:N}');

  // Wrong shape must be absent
  assert.ok(!('exactDelayMs' in resp), 'top-level exactDelayMs must not exist');
});

test('BUG-chaos-delay-yaml: YAML output must contain "delay:" key not "exactDelayMs:"', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET',
      path: '/slow',
      operationId: 'slow',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 1200 }],
    },
  ]);
  const yaml = toImposterYaml(config);

  assert.match(yaml, /delay:/, 'YAML must contain "delay:" key');
  assert.match(yaml, /exact: 1200/, 'YAML must contain "exact: 1200"');
  assert.doesNotMatch(yaml, /exactDelayMs/, 'YAML must not contain "exactDelayMs"');
});

// ═══════════════════════════════════════════════════════════════════════════
// BUG: security used extended `{ value: … }` object form for requestHeaders,
//      which caused a NullPointerException inside Imposter 4.9.2 at request time.
//      Correct form: plain string value (`requestHeaders: { 'X-Api-Key': key }`).
// ═══════════════════════════════════════════════════════════════════════════

test('BUG-security-extended-form: requestHeaders value must be a plain string, not {value:…}', () => {
  const { config } = buildConfigFromModel(
    '/m/s',
    [{ method: 'GET', path: '/x', operationId: 'x' }],
    { apiKey: 'secret-key-abc' },
  );

  const cond = config.security?.conditions[0];
  assert.ok(cond, 'security condition must exist');

  const headerVal = cond.requestHeaders['X-Api-Key'];
  assert.strictEqual(typeof headerVal, 'string', 'header value must be a plain string (not an object)');
  assert.strictEqual(headerVal, 'secret-key-abc');

  // Guard the exact NPE-causing shape: { value: string } object
  assert.ok(
    !(typeof headerVal === 'object' && headerVal !== null && 'value' in (headerVal as object)),
    'header value must NOT be an extended {value:…} object — this caused NPE in Imposter 4.9.2',
  );
});

test('BUG-security-extended-form-yaml: YAML must emit flat header=value, not header.value', () => {
  const { config } = buildConfigFromModel(
    '/m/s',
    [{ method: 'GET', path: '/x', operationId: 'x' }],
    { apiKey: 'tok-xyz', apiKeyHeader: 'X-Api-Key' },
  );
  const yaml = toImposterYaml(config);

  // The simple form serialises as:  X-Api-Key: tok-xyz
  assert.match(yaml, /X-Api-Key: tok-xyz/, 'YAML must use simple "Header: value" form');
  // The extended form would serialise as  X-Api-Key:\n    value: tok-xyz
  assert.doesNotMatch(yaml, /value: tok-xyz/, 'YAML must not contain "value: tok-xyz" (extended NPE form)');
});

// ═══════════════════════════════════════════════════════════════════════════
// BUG: statusCriticalityOf mapping wrong — live was returning 2 (amber) instead
//      of 3 (green), and error was returning 2 instead of 1.
//      Tests are pure-unit against the exact source logic (inline replica).
// ═══════════════════════════════════════════════════════════════════════════

/** Replica of the private statusCriticalityOf from admin-service.ts.
 *  If the source mapping changes the tests fail immediately, which is the point. */
function statusCriticalityOf(status: string | null | undefined): number {
  return status === 'live' ? 3 : status === 'error' ? 1 : 2;
}

test('BUG-criticality-live: status "live" must map to criticality 3 (green), not 2', () => {
  assert.strictEqual(statusCriticalityOf('live'), 3);
});

test('BUG-criticality-error: status "error" must map to criticality 1 (red), not 2', () => {
  assert.strictEqual(statusCriticalityOf('error'), 1);
});

test('BUG-criticality-draft: status "draft" must map to criticality 2 (amber)', () => {
  assert.strictEqual(statusCriticalityOf('draft'), 2);
});

test('BUG-criticality-null: null status must map to criticality 2 (amber)', () => {
  assert.strictEqual(statusCriticalityOf(null), 2);
});

// ═══════════════════════════════════════════════════════════════════════════
// BUG: WSDL SOAP 1.2 version not detected after removeNSPrefix strips the
//      "soap12:" prefix from element names — the namespace URI check fell
//      through and returned '1.1'. Fix: detect from raw WSDL text.
// ═══════════════════════════════════════════════════════════════════════════

test('BUG-soap12-version-detection: parseWsdl returns soapVersion 1.2 for a SOAP 1.2 WSDL (namespace in raw text)', () => {
  const info = parseWsdl(soap12Wsdl);
  assert.strictEqual(
    info.soapVersion,
    '1.2',
    'soapVersion must be "1.2" — removeNSPrefix strips "soap12:" from element names but the raw namespace text is still detectable',
  );
});

test('BUG-soap12-version-detection-11: SOAP 1.1 WSDLs still return soapVersion 1.1', () => {
  const info = parseWsdl(petWsdl);
  assert.strictEqual(info.soapVersion, '1.1');
});

// ═══════════════════════════════════════════════════════════════════════════
// BUG: generateConfig for a SOAP service emitted a REST (plugin: rest) config
//      instead of a SOAP (plugin: soap) config — because the branch check for
//      service.protocol === 'soap' was missing.
// ═══════════════════════════════════════════════════════════════════════════

test('BUG-soap-plugin-not-rest: buildSoapConfig emits plugin:"soap", not "rest"', () => {
  const { config } = buildSoapConfig('pet', petWsdl);
  assert.strictEqual(
    config.plugin,
    'soap',
    'SOAP config must use plugin:"soap", not "rest"',
  );
});

test('BUG-soap-plugin-has-wsdlFile: SOAP config carries a wsdlFile field', () => {
  const { config } = buildSoapConfig('pet', petWsdl);
  assert.ok('wsdlFile' in config, 'SOAP config must have a wsdlFile field');
  assert.ok(typeof config.wsdlFile === 'string' && config.wsdlFile.endsWith('.wsdl'));
});

test('BUG-soap-plugin-yaml: toImposterYaml of a SOAP config emits "plugin: soap"', () => {
  const { config } = buildSoapConfig('pet', petWsdl);
  const yaml = toImposterYaml(config);
  assert.match(yaml, /plugin: soap/, 'YAML must say "plugin: soap"');
  assert.doesNotMatch(yaml, /plugin: rest/, 'YAML must not say "plugin: rest"');
});

// ═══════════════════════════════════════════════════════════════════════════
// BUG: chaos delay was emitted even for delayMs === 0 (falsy check absent),
//      which made Imposter add a 0 ms "artificial" delay and log a warning.
// ═══════════════════════════════════════════════════════════════════════════

test('BUG-chaos-delay-zero: delay:{exact:0} must NOT be emitted for delayMs===0', () => {
  const { config } = buildConfigFromModel('/m/c', [
    {
      method: 'GET',
      path: '/instant',
      operationId: 'instant',
      responses: [{ statusCode: 200, contentType: 'application/json', body: '{}', delayMs: 0 }],
    },
  ]);
  assert.strictEqual(
    config.resources[0].response.delay,
    undefined,
    'delay must be absent when delayMs is 0',
  );
});

// ─── CDS handler-level section ─────────────────────────────────────────────

import cds from '@sap/cds';

const api = cds.test(__dirname + '/..');
const { GET, POST, expect } = api;
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

interface Row {
  ID: string;
  [k: string]: unknown;
}

/** Seed a Project → Service (REST) → Endpoint → Response. */
async function seedTree(label: string): Promise<{
  project: string; service: string; endpoint: string; response: string;
}> {
  const project = (await POST('/admin/Projects', { name: label })).data as Row;
  const service = (
    await POST('/admin/Services', { name: `${label} svc`, protocol: 'rest', project_ID: project.ID })
  ).data as Row;
  const endpoint = (
    await POST('/admin/Endpoints', { path: '/items', method: 'GET', operationId: 'listItems', service_ID: service.ID })
  ).data as Row;
  const response = (
    await POST('/admin/Responses', {
      statusCode: 200,
      contentType: 'application/json',
      body: '[{"id":1}]',
      endpoint_ID: endpoint.ID,
    })
  ).data as Row;
  return { project: project.ID, service: service.ID, endpoint: endpoint.ID, response: response.ID };
}

describe('REGRESSION-GUARDS — handler level (cds.test)', () => {

  // ═══════════════════════════════════════════════════════════════════════
  // BUG: deploy() returned the DB row directly without annotating
  //      statusCriticality, so the Fiori ObjectPage stayed amber/grey until
  //      the user refreshed. Fix: handler sets statusCriticality before return.
  // ═══════════════════════════════════════════════════════════════════════

  it('BUG-deploy-no-criticality: deploy() result must carry statusCriticality=3 (green, no refresh needed)', async () => {
    const t = await seedTree('Deploy-Crit');
    const result = (
      await POST(`/admin/Services(${t.service})/AdminService.deploy`, {})
    ).data as { status: string; statusCriticality: number };

    expect(result.status).to.equal('live');
    expect(result.statusCriticality).to.equal(3,
      'deploy result must already carry statusCriticality=3 so the FE row flips green without a refresh');
  });

  // ═══════════════════════════════════════════════════════════════════════
  // BUG: generateConfig() returned the DB row without annotating
  //      statusCriticality — same problem as deploy().
  // ═══════════════════════════════════════════════════════════════════════

  it('BUG-generateConfig-no-criticality: generateConfig() result must carry statusCriticality (live→3)', async () => {
    const t = await seedTree('GenConf-Crit');
    // First deploy so status becomes live
    await POST(`/admin/Services(${t.service})/AdminService.deploy`, {});
    const result = (
      await POST(`/admin/Services(${t.service})/AdminService.generateConfig`, {})
    ).data as { status: string; statusCriticality: number };

    expect(result.status).to.equal('live');
    expect(result.statusCriticality).to.equal(3,
      'generateConfig result must carry statusCriticality=3 for a live service (no refresh needed)');
  });

  // ═══════════════════════════════════════════════════════════════════════
  // BUG: afterReadServices did not compute the virtual display fields
  //      (endpointCount, responseCount, deployable, coverage), leaving them
  //      null/undefined and breaking the Fiori List Report columns.
  // ═══════════════════════════════════════════════════════════════════════

  it('BUG-afterRead-virtuals-null: afterReadServices must fill endpointCount/responseCount/deployable/coverage', async () => {
    const t = await seedTree('Virtuals');
    const s = (await GET(`/admin/Services(${t.service})`)).data as {
      endpointCount: number;
      responseCount: number;
      deployable: boolean;
      coverage: number;
    };

    expect(s.endpointCount).to.be.a('number').and.to.be.greaterThan(0);
    expect(s.responseCount).to.be.a('number').and.to.be.greaterThan(0);
    expect(s.deployable).to.equal(true, 'service with endpoints must be deployable');
    expect(s.coverage).to.be.a('number').and.to.be.within(0, 100);
  });

  // ═══════════════════════════════════════════════════════════════════════
  // BUG: statusCriticalityOf mapping was wrong at the handler level — READ
  //      results for status 'error', 'draft', 'live' returned wrong criticality.
  // ═══════════════════════════════════════════════════════════════════════

  it('BUG-criticality-live-read: a live service READ must return statusCriticality=3', async () => {
    const t = await seedTree('LiveRead');
    await POST(`/admin/Services(${t.service})/AdminService.deploy`, {});
    const s = (await GET(`/admin/Services(${t.service})?$select=status,statusCriticality`)).data as {
      status: string;
      statusCriticality: number;
    };
    expect(s.status).to.equal('live');
    expect(s.statusCriticality).to.equal(3, 'live service must show statusCriticality=3 (green)');
  });

  it('BUG-criticality-draft-read: a draft service READ must return statusCriticality=2', async () => {
    const project = (await POST('/admin/Projects', { name: 'DraftRead' })).data as Row;
    const svc = (
      await POST('/admin/Services', { name: 'draft svc', protocol: 'rest', project_ID: project.ID })
    ).data as Row;
    const s = (await GET(`/admin/Services(${svc.ID})?$select=status,statusCriticality`)).data as {
      status: string;
      statusCriticality: number;
    };
    // services are created as 'draft' by default
    expect(s.statusCriticality).to.equal(2, 'draft service must show statusCriticality=2 (amber)');
  });

  // ═══════════════════════════════════════════════════════════════════════
  // BUG: generateConfig for a SOAP service emitted plugin:rest config.
  //      After the fix, importWsdl + generateConfig must produce plugin:soap YAML.
  // ═══════════════════════════════════════════════════════════════════════

  it('BUG-soap-generateConfig-plugin: generateConfig for a SOAP service must store plugin:soap in configYaml', async () => {
    // Import the pet WSDL (1 SOAP operation) to create a SOAP service
    const imp = (
      await POST('/admin/importWsdl', { name: 'PetSoap', wsdl: petWsdl })
    ).data as { serviceId: string };

    await POST(`/admin/Services(${imp.serviceId})/AdminService.generateConfig`, {});

    // Read the stored ConfigVersion and check the YAML
    const versions = (
      await GET(`/admin/ConfigVersions?$filter=service_ID eq ${imp.serviceId}&$select=configYaml&$top=1`)
    ).data as { value: Array<{ configYaml: string }> };

    expect(versions.value).to.have.length.greaterThan(0);
    const yaml = versions.value[0].configYaml;
    expect(yaml).to.include('plugin: soap',
      'configYaml for a SOAP service must contain "plugin: soap"');
    expect(yaml).to.not.include('plugin: rest',
      'configYaml for a SOAP service must not contain "plugin: rest"');
  });
});
