import cds from '@sap/cds';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, before } from 'node:test';
import { ensureStubDataPlane } from './dataplane-stub.js';
import { bootConfigDir } from './helpers/cds-boot.js';

// Route any generated config-dir writes to a throwaway temp dir, keeping the
// generated Imposter config out of the repo working tree.
bootConfigDir('adminsvc-ux-');

// deploy → live only with a reachable data-plane (IMPOSTER_URL).
before(async () => { await ensureStubDataPlane(); });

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

/** Create a project → service → endpoint → one 200 JSON response; return ids. */
async function seedTree(name: string): Promise<{ project: string; service: string; endpoint: string; response: string }> {
  const project = (await POST('/admin/Projects', { name })).data as Row;
  const service = (
    await POST('/admin/Services', { name: `${name} svc`, protocol: 'rest', project_ID: project.ID })
  ).data as Row;
  const endpoint = (
    await POST('/admin/Endpoints', { path: '/pets', method: 'GET', operationId: 'listPets', service_ID: service.ID })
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

describe('AdminService — UX features (U28 actions, U04 counts, U05/U22 criticality)', () => {
  it('U28: duplicate() clones a response onto the same endpoint', async () => {
    const t = await seedTree('Dup');
    const dup = (await POST(`/admin/Responses(${t.response})/AdminService.duplicate`, {})).data as Row;
    expect(dup.ID).to.be.a('string');
    expect(dup.ID).to.not.equal(t.response);
    const all = (await GET(`/admin/Responses?$filter=endpoint_ID eq ${t.endpoint}&$select=statusCode,body`)).data;
    expect(all.value).to.have.lengthOf(2);
    expect(all.value.every((r: { body: string }) => r.body === '[{"id":1}]')).to.equal(true);
  });

  it('U28: addErrorVariant(500) on a JSON response yields problem+json RFC 7807', async () => {
    const t = await seedTree('Err');
    const variant = (
      await POST(`/admin/Responses(${t.response})/AdminService.addErrorVariant`, { statusCode: 500 })
    ).data as Row;
    expect(variant.statusCode).to.equal(500);
    expect(variant.contentType).to.equal('application/problem+json');
    const body = JSON.parse(variant.body as string) as { status: number; title: string };
    expect(body.status).to.equal(500);
    expect(body.title).to.equal('Internal Server Error');
    expect(variant.matchRule).to.be.a('string');
    expect((variant.matchRule as string).length).to.be.greaterThan(0);
  });

  it('U28: addErrorVariant on an XML response yields a SOAP Fault', async () => {
    const project = (await POST('/admin/Projects', { name: 'Soap' })).data as Row;
    const service = (await POST('/admin/Services', { name: 'soap svc', protocol: 'soap', project_ID: project.ID })).data as Row;
    const endpoint = (await POST('/admin/Endpoints', { path: '/op', method: 'POST', service_ID: service.ID })).data as Row;
    const response = (
      await POST('/admin/Responses', { statusCode: 200, contentType: 'text/xml', body: '<ok/>', endpoint_ID: endpoint.ID })
    ).data as Row;
    const variant = (await POST(`/admin/Responses(${response.ID})/AdminService.addErrorVariant`, { statusCode: 404 })).data as Row;
    expect(variant.contentType).to.equal('application/soap+xml');
    expect(variant.body as string).to.include('<soapenv:Fault>');
  });

  it('U30: moveUp/moveDown shift a response matching priority', async () => {
    const t = await seedTree('Prio');
    const up = (await POST(`/admin/Responses(${t.response})/AdminService.moveUp`, {})).data as Row;
    expect(up.priority).to.equal(-1);
    await POST(`/admin/Responses(${t.response})/AdminService.moveDown`, {});
    const r = (await POST(`/admin/Responses(${t.response})/AdminService.moveDown`, {})).data as Row;
    expect(r.priority).to.equal(1);
  });

  it('U28: toggleTemplate() flips isTemplate', async () => {
    const t = await seedTree('Tmpl');
    const r1 = (await POST(`/admin/Responses(${t.response})/AdminService.toggleTemplate`, {})).data as Row;
    expect(r1.isTemplate).to.equal(true);
    const r2 = (await POST(`/admin/Responses(${t.response})/AdminService.toggleTemplate`, {})).data as Row;
    expect(r2.isTemplate).to.equal(false);
  });

  it('U04: Projects expose serviceCount / endpointCount / health after READ', async () => {
    const t = await seedTree('Counts');
    const p = (await GET(`/admin/Projects(${t.project})`)).data as {
      serviceCount: number;
      endpointCount: number;
      healthCriticality: number;
      healthText: string;
    };
    expect(p.serviceCount).to.equal(1);
    expect(p.endpointCount).to.equal(1);
    // one draft service → not all live → criticality 2 (neutral), text "0/1 live"
    expect(p.healthCriticality).to.equal(2);
    expect(p.healthText).to.equal('0/1 live');
  });

  it('U04: Services expose endpointCount / responseCount / currentRevision after READ', async () => {
    const t = await seedTree('SvcCounts');
    const s = (await GET(`/admin/Services(${t.service})`)).data as {
      endpointCount: number;
      responseCount: number;
      currentRevision: number;
    };
    expect(s.endpointCount).to.equal(1);
    expect(s.responseCount).to.equal(1);
    expect(s.currentRevision).to.equal(0); // nothing generated yet
    await POST(`/admin/Services(${t.service})/AdminService.generateConfig`, {});
    const s2 = (await GET(`/admin/Services(${t.service})`)).data as { currentRevision: number };
    expect(s2.currentRevision).to.equal(1);
  });

  it('U25: deploy result carries status=live AND statusCriticality=3 (green, no refresh)', async () => {
    const t = await seedTree('GoLive');
    await POST(`/admin/Services(${t.service})/AdminService.generateConfig`, {});
    const deployed = (await POST(`/admin/Services(${t.service})/AdminService.deploy`, {})).data as {
      status: string;
      statusCriticality: number;
    };
    expect(deployed.status).to.equal('live');
    // the action RESULT must already be green, so FE flips the row without a refresh
    expect(deployed.statusCriticality).to.equal(3);
  });

  it('U36: a service exposes a coverage % (endpoints carrying a response)', async () => {
    const t = await seedTree('Cov'); // 1 endpoint, 1 response → 100%
    const s1 = (await GET(`/admin/Services(${t.service})?$select=coverage`)).data as { coverage: number };
    expect(s1.coverage).to.equal(100);
    await POST('/admin/Endpoints', { path: '/empty', method: 'GET', service_ID: t.service }); // 2 ep, 1 rsp
    const s2 = (await GET(`/admin/Services(${t.service})?$select=coverage`)).data as { coverage: number };
    expect(s2.coverage).to.equal(50);
  });

  it('U31: an endpoint exposes its responseCount after READ', async () => {
    const t = await seedTree('EpCount');
    // seedTree creates 1 endpoint with 1 response
    const ep = (await GET(`/admin/Endpoints(${t.endpoint})?$select=responseCount`)).data as { responseCount: number };
    expect(ep.responseCount).to.equal(1);
    await POST('/admin/Responses', { statusCode: 404, endpoint_ID: t.endpoint });
    const ep2 = (await GET(`/admin/Endpoints(${t.endpoint})?$select=responseCount`)).data as { responseCount: number };
    expect(ep2.responseCount).to.equal(2);
  });

  it('U37/U20: a service is deployable only once it has endpoints', async () => {
    // no endpoints yet
    const project = (await POST('/admin/Projects', { name: 'Deployability' })).data as Row;
    const svc = (await POST('/admin/Services', { name: 'empty svc', protocol: 'rest', project_ID: project.ID })).data as Row;
    const before = (await GET(`/admin/Services(${svc.ID})?$select=deployable,deployableText,deployableCriticality`)).data as {
      deployable: boolean; deployableText: string; deployableCriticality: number;
    };
    expect(before.deployable).to.equal(false);
    expect(before.deployableText).to.equal('Add endpoints first');
    expect(before.deployableCriticality).to.equal(2);
    // add an endpoint → becomes deployable
    await POST('/admin/Endpoints', { path: '/x', method: 'GET', service_ID: svc.ID });
    const after = (await GET(`/admin/Services(${svc.ID})?$select=deployable,deployableText,deployableCriticality`)).data as {
      deployable: boolean; deployableText: string; deployableCriticality: number;
    };
    expect(after.deployable).to.equal(true);
    expect(after.deployableText).to.equal('Ready to deploy');
    expect(after.deployableCriticality).to.equal(3);
  });

  it('Vague 3.4: Services expose protocol-aware editorSource / editorLanguage / previewSpec', async () => {
    const project = (await POST('/admin/Projects', { name: 'EditorSrc' })).data as Row;
    const select = '$select=editorSource,editorLanguage,previewSpec';

    // REST → editorSource = spec (JSON), previewSpec = spec, language = json.
    const restSpec = '{"openapi":"3.0.0","info":{"title":"R","version":"1"},"paths":{}}';
    const rest = (await POST('/admin/Services', { name: 'rest svc', protocol: 'rest', spec: restSpec, project_ID: project.ID })).data as Row;
    const r = (await GET(`/admin/Services(${rest.ID})?${select}`)).data as { editorSource: string; editorLanguage: string; previewSpec: string };
    expect(r.editorSource).to.equal(restSpec);
    expect(r.editorLanguage).to.equal('json');
    expect(r.previewSpec).to.equal(restSpec);

    // SOAP → editorSource = wsdl (XML); previewSpec = WSDL→OpenAPI (server-side).
    const wsdl = readFileSync(path.join(process.cwd(), 'test/engine/fixtures/mocks/bank.wsdl'), 'utf8');
    const soap = (await POST('/admin/Services', { name: 'soap svc', protocol: 'soap', wsdl, project_ID: project.ID })).data as Row;
    const s = (await GET(`/admin/Services(${soap.ID})?${select}`)).data as { editorSource: string; editorLanguage: string; previewSpec: string };
    expect(s.editorSource).to.equal(wsdl);
    expect(s.editorLanguage).to.equal('xml');
    expect((JSON.parse(s.previewSpec) as { openapi?: string }).openapi).to.be.a('string'); // converted Swagger doc

    // OData → editorSource = edmx (XML); previewSpec empty (no Swagger for EDMX).
    const edmx = '<?xml version="1.0"?><edmx:Edmx xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"/>';
    const odata = (await POST('/admin/Services', { name: 'odata svc', protocol: 'odata', edmx, project_ID: project.ID })).data as Row;
    const o = (await GET(`/admin/Services(${odata.ID})?${select}`)).data as { editorSource: string; editorLanguage: string; previewSpec: string };
    expect(o.editorSource).to.equal(edmx);
    expect(o.editorLanguage).to.equal('xml');
    expect(o.previewSpec).to.equal('');
  });

  it('U05/U22: Responses expose statusCriticality and delayCriticality virtuals', async () => {
    const t = await seedTree('Crit');
    // FE co-selects the source fields (statusCode/delayMs/fail) with the
    // criticality virtuals via the LineItem/DataPoint annotations.
    const ok = (await GET(`/admin/Responses(${t.response})?$select=statusCode,delayMs,fail,statusCriticality,delayCriticality`)).data as { statusCriticality: number; delayCriticality: number };
    expect(ok.statusCriticality).to.equal(3); // 200 → green
    expect(ok.delayCriticality).to.equal(3); // no fail, no delay → green
    const variant = (await POST(`/admin/Responses(${t.response})/AdminService.addErrorVariant`, { statusCode: 500 })).data as Row;
    const err = (await GET(`/admin/Responses(${variant.ID})?$select=statusCode,statusCriticality`)).data as { statusCriticality: number };
    expect(err.statusCriticality).to.equal(1); // 500 → red
  });
});
