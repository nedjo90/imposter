import cds from '@sap/cds';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bootConfigDir } from './helpers/cds-boot.js';

// Route any generated config-dir writes to a throwaway temp dir, keeping the
// generated Imposter config out of the repo working tree.
bootConfigDir('adminsvc-soap-');

const api = cds.test(__dirname + '/..');
const { GET, POST, expect } = api;
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

const bankWsdl = readFileSync(path.join(process.cwd(), 'test/engine/fixtures/mocks/bank.wsdl'), 'utf8');

interface ImportRes {
  projectId: string;
  serviceId: string;
  imported: number;
}

describe('AdminService — SOAP/WSDL support', () => {
  it('importWsdl creates a SOAP service, stores the WSDL and derives endpoints', async () => {
    const res = (await POST('/admin/importWsdl', { name: 'Bank SOAP', wsdl: bankWsdl })).data as ImportRes;
    expect(res.imported).to.equal(2); // getBalance + transfer

    const service = (await GET(`/admin/Services(${res.serviceId})?$select=protocol,source,wsdl,basePath`)).data;
    expect(service.protocol).to.equal('soap');
    expect(service.source).to.equal('wsdl');
    expect(service.wsdl).to.be.a('string');
    expect(service.wsdl).to.include('BankSvc');
    expect(service.basePath).to.equal('/soap/bank');

    const endpoints = (await GET(`/admin/Endpoints?$filter=service_ID eq ${res.serviceId}&$select=operationId,method`)).data;
    expect(endpoints.value).to.have.lengthOf(2);
    expect(endpoints.value.every((e: { method: string }) => e.method === 'POST')).to.equal(true);
    expect(endpoints.value.map((e: { operationId: string }) => e.operationId).sort()).to.deep.equal([
      'getBalance',
      'transfer',
    ]);
  });

  it('importSpec auto-detects a WSDL and routes to the SOAP importer', async () => {
    const res = (await POST('/admin/importSpec', { name: 'Sniffed SOAP', content: bankWsdl })).data as ImportRes;
    const service = (await GET(`/admin/Services(${res.serviceId})?$select=protocol`)).data;
    expect(service.protocol).to.equal('soap');
  });

  it('convertWsdlToOpenApi returns an OpenAPI doc with one path per operation', async () => {
    const out = (await POST('/admin/convertWsdlToOpenApi', { wsdl: bankWsdl })).data as { value: string };
    const doc = JSON.parse(out.value) as { openapi: string; paths: Record<string, unknown>; info: { title: string } };
    expect(doc.openapi).to.equal('3.0.0');
    expect(doc.info.title).to.equal('BankSvc');
    expect(Object.keys(doc.paths).sort()).to.deep.equal(['/getBalance', '/transfer']);
  });

  it('applyWsdl re-derives the endpoints from an edited WSDL', async () => {
    const created = (await POST('/admin/importWsdl', { name: 'Editable SOAP', wsdl: bankWsdl })).data as ImportRes;
    const petWsdl = readFileSync(path.join(process.cwd(), 'test/engine/fixtures/mocks/pet.wsdl'), 'utf8');
    await POST(`/admin/Services(${created.serviceId})/AdminService.applyWsdl`, { wsdl: petWsdl });
    const endpoints = (await GET(`/admin/Endpoints?$filter=service_ID eq ${created.serviceId}&$select=operationId`)).data;
    expect(endpoints.value.map((e: { operationId: string }) => e.operationId).sort()).to.deep.equal(['getPet']);
    const svc = (await GET(`/admin/Services(${created.serviceId})?$select=wsdl,basePath`)).data;
    expect(svc.basePath).to.equal('/soap/pet');
    expect(svc.wsdl).to.include('PetSvc');
  });

  it('generateConfig produces an Imposter SOAP config (plugin: soap) for a WSDL service', async () => {
    const created = (await POST('/admin/importWsdl', { name: 'Gen SOAP', wsdl: bankWsdl })).data as ImportRes;
    await POST(`/admin/Services(${created.serviceId})/AdminService.generateConfig`, {});
    const versions = (await GET(`/admin/ConfigVersions?$filter=service_ID eq ${created.serviceId}&$select=configYaml,revision`)).data;
    expect(versions.value).to.have.lengthOf(1);
    const yaml = versions.value[0].configYaml as string;
    expect(yaml).to.include('plugin: soap');
    expect(yaml).to.include('wsdlFile');
    expect(yaml).to.include('getBalance');
    expect(yaml).to.include('transfer');
  });

  it('rejects a WSDL with no operations', async () => {
    let rejected = false;
    try {
      await POST('/admin/importWsdl', { name: 'Empty', wsdl: '<definitions xmlns="http://schemas.xmlsoap.org/wsdl/"/>' });
    } catch {
      rejected = true;
    }
    expect(rejected).to.equal(true);
  });
});
