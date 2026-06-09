import cds from '@sap/cds';
import { describe, it } from 'node:test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Make `deploy` write the Imposter config-dir into a temp folder we can inspect.
const CONFIG_DIR = mkdtempSync(join(tmpdir(), 'imp-test-'));
process.env.IMPOSTER_CONFIG_DIR = CONFIG_DIR;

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
});
