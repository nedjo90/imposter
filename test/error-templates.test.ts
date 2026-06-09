import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REASONS,
  ERROR_CODES,
  errorContentType,
  errorBody,
  errorMatchRule,
} from '../srv/lib/error-templates.js';

test('error codes are the fixed offered set with reason phrases', () => {
  assert.deepEqual(ERROR_CODES, [400, 404, 409, 422, 500, 503]);
  for (const code of ERROR_CODES) assert.equal(typeof REASONS[code], 'string');
});

test('JSON source → RFC 7807 problem+json body', () => {
  assert.equal(errorContentType('application/json'), 'application/problem+json');
  const body = JSON.parse(errorBody(500, 'application/json')) as {
    status: number;
    title: string;
    type: string;
  };
  assert.equal(body.status, 500);
  assert.equal(body.title, 'Internal Server Error');
  assert.equal(body.type, 'about:blank');
});

test('XML/SOAP source → SOAP Fault envelope', () => {
  assert.equal(errorContentType('text/xml'), 'application/soap+xml');
  const body = errorBody(404, 'application/soap+xml');
  assert.match(body, /<soapenv:Fault>/);
  assert.match(body, /<faultstring>Not Found<\/faultstring>/);
});

test('matchRule skeleton is non-empty and references the code', () => {
  const rule = JSON.parse(errorMatchRule(503)) as { queryParams: { forceError: string } };
  assert.equal(rule.queryParams.forceError, '503');
});
