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
