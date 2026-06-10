/**
 * The Deploy button — FRONT-END WIRING coverage (static, no browser).
 *
 * A Fiori toolbar button "does nothing" when its configuration is wrong, so we
 * assert the structural invariants that make the native Deploy/Generate config
 * actions actually clickable and singular:
 *   1. the bound actions are declared in the Services @UI.LineItem (the button exists)
 *   2. the Services tables enable row selection (selectionMode != None) so FE can
 *      invoke the bound toolbar action
 *   3. NO custom toolbar action duplicates them (the dual-button bug) and every
 *      manifest `press` handler resolves to a real export (no dead "does nothing" wire)
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- parsing dynamic manifest JSON */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'app/admin/webapp/manifest.json'), 'utf8')) as Record<string, any>;
const annotations = readFileSync(join(ROOT, 'app/annotations.cds'), 'utf8');
const targets = manifest['sap.ui5'].routing.targets as Record<string, any>;

/** Collect every controlConfiguration table-settings/actions block across all FE targets. */
function tableConfigs(): { target: string; key: string; cfg: any }[] {
  const out: { target: string; key: string; cfg: any }[] = [];
  for (const [name, t] of Object.entries(targets)) {
    const cc = t?.options?.settings?.controlConfiguration as Record<string, any> | undefined;
    if (!cc) continue;
    for (const [key, cfg] of Object.entries(cc)) out.push({ target: name, key, cfg });
  }
  return out;
}

// 1 — the button exists: bound actions declared on the Services line item + header
test('Services @UI.LineItem declares deploy + generateConfig as bound actions', () => {
  const lineItemBlock = annotations.slice(annotations.indexOf('annotate AdminService.Services'));
  assert.match(lineItemBlock, /DataFieldForAction',\s*Action:\s*'AdminService\.deploy'/, 'deploy action in annotations');
  assert.match(lineItemBlock, /DataFieldForAction',\s*Action:\s*'AdminService\.generateConfig'/, 'generateConfig action in annotations');
});

test('deploy is offered in BOTH the LineItem and the Object Page header (Identification)', () => {
  const deploys = (annotations.match(/DataFieldForAction',\s*Action:\s*'AdminService\.deploy'/g) ?? []).length;
  assert.equal(deploys, 2, `expected exactly 2 deploy actions (LineItem + Identification), found ${deploys}`);
});

// 2 — the Services tables enable selection, otherwise the bound toolbar action is never clickable
test('every Services table enables row selection (selectionMode != None)', () => {
  // The unreachable ServicesList List Report was removed (review 3.6); the only
  // reachable Services table is the facet on the Project Object Page.
  const serviceTables = tableConfigs().filter(
    (c) => c.target === 'ObjectPage' && c.key.startsWith('services/'),
  );
  assert.ok(serviceTables.length >= 1, 'Project OP services table configured');
  for (const { target, cfg } of serviceTables) {
    const mode = cfg?.tableSettings?.selectionMode;
    assert.ok(mode && mode !== 'None', `${target}: selectionMode must allow selection, got ${mode}`);
  }
});

// 3a — no custom toolbar action duplicates the native lifecycle buttons
test('no custom toolbar action duplicates Deploy / Generate config', () => {
  for (const { target, cfg } of tableConfigs()) {
    const actions = (cfg?.actions ?? {}) as Record<string, { text?: string }>;
    for (const [id, a] of Object.entries(actions)) {
      assert.ok(!/^(Deploy|Generate config|Promote)$/i.test(a.text ?? ''), `${target}.${id} duplicates a native lifecycle action`);
    }
  }
});

// 3b — every press handler the manifest references actually exists (no dead wire)
test('every manifest press handler resolves to an exported function', () => {
  const json = JSON.stringify(manifest);
  const presses = [...json.matchAll(/"press"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
  for (const p of presses) {
    const m = p.match(/^imposter\.lab\.admin\.(.+)\.([A-Za-z0-9_]+)$/);
    assert.ok(m, `unparseable press handler: ${p}`);
    const modulePath = join(ROOT, 'app/admin/webapp', m![1].replace(/\./g, '/') + '.ts');
    assert.ok(existsSync(modulePath), `press handler module missing: ${modulePath}`);
    const src = readFileSync(modulePath, 'utf8');
    assert.match(src, new RegExp(`export\\s+(?:async\\s+)?function\\s+${m![2]}\\b|export\\s+const\\s+${m![2]}\\b`),
      `handler ${m![2]} not exported by ${modulePath}`);
  }
});
