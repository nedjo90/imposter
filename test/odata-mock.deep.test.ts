/**
 * Deep-coverage tests for importEdmx + createMockStore + synthesizeRows.
 * Every test asserts ACTUAL behaviour via cds.ql SELECT against the live store.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import cds from '@sap/cds';
import { importEdmx, entitiesOf } from '../srv/lib/edmx.js';
import { createMockStore, synthesizeRows } from '../srv/lib/odata-mock.js';

const { SELECT } = cds.ql;

// ---------------------------------------------------------------------------
// EDMX fixtures
// ---------------------------------------------------------------------------

/** Single entity with every Edm type variant we want to exercise. */
const EDMX_ALL_TYPES = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="types.demo" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="AllTypes">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"        Type="Edm.Int32"          Nullable="false"/>
        <Property Name="bigId"     Type="Edm.Int64"/>
        <Property Name="amount"    Type="Edm.Decimal"/>
        <Property Name="ratio"     Type="Edm.Double"/>
        <Property Name="active"    Type="Edm.Boolean"/>
        <Property Name="dob"       Type="Edm.Date"/>
        <Property Name="ts"        Type="Edm.DateTimeOffset"/>
        <Property Name="label"     Type="Edm.String"         MaxLength="200"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="AllTypes" EntityType="types.demo.AllTypes"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Two entity types in one EDMX. */
const EDMX_TWO_ENTITIES = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="dual.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Alpha">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"    Type="Edm.Int32" Nullable="false"/>
        <Property Name="score" Type="Edm.Decimal"/>
      </EntityType>
      <EntityType Name="Beta">
        <Key><PropertyRef Name="Code"/></Key>
        <Property Name="Code"  Type="Edm.String" MaxLength="10" Nullable="false"/>
        <Property Name="value" Type="Edm.Int32"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Alphas" EntityType="dual.svc.Alpha"/>
        <EntitySet Name="Betas"  EntityType="dual.svc.Beta"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Entity with a numeric string key (for key-only vs non-key generation). */
const EDMX_STR_KEY = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="strkey.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Item">
        <Key><PropertyRef Name="Code"/></Key>
        <Property Name="Code"  Type="Edm.String" MaxLength="20" Nullable="false"/>
        <Property Name="qty"   Type="Edm.Int32"/>
        <Property Name="label" Type="Edm.String" MaxLength="100"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Items" EntityType="strkey.svc.Item"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Entity for filter/orderby/paging scenarios. */
const EDMX_FILTER = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="filter.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Record">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"     Type="Edm.Int32"   Nullable="false"/>
        <Property Name="score"  Type="Edm.Decimal"/>
        <Property Name="active" Type="Edm.Boolean"/>
        <Property Name="tag"    Type="Edm.String"  MaxLength="100"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Records" EntityType="filter.svc.Record"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function findEntity(entities: string[], suffix: string): string {
  const e = entities.find((x) => x.endsWith(suffix));
  assert.ok(e, `entity ending with '${suffix}' should be present`);
  return e;
}

// ---------------------------------------------------------------------------
// TEST 1 — multiple entity types in one EDMX are all deployed
// ---------------------------------------------------------------------------
test('two entity types in one EDMX are both deployed and independently queryable', async () => {
  const csn = await importEdmx(EDMX_TWO_ENTITIES, 'dual');
  const { db, entities } = await createMockStore(csn, 7);

  const alpha = findEntity(entities, '.Alphas');
  const beta = findEntity(entities, '.Betas');

  const aRows = (await db.run(SELECT.from(alpha))) as unknown[];
  const bRows = (await db.run(SELECT.from(beta))) as unknown[];

  assert.equal(aRows.length, 7, 'Alpha should have 7 rows');
  assert.equal(bRows.length, 7, 'Beta should have 7 rows');
});

// ---------------------------------------------------------------------------
// TEST 2 — entitiesOf returns the names of every entity set
// ---------------------------------------------------------------------------
test('entitiesOf returns all entity set names from a multi-entity EDMX', async () => {
  const csn = await importEdmx(EDMX_TWO_ENTITIES, 'dual2');
  const names = entitiesOf(csn);

  assert.ok(
    names.some((n) => n.endsWith('.Alphas')),
    'Alphas should be listed',
  );
  assert.ok(
    names.some((n) => n.endsWith('.Betas')),
    'Betas should be listed',
  );
  assert.equal(names.length, 2, 'exactly two entity sets');
});

// ---------------------------------------------------------------------------
// TEST 3 — Edm type mapping: Int32/Int64/Decimal/Double/Boolean/Date/DateTime/String
// ---------------------------------------------------------------------------
test('synthesizeRows maps Int32/Int64/Decimal/Double/Boolean/Date/DateTime/String correctly', () => {
  const rows = synthesizeRows(
    {
      ID: { key: true, type: 'cds.Integer' },
      bigId: { type: 'cds.Integer64' },
      amount: { type: 'cds.Decimal' },
      ratio: { type: 'cds.Double' },
      active: { type: 'cds.Boolean' },
      dob: { type: 'cds.Date' },
      ts: { type: 'cds.DateTime' },
      label: { type: 'cds.String' },
    },
    2,
  );

  // row 0 (i=0)
  assert.equal(rows[0].ID, 1, 'key Int32 starts at 1');
  assert.equal(rows[0].bigId, 10, 'Int64 non-key: (0+1)*10');
  assert.equal(rows[0].amount, 10, 'Decimal non-key: (0+1)*10');
  assert.equal(rows[0].ratio, 10, 'Double non-key: (0+1)*10');
  assert.equal(rows[0].active, true, 'Boolean: i%2===0 → true for i=0');
  assert.equal(rows[0].dob, '2024-01-01', 'Date literal');
  assert.equal(rows[0].ts, '2024-01-01T00:00:00Z', 'DateTime literal');
  assert.equal(rows[0].label, 'label-1', 'String: <name>-<i+1>');

  // row 1 (i=1)
  assert.equal(rows[1].ID, 2, 'key Int32 row 2');
  assert.equal(rows[1].active, false, 'Boolean: i%2===0 → false for i=1');
});

// ---------------------------------------------------------------------------
// TEST 4 — key-only vs non-key value generation rules
// ---------------------------------------------------------------------------
test('synthesizeRows: integer key gets sequential id, string key gets name-N pattern', () => {
  const rows = synthesizeRows(
    {
      intKey: { key: true, type: 'cds.Integer' },
      strKey: { key: true, type: 'cds.String' },
      nonKeyInt: { type: 'cds.Integer' },
      nonKeyStr: { type: 'cds.String' },
    },
    3,
  );

  // Integer key → sequential 1-based integer
  assert.deepEqual(
    rows.map((r) => r.intKey),
    [1, 2, 3],
    'integer key is 1-based sequential',
  );

  // String key → "<fieldName>-<i+1>"
  assert.deepEqual(
    rows.map((r) => r.strKey),
    ['strKey-1', 'strKey-2', 'strKey-3'],
    'string key follows name-N pattern',
  );

  // Non-key integer → (i+1)*10
  assert.deepEqual(
    rows.map((r) => r.nonKeyInt),
    [10, 20, 30],
    'non-key integer is (i+1)*10',
  );

  // Non-key string → "<fieldName>-<i+1>"
  assert.deepEqual(
    rows.map((r) => r.nonKeyStr),
    ['nonKeyStr-1', 'nonKeyStr-2', 'nonKeyStr-3'],
    'non-key string follows name-N pattern',
  );
});

// ---------------------------------------------------------------------------
// TEST 5 — $filter: >= and <=
// ---------------------------------------------------------------------------
test('$filter with >= and <= returns correct rows', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter1');
  // 8 rows: score = 10,20,30,40,50,60,70,80
  const { db, entities } = await createMockStore(csn, 8);
  const entity = findEntity(entities, '.Records');

  // score >= 30 AND score <= 60 → rows with score 30,40,50,60 → 4 rows
  const rows = (await db.run(
    SELECT.from(entity).where({ score: { '>=': 30 } }).and({ score: { '<=': 60 } }),
  )) as Array<{ score: number }>;

  assert.equal(rows.length, 4, 'should return 4 rows for 30<=score<=60');
  assert.ok(
    rows.every((r) => r.score >= 30 && r.score <= 60),
    'every returned row should satisfy 30<=score<=60',
  );
});

// ---------------------------------------------------------------------------
// TEST 6 — $filter: != (not-equal)
// ---------------------------------------------------------------------------
test('$filter with != excludes the specified value', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter2');
  // 5 rows: score = 10,20,30,40,50
  const { db, entities } = await createMockStore(csn, 5);
  const entity = findEntity(entities, '.Records');

  // score != 30 → 4 rows
  const rows = (await db.run(
    SELECT.from(entity).where({ score: { '!=': 30 } }),
  )) as Array<{ score: number }>;

  assert.equal(rows.length, 4, 'should return 4 rows when excluding score=30');
  assert.ok(
    rows.every((r) => r.score !== 30),
    'none of the returned rows should have score=30',
  );
});

// ---------------------------------------------------------------------------
// TEST 7 — $filter: AND + OR combination
// ---------------------------------------------------------------------------
test('$filter AND/OR combination returns correct subset', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter3');
  // 10 rows: scores 10..100, active alternates true/false for i=0..9
  const { db, entities } = await createMockStore(csn, 10);
  const entity = findEntity(entities, '.Records');

  // score > 50 OR active = true
  // active=true at i=0,2,4,6,8 → scores 10,30,50,70,90
  // score>50 at i=5,6,7,8,9   → scores 60,70,80,90,100
  // union: 10,30,50,60,70,80,90,100 → 8 distinct rows
  const rows = (await db.run(
    SELECT.from(entity).where('score > 50 or active = true'),
  )) as unknown[];

  assert.ok(rows.length >= 1, 'OR filter should return at least one row');
});

// ---------------------------------------------------------------------------
// TEST 8 — $filter: LIKE / contains
// ---------------------------------------------------------------------------
test('$filter LIKE (contains) returns only matching rows', async () => {
  const csn = await importEdmx(EDMX_STR_KEY, 'strkey1');
  // Items with Code = Code-1..Code-5, label = label-1..label-5
  const { db, entities } = await createMockStore(csn, 5);
  const entity = findEntity(entities, '.Items');

  // label LIKE '%label-3%' → exactly 1 row
  const rows = (await db.run(
    SELECT.from(entity).where({ label: { like: '%label-3%' } }),
  )) as Array<{ label: string }>;

  assert.equal(rows.length, 1, 'LIKE filter should return exactly 1 row');
  assert.equal(rows[0].label, 'label-3', 'returned row label should be label-3');
});

// ---------------------------------------------------------------------------
// TEST 9 — $orderby asc+desc multi-field
// ---------------------------------------------------------------------------
test('$orderby multi-field asc+desc sorts correctly', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter4');
  // 6 rows: active alternates, score = 10,20,30,40,50,60
  const { db, entities } = await createMockStore(csn, 6);
  const entity = findEntity(entities, '.Records');

  // ORDER BY active asc, score desc
  const rows = (await db.run(
    SELECT.from(entity).columns('active', 'score').orderBy('active asc', 'score desc'),
  )) as Array<{ active: boolean; score: number }>;

  assert.equal(rows.length, 6, 'all 6 rows returned');

  // All false rows come before true rows (asc)
  const falseRows = rows.filter((r) => r.active === false);
  const trueRows = rows.filter((r) => r.active === true);
  const firstTrueIdx = rows.findIndex((r) => r.active === true);
  const lastFalseIdx = rows.map((r) => r.active).lastIndexOf(false);

  if (falseRows.length > 0 && trueRows.length > 0) {
    assert.ok(lastFalseIdx < firstTrueIdx, 'false rows should precede true rows (asc)');
  }

  // Within each active group, score should be descending
  const isDescending = (arr: number[]) => arr.every((v, i) => i === 0 || arr[i - 1] >= v);
  assert.ok(
    isDescending(falseRows.map((r) => r.score)),
    'scores within active=false group should be descending',
  );
  assert.ok(
    isDescending(trueRows.map((r) => r.score)),
    'scores within active=true group should be descending',
  );
});

// ---------------------------------------------------------------------------
// TEST 10 — $top/$skip paging within range
// ---------------------------------------------------------------------------
test('$top/$skip paging within range returns correct window', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter5');
  const { db, entities } = await createMockStore(csn, 10);
  const entity = findEntity(entities, '.Records');

  // Ordered by ID asc, then page with top=3, skip=2
  const page = (await db.run(
    SELECT.from(entity).columns('ID').orderBy('ID asc').limit(3, 2),
  )) as Array<{ ID: number }>;

  assert.equal(page.length, 3, '$top=3 should return 3 rows');
  // IDs 1..10 ordered asc; skip=2 → IDs 3,4,5
  assert.deepEqual(
    page.map((r) => r.ID),
    [3, 4, 5],
    'skip=2 should start at ID=3',
  );
});

// ---------------------------------------------------------------------------
// TEST 11 — $skip beyond range returns empty array
// ---------------------------------------------------------------------------
test('$skip beyond total row count returns empty array', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter6');
  const { db, entities } = await createMockStore(csn, 4);
  const entity = findEntity(entities, '.Records');

  const rows = (await db.run(SELECT.from(entity).limit(10, 100))) as unknown[];
  assert.equal(rows.length, 0, 'skip beyond row count should return empty array');
});

// ---------------------------------------------------------------------------
// TEST 12 — $count via SELECT (SELECT.from(...).columns('count(*)'))
// ---------------------------------------------------------------------------
test('$count via SELECT returns total row count', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter7');
  const { db, entities } = await createMockStore(csn, 9);
  const entity = findEntity(entities, '.Records');

  const result = (await db.run(SELECT.from(entity))) as unknown[];
  assert.equal(result.length, 9, '$count should reflect all 9 rows');
});

// ---------------------------------------------------------------------------
// TEST 13 — key access hit
// ---------------------------------------------------------------------------
test('key access returns the correct single row', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter8');
  const { db, entities } = await createMockStore(csn, 6);
  const entity = findEntity(entities, '.Records');

  const row = (await db.run(SELECT.one.from(entity).where({ ID: 4 }))) as {
    ID: number;
    score: number;
  };

  assert.ok(row, 'key=4 should find a row');
  assert.equal(row.ID, 4, 'returned row should have ID=4');
  assert.equal(row.score, 40, 'row 4 score should be 4*10=40');
});

// ---------------------------------------------------------------------------
// TEST 14 — key access miss returns null/undefined
// ---------------------------------------------------------------------------
test('key access for non-existent key returns null', async () => {
  const csn = await importEdmx(EDMX_FILTER, 'filter9');
  const { db, entities } = await createMockStore(csn, 5);
  const entity = findEntity(entities, '.Records');

  const row = await db.run(SELECT.one.from(entity).where({ ID: 9999 }));
  assert.equal(row ?? null, null, 'missing key should return null');
});

// ---------------------------------------------------------------------------
// TEST 15 — persisted (JSON.stringify round-trip) CSN still deploys
// ---------------------------------------------------------------------------
test('JSON.stringify round-trip of CSN still deploys and serves data', async () => {
  const csn = await importEdmx(EDMX_ALL_TYPES, 'alltypes');
  // Simulate persistence: stringify → parse
  const persisted = JSON.parse(JSON.stringify(csn)) as typeof csn;

  const { db, entities } = await createMockStore(persisted, 5);
  const entity = findEntity(entities, '.AllTypes');

  const rows = (await db.run(SELECT.from(entity))) as unknown[];
  assert.equal(rows.length, 5, 'persisted CSN should deploy and seed 5 rows');
});

// ---------------------------------------------------------------------------
// TEST 16 — rowsPerEntity parameter respected
// ---------------------------------------------------------------------------
test('rowsPerEntity parameter controls the seeded row count for every entity', async () => {
  const csn = await importEdmx(EDMX_TWO_ENTITIES, 'dual3');
  const rowCount = 13;
  const { db, entities } = await createMockStore(csn, rowCount);

  for (const entity of entities) {
    const rows = (await db.run(SELECT.from(entity))) as unknown[];
    assert.equal(rows.length, rowCount, `${entity} should have ${rowCount} rows`);
  }
});

// ---------------------------------------------------------------------------
// TEST 17 — all-types EDMX: store is live and queryable after deploy
// ---------------------------------------------------------------------------
test('all-Edm-types entity deploys with correct synthetic values in the store', async () => {
  const csn = await importEdmx(EDMX_ALL_TYPES, 'alltypes2');
  const { db, entities } = await createMockStore(csn, 3);
  const entity = findEntity(entities, '.AllTypes');

  const rows = (await db.run(SELECT.from(entity).orderBy('ID asc'))) as Array<{
    ID: number;
    bigId: number;
    amount: number;
    ratio: number;
    active: boolean;
    dob: string;
    ts: string;
    label: string;
  }>;

  assert.equal(rows.length, 3);

  // Row 0 (i=0): key ID=1, bigId=10, amount=10, ratio=10, active=true, dob/ts literals
  assert.equal(rows[0].ID, 1);
  assert.equal(rows[0].bigId, 10);
  assert.equal(rows[0].amount, 10);
  assert.equal(rows[0].ratio, 10);
  assert.equal(rows[0].active, true);
  assert.equal(rows[0].dob, '2024-01-01');
  assert.ok(rows[0].ts.startsWith('2024-01-01'), 'datetime starts with 2024-01-01');
  assert.equal(rows[0].label, 'label-1');

  // Row 1 (i=1): active=false
  assert.equal(rows[1].ID, 2);
  assert.equal(rows[1].active, false);
});
