import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectSpecKind } from '../srv/lib/detect.js';

test('detects OData EDMX documents', () => {
  assert.equal(detectSpecKind('<edmx:Edmx Version="4.0">...</edmx:Edmx>'), 'edmx');
  assert.equal(detectSpecKind('  <?xml version="1.0"?>\n<edmx:Edmx>'), 'edmx');
  assert.equal(detectSpecKind('<Schema Namespace="x"><EntityType Name="Y"/></Schema>'), 'edmx');
});

test('detects OpenAPI / Swagger documents (JSON and YAML)', () => {
  assert.equal(detectSpecKind('{"openapi":"3.0.0","paths":{}}'), 'openapi');
  assert.equal(detectSpecKind('{ "swagger": "2.0" }'), 'openapi');
  assert.equal(detectSpecKind('openapi: 3.0.0\npaths: {}'), 'openapi');
  assert.equal(detectSpecKind('swagger: "2.0"'), 'openapi');
});

test('returns unknown for unrecognised content', () => {
  assert.equal(detectSpecKind('just some prose'), 'unknown');
  assert.equal(detectSpecKind('{"foo":"bar"}'), 'unknown');
});

test('handles empty / whitespace-only input', () => {
  assert.equal(detectSpecKind(''), 'unknown');
  assert.equal(detectSpecKind('   \n\t  '), 'unknown');
});

test('detects a WSDL/SOAP document (1.1 and 2.0)', () => {
  const wsdl11 =
    '<?xml version="1.0"?>\n<wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/">' +
    '<wsdl:service name="X"/></wsdl:definitions>';
  assert.equal(detectSpecKind(wsdl11), 'wsdl');
  const wsdl20 = '<description xmlns="http://www.w3.org/ns/wsdl"><service/></description>';
  assert.equal(detectSpecKind(wsdl20), 'wsdl');
});

test('detects OpenAPI even with leading whitespace / BOM-like padding and YAML comments', () => {
  assert.equal(detectSpecKind('\n\n   {"openapi":"3.1.0","paths":{}}'), 'openapi');
  assert.equal(detectSpecKind('# my api\n\nopenapi: 3.0.1\npaths: {}'), 'openapi');
});

test('detects EDMX regardless of element casing / attributes', () => {
  assert.equal(
    detectSpecKind('<edmx:Edmx xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx" Version="4.01">'),
    'edmx',
  );
});
