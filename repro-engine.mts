// Faithful DEPLOY-sequence repro using the REAL EngineController + config-writer.
import { rmSync } from 'node:fs';
import { EngineController, findEngineRuntime } from './srv/lib/engine-controller.js';
import { writeServiceConfig } from './srv/lib/config-writer.js';
import { buildConfigFromModel } from './srv/lib/model-to-imposter.js';

const ROOT = '/tmp/repro-cfg2';
rmSync(ROOT, { recursive: true, force: true });

const rt = findEngineRuntime();
if (!rt) { console.error('no runtime'); process.exit(1); }
console.log('runtime', rt);

const ctrl = new EngineController(rt, ROOT, 8097);

const probe = async (path: string) => {
  try {
    const res = await fetch(`${ctrl.url}${path}`);
    const body = await res.text();
    console.log(`  ${path} -> ${res.status}  ${body.slice(0, 60)}`);
    return res.status;
  } catch (e) { console.log(`  ${path} -> ERR ${(e as Error).message}`); return 0; }
};

console.log('=== 1. start engine on empty dir (only __system placeholder) ===');
const ok1 = await ctrl.start();
console.log('start ok =', ok1, 'url =', ctrl.url);
await probe('/m/__system/health');
await probe('/m/pet-store-api/pets');   // expect 404 — service not deployed yet

console.log('=== 2. write the service config (deploy step 1) ===');
const slug = 'pet-store-api';
const { config, files } = buildConfigFromModel(`/m/${slug}`, [
  { operationId: 'getPets', method: 'GET', path: '/pets', responses: [
    { statusCode: 200, contentType: 'application/json', body: '[{"id":1}]' },
  ] },
]);
await writeServiceConfig(ROOT, { slug, config, files });
console.log('written to', ROOT);

console.log('=== 3. reload engine (deploy step 1b) ===');
const ok2 = await ctrl.reload();
console.log('reload ok =', ok2);

console.log('=== 4. probe AFTER reload (the deploy verify) ===');
await probe('/m/__system/health');
await probe('/m/pet-store-api/pets');   // EXPECT 200 if reload works

ctrl.stop();
setTimeout(() => process.exit(0), 500);
