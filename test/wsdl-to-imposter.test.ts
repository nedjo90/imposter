import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildSoapConfig } from '../srv/lib/wsdl-to-imposter.js';

const root = process.cwd();
const read = (p: string): string => readFileSync(path.join(root, p), 'utf8');

const pet = read('test/engine/fixtures/mocks/pet.wsdl');  // 1 op: getPet
const bank = read('test/engine/fixtures/mocks/bank.wsdl'); // 2 ops: getBalance, transfer

// ─── plugin field ─────────────────────────────────────────────────────────────

test('config.plugin is "soap"', () => {
  const { config } = buildSoapConfig('pet', pet);
  assert.equal(config.plugin, 'soap');
});

// ─── wsdlFile field ───────────────────────────────────────────────────────────

test('wsdlFile defaults to <slug>.wsdl', () => {
  const { config } = buildSoapConfig('pet', pet);
  assert.equal(config.wsdlFile, 'pet.wsdl');
});

test('wsdlFile honours opts.wsdlFileName override', () => {
  const { config } = buildSoapConfig('pet', pet, { wsdlFileName: 'custom-pet.wsdl' });
  assert.equal(config.wsdlFile, 'custom-pet.wsdl');
});

// ─── resources (one per operation) ───────────────────────────────────────────

test('pet.wsdl produces exactly one resource for getPet', () => {
  const { config } = buildSoapConfig('pet', pet);
  assert.equal(config.resources.length, 1);
  assert.equal(config.resources[0].operation, 'getPet');
});

test('bank.wsdl produces two resources with correct operation names', () => {
  const { config } = buildSoapConfig('bank', bank);
  assert.equal(config.resources.length, 2);
  const names = config.resources.map((r) => r.operation).sort();
  assert.deepEqual(names, ['getBalance', 'transfer']);
});

test('each resource response.file matches responses/<operation>-response.xml', () => {
  const { config } = buildSoapConfig('bank', bank);
  for (const resource of config.resources) {
    assert.equal(resource.response.file, `responses/${resource.operation}-response.xml`);
  }
});

// ─── generated files ──────────────────────────────────────────────────────────

test('files includes the WSDL itself as the first entry', () => {
  const { files } = buildSoapConfig('pet', pet);
  assert.equal(files[0].path, 'pet.wsdl');
  assert.equal(files[0].content, pet);
});

test('files contains exactly 1 + <ops> entries (wsdl + one xml per operation)', () => {
  const petResult = buildSoapConfig('pet', pet);
  // 1 WSDL + 1 operation
  assert.equal(petResult.files.length, 2);

  const bankResult = buildSoapConfig('bank', bank);
  // 1 WSDL + 2 operations
  assert.equal(bankResult.files.length, 3);
});

test('each xml response file path aligns with the matching resource', () => {
  const { config, files } = buildSoapConfig('bank', bank);
  for (const resource of config.resources) {
    const xmlFile = files.find((f) => f.path === resource.response.file);
    assert.ok(xmlFile !== undefined, `response file for ${resource.operation} missing`);
  }
});

// ─── SOAP 1.1 envelope namespace ──────────────────────────────────────────────

test('response envelopes use SOAP 1.1 namespace for pet.wsdl', () => {
  const { files } = buildSoapConfig('pet', pet);
  const xml = files.find((f) => f.path === 'responses/getPet-response.xml');
  assert.ok(xml !== undefined, 'getPet response file missing');
  assert.match(xml.content, /http:\/\/schemas\.xmlsoap\.org\/soap\/envelope\//);
});

test('response envelopes use SOAP 1.1 namespace for bank.wsdl', () => {
  const { files } = buildSoapConfig('bank', bank);
  for (const f of files.filter((f) => f.path.endsWith('-response.xml'))) {
    assert.match(f.content, /http:\/\/schemas\.xmlsoap\.org\/soap\/envelope\//);
  }
});

// ─── envelope body content ────────────────────────────────────────────────────

test('envelope body contains <operationResponse/> element', () => {
  const { files } = buildSoapConfig('pet', pet);
  const xml = files.find((f) => f.path === 'responses/getPet-response.xml');
  assert.ok(xml !== undefined);
  assert.match(xml.content, /<getPetResponse\/>/);
});

test('bank envelopes each carry their own operationResponse element', () => {
  const { files } = buildSoapConfig('bank', bank);
  const gb = files.find((f) => f.path === 'responses/getBalance-response.xml');
  const tr = files.find((f) => f.path === 'responses/transfer-response.xml');
  assert.ok(gb !== undefined);
  assert.ok(tr !== undefined);
  assert.match(gb.content, /<getBalanceResponse\/>/);
  assert.match(tr.content, /<transferResponse\/>/);
});

// ─── opts.wsdlFileName propagates into files[] ────────────────────────────────

test('custom wsdlFileName appears in files[] at index 0', () => {
  const { files } = buildSoapConfig('pet', pet, { wsdlFileName: 'override.wsdl' });
  assert.equal(files[0].path, 'override.wsdl');
});
