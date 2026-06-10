import cds from '@sap/cds';
import { describe, it, before } from 'node:test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureStubDataPlane } from './dataplane-stub.js';

// Make `deploy` write the Imposter config-dir into a temp folder we can inspect.
const CONFIG_DIR = mkdtempSync(join(tmpdir(), 'imp-test-'));
process.env.IMPOSTER_CONFIG_DIR = CONFIG_DIR;

// deploy → live only with a reachable data-plane (IMPOSTER_URL).
before(async () => { await ensureStubDataPlane(); });

const api = cds.test(__dirname + '/..');
const { GET, POST, expect } = api;
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

interface Created {
  ID: string;
  slug?: string;
  status?: string;
  name?: string;
}

describe('AdminService', () => {
  it('serves the Projects entity set', async () => {
    const { data } = await GET('/admin/Projects');
    expect(data.value).to.be.an('array');
  });

  it('derives a slug from the name on create', async () => {
    const { data } = await POST('/admin/Projects', { name: 'My Cool API' });
    expect(data.slug).to.equal('my-cool-api');
  });

  it('keeps an explicitly provided slug', async () => {
    const { data } = await POST('/admin/Projects', { name: 'Other', slug: 'custom-slug' });
    expect(data.slug).to.equal('custom-slug');
  });

  it('generateConfig snapshots a version, deploy marks the service live', async () => {
    const project = (await POST('/admin/Projects', { name: 'Pet Project' })).data as Created;
    const service = (
      await POST('/admin/Services', { name: 'Pet Store', protocol: 'rest', project_ID: project.ID })
    ).data as Created;
    const endpoint = (
      await POST('/admin/Endpoints', {
        path: '/pets',
        method: 'GET',
        operationId: 'listPets',
        service_ID: service.ID,
      })
    ).data as Created;
    await POST('/admin/Responses', {
      statusCode: 200,
      contentType: 'application/json',
      body: '[{"id":1}]',
      endpoint_ID: endpoint.ID,
    });

    const generated = (await POST(`/admin/Services(${service.ID})/AdminService.generateConfig`, {}))
      .data as Created;
    expect(generated.ID).to.equal(service.ID);

    const versions = (
      await GET(`/admin/ConfigVersions?$filter=service_ID eq ${service.ID}&$select=revision,note`)
    ).data;
    expect(versions.value).to.have.lengthOf(1);
    expect(versions.value[0].revision).to.equal(1);

    const deployed = (await POST(`/admin/Services(${service.ID})/AdminService.deploy`, {}))
      .data as Created;
    expect(deployed.status).to.equal('live');

    // deploy must have written a valid Imposter config-dir for the service
    const configYaml = readFileSync(join(CONFIG_DIR, 'pet-store', 'pet-store-config.yaml'), 'utf8');
    expect(configYaml).to.include('plugin: rest');
    expect(configYaml).to.include('/m/pet-store');
    expect(configYaml).to.include('/pets');
  });

  it('forks a project with its services under a new slug', async () => {
    const project = (await POST('/admin/Projects', { name: 'Forkable' })).data as Created;
    await POST('/admin/Services', { name: 'Svc A', protocol: 'rest', project_ID: project.ID });

    const forked = (
      await POST(`/admin/Projects(${project.ID})/AdminService.fork`, { targetSlug: 'forked-copy' })
    ).data as Created;
    expect(forked.ID).to.be.a('string');

    const services = (
      await GET(`/admin/Services?$filter=project_ID eq ${forked.ID}&$select=name`)
    ).data;
    expect(services.value).to.have.lengthOf(1);
    expect(services.value[0].name).to.equal('Svc A');
  });

  it('imports an OpenAPI spec into a project, endpoints and responses', async () => {
    const spec = JSON.stringify({
      openapi: '3.0.0',
      info: { title: 'Widget API', version: '1.0.0' },
      paths: {
        '/widgets': {
          get: {
            operationId: 'listWidgets',
            responses: { '200': { content: { 'application/json': { example: [{ id: 1 }] } } } },
          },
        },
        '/widgets/{id}': {
          get: {
            operationId: 'getWidget',
            responses: { '200': { content: { 'application/json': { example: { id: 1 } } } } },
          },
          delete: { responses: {} }, // skipped: no responses defined
        },
      },
    });

    const result = (await POST('/admin/importOpenApi', { name: 'Widget API', spec })).data as {
      projectId: string;
      serviceId: string;
      imported: number;
      skipped: number;
    };
    expect(result.imported).to.equal(2);
    expect(result.skipped).to.equal(1);
    expect(result.projectId).to.be.a('string');

    const endpoints = (
      await GET(`/admin/Endpoints?$filter=service_ID eq ${result.serviceId}&$select=operationId`)
    ).data;
    expect(endpoints.value).to.have.lengthOf(2);

    const responses = (
      await GET(`/admin/Responses?$filter=endpoint_ID eq ${endpoints.value[0].ID}&$select=body`)
    ).data;
    expect(responses.value).to.have.lengthOf(1);

    // the original spec is persisted on the service (for the API reference view)
    const service = (await GET(`/admin/Services(${result.serviceId})?$select=spec,source`)).data;
    expect(service.source).to.equal('openapi');
    expect(service.spec).to.be.a('string');
    expect(JSON.parse(service.spec).openapi).to.equal('3.0.0');
  });

  it('rejects an import without a valid OpenAPI document', async () => {
    let rejected = false;
    try {
      await POST('/admin/importOpenApi', { name: 'Bad', spec: 'not-a-spec' });
    } catch {
      rejected = true;
    }
    expect(rejected).to.equal(true);
  });

  it('imports an EDMX document into an OData service with a persisted CSN', async () => {
    const edmx = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="nw" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Customer">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID" Type="Edm.Int32" Nullable="false"/>
        <Property Name="name" Type="Edm.String"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Customers" EntityType="nw.Customer"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

    const result = (await POST('/admin/importEdmx', { name: 'Northwind', edmx })).data as {
      serviceId: string;
      imported: number;
    };
    expect(result.imported).to.equal(1);

    const service = (
      await GET(`/admin/Services(${result.serviceId})?$select=protocol,source,csn`)
    ).data;
    expect(service.protocol).to.equal('odata');
    expect(service.source).to.equal('edmx');
    expect(service.csn).to.be.a('string');
    expect(JSON.parse(service.csn).definitions).to.be.an('object');
  });

  it('rejects an EDMX import with no entities', async () => {
    const emptyEdmx =
      '<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">' +
      '<edmx:DataServices/></edmx:Edmx>';
    let rejected = false;
    try {
      await POST('/admin/importEdmx', { name: 'Empty', edmx: emptyEdmx });
    } catch {
      rejected = true;
    }
    expect(rejected).to.equal(true);
  });

  it('importSpec auto-detects the document kind and routes', async () => {
    const openapi = JSON.stringify({
      openapi: '3.0.0',
      paths: {
        '/x': {
          get: { operationId: 'getX', responses: { '200': { content: { 'application/json': { example: {} } } } } },
        },
      },
    });
    const rest = (await POST('/admin/importSpec', { name: 'Sniffed REST', content: openapi })).data as {
      imported: number;
    };
    expect(rest.imported).to.equal(1);

    const edmx = `<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
      <edmx:DataServices><Schema Namespace="s" xmlns="http://docs.oasis-open.org/odata/ns/edm">
        <EntityType Name="Thing"><Key><PropertyRef Name="ID"/></Key>
          <Property Name="ID" Type="Edm.Int32" Nullable="false"/></EntityType>
        <EntityContainer Name="C"><EntitySet Name="Things" EntityType="s.Thing"/></EntityContainer>
      </Schema></edmx:DataServices></edmx:Edmx>`;
    const odata = (await POST('/admin/importSpec', { name: 'Sniffed OData', content: edmx })).data as {
      serviceId: string;
    };
    const service = (await GET(`/admin/Services(${odata.serviceId})?$select=protocol`)).data;
    expect(service.protocol).to.equal('odata');
  });

  it('importSpec accepts a YAML OpenAPI document (not just JSON)', async () => {
    const yaml = [
      'openapi: 3.0.0',
      'info:',
      '  title: YAML API',
      '  version: 1.0.0',
      'paths:',
      '  /ping:',
      '    get:',
      '      operationId: ping',
      '      responses:',
      "        '200':",
      '          content:',
      '            application/json:',
      '              example:',
      '                ok: true',
    ].join('\n');
    const result = (await POST('/admin/importSpec', { name: 'YAML API', content: yaml })).data as {
      imported: number;
    };
    expect(result.imported).to.equal(1);
  });

  it('applySpec re-derives endpoints + responses from an edited spec', async () => {
    const spec1 = JSON.stringify({
      openapi: '3.0.0',
      paths: {
        '/a': { get: { operationId: 'getA', responses: { '200': { content: { 'application/json': { example: {} } } } } } },
      },
    });
    const imported = (await POST('/admin/importSpec', { name: 'Editable API', content: spec1 })).data as {
      serviceId: string;
    };

    const spec2 = JSON.stringify({
      openapi: '3.0.0',
      paths: {
        '/a': { get: { operationId: 'getA', responses: { '200': { content: { 'application/json': { example: {} } } } } } },
        '/b': { post: { operationId: 'postB', responses: { '201': { content: { 'application/json': { example: {} } } } } } },
      },
    });
    await POST(`/admin/Services(${imported.serviceId})/AdminService.applySpec`, { spec: spec2 });

    const endpoints = (
      await GET(`/admin/Endpoints?$filter=service_ID eq ${imported.serviceId}&$select=operationId`)
    ).data;
    expect(endpoints.value).to.have.lengthOf(2);
    expect(endpoints.value.map((e: { operationId: string }) => e.operationId).sort()).to.deep.equal([
      'getA',
      'postB',
    ]);

    const svc = (await GET(`/admin/Services(${imported.serviceId})?$select=spec`)).data;
    expect(JSON.parse(svc.spec).paths['/b']).to.be.an('object');
  });
});
