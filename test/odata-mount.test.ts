/**
 * The OData mock provider — END-TO-END MOUNT coverage (Vague 2.2).
 *
 * An OData service imports a CSN (from EDMX) but, before this wiring, `live`
 * served NOTHING: `createMockStore` / `odata-mock.ts` were dead code referenced
 * only by unit tests. These tests drive the real path the UI uses — import an
 * EDMX, deploy the OData service — and assert the mounted `/od/<slug>` route
 * actually answers the golden OData smoke ($metadata + an entity-set
 * collection) against the same express app `cds.test` serves, and that `live`
 * is reported honestly (the route really responds).
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- test helpers access dynamic OData payloads */
import { bootConfigDir } from './helpers/cds-boot.js';
bootConfigDir('odata-mount-cfg-');

import cds from '@sap/cds';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import slugify from 'slugify';

const api = cds.test(__dirname + '/..');
const { GET, POST } = api as unknown as {
  GET: (u: string) => Promise<{ data: any; status: number }>;
  POST: (u: string, b?: unknown) => Promise<{ data: any; status: number }>;
};
(api as unknown as { defaults: { auth: { username: string; password: string } } }).defaults.auth = {
  username: 'alice',
  password: '',
};

const slugOf = (name: string): string => slugify(name, { lower: true, strict: true });
const post = async (u: string, b?: unknown): Promise<any> => (await POST(u, b)).data;

/** GET a path, returning the HTTP status even when the client throws on 4xx. */
async function getStatus(path: string): Promise<number> {
  try {
    return (await GET(path)).status;
  } catch (e) {
    return (e as any)?.response?.status ?? 0;
  }
}

const EDMX = [
  `<?xml version="1.0" encoding="utf-8"?>`,
  `<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">`,
  `  <edmx:DataServices>`,
  `    <Schema Namespace="catalog.demo" xmlns="http://docs.oasis-open.org/odata/ns/edm">`,
  `      <EntityType Name="Product">`,
  `        <Key><PropertyRef Name="ID"/></Key>`,
  `        <Property Name="ID" Type="Edm.Int32" Nullable="false"/>`,
  `        <Property Name="name" Type="Edm.String" MaxLength="100"/>`,
  `        <Property Name="price" Type="Edm.Decimal"/>`,
  `      </EntityType>`,
  `      <EntityContainer Name="Container">`,
  `        <EntitySet Name="Products" EntityType="catalog.demo.Product"/>`,
  `      </EntityContainer>`,
  `    </Schema>`,
  `  </edmx:DataServices>`,
  `</edmx:Edmx>`,
].join('\n');

/** Import an EDMX → OData service, then deploy it (the exact UI flow). */
async function importAndDeploy(name: string): Promise<{ sid: string; slug: string }> {
  const res = await post('/admin/importEdmx', { name, edmx: EDMX });
  const sid = res.serviceId as string;
  await post(`/admin/Services(${sid})/AdminService.deploy`, {});
  return { sid, slug: slugOf(name) };
}

describe('OData mock — mounted at /od/<slug> and honestly verified', () => {
  it('deploys a draft OData service to live (the route really answers)', async () => {
    const name = 'Catalog OData';
    const res = await post('/admin/importEdmx', { name, edmx: EDMX });
    const sid = res.serviceId as string;
    const before = await GET(`/admin/Services(${sid})?$select=status,protocol`);
    assert.equal(before.data.protocol, 'odata');
    assert.equal(before.data.status, 'draft');

    const out = await post(`/admin/Services(${sid})/AdminService.deploy`, {});
    assert.equal(out.status, 'live', 'OData deploy goes live when the mounted route answers');
    assert.equal(out.statusCriticality, 3, 'live → green criticality');
  });

  it('serves $metadata for the mounted OData service under /od/<slug>', async () => {
    const { slug } = await importAndDeploy('Meta OData');
    const meta = await GET(`/od/${slug}/$metadata`);
    assert.equal(meta.status, 200, '$metadata answers 200');
    const xml = String(meta.data);
    assert.match(xml, /<edmx:Edmx/, '$metadata is an EDMX document');
    assert.match(xml, /EntitySet Name="Products"/, 'the Products entity set is declared');
  });

  it('serves the entity-set collection GET with real synthetic rows', async () => {
    const { slug } = await importAndDeploy('Coll OData');
    const coll = await GET(`/od/${slug}/Products`);
    assert.equal(coll.status, 200, 'entity-set collection answers 200');
    const body = coll.data as { value: Array<{ ID: number; name: string; price: number }> };
    assert.ok(Array.isArray(body.value), 'OData v4 collection payload has a value array');
    assert.ok(body.value.length > 0, 'the collection is seeded with synthetic rows');
    // synthesizeRows is deterministic: ID 1.., name "Products-1".., price 10..
    assert.equal(body.value[0].ID, 1, 'first row has key ID=1');
    assert.match(String(body.value[0].name), /-1$/, 'first row name is the deterministic synthetic value');
  });

  it('honours $top/$skip on the mounted collection (query options reach the store)', async () => {
    const { slug } = await importAndDeploy('Paged OData');
    const page = await GET(`/od/${slug}/Products?$top=2&$skip=1`);
    assert.equal(page.status, 200);
    const body = page.data as { value: unknown[] };
    assert.equal(body.value.length, 2, '$top=2 windows the collection to two rows');
  });

  it('serves the service document listing the entity sets', async () => {
    const { slug } = await importAndDeploy('Doc OData');
    const doc = await GET(`/od/${slug}/`);
    assert.equal(doc.status, 200);
    const body = doc.data as { value: Array<{ name: string }> };
    assert.ok(
      body.value.some((s) => s.name === 'Products'),
      'service document lists the Products entity set',
    );
  });

  it('404s an unmounted slug (the dispatcher falls through cleanly)', async () => {
    assert.equal(await getStatus('/od/no-such-odata-slug/$metadata'), 404, 'an unknown OData slug is not served');
  });

  it('disposes + unmounts the OData route when the service is deleted (no stale model)', async () => {
    const { sid, slug } = await importAndDeploy('Doomed OData');
    // mounted + live first
    assert.equal((await GET(`/od/${slug}/$metadata`)).status, 200);
    await (api as any).DELETE(`/admin/Services(${sid})`);
    assert.equal(
      await getStatus(`/od/${slug}/$metadata`),
      404,
      'the deleted OData service no longer serves a stale model',
    );
  });
});
