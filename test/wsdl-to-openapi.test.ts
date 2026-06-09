import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseWsdl, wsdlToOpenApi } from '../srv/lib/wsdl-to-openapi.js';

const root = process.cwd();
const read = (p: string): string => readFileSync(path.join(root, p), 'utf8');
const petService = read('deploy/imposter/config/petservice.wsdl'); // urn:petsoap, getPet, /m/petsoap
const pet = read('test/engine/fixtures/mocks/pet.wsdl'); // urn:petsvc, getPet, /soap/pet
const bank = read('test/engine/fixtures/mocks/bank.wsdl'); // urn:bank, getBalance+transfer, /soap/bank

test('parseWsdl extracts service, path, SOAP version and operations (pet)', () => {
  const info = parseWsdl(petService);
  assert.equal(info.serviceName, 'PetService');
  assert.equal(info.path, '/m/petsoap');
  assert.equal(info.soapVersion, '1.1');
  assert.deepEqual(
    info.operations.map((o) => o.name),
    ['getPet'],
  );
  assert.equal(info.operations[0].soapAction, 'urn:petsoap:getPet');
  assert.equal(info.targetNamespace, 'urn:petsoap');
});

test('parseWsdl handles a multi-operation WSDL with SOAPActions (bank)', () => {
  const info = parseWsdl(bank);
  assert.equal(info.serviceName, 'BankSvc');
  assert.equal(info.path, '/soap/bank');
  assert.deepEqual(
    info.operations.map((o) => o.name).sort(),
    ['getBalance', 'transfer'],
  );
  const actions = Object.fromEntries(info.operations.map((o) => [o.name, o.soapAction]));
  assert.equal(actions.getBalance, 'urn:bank:getBalance');
  assert.equal(actions.transfer, 'urn:bank:transfer');
});

test('wsdlToOpenApi emits a valid OpenAPI 3.0 doc with one POST path per operation', () => {
  const doc = wsdlToOpenApi(bank) as {
    openapi: string;
    info: { title: string; description: string };
    paths: Record<string, { post: { summary: string; requestBody: { content: Record<string, unknown> } } }>;
  };
  assert.equal(doc.openapi, '3.0.0');
  assert.equal(doc.info.title, 'BankSvc');
  assert.deepEqual(Object.keys(doc.paths).sort(), ['/getBalance', '/transfer']);
  const op = doc.paths['/getBalance'].post;
  assert.equal(op.summary, 'getBalance');
  assert.ok('text/xml' in op.requestBody.content); // SOAP 1.1 → text/xml
  assert.match(doc.info.description, /\/soap\/bank/);
});

test('pet.wsdl (prefixed wsdl:/soap:) converts to a single getPet operation', () => {
  const doc = wsdlToOpenApi(pet) as { paths: Record<string, unknown> };
  assert.deepEqual(Object.keys(doc.paths), ['/getPet']);
});

test('detects SOAP 1.2 from the binding transport (application/soap+xml)', () => {
  const wsdl12 = `<?xml version="1.0"?>
  <wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
    xmlns:soap12="http://schemas.xmlsoap.org/wsdl/soap12/"
    xmlns:tns="urn:s12" targetNamespace="urn:s12" name="S12">
    <wsdl:binding name="B" type="tns:PT">
      <soap12:binding transport="http://www.w3.org/2003/05/soap/bindings/HTTP/" style="document"/>
      <wsdl:operation name="ping">
        <soap12:operation soapAction="urn:s12:ping"/>
      </wsdl:operation>
    </wsdl:binding>
    <wsdl:service name="S12">
      <wsdl:port name="P" binding="tns:B"><soap12:address location="http://h/s12"/></wsdl:port>
    </wsdl:service>
  </wsdl:definitions>`;
  const info = parseWsdl(wsdl12);
  assert.equal(info.soapVersion, '1.2');
  const doc = wsdlToOpenApi(wsdl12) as { paths: Record<string, { post: { requestBody: { content: Record<string, unknown> } } }> };
  assert.ok('application/soap+xml' in doc.paths['/ping'].post.requestBody.content);
});

test('an empty / non-WSDL string degrades gracefully (no throw, no operations)', () => {
  const info = parseWsdl('<nope/>');
  assert.equal(info.operations.length, 0);
  const doc = wsdlToOpenApi('<nope/>') as { openapi: string; paths: Record<string, unknown> };
  assert.equal(doc.openapi, '3.0.0');
  assert.equal(Object.keys(doc.paths).length, 0);
});
