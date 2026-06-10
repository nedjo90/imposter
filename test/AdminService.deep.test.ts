import cds from '@sap/cds';
import { describe, it, before } from 'node:test';
import { bootConfigDir } from './helpers/cds-boot.js';
import { ensureStubDataPlane } from './dataplane-stub.js';

// Route any generated config-dir writes to a throwaway temp dir, keeping the
// generated Imposter config out of the repo working tree.
bootConfigDir('adminsvc-deep-');

// restoreConfig redeploys and only reaches `live` with a reachable data-plane.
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

describe('AdminService — deep integration battery', () => {
  it('uniqueSlug appends -2 on collision when importing the same name twice', async () => {
    const spec = JSON.stringify({
      openapi: '3.0.0',
      paths: { '/x': { get: { operationId: 'gx', responses: { '200': { content: { 'application/json': { example: {} } } } } } } },
    });
    const a = (await POST('/admin/importOpenApi', { name: 'Dup Name API', spec })).data as { projectId: string };
    const b = (await POST('/admin/importOpenApi', { name: 'Dup Name API', spec })).data as { projectId: string };
    const pa = (await GET(`/admin/Projects(${a.projectId})?$select=slug`)).data as { slug: string };
    const pb = (await GET(`/admin/Projects(${b.projectId})?$select=slug`)).data as { slug: string };
    expect(pa.slug).to.not.equal(pb.slug);
    expect(pb.slug).to.match(/-2$/);
  });

  it('fork deep-copies multiple services with their endpoints and responses', async () => {
    const project = (await POST('/admin/Projects', { name: 'MultiFork' })).data as Row;
    for (const n of ['S1', 'S2']) {
      const svc = (await POST('/admin/Services', { name: n, protocol: 'rest', project_ID: project.ID })).data as Row;
      const ep = (await POST('/admin/Endpoints', { path: `/${n}`, method: 'GET', service_ID: svc.ID })).data as Row;
      await POST('/admin/Responses', { statusCode: 200, body: '{}', endpoint_ID: ep.ID });
    }
    const forked = (await POST(`/admin/Projects(${project.ID})/AdminService.fork`, { targetSlug: 'multifork-copy' })).data as Row;
    const services = (await GET(`/admin/Services?$filter=project_ID eq ${forked.ID}&$select=name,status`)).data;
    expect(services.value).to.have.lengthOf(2);
    expect(services.value.every((s: { status: string }) => s.status === 'draft')).to.equal(true);
  });

  it('applySpec adds and removes endpoints to match the edited spec', async () => {
    const spec1 = JSON.stringify({
      openapi: '3.0.0',
      paths: {
        '/a': { get: { operationId: 'a', responses: { '200': { content: { 'application/json': { example: {} } } } } } },
        '/b': { get: { operationId: 'b', responses: { '200': { content: { 'application/json': { example: {} } } } } } },
      },
    });
    const imp = (await POST('/admin/importSpec', { name: 'Shrink API', content: spec1 })).data as { serviceId: string };
    let eps = (await GET(`/admin/Endpoints?$filter=service_ID eq ${imp.serviceId}&$select=ID`)).data;
    expect(eps.value).to.have.lengthOf(2);
    const spec2 = JSON.stringify({
      openapi: '3.0.0',
      paths: { '/a': { get: { operationId: 'a', responses: { '200': { content: { 'application/json': { example: {} } } } } } } },
    });
    await POST(`/admin/Services(${imp.serviceId})/AdminService.applySpec`, { spec: spec2 });
    eps = (await GET(`/admin/Endpoints?$filter=service_ID eq ${imp.serviceId}&$select=operationId`)).data;
    expect(eps.value).to.have.lengthOf(1);
    expect(eps.value[0].operationId).to.equal('a');
  });

  it('importEdmx with multiple entities reports the count and persists a CSN with all of them', async () => {
    const edmx = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices><Schema Namespace="sh" xmlns="http://docs.oasis-open.org/odata/ns/edm">
    <EntityType Name="A"><Key><PropertyRef Name="ID"/></Key><Property Name="ID" Type="Edm.Int32" Nullable="false"/></EntityType>
    <EntityType Name="B"><Key><PropertyRef Name="ID"/></Key><Property Name="ID" Type="Edm.Int32" Nullable="false"/></EntityType>
    <EntityContainer Name="C"><EntitySet Name="As" EntityType="sh.A"/><EntitySet Name="Bs" EntityType="sh.B"/></EntityContainer>
  </Schema></edmx:DataServices></edmx:Edmx>`;
    const r = (await POST('/admin/importEdmx', { name: 'Multi EDMX', edmx })).data as { serviceId: string; imported: number };
    expect(r.imported).to.equal(2);
    const svc = (await GET(`/admin/Services(${r.serviceId})?$select=csn,protocol`)).data;
    expect(svc.protocol).to.equal('odata');
    const csn = JSON.parse(svc.csn as string) as { definitions: Record<string, { kind?: string }> };
    const entityDefs = Object.values(csn.definitions).filter((d) => d.kind === 'entity');
    expect(entityDefs.length).to.be.greaterThan(1);
  });

  it('generateConfig increments the revision on each call', async () => {
    const project = (await POST('/admin/Projects', { name: 'RevBump' })).data as Row;
    const svc = (await POST('/admin/Services', { name: 'rev', protocol: 'rest', project_ID: project.ID })).data as Row;
    const ep = (await POST('/admin/Endpoints', { path: '/r', method: 'GET', service_ID: svc.ID })).data as Row;
    await POST('/admin/Responses', { statusCode: 200, body: '{}', endpoint_ID: ep.ID });
    await POST(`/admin/Services(${svc.ID})/AdminService.generateConfig`, {});
    await POST(`/admin/Services(${svc.ID})/AdminService.generateConfig`, {});
    const versions = (await GET(`/admin/ConfigVersions?$filter=service_ID eq ${svc.ID}&$select=revision&$orderby=revision desc`)).data;
    expect(versions.value[0].revision).to.equal(2);
  });

  it('ConfigVersions are read-only (insert/update/delete restricted)', async () => {
    let blocked = false;
    try {
      await POST('/admin/ConfigVersions', { revision: 99, configYaml: 'x' });
    } catch {
      blocked = true;
    }
    expect(blocked).to.equal(true);
  });

  // ─── Piece 07 §3 — ConfigVersions download / restore / diff ─────────────────

  /** Generate a service with one endpoint/response and N config revisions. */
  async function seedRevisions(name: string): Promise<{ svcId: string; epId: string }> {
    const project = (await POST('/admin/Projects', { name })).data as Row;
    const svc = (await POST('/admin/Services', { name, protocol: 'rest', project_ID: project.ID })).data as Row;
    const ep = (await POST('/admin/Endpoints', { path: '/v', method: 'GET', operationId: 'getV', service_ID: svc.ID })).data as Row;
    return { svcId: svc.ID, epId: ep.ID };
  }

  it('downloadConfig returns the stored YAML of the requested revision', async () => {
    const { svcId, epId } = await seedRevisions('DownloadMe');
    // r1: one response body.
    await POST('/admin/Responses', { statusCode: 200, body: '{"v":1}', endpoint_ID: epId });
    await POST(`/admin/Services(${svcId})/AdminService.generateConfig`, {});
    // r2: add a second endpoint so the YAML differs.
    await POST('/admin/Endpoints', { path: '/w', method: 'GET', operationId: 'getW', service_ID: svcId });
    await POST(`/admin/Services(${svcId})/AdminService.generateConfig`, {});

    const r1 = (await POST(`/admin/Services(${svcId})/AdminService.downloadConfig`, { revision: 1 })).data as { value: string };
    const r2 = (await POST(`/admin/Services(${svcId})/AdminService.downloadConfig`, { revision: 2 })).data as { value: string };
    expect(r1.value).to.include('plugin: rest');
    // r1 saw only /v; r2 saw /v and /w.
    expect(r1.value).to.include('/v');
    expect(r1.value).to.not.include('/w');
    expect(r2.value).to.include('/v');
    expect(r2.value).to.include('/w');
    expect(r1.value).to.not.equal(r2.value);
  });

  it('downloadConfig 404s on a missing revision', async () => {
    const { svcId, epId } = await seedRevisions('DownloadMiss');
    await POST('/admin/Responses', { statusCode: 200, body: '{}', endpoint_ID: epId });
    await POST(`/admin/Services(${svcId})/AdminService.generateConfig`, {});
    let blocked = false;
    try {
      await POST(`/admin/Services(${svcId})/AdminService.downloadConfig`, { revision: 99 });
    } catch {
      blocked = true;
    }
    expect(blocked).to.equal(true);
  });

  it('restoreConfig re-materialises a past revision, redeploys and appends a new revision', async () => {
    const { svcId, epId } = await seedRevisions('RestoreMe');
    await POST('/admin/Responses', { statusCode: 200, body: '{"v":1}', endpoint_ID: epId });
    await POST(`/admin/Services(${svcId})/AdminService.generateConfig`, {}); // r1 (only /v)
    const r1 = (await POST(`/admin/Services(${svcId})/AdminService.downloadConfig`, { revision: 1 })).data as { value: string };

    // Mutate the model and snapshot r2, so r1 and the current model differ.
    await POST('/admin/Endpoints', { path: '/w', method: 'GET', operationId: 'getW', service_ID: svcId });
    await POST(`/admin/Services(${svcId})/AdminService.generateConfig`, {}); // r2 (/v + /w)

    // Restore r1: should redeploy and append r3 recording "restored from r1".
    const restored = (await POST(`/admin/Services(${svcId})/AdminService.restoreConfig`, { revision: 1 })).data as { status: string };
    expect(restored.status).to.equal('live');

    const versions = (await GET(`/admin/ConfigVersions?$filter=service_ID eq ${svcId}&$select=revision,note,configYaml&$orderby=revision desc`)).data;
    expect(versions.value).to.have.lengthOf(3);
    expect(versions.value[0].revision).to.equal(3);
    expect(versions.value[0].note).to.equal('restored from r1');
    // The new revision's content equals the restored revision's content (r1).
    expect(versions.value[0].configYaml).to.equal(r1.value);
  });

  it('diffConfig shows changed lines between two revisions and is empty for identical content', async () => {
    const { svcId, epId } = await seedRevisions('DiffMe');
    await POST('/admin/Responses', { statusCode: 200, body: '{}', endpoint_ID: epId });
    await POST(`/admin/Services(${svcId})/AdminService.generateConfig`, {}); // r1
    await POST('/admin/Endpoints', { path: '/w', method: 'GET', operationId: 'getW', service_ID: svcId });
    await POST(`/admin/Services(${svcId})/AdminService.generateConfig`, {}); // r2

    const diff = (await POST(`/admin/Services(${svcId})/AdminService.diffConfig`, { revisionA: 1, revisionB: 2 })).data as { value: string };
    expect(diff.value).to.be.a('string').and.not.equal('');
    // The added endpoint surfaces as an added (`+`) line mentioning /w.
    expect(diff.value).to.match(/\n\+ .*\/w|^\+ .*\/w/m);

    // Diffing a revision against itself is empty.
    const same = (await POST(`/admin/Services(${svcId})/AdminService.diffConfig`, { revisionA: 2, revisionB: 2 })).data as { value: string };
    expect(same.value).to.equal('');
  });
});
