import cds from '@sap/cds';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bootConfigDir } from './helpers/cds-boot.js';

// Route any generated config-dir writes to a throwaway temp dir, keeping the
// generated Imposter config out of the repo working tree.
bootConfigDir('adminsvc-import-');

const api = cds.test(__dirname + '/..');
const { GET, POST, expect } = api;
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

const bankWsdl = readFileSync(path.join(process.cwd(), 'test/engine/fixtures/mocks/bank.wsdl'), 'utf8');
const petWsdl  = readFileSync(path.join(process.cwd(), 'test/engine/fixtures/mocks/pet.wsdl'),  'utf8');

interface ImportRes {
  projectId: string;
  serviceId: string;
  imported: number;
  skipped:  number;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Helper: minimal single-path OpenAPI 3.0 doc (JSON string)
// ─────────────────────────────────────────────────────────────────────────────
function miniOpenApi(operationId = 'ping', path2 = '/ping'): string {
  return JSON.stringify({
    openapi: '3.0.0',
    info: { title: 'Mini API', version: '1.0.0' },
    paths: {
      [path2]: {
        get: {
          operationId,
          responses: {
            '200': { content: { 'application/json': { example: { ok: true } } } },
          },
        },
      },
    },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  Helper: minimal Swagger 2.0 doc (JSON string)
// ─────────────────────────────────────────────────────────────────────────────
function miniSwagger2(): string {
  return JSON.stringify({
    swagger: '2.0',
    info: { title: 'Swagger2 API', version: '1.0.0' },
    basePath: '/',
    paths: {
      '/items': {
        get: {
          operationId: 'listItems',
          produces: ['application/json'],
          responses: {
            '200': { description: 'ok', schema: { example: [{ id: 1 }] } },
          },
        },
      },
    },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  Helper: EDMX with N entities
// ─────────────────────────────────────────────────────────────────────────────
function makeEdmx(ns: string, entities: string[]): string {
  const entityTypes = entities
    .map(
      (n) =>
        `<EntityType Name="${n}"><Key><PropertyRef Name="ID"/></Key>` +
        `<Property Name="ID" Type="Edm.Int32" Nullable="false"/></EntityType>`,
    )
    .join('');
  const entitySets = entities
    .map((n) => `<EntitySet Name="${n}s" EntityType="${ns}.${n}"/>`)
    .join('');
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">`,
    `  <edmx:DataServices><Schema Namespace="${ns}" xmlns="http://docs.oasis-open.org/odata/ns/edm">`,
    entityTypes,
    `    <EntityContainer Name="C">${entitySets}</EntityContainer>`,
    `  </Schema></edmx:DataServices>`,
    `</edmx:Edmx>`,
  ].join('');
}

// ─────────────────────────────────────────────────────────────────────────────

describe('AdminService — importSpec deep routing + dedicated import battery', () => {

  // 1. importSpec auto-routes an OpenAPI 3.0 JSON → rest service
  it('[1] importSpec routes OpenAPI JSON to a rest service', async () => {
    const res = (await POST('/admin/importSpec', {
      name: 'ISD OpenAPI JSON',
      content: miniOpenApi('op1', '/op1'),
    })).data as ImportRes;

    expect(res.imported).to.equal(1);

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=protocol`)).data;
    expect(svc.protocol).to.equal('rest');
  });

  // 2. importSpec auto-routes a Swagger 2.0 JSON → rest service
  it('[2] importSpec routes Swagger 2.0 JSON to a rest service', async () => {
    const res = (await POST('/admin/importSpec', {
      name: 'ISD Swagger2',
      content: miniSwagger2(),
    })).data as ImportRes;

    expect(res.imported).to.be.greaterThanOrEqual(1);

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=protocol`)).data;
    expect(svc.protocol).to.equal('rest');
  });

  // 3. importSpec auto-routes an EDMX → odata service with csn persisted
  it('[3] importSpec routes EDMX to an odata service; persists csn', async () => {
    const edmx = makeEdmx('isd', ['Product']);
    const res = (await POST('/admin/importSpec', {
      name: 'ISD EDMX Single',
      content: edmx,
    })).data as ImportRes;

    expect(res.imported).to.equal(1);

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=protocol,csn`)).data;
    expect(svc.protocol).to.equal('odata');
    expect(svc.csn).to.be.a('string');
    const csn = JSON.parse(svc.csn as string) as { definitions: Record<string, unknown> };
    expect(csn.definitions).to.be.an('object');
  });

  // 4. importSpec auto-routes a WSDL → soap service with wsdl persisted + endpoints = ops
  it('[4] importSpec routes WSDL to a soap service; wsdl persisted; endpoints = operations', async () => {
    const res = (await POST('/admin/importSpec', {
      name: 'ISD WSDL Bank',
      content: bankWsdl,
    })).data as ImportRes;

    expect(res.imported).to.equal(2); // getBalance + transfer

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=protocol,source,wsdl`)).data;
    expect(svc.protocol).to.equal('soap');
    expect(svc.source).to.equal('wsdl');
    expect(svc.wsdl).to.be.a('string');
    expect(svc.wsdl).to.include('BankSvc');

    const eps = (await GET(`/admin/Endpoints?$filter=service_ID eq ${res.serviceId}&$select=operationId,method`)).data;
    expect(eps.value).to.have.lengthOf(2);
    expect(eps.value.every((e: { method: string }) => e.method === 'POST')).to.equal(true);
  });

  // 5. importOpenApi creates project + service + endpoints + responses with correct counts
  it('[5] importOpenApi: project + service + endpoints + responses with correct counts', async () => {
    const spec = JSON.stringify({
      openapi: '3.0.0',
      info: { title: 'Counter API', version: '1.0.0' },
      paths: {
        '/a': { get: { operationId: 'getA', responses: { '200': { content: { 'application/json': { example: { a: 1 } } } } } } },
        '/b': { post: { operationId: 'postB', responses: { '201': { content: { 'application/json': { example: { b: 2 } } } } } } },
        '/c': { delete: { operationId: 'delC', responses: {} } }, // skipped — no responses
      },
    });

    const res = (await POST('/admin/importOpenApi', { name: 'Counter API', spec })).data as ImportRes;
    expect(res.imported).to.equal(2);
    expect(res.skipped).to.equal(1);
    expect(res.projectId).to.be.a('string');
    expect(res.serviceId).to.be.a('string');

    // project exists
    const proj = (await GET(`/admin/Projects(${res.projectId})?$select=name`)).data;
    expect(proj.name).to.equal('Counter API');

    // endpoints
    const eps = (await GET(`/admin/Endpoints?$filter=service_ID eq ${res.serviceId}&$select=operationId`)).data;
    expect(eps.value).to.have.lengthOf(2);

    // each endpoint carries at least one response
    const ep0 = eps.value[0] as { ID: string };
    const rsp = (await GET(`/admin/Responses?$filter=endpoint_ID eq ${ep0.ID}&$select=statusCode`)).data;
    expect(rsp.value).to.have.lengthOf(1);
  });

  // 6. importEdmx reports entity count (multi-entity)
  it('[6] importEdmx reports entity count for a multi-entity EDMX', async () => {
    const edmx = makeEdmx('multi2', ['Alpha', 'Beta', 'Gamma']);
    const res = (await POST('/admin/importEdmx', { name: 'Three Entity Model', edmx })).data as ImportRes;
    expect(res.imported).to.equal(3);

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=protocol,source`)).data;
    expect(svc.protocol).to.equal('odata');
    expect(svc.source).to.equal('edmx');
  });

  // 7. importWsdl reports operation count
  it('[7] importWsdl reports operation count', async () => {
    const res = (await POST('/admin/importWsdl', { name: 'Op Count Bank', wsdl: bankWsdl })).data as ImportRes;
    expect(res.imported).to.equal(2);

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=protocol,source,basePath`)).data;
    expect(svc.protocol).to.equal('soap');
    expect(svc.source).to.equal('wsdl');
    expect(svc.basePath).to.equal('/soap/bank');
  });

  // 8. convertWsdlToOpenApi returns valid OpenAPI JSON (openapi / paths / info.title)
  it('[8] convertWsdlToOpenApi returns valid OpenAPI with correct paths and info.title', async () => {
    const out = (await POST('/admin/convertWsdlToOpenApi', { wsdl: bankWsdl })).data as { value: string };
    const doc = JSON.parse(out.value) as { openapi: string; paths: Record<string, unknown>; info: { title: string } };

    expect(doc.openapi).to.equal('3.0.0');
    expect(doc.info.title).to.equal('BankSvc');
    expect(doc.paths).to.be.an('object');
    expect(Object.keys(doc.paths).sort()).to.deep.equal(['/getBalance', '/transfer']);
  });

  // 9. importSpec on unrecognised content → rejected with exactly 400.
  //    detectSpecKind('This is not a spec at all!') === 'unknown', and
  //    onImportSpec rejects 400 ("Unrecognised document …"). This is deterministic,
  //    so pin the exact contract rather than accepting "rejected OR imported:0 OR
  //    no-imported-field" (which could never fail on a silent malformed 2xx).
  it('[9] importSpec on unrecognised content is rejected with 400', async () => {
    let status = 0;
    try {
      await POST('/admin/importSpec', { name: 'Garbage', content: 'This is not a spec at all!' });
    } catch (e: unknown) {
      status = (e as { response?: { status: number } }).response?.status ?? 0;
    }
    expect(status).to.equal(400);
  });

  // 10. a second import of the same name yields a distinct project slug
  it('[10] a second importOpenApi of the same name yields a distinct project slug (-2)', async () => {
    const spec = miniOpenApi('sameOp', '/same');
    const a = (await POST('/admin/importOpenApi', { name: 'Slug Collision API', spec })).data as ImportRes;
    const b = (await POST('/admin/importOpenApi', { name: 'Slug Collision API', spec })).data as ImportRes;

    expect(a.projectId).to.not.equal(b.projectId);

    const pa = (await GET(`/admin/Projects(${a.projectId})?$select=slug`)).data as { slug: string };
    const pb = (await GET(`/admin/Projects(${b.projectId})?$select=slug`)).data as { slug: string };
    expect(pa.slug).to.not.equal(pb.slug);
    expect(pb.slug).to.match(/-2$/);
  });

  // 11. importWsdl then applyWsdl with a different WSDL re-derives the endpoints
  it('[11] importWsdl then applyWsdl re-derives endpoints from the new WSDL', async () => {
    // Import bank.wsdl → 2 operations
    const created = (await POST('/admin/importWsdl', { name: 'Reapply WSDL Svc', wsdl: bankWsdl })).data as ImportRes;
    expect(created.imported).to.equal(2);

    // Apply pet.wsdl → 1 operation (getPet)
    await POST(`/admin/Services(${created.serviceId})/AdminService.applyWsdl`, { wsdl: petWsdl });

    const eps = (await GET(`/admin/Endpoints?$filter=service_ID eq ${created.serviceId}&$select=operationId`)).data;
    expect(eps.value).to.have.lengthOf(1);
    expect(eps.value[0].operationId).to.equal('getPet');

    const svc = (await GET(`/admin/Services(${created.serviceId})?$select=wsdl,basePath`)).data;
    expect(svc.basePath).to.equal('/soap/pet');
    expect(svc.wsdl).to.include('PetSvc');
  });

  // 12. importEdmx on empty EDMX (no entities) is rejected
  it('[12] importEdmx with no entities is rejected with a 4xx error', async () => {
    const emptyEdmx =
      '<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">' +
      '<edmx:DataServices/></edmx:Edmx>';
    let rejected = false;
    try {
      await POST('/admin/importEdmx', { name: 'Empty EDMX', edmx: emptyEdmx });
    } catch {
      rejected = true;
    }
    expect(rejected).to.equal(true);
  });

  // 13. importSpec on a Swagger 2.0 YAML document routes to rest
  it('[13] importSpec routes a Swagger 2.0 YAML doc to a rest service', async () => {
    const yamlSwagger = [
      'swagger: "2.0"',
      'info:',
      '  title: YAML Swagger',
      '  version: 1.0.0',
      'basePath: /',
      'paths:',
      '  /greet:',
      '    get:',
      '      operationId: greet',
      '      produces:',
      '        - application/json',
      '      responses:',
      "        '200':",
      '          description: ok',
      '          schema:',
      '            example:',
      '              hello: world',
    ].join('\n');

    const res = (await POST('/admin/importSpec', { name: 'YAML Swagger Import', content: yamlSwagger })).data as ImportRes;
    expect(res.imported).to.be.greaterThanOrEqual(1);

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=protocol,source`)).data;
    expect(svc.protocol).to.equal('rest');
    expect(svc.source).to.equal('openapi');
  });

  // 14. importOpenApi persists the raw spec on the service (source=openapi, spec is valid JSON)
  it('[14] importOpenApi persists source=openapi and the raw spec on the service', async () => {
    const spec = miniOpenApi('checkSpec', '/check');
    const res = (await POST('/admin/importOpenApi', { name: 'Spec Persist Test', spec })).data as ImportRes;

    const svc = (await GET(`/admin/Services(${res.serviceId})?$select=source,spec`)).data;
    expect(svc.source).to.equal('openapi');
    expect(svc.spec).to.be.a('string');
    const parsed = JSON.parse(svc.spec as string) as { openapi: string };
    expect(parsed.openapi).to.equal('3.0.0');
  });

  // 15. importWsdl rejects a WSDL with no operations
  it('[15] importWsdl rejects a WSDL with no operations', async () => {
    let rejected = false;
    try {
      await POST('/admin/importWsdl', {
        name: 'No Ops WSDL',
        wsdl: '<definitions xmlns="http://schemas.xmlsoap.org/wsdl/"/>',
      });
    } catch {
      rejected = true;
    }
    expect(rejected).to.equal(true);
  });
});
