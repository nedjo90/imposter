import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toImposterYaml, loadSpec } from '../srv/lib/imposter-yaml.js';
import { buildSoapConfig } from '../srv/lib/wsdl-to-imposter.js';
import type { ImposterConfig } from '../srv/lib/types.js';

const REST: ImposterConfig = {
  plugin: 'rest',
  basePath: '/m/demo',
  resources: [{ method: 'GET', path: '/ping', response: { statusCode: 200, file: 'responses/ping-200.json' } }],
};

test('toImposterYaml emits the plugin and basePath', () => {
  const y = toImposterYaml(REST);
  assert.match(y, /plugin: rest/);
  assert.match(y, /basePath: \/m\/demo/);
});

test('toImposterYaml is deterministic (byte-identical on repeat)', () => {
  assert.equal(toImposterYaml(REST), toImposterYaml(REST));
});

test('toImposterYaml serialises a SOAP config (plugin soap + wsdlFile)', () => {
  const wsdl =
    '<wsdl:definitions xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/" name="S">' +
    '<wsdl:portType><wsdl:operation name="op"/></wsdl:portType></wsdl:definitions>';
  const { config } = buildSoapConfig('demo', wsdl);
  const y = toImposterYaml(config);
  assert.match(y, /plugin: soap/);
  assert.match(y, /wsdlFile:/);
});

test('loadSpec parses JSON', () => {
  const spec = loadSpec('{"openapi":"3.0.0","paths":{}}') as { openapi: string };
  assert.equal(spec.openapi, '3.0.0');
});

test('loadSpec parses YAML', () => {
  const spec = loadSpec('openapi: 3.0.0\npaths: {}\n') as { openapi: string };
  assert.equal(spec.openapi, '3.0.0');
});

test('loadSpec round-trips a config back from its YAML', () => {
  const reparsed = loadSpec(toImposterYaml(REST)) as unknown as ImposterConfig;
  assert.equal(reparsed.plugin, 'rest');
  assert.equal(reparsed.resources[0].path, '/ping');
});

test('loadSpec handles a Swagger 2.0 document', () => {
  const spec = loadSpec('{"swagger":"2.0","paths":{"/a":{}}}') as { swagger: string };
  assert.equal(spec.swagger, '2.0');
});

test('toImposterYaml nests resources as a YAML list', () => {
  const y = toImposterYaml(REST);
  assert.match(y, /resources:/);
  assert.match(y, /- method: GET/);
});
