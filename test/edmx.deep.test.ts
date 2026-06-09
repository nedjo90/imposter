/**
 * Deep-coverage battery for the EDMX → CSN converter (importEdmx / entitiesOf)
 * and the supporting createMockStore / synthesizeRows utilities.
 *
 * Every test asserts ACTUAL run-time behaviour — nothing is mocked.
 * The real converter export name is `importEdmx` (from srv/lib/edmx.ts).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import cds from '@sap/cds';
import { importEdmx, entitiesOf } from '../srv/lib/edmx.js';
import { createMockStore, synthesizeRows } from '../srv/lib/odata-mock.js';

const { SELECT } = cds.ql;

// ---------------------------------------------------------------------------
// EDMX fixtures (inline strings — no external files)
// ---------------------------------------------------------------------------

/** Single entity, Int32 key + Decimal/Boolean/String props. */
const EDMX_SINGLE = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="single.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Product">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"    Type="Edm.Int32"   Nullable="false"/>
        <Property Name="name"  Type="Edm.String"  MaxLength="100"/>
        <Property Name="price" Type="Edm.Decimal"/>
        <Property Name="avail" Type="Edm.Boolean"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Products" EntityType="single.svc.Product"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Two entity types in one EDMX document. */
const EDMX_MULTI = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="multi.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Customer">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"   Type="Edm.Int32" Nullable="false"/>
        <Property Name="name" Type="Edm.String" MaxLength="100"/>
      </EntityType>
      <EntityType Name="Order">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"     Type="Edm.Int32" Nullable="false"/>
        <Property Name="amount" Type="Edm.Decimal"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Customers" EntityType="multi.svc.Customer"/>
        <EntitySet Name="Orders"    EntityType="multi.svc.Order"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Composite key (two PropertyRef elements). */
const EDMX_COMPOSITE_KEY = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="ck.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="OrderLine">
        <Key>
          <PropertyRef Name="OrderID"/>
          <PropertyRef Name="LineNo"/>
        </Key>
        <Property Name="OrderID" Type="Edm.Int32" Nullable="false"/>
        <Property Name="LineNo"  Type="Edm.Int32" Nullable="false"/>
        <Property Name="qty"     Type="Edm.Int16"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="OrderLines" EntityType="ck.svc.OrderLine"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Nullable vs non-nullable properties. */
const EDMX_NULLABLE = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="null.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Item">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"       Type="Edm.Int32"  Nullable="false"/>
        <Property Name="required" Type="Edm.String" MaxLength="50"  Nullable="false"/>
        <Property Name="optional" Type="Edm.String" MaxLength="50"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Items" EntityType="null.svc.Item"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** All OData V4 Edm scalar types that the converter handles. */
const EDMX_ALL_SCALARS = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="scalars.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="AllScalars">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"      Type="Edm.Int32"          Nullable="false"/>
        <Property Name="i16"     Type="Edm.Int16"/>
        <Property Name="i32"     Type="Edm.Int32"/>
        <Property Name="i64"     Type="Edm.Int64"/>
        <Property Name="dec"     Type="Edm.Decimal"/>
        <Property Name="dbl"     Type="Edm.Double"/>
        <Property Name="sgl"     Type="Edm.Single"/>
        <Property Name="flag"    Type="Edm.Boolean"/>
        <Property Name="label"   Type="Edm.String"         MaxLength="80"/>
        <Property Name="guid"    Type="Edm.Guid"/>
        <Property Name="dt"      Type="Edm.Date"/>
        <Property Name="dto"     Type="Edm.DateTimeOffset"/>
        <Property Name="tod"     Type="Edm.TimeOfDay"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="AllScalarsSet" EntityType="scalars.svc.AllScalars"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Entity with no <Key> element at all. */
const EDMX_NO_KEY = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="nokey.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Log">
        <Property Name="msg"   Type="Edm.String" MaxLength="200"/>
        <Property Name="level" Type="Edm.Int32"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Logs" EntityType="nokey.svc.Log"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** OData V2 EDMX (different xmlns, m: prefix for DataServices attributes). */
const EDMX_V2 = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="2.0" xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata">
  <edmx:DataServices m:DataServiceVersion="2.0">
    <Schema Namespace="v2.demo" xmlns="http://schemas.microsoft.com/ado/2009/11/edm">
      <EntityType Name="Employee">
        <Key><PropertyRef Name="EmpID"/></Key>
        <Property Name="EmpID" Type="Edm.Int32" Nullable="false"/>
        <Property Name="name"  Type="Edm.String" MaxLength="100"/>
        <Property Name="dept"  Type="Edm.String" MaxLength="50"/>
      </EntityType>
      <EntityContainer Name="Container" m:IsDefaultEntityContainer="true">
        <EntitySet Name="Employees" EntityType="v2.demo.Employee"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Entity set name differs from entity type name. */
const EDMX_SET_NAME_DIFFERS = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="sn.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Widget">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"   Type="Edm.Int32" Nullable="false"/>
        <Property Name="name" Type="Edm.String" MaxLength="50"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Gadgets" EntityType="sn.svc.Widget"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------
function findEntity(entities: string[], suffix: string): string {
  const e = entities.find((x) => x.endsWith(suffix));
  assert.ok(e, `entity ending with '${suffix}' should be present`);
  return e;
}

// ---------------------------------------------------------------------------
// TEST 1 — single entity → CSN with correct element types
// ---------------------------------------------------------------------------
test('single entity EDMX produces CSN with correct element types', async () => {
  const csn = await importEdmx(EDMX_SINGLE, 'single1');
  const entityName = findEntity(entitiesOf(csn), '.Products');
  const def = csn.definitions[entityName];

  assert.equal(def.kind, 'entity', 'kind must be entity');
  assert.ok(def.elements, 'elements must exist');

  assert.equal(def.elements.ID.type, 'cds.Integer', 'Edm.Int32 → cds.Integer');
  assert.equal(def.elements.name.type, 'cds.String', 'Edm.String → cds.String');
  assert.equal(def.elements.price.type, 'cds.Decimal', 'Edm.Decimal → cds.Decimal');
  assert.equal(def.elements.avail.type, 'cds.Boolean', 'Edm.Boolean → cds.Boolean');
});

// ---------------------------------------------------------------------------
// TEST 2 — external/persistence annotations are stripped
// ---------------------------------------------------------------------------
test('importEdmx strips @cds.external and @cds.persistence.skip from every entity', async () => {
  const csn = await importEdmx(EDMX_SINGLE, 'single2');
  for (const [, def] of Object.entries(csn.definitions)) {
    assert.equal(
      def['@cds.external'],
      undefined,
      '@cds.external must be stripped',
    );
    assert.equal(
      def['@cds.persistence.skip'],
      undefined,
      '@cds.persistence.skip must be stripped',
    );
  }
});

// ---------------------------------------------------------------------------
// TEST 3 — multiple entities: both appear in entitiesOf
// ---------------------------------------------------------------------------
test('multiple entity types in one EDMX are all listed by entitiesOf', async () => {
  const csn = await importEdmx(EDMX_MULTI, 'multi1');
  const names = entitiesOf(csn);

  assert.ok(names.some((n) => n.endsWith('.Customers')), 'Customers should be listed');
  assert.ok(names.some((n) => n.endsWith('.Orders')), 'Orders should be listed');
  assert.equal(names.length, 2, 'exactly two entity sets');
});

// ---------------------------------------------------------------------------
// TEST 4 — composite key: both parts carry key:true
// ---------------------------------------------------------------------------
test('composite key (two PropertyRef) marks both properties as key:true', async () => {
  const csn = await importEdmx(EDMX_COMPOSITE_KEY, 'ck1');
  const entityName = findEntity(entitiesOf(csn), '.OrderLines');
  const els = csn.definitions[entityName].elements!;

  assert.equal(els.OrderID.key, true, 'OrderID must be key');
  assert.equal(els.LineNo.key, true, 'LineNo must be key');
  assert.ok(!els.qty?.key, 'qty must NOT be key');
});

// ---------------------------------------------------------------------------
// TEST 5 — nullable vs non-nullable: notNull flag
// ---------------------------------------------------------------------------
test('Nullable=false sets notNull:true; absent Nullable leaves notNull unset', async () => {
  const csn = await importEdmx(EDMX_NULLABLE, 'null1');
  const entityName = findEntity(entitiesOf(csn), '.Items');
  const els = csn.definitions[entityName].elements!;

  assert.equal(els.ID.notNull, true, 'ID (Nullable=false) → notNull:true');
  assert.equal(els.required.notNull, true, '"required" (Nullable=false) → notNull:true');
  assert.ok(!els.optional?.notNull, '"optional" (no Nullable attr) → notNull absent/falsy');
});

// ---------------------------------------------------------------------------
// TEST 6 — all Edm scalar types map to the expected CDS types
// ---------------------------------------------------------------------------
test('all Edm scalar types (Int16/Int32/Int64/Decimal/Double/Single/Boolean/String/Guid/Date/DateTimeOffset/TimeOfDay) map to correct CDS types', async () => {
  const csn = await importEdmx(EDMX_ALL_SCALARS, 'scalars1');
  const entityName = findEntity(entitiesOf(csn), '.AllScalarsSet');
  const els = csn.definitions[entityName].elements!;

  assert.equal(els.i16.type, 'cds.Integer', 'Edm.Int16 → cds.Integer');
  assert.equal(els.i32.type, 'cds.Integer', 'Edm.Int32 → cds.Integer');
  assert.equal(els.i64.type, 'cds.Integer64', 'Edm.Int64 → cds.Integer64');
  assert.equal(els.dec.type, 'cds.Decimal', 'Edm.Decimal → cds.Decimal');
  assert.equal(els.dbl.type, 'cds.Double', 'Edm.Double → cds.Double');
  assert.equal(els.sgl.type, 'cds.Double', 'Edm.Single → cds.Double');
  assert.equal(els.flag.type, 'cds.Boolean', 'Edm.Boolean → cds.Boolean');
  assert.equal(els.label.type, 'cds.String', 'Edm.String → cds.String');
  assert.equal(els.guid.type, 'cds.UUID', 'Edm.Guid → cds.UUID');
  assert.equal(els.dt.type, 'cds.Date', 'Edm.Date → cds.Date');
  assert.equal(els.dto.type, 'cds.DateTime', 'Edm.DateTimeOffset → cds.DateTime');
  assert.equal(els.tod.type, 'cds.Time', 'Edm.TimeOfDay → cds.Time');
});

// ---------------------------------------------------------------------------
// TEST 7 — entity with no key element: still parses; no key flag on any element
// ---------------------------------------------------------------------------
test('entity with no <Key> element parses successfully and has no key:true elements', async () => {
  const csn = await importEdmx(EDMX_NO_KEY, 'nokey1');
  const names = entitiesOf(csn);

  assert.ok(names.some((n) => n.endsWith('.Logs')), 'Logs entity should be present');

  const entityName = findEntity(names, '.Logs');
  const els = csn.definitions[entityName].elements!;

  for (const [eName, el] of Object.entries(els)) {
    assert.ok(!el.key, `element ${eName} should have no key flag`);
  }
});

// ---------------------------------------------------------------------------
// TEST 8 — OData V2 (different xmlns + m: prefix) parses correctly
// ---------------------------------------------------------------------------
test('OData V2 EDMX (Version="2.0" with m: namespace) parses and yields correct CSN', async () => {
  const csn = await importEdmx(EDMX_V2, 'v2test1');
  const names = entitiesOf(csn);

  assert.ok(names.some((n) => n.endsWith('.Employees')), 'Employees entity should be present');

  const entityName = findEntity(names, '.Employees');
  const def = csn.definitions[entityName];

  assert.equal(def.kind, 'entity');
  assert.equal(def.elements!.EmpID.type, 'cds.Integer', 'V2 Edm.Int32 → cds.Integer');
  assert.equal(def.elements!.EmpID.key, true, 'V2 key property flagged correctly');
  assert.equal(def.elements!.name.type, 'cds.String', 'V2 Edm.String → cds.String');
});

// ---------------------------------------------------------------------------
// TEST 9 — entity set name vs entity type name: set name wins
// ---------------------------------------------------------------------------
test('CSN entity name uses the EntitySet name (not the EntityType name)', async () => {
  const csn = await importEdmx(EDMX_SET_NAME_DIFFERS, 'sn1');
  const names = entitiesOf(csn);

  // EntitySet="Gadgets", EntityType="Widget" — the set name must appear
  assert.ok(names.some((n) => n.endsWith('.Gadgets')), 'entity set name "Gadgets" should be used');
  assert.ok(!names.some((n) => n.endsWith('.Widget')), 'entity type name "Widget" should NOT appear');
});

// ---------------------------------------------------------------------------
// TEST 10 — CSN round-trips through JSON.stringify and re-deploys via createMockStore
// ---------------------------------------------------------------------------
test('CSN JSON.stringify round-trip redeploys via createMockStore and serves rows', async () => {
  const csn = await importEdmx(EDMX_SINGLE, 'single3');
  const reloaded = JSON.parse(JSON.stringify(csn)) as typeof csn;

  const { db, entities } = await createMockStore(reloaded, 4);
  const entityName = findEntity(entities, '.Products');

  const rows = (await db.run(SELECT.from(entityName))) as unknown[];
  assert.equal(rows.length, 4, 'persisted CSN must redeploy and yield 4 rows');
});

// ---------------------------------------------------------------------------
// TEST 11 — entitiesOf from round-tripped CSN lists entities correctly
// ---------------------------------------------------------------------------
test('entitiesOf lists entities correctly after JSON round-trip', async () => {
  const csn = await importEdmx(EDMX_MULTI, 'multi2');
  const reloaded = JSON.parse(JSON.stringify(csn)) as typeof csn;
  const names = entitiesOf(reloaded);

  assert.ok(names.some((n) => n.endsWith('.Customers')));
  assert.ok(names.some((n) => n.endsWith('.Orders')));
  assert.equal(names.length, 2);
});

// ---------------------------------------------------------------------------
// TEST 12 — composite key entity is queryable by both key parts simultaneously
// ---------------------------------------------------------------------------
test('composite-key entity deploys and is queryable by both key properties', async () => {
  const csn = await importEdmx(EDMX_COMPOSITE_KEY, 'ck2');
  const { db, entities } = await createMockStore(csn, 5);
  const entityName = findEntity(entities, '.OrderLines');

  // synthesizeRows gives integer keys sequential IDs: OrderID=1,2,3,4,5; LineNo=1,2,3,4,5
  const all = (await db.run(SELECT.from(entityName))) as unknown[];
  assert.equal(all.length, 5, '5 rows should be seeded');

  const row = (await db.run(
    SELECT.one.from(entityName).where({ OrderID: 2, LineNo: 2 }),
  )) as { OrderID: number; LineNo: number } | null;

  assert.ok(row, 'composite key lookup should find a row');
  assert.equal(row!.OrderID, 2);
  assert.equal(row!.LineNo, 2);
});

// ---------------------------------------------------------------------------
// TEST 13 — all-scalars entity deploys and selected fields come back correctly
// ---------------------------------------------------------------------------
test('all-scalar-types entity deploys via createMockStore and returns synthesized values', async () => {
  const csn = await importEdmx(EDMX_ALL_SCALARS, 'scalars2');
  const { db, entities } = await createMockStore(csn, 3);
  const entityName = findEntity(entities, '.AllScalarsSet');

  const rows = (await db.run(
    SELECT.from(entityName).orderBy('ID asc'),
  )) as Array<Record<string, unknown>>;

  assert.equal(rows.length, 3);
  // i=0: ID=1 (integer key), i16=(0+1)*10=10, flag=true (i%2===0), dt='2024-01-01'
  assert.equal(rows[0].ID, 1, 'integer key row 0');
  assert.equal(rows[0].i16, 10, 'i16 non-key synthesized as (i+1)*10');
  assert.equal(rows[0].flag, true, 'Boolean i=0 → true');
  assert.equal(rows[0].dt, '2024-01-01', 'Date literal');
  // i=1: flag=false
  assert.equal(rows[1].flag, false, 'Boolean i=1 → false');
});

// ---------------------------------------------------------------------------
// TEST 14 — synthesizeRows: Int16 key produces numeric sequence, non-key produces multiples
// ---------------------------------------------------------------------------
test('synthesizeRows handles Int16 key (numeric sequence) and non-key (multiples of 10)', () => {
  const rows = synthesizeRows(
    {
      ID: { key: true, type: 'cds.Integer' },
      i16: { type: 'cds.Integer' }, // Edm.Int16 maps to cds.Integer in synthesizeRows
      i64: { type: 'cds.Integer64' },
    },
    3,
  );

  assert.deepEqual(
    rows.map((r) => r.ID),
    [1, 2, 3],
    'integer key is sequential 1-based',
  );
  assert.deepEqual(
    rows.map((r) => r.i16),
    [10, 20, 30],
    'Int16 non-key is (i+1)*10',
  );
  assert.deepEqual(
    rows.map((r) => r.i64),
    [10, 20, 30],
    'Int64 non-key is (i+1)*10',
  );
});

// ---------------------------------------------------------------------------
// TEST 15 — V2 entity deploys via createMockStore and is queryable
// ---------------------------------------------------------------------------
test('OData V2 entity deploys and is queryable via the store', async () => {
  const csn = await importEdmx(EDMX_V2, 'v2test2');
  const { db, entities } = await createMockStore(csn, 4);
  const entityName = findEntity(entities, '.Employees');

  const all = (await db.run(SELECT.from(entityName))) as unknown[];
  assert.equal(all.length, 4, 'V2-sourced entity should have 4 seeded rows');

  const byKey = (await db.run(
    SELECT.one.from(entityName).where({ EmpID: 3 }),
  )) as { EmpID: number } | null;

  assert.ok(byKey, 'key lookup should succeed in V2-sourced store');
  assert.equal(byKey!.EmpID, 3);
});

// ---------------------------------------------------------------------------
// TEST 16 — no-key entity deploys and rows can be read back (no key constraints)
// ---------------------------------------------------------------------------
test('no-key entity deploys via createMockStore and all rows are readable', async () => {
  const csn = await importEdmx(EDMX_NO_KEY, 'nokey2');
  const { db, entities } = await createMockStore(csn, 5);
  const entityName = findEntity(entities, '.Logs');

  const rows = (await db.run(SELECT.from(entityName))) as Array<{
    msg: string;
    level: number;
  }>;

  assert.equal(rows.length, 5, 'no-key entity should seed all 5 rows');
  // Verify synthesized values follow the default pattern
  assert.equal(rows[0].msg, 'msg-1', 'String non-key default: <fieldName>-<i+1>');
  assert.equal(rows[0].level, 10, 'Int32 non-key default: (i+1)*10');
});
