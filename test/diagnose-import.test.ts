import { test } from 'node:test';
import assert from 'node:assert/strict';
// The diagnose helper is a pure (no-UI5) function in the front-end ext layer.
import { diagnose } from '../app/admin/webapp/ext/ImportDiagnoseHandler.js';

test('diagnose detects OpenAPI, counts operations and suggests a name', () => {
  const spec = JSON.stringify({
    openapi: '3.0.0',
    info: { title: 'Widget API' },
    paths: { '/a': { get: {}, post: {} }, '/b': { delete: {} } },
  });
  const r = diagnose(spec);
  assert.equal(r.kind, 'openapi');
  assert.equal(r.operationCount, 3);
  assert.equal(r.suggestedName, 'Widget API');
});

test('diagnose detects a WSDL and counts operations', () => {
  const wsdl =
    '<wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/" name="BankSvc">' +
    '<wsdl:operation name="getBalance"/><wsdl:operation name="transfer"/></wsdl:definitions>';
  const r = diagnose(wsdl);
  assert.equal(r.kind, 'wsdl');
  assert.ok(r.operationCount >= 2);
});

test('diagnose detects an EDMX and counts entity sets', () => {
  const edmx =
    '<edmx:Edmx xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"><Schema Namespace="nw">' +
    '<EntitySet Name="Customers"/><EntitySet Name="Orders"/></Schema></edmx:Edmx>';
  const r = diagnose(edmx);
  assert.equal(r.kind, 'edmx');
  assert.ok(r.operationCount >= 2);
});

test('diagnose returns unknown for prose', () => {
  assert.equal(diagnose('just some text').kind, 'unknown');
});
