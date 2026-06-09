import { test } from 'node:test';
import assert from 'node:assert/strict';
import cds from '@sap/cds';
import { importEdmx, entitiesOf } from '../srv/lib/edmx.js';
import { createMockStore, synthesizeRows } from '../srv/lib/odata-mock.js';

const { SELECT } = cds.ql;

const EDMX = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="my.demo" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Product">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID" Type="Edm.Int32" Nullable="false"/>
        <Property Name="name" Type="Edm.String" MaxLength="100"/>
        <Property Name="price" Type="Edm.Decimal"/>
        <Property Name="inStock" Type="Edm.Boolean"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Products" EntityType="my.demo.Product"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

function productEntity(entities: string[]): string {
  const e = entities.find((x) => x.endsWith('.Products'));
  assert.ok(e, 'Products entity should be present');
  return e;
}

test('importEdmx converts EDMX to a deployable CSN (external/skip stripped)', async () => {
  const csn = await importEdmx(EDMX, 'demo');
  const entity = productEntity(entitiesOf(csn));
  const def = csn.definitions[entity];
  assert.equal(def['@cds.external'], undefined);
  assert.equal(def['@cds.persistence.skip'], undefined);
  assert.ok(def.elements && 'price' in def.elements);
});

test('synthesizeRows is deterministic and type-aware', () => {
  const rows = synthesizeRows(
    {
      ID: { key: true, type: 'cds.Integer' },
      name: { type: 'cds.String' },
      price: { type: 'cds.Decimal' },
      inStock: { type: 'cds.Boolean' },
    },
    3,
  );
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((r) => r.ID),
    [1, 2, 3],
  );
  assert.deepEqual(
    rows.map((r) => r.price),
    [10, 20, 30],
  );
  assert.deepEqual(
    rows.map((r) => r.inStock),
    [true, false, true],
  );
});

test('the generic provider serves $filter/$top/$skip/$orderby/key for real', async () => {
  const csn = await importEdmx(EDMX, 'demo');
  const { db, entities } = await createMockStore(csn, 5);
  const entity = productEntity(entities);

  // $filter: price in {10,20,30,40,50}; > 20 → 30,40,50
  const filtered = (await db.run(SELECT.from(entity).where({ price: { '>': 20 } }))) as unknown[];
  assert.equal(filtered.length, 3);

  // $top=2&$skip=1
  const page = (await db.run(SELECT.from(entity).limit(2, 1))) as unknown[];
  assert.equal(page.length, 2);

  // $orderby name asc → really sorted
  const ordered = (await db.run(
    SELECT.from(entity).columns('name').orderBy('name asc'),
  )) as Array<{ name: string }>;
  const names = ordered.map((r) => r.name);
  assert.deepEqual(names, [...names].sort());

  // key access
  const byKey = (await db.run(SELECT.one.from(entity).where({ ID: 3 }))) as { ID: number };
  assert.equal(byKey.ID, 3);
});

const EDMX_MULTI = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="shop" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Customer">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID" Type="Edm.Int32" Nullable="false"/>
        <Property Name="name" Type="Edm.String" MaxLength="100"/>
        <Property Name="country" Type="Edm.String" MaxLength="2"/>
      </EntityType>
      <EntityType Name="Order">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID" Type="Edm.Int32" Nullable="false"/>
        <Property Name="amount" Type="Edm.Decimal"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Customers" EntityType="shop.Customer"/>
        <EntitySet Name="Orders" EntityType="shop.Order"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

test('multi-entity EDMX: every entity set is deployed and queryable', async () => {
  const csn = await importEdmx(EDMX_MULTI, 'shop');
  const { db, entities } = await createMockStore(csn, 6);
  const customers = entities.find((e) => e.endsWith('.Customers'));
  const orders = entities.find((e) => e.endsWith('.Orders'));
  assert.ok(customers && orders, 'both entity sets present');
  assert.equal(((await db.run(SELECT.from(customers!))) as unknown[]).length, 6);
  assert.equal(((await db.run(SELECT.from(orders!))) as unknown[]).length, 6);
});

test('the provider serves $orderby desc, LIKE, $skip-beyond and key-miss correctly', async () => {
  const csn = await importEdmx(EDMX, 'demo');
  const { db, entities } = await createMockStore(csn, 5);
  const entity = productEntity(entities);

  // $orderby price desc → strictly descending
  const desc = (await db.run(
    SELECT.from(entity).columns('price').orderBy('price desc'),
  )) as Array<{ price: number }>;
  const prices = desc.map((r) => r.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => b - a));

  // $filter=contains(name,'-3') via LIKE → only name-3
  const like = (await db.run(
    SELECT.from(entity).where({ name: { like: '%-3' } }),
  )) as Array<{ name: string }>;
  assert.equal(like.length, 1);
  assert.equal(like[0].name, 'name-3');

  // $skip beyond the row count → empty page
  const empty = (await db.run(SELECT.from(entity).limit(10, 99))) as unknown[];
  assert.equal(empty.length, 0);

  // key access for a non-existent id → null
  const missing = await db.run(SELECT.one.from(entity).where({ ID: 999 }));
  assert.equal(missing ?? null, null);
});

test('a persisted (JSON-stringified) CSN round-trips through the provider', async () => {
  // mirrors importEdmx → Services.csn (stringified) → generic provider at serve time
  const csn = await importEdmx(EDMX, 'demo');
  const reloaded = JSON.parse(JSON.stringify(csn)) as typeof csn;

  const { db, entities } = await createMockStore(reloaded, 4);
  const entity = productEntity(entities);
  const all = (await db.run(SELECT.from(entity))) as unknown[];
  assert.equal(all.length, 4);
});
