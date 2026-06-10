/**
 * AdminService — error / validation / authorization battery (≥ 12 tests).
 *
 * Every test asserts ACTUAL server behaviour observed at runtime; none modifies
 * source code.  Run with:
 *
 *   CDS_TYPESCRIPT=true node --import tsx --test --test-force-exit \
 *     "test/AdminService.validation.deep.test.ts"
 */
import cds from '@sap/cds';
import { describe, it } from 'node:test';
import { bootConfigDir } from './helpers/cds-boot.js';

// Route any generated config-dir writes to a throwaway temp dir, keeping the
// generated Imposter config out of the repo working tree.
bootConfigDir('adminsvc-validation-');

const api = cds.test(__dirname + '/..');
const { POST, expect } = api;

// Authenticate all requests as alice (dummy auth — matches other test files).
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

/** Convenience: return {status, data} for a rejected axios call; re-throw anything else. */
async function attempt(promise: Promise<{ status: number; data: unknown }>): Promise<{ status: number; data: unknown }> {
  try {
    return await promise;
  } catch (e: unknown) {
    const err = e as { response?: { status: number; data: unknown } };
    if (err?.response?.status) return err.response;
    throw e;
  }
}

// ─────────────────────────────────────────────────────────────────────────────

describe('AdminService — validation & error paths', () => {

  // ── 1. importOpenApi with completely invalid JSON/YAML ───────────────────────
  it('importOpenApi with invalid JSON spec is rejected 4xx', async () => {
    const res = await attempt(
      POST('/admin/importOpenApi', { name: 'Bad Import', spec: '!!!NOT JSON OR YAML!!!' }),
    );
    expect(res.status).to.be.greaterThanOrEqual(400);
    expect(res.status).to.be.lessThan(500);
  });

  // ── 2. importOpenApi with valid JSON but no OpenAPI "paths" key ──────────────
  it('importOpenApi with JSON that has no paths key is rejected 4xx or imported:0', async () => {
    const res = await attempt(
      POST('/admin/importOpenApi', {
        name: 'No Paths',
        spec: JSON.stringify({ openapi: '3.0.0', info: { title: 'Empty' } }),
      }),
    );
    // Server rejects (400) because there are no paths.
    expect(res.status).to.be.greaterThanOrEqual(400);
    expect(res.status).to.be.lessThan(500);
  });

  // ── 3. applySpec on a non-existent Service ID → 404 ─────────────────────────
  it('applySpec on a non-existent Service ID returns 404', async () => {
    const fakeId = cds.utils.uuid();
    const spec = JSON.stringify({ openapi: '3.0.0', paths: {} });
    const res = await attempt(
      POST(`/admin/Services(${fakeId})/AdminService.applySpec`, { spec }),
    );
    expect(res.status).to.equal(404);
  });

  // ── 4. applyWsdl with empty wsdl → 400 ─────────────────────────────────────
  it('applyWsdl with empty wsdl string is rejected 400', async () => {
    // First create a service to call the action on.
    const project = (await POST('/admin/Projects', { name: 'Wsdl Validation Project' })).data as { ID: string };
    const service = (await POST('/admin/Services', {
      name: 'Wsdl Svc',
      protocol: 'soap',
      project_ID: project.ID,
    })).data as { ID: string };

    const res = await attempt(
      POST(`/admin/Services(${service.ID})/AdminService.applyWsdl`, { wsdl: '' }),
    );
    // Empty string → server rejects because wsdl is falsy (400).
    expect(res.status).to.equal(400);
  });

  // ── 5. applyWsdl with a WSDL that has no operations → 400 ───────────────────
  it('applyWsdl with a WSDL that has no operations is rejected 400', async () => {
    const project = (await POST('/admin/Projects', { name: 'Wsdl No Ops Project' })).data as { ID: string };
    const service = (await POST('/admin/Services', {
      name: 'Wsdl No Ops Svc',
      protocol: 'soap',
      project_ID: project.ID,
    })).data as { ID: string };

    const emptyWsdl = '<definitions xmlns="http://schemas.xmlsoap.org/wsdl/"/>';
    const res = await attempt(
      POST(`/admin/Services(${service.ID})/AdminService.applyWsdl`, { wsdl: emptyWsdl }),
    );
    expect(res.status).to.equal(400);
  });

  // ── 6. generateConfig on a non-existent Service ID → 404 ────────────────────
  it('generateConfig on a non-existent Service ID returns 404', async () => {
    const fakeId = cds.utils.uuid();
    const res = await attempt(
      POST(`/admin/Services(${fakeId})/AdminService.generateConfig`, {}),
    );
    expect(res.status).to.equal(404);
  });

  // ── 7. deploy on a non-existent Service ID → 404 ────────────────────────────
  it('deploy on a non-existent Service ID returns 404', async () => {
    const fakeId = cds.utils.uuid();
    const res = await attempt(
      POST(`/admin/Services(${fakeId})/AdminService.deploy`, {}),
    );
    expect(res.status).to.equal(404);
  });

  // ── 8. convertWsdlToOpenApi with garbage input → no 500, clean fallback ──────
  it('convertWsdlToOpenApi with garbage returns a clean fallback, not a 500', async () => {
    const res = await attempt(
      POST('/admin/convertWsdlToOpenApi', { wsdl: '<<garbage>>{{{NOT WSDL' }),
    );
    // Must not be a 5xx internal error.
    expect(res.status).to.be.lessThan(500);
    // The handler returns a JSON string; parse it and confirm openapi key present.
    const raw = (res.data as { value?: string }).value ?? (res.data as string);
    const doc = JSON.parse(typeof raw === 'string' ? raw : JSON.stringify(raw)) as {
      openapi?: string;
      paths?: Record<string, unknown>;
    };
    expect(doc.openapi).to.equal('3.0.0');
  });

  // ── 9. creating a Service without the mandatory name → rejected ──────────────
  it('creating a Service without a name is rejected', async () => {
    const project = (await POST('/admin/Projects', { name: 'No-Name Project' })).data as { ID: string };
    const res = await attempt(
      POST('/admin/Services', { protocol: 'rest', project_ID: project.ID /* no name */ }),
    );
    expect(res.status).to.be.greaterThanOrEqual(400);
    expect(res.status).to.be.lessThan(500);
  });

  // ── 10. creating a Project without name → rejected ───────────────────────────
  it('creating a Project without a name is rejected', async () => {
    const res = await attempt(POST('/admin/Projects', { description: 'no name here' }));
    expect(res.status).to.be.greaterThanOrEqual(400);
    expect(res.status).to.be.lessThan(500);
  });

  // ── 11. addErrorVariant on a non-existent Response ID → 404 ─────────────────
  it('addErrorVariant on a non-existent Response ID returns 404', async () => {
    const fakeId = cds.utils.uuid();
    const res = await attempt(
      POST(`/admin/Responses(${fakeId})/AdminService.addErrorVariant`, { statusCode: 500 }),
    );
    expect(res.status).to.equal(404);
  });

  // ── 12. addErrorVariant with an "unsupported" status code (e.g. 999) ─────────
  //   The service uses the code numerically; it should NOT crash with a 5xx.
  //   Actual behaviour: a new response row is created (the code is accepted as-is).
  it('addErrorVariant with status 999 is handled without a 5xx crash', async () => {
    const project = (await POST('/admin/Projects', { name: 'Status 999 Project' })).data as { ID: string };
    const service = (await POST('/admin/Services', {
      name: 'Status 999 Svc',
      protocol: 'rest',
      project_ID: project.ID,
    })).data as { ID: string };
    const endpoint = (await POST('/admin/Endpoints', {
      path: '/test',
      method: 'GET',
      service_ID: service.ID,
    })).data as { ID: string };
    const response = (await POST('/admin/Responses', {
      statusCode: 200,
      contentType: 'application/json',
      body: '{}',
      endpoint_ID: endpoint.ID,
    })).data as { ID: string };

    const res = await attempt(
      POST(`/admin/Responses(${response.ID})/AdminService.addErrorVariant`, { statusCode: 999 }),
    );
    // Deterministic contract: onAddErrorVariant accepts the code as-is
    // (Number(999) || 500 === 999), inserts a new Response row and returns it with
    // statusCode 999 and a 200. Pin exactly that — no `if (status<300)` escape hatch.
    expect(res.status).to.equal(200);
    expect((res.data as { statusCode: number }).statusCode).to.equal(999);
  });

  // ── 13. moveUp on a non-existent Response ID → 404 ───────────────────────────
  it('moveUp on a non-existent Response ID returns 404', async () => {
    const fakeId = cds.utils.uuid();
    const res = await attempt(
      POST(`/admin/Responses(${fakeId})/AdminService.moveUp`, {}),
    );
    expect(res.status).to.equal(404);
  });

  // ── 14. moveDown on a non-existent Response ID → 404 ─────────────────────────
  it('moveDown on a non-existent Response ID returns 404', async () => {
    const fakeId = cds.utils.uuid();
    const res = await attempt(
      POST(`/admin/Responses(${fakeId})/AdminService.moveDown`, {}),
    );
    expect(res.status).to.equal(404);
  });

  // NOTE: the former auth tests 15 & 16 were removed. They documented in their own
  // bodies that dummy auth "cannot" issue a 401, then merely asserted status<500 /
  // a 200 with credentials — positive controls with zero regression value (no
  // authorization regression could have made them fail). A real auth-enforcement
  // test would need `auth: 'mocked'` + a role-less user, which is out of scope for
  // this shared dummy-auth cds.test instance.
});
