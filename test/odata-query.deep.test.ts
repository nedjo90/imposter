/**
 * Deep-coverage tests for OData QUERY SEMANTICS via importEdmx + createMockStore +
 * cds.ql SELECT.  Every test exercises a scenario NOT already covered by
 * odata-mock.deep.test.ts or odata-provider.test.ts.
 *
 * Scenarios covered (12 new):
 *  1  startswith  ($filter with LIKE 'prefix%')
 *  2  endswith    ($filter with LIKE '%suffix' — distinct suffix from existing tests)
 *  3  contains    ($filter with LIKE '%mid%' — distinct substring from existing tests)
 *  4  Arithmetic  ($filter with score * 2 > N)
 *  5  Nested AND/OR precedence  ((score > 10 and score < 50) or active = true)
 *  6  Boolean eq true  ($filter active eq true)
 *  7  Boolean eq false ($filter active eq false)
 *  8  eq null / ne null  ($filter tag eq null / tag ne null)
 *  9  Combined $filter + $orderby + $top + $skip together
 * 10  $select projection — only requested columns present in result rows
 * 11  $orderby on a string field — lexicographic ascending
 * 12  Paging boundary: skip = total → empty page
 * 13  Paging boundary: top = 0 → empty page
 * 14  $count=true with $filter — count(*) where clause
 * 15  String key access — look up a row by its string key
 * 16  Empty entity (rowsPerEntity = 0) → SELECT returns []
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import cds from '@sap/cds';
import { importEdmx } from '../srv/lib/edmx.js';
import { createMockStore } from '../srv/lib/odata-mock.js';

const { SELECT } = cds.ql;

// ---------------------------------------------------------------------------
// EDMX fixtures
// ---------------------------------------------------------------------------

/** Standard entity with int key, numeric score, boolean active, string tag. */
const EDMX_QUERY = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="query.svc" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Record">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID"     Type="Edm.Int32"   Nullable="false"/>
        <Property Name="score"  Type="Edm.Decimal"/>
        <Property Name="active" Type="Edm.Boolean"/>
        <Property Name="tag"    Type="Edm.String"  MaxLength="100"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Records" EntityType="query.svc.Record"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

/** Entity with a string primary key. */
const EDMX_STR_KEY = `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="strkey.q" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Widget">
        <Key><PropertyRef Name="Code"/></Key>
        <Property Name="Code"  Type="Edm.String" MaxLength="20" Nullable="false"/>
        <Property Name="label" Type="Edm.String" MaxLength="100"/>
        <Property Name="qty"   Type="Edm.Int32"/>
      </EntityType>
      <EntityContainer Name="Container">
        <EntitySet Name="Widgets" EntityType="strkey.q.Widget"/>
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
// TEST 1 — startswith: LIKE 'prefix%'
// ---------------------------------------------------------------------------
test('$filter startswith: LIKE "tag-%" returns all rows (prefix matches)', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q1');
  const { db, entities } = await createMockStore(csn, 6);
  const entity = findEntity(entities, '.Records');

  // synthesizeRows generates tag = 'tag-1' … 'tag-6' for all 6 rows
  const rows = (await db.run(
    SELECT.from(entity).where({ tag: { like: 'tag-%' } }),
  )) as Array<{ tag: string }>;

  assert.equal(rows.length, 6, 'all 6 rows match the startswith prefix "tag-"');
  assert.ok(
    rows.every((r) => r.tag.startsWith('tag-')),
    'every returned row tag starts with "tag-"',
  );
});

// ---------------------------------------------------------------------------
// TEST 2 — endswith: LIKE '%suffix'
// ---------------------------------------------------------------------------
test('$filter endswith: LIKE "%-5" returns exactly the row with tag ending in -5', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q2');
  const { db, entities } = await createMockStore(csn, 8);
  const entity = findEntity(entities, '.Records');

  // Only tag-5 ends with '-5' among tag-1 … tag-8
  const rows = (await db.run(
    SELECT.from(entity).where({ tag: { like: '%-5' } }),
  )) as Array<{ tag: string }>;

  assert.equal(rows.length, 1, 'exactly one row ends with "-5"');
  assert.equal(rows[0].tag, 'tag-5', 'that row must be tag-5');
});

// ---------------------------------------------------------------------------
// TEST 3 — contains: LIKE '%mid%'
// ---------------------------------------------------------------------------
test('$filter contains: LIKE "%ag-%" matches all rows whose tag contains "ag-"', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q3');
  const { db, entities } = await createMockStore(csn, 4);
  const entity = findEntity(entities, '.Records');

  // tag values: 'tag-1', 'tag-2', 'tag-3', 'tag-4' — all contain 'ag-'
  const rows = (await db.run(
    SELECT.from(entity).where({ tag: { like: '%ag-%' } }),
  )) as Array<{ tag: string }>;

  assert.equal(rows.length, 4, 'all rows contain "ag-" in their tag');
});

// ---------------------------------------------------------------------------
// TEST 4 — Arithmetic in $filter: score * 2 > threshold
// ---------------------------------------------------------------------------
test('$filter arithmetic: score * 2 > 60 returns only rows where score > 30', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q4');
  // 6 rows: score = 10, 20, 30, 40, 50, 60
  const { db, entities } = await createMockStore(csn, 6);
  const entity = findEntity(entities, '.Records');

  // score * 2 > 60  ⟺  score > 30 → rows with score 40, 50, 60 → 3 rows
  const rows = (await db.run(
    SELECT.from(entity).where('score * 2 > 60'),
  )) as Array<{ score: number }>;

  assert.equal(rows.length, 3, 'three rows satisfy score * 2 > 60');
  assert.ok(
    rows.every((r) => r.score > 30),
    'every returned row has score > 30',
  );
});

// ---------------------------------------------------------------------------
// TEST 5 — Nested AND/OR precedence
// ---------------------------------------------------------------------------
test('$filter nested AND/OR precedence: (score > 10 and score < 50) or active = true', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q5');
  // 8 rows: score=10..80, active alternates true(i=0,2,4,6)/false(i=1,3,5,7)
  // (score>10 and score<50): score in {20,30,40} (i=1,2,3)
  // active=true: i=0,2,4,6 → score in {10,30,50,70}
  // union: score in {10,20,30,40,50,70} → 6 distinct rows
  const { db, entities } = await createMockStore(csn, 8);
  const entity = findEntity(entities, '.Records');

  const rows = (await db.run(
    SELECT.from(entity).where('(score > 10 and score < 50) or active = true'),
  )) as Array<{ score: number; active: boolean }>;

  assert.ok(rows.length >= 4, 'at least 4 rows satisfy the nested AND/OR filter');
  assert.ok(
    rows.every((r) => (r.score > 10 && r.score < 50) || r.active === true),
    'every row satisfies (score>10 AND score<50) OR active=true',
  );
});

// ---------------------------------------------------------------------------
// TEST 6 — Boolean eq true
// ---------------------------------------------------------------------------
test('$filter active eq true returns only rows where active is true', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q6');
  // 6 rows: active=true at i=0,2,4 (IDs 1,3,5), false at i=1,3,5 (IDs 2,4,6)
  const { db, entities } = await createMockStore(csn, 6);
  const entity = findEntity(entities, '.Records');

  const rows = (await db.run(
    SELECT.from(entity).where({ active: true }),
  )) as Array<{ active: boolean }>;

  assert.equal(rows.length, 3, 'exactly 3 rows have active=true');
  assert.ok(
    rows.every((r) => r.active === true),
    'every returned row has active=true',
  );
});

// ---------------------------------------------------------------------------
// TEST 7 — Boolean eq false
// ---------------------------------------------------------------------------
test('$filter active eq false returns only rows where active is false', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q7');
  // 6 rows: active=false at i=1,3,5 (IDs 2,4,6)
  const { db, entities } = await createMockStore(csn, 6);
  const entity = findEntity(entities, '.Records');

  const rows = (await db.run(
    SELECT.from(entity).where({ active: false }),
  )) as Array<{ active: boolean }>;

  assert.equal(rows.length, 3, 'exactly 3 rows have active=false');
  assert.ok(
    rows.every((r) => r.active === false),
    'every returned row has active=false',
  );
});

// ---------------------------------------------------------------------------
// TEST 8a — eq null  (is null)
// ---------------------------------------------------------------------------
test('$filter tag eq null returns rows where tag IS NULL', async () => {
  // Use rowsPerEntity=0 to get an empty store, then manually insert two rows:
  // one with tag=null, one with tag='hello'
  const csn = await importEdmx(EDMX_QUERY, 'q8a');
  const { db, entities } = await createMockStore(csn, 0);
  const entity = findEntity(entities, '.Records');

  const { INSERT: INS } = cds.ql;
  await db.run(
    INS.into(entity).entries([
      { ID: 1, score: 10, active: true, tag: null },
      { ID: 2, score: 20, active: false, tag: 'hello' },
    ]),
  );

  const rows = (await db.run(
    SELECT.from(entity).where({ tag: null }),
  )) as Array<{ ID: number; tag: unknown }>;

  assert.equal(rows.length, 1, 'exactly one row has tag IS NULL');
  assert.equal(rows[0].ID, 1, 'that row must be ID=1');
});

// ---------------------------------------------------------------------------
// TEST 8b — ne null  (is not null)
// ---------------------------------------------------------------------------
test('$filter tag ne null returns rows where tag IS NOT NULL', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q8b');
  const { db, entities } = await createMockStore(csn, 0);
  const entity = findEntity(entities, '.Records');

  const { INSERT: INS } = cds.ql;
  await db.run(
    INS.into(entity).entries([
      { ID: 1, score: 10, active: true, tag: null },
      { ID: 2, score: 20, active: false, tag: 'world' },
      { ID: 3, score: 30, active: true, tag: 'foo' },
    ]),
  );

  const rows = (await db.run(
    SELECT.from(entity).where({ tag: { '!=': null } }),
  )) as Array<{ ID: number; tag: string }>;

  assert.equal(rows.length, 2, 'two rows have tag IS NOT NULL');
  assert.ok(
    rows.every((r) => r.tag !== null && r.tag !== undefined),
    'every returned row has a non-null tag',
  );
});

// ---------------------------------------------------------------------------
// TEST 9 — Combined $filter + $orderby + $top + $skip together
// ---------------------------------------------------------------------------
test('combined $filter + $orderby + $top + $skip returns the correct windowed subset', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q9');
  // 10 rows: score=10..100, IDs 1..10, active alternates
  const { db, entities } = await createMockStore(csn, 10);
  const entity = findEntity(entities, '.Records');

  // Filter: score > 20 → 8 rows (score 30..100, IDs 3..10)
  // Order by score asc → [30,40,50,60,70,80,90,100]
  // Skip=2 → [50,60,70,80,90,100]
  // Top=3  → [50,60,70]
  const rows = (await db.run(
    SELECT.from(entity)
      .columns('ID', 'score')
      .where({ score: { '>': 20 } })
      .orderBy('score asc')
      .limit(3, 2),
  )) as Array<{ ID: number; score: number }>;

  assert.equal(rows.length, 3, '$top=3 after filter+skip should return exactly 3 rows');
  assert.deepEqual(
    rows.map((r) => r.score),
    [50, 60, 70],
    'windowed scores should be [50, 60, 70]',
  );
});

// ---------------------------------------------------------------------------
// TEST 10 — $select projection: only requested columns present
// ---------------------------------------------------------------------------
test('$select projection returns only the requested columns in result rows', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q10');
  const { db, entities } = await createMockStore(csn, 5);
  const entity = findEntity(entities, '.Records');

  // Request only ID and score — active and tag must NOT appear
  const rows = (await db.run(
    SELECT.from(entity).columns('ID', 'score'),
  )) as Array<Record<string, unknown>>;

  assert.equal(rows.length, 5, 'all 5 rows returned');
  for (const row of rows) {
    assert.ok('ID' in row, 'ID column should be present');
    assert.ok('score' in row, 'score column should be present');
    assert.ok(!('active' in row), 'active column must NOT be present in projection');
    assert.ok(!('tag' in row), 'tag column must NOT be present in projection');
  }
});

// ---------------------------------------------------------------------------
// TEST 11 — $orderby on a string field — lexicographic ascending
// ---------------------------------------------------------------------------
test('$orderby on string field tag asc produces lexicographic order', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q11');
  // 5 rows: tag = 'tag-1', 'tag-2', 'tag-3', 'tag-4', 'tag-5'
  // Lexicographic ascending matches numeric ascending for single-digit suffixes
  const { db, entities } = await createMockStore(csn, 5);
  const entity = findEntity(entities, '.Records');

  const rows = (await db.run(
    SELECT.from(entity).columns('tag').orderBy('tag asc'),
  )) as Array<{ tag: string }>;

  const tags = rows.map((r) => r.tag);
  assert.deepEqual(
    tags,
    [...tags].sort(),
    'tags must be in lexicographic ascending order',
  );
  // Additionally verify first/last
  assert.equal(tags[0], 'tag-1', 'first tag in asc order should be tag-1');
  assert.equal(tags[tags.length - 1], 'tag-5', 'last tag in asc order should be tag-5');
});

// ---------------------------------------------------------------------------
// TEST 12 — Paging boundary: skip = total → empty page
// ---------------------------------------------------------------------------
test('paging boundary: $skip equal to total row count returns empty array', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q12');
  const rowCount = 7;
  const { db, entities } = await createMockStore(csn, rowCount);
  const entity = findEntity(entities, '.Records');

  // skip exactly equals the total row count — nothing left to return
  const rows = (await db.run(
    SELECT.from(entity).limit(10, rowCount),
  )) as unknown[];

  assert.equal(rows.length, 0, 'skip=total should return an empty page');
});

// ---------------------------------------------------------------------------
// TEST 13 — Paging boundary: top = 0 → empty page
// ---------------------------------------------------------------------------
test('paging boundary: $top=0 returns empty array regardless of skip', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q13');
  const { db, entities } = await createMockStore(csn, 5);
  const entity = findEntity(entities, '.Records');

  const rows = (await db.run(
    SELECT.from(entity).limit(0, 0),
  )) as unknown[];

  assert.equal(rows.length, 0, '$top=0 must return an empty result set');
});

// ---------------------------------------------------------------------------
// TEST 14 — $count=true with $filter: count(*) where clause
// ---------------------------------------------------------------------------
test('$count=true with $filter: count(*) reflects only the filtered row count', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q14');
  // 10 rows: score=10..100; score > 50 → 5 rows (60,70,80,90,100)
  const { db, entities } = await createMockStore(csn, 10);
  const entity = findEntity(entities, '.Records');

  const result = (await db.run(
    SELECT.from(entity).columns('count(*) as total').where({ score: { '>': 50 } }),
  )) as Array<{ total: number }>;

  // SQLite returns count as a number; CAP may return it differently — handle both
  const total = result[0]?.total ?? result[0];
  assert.equal(Number(total), 5, '$count with $filter should return 5 (rows with score > 50)');
});

// ---------------------------------------------------------------------------
// TEST 15 — String key access: look up a row by its string primary key
// ---------------------------------------------------------------------------
test('string key access: looking up a row by string key returns the correct row', async () => {
  const csn = await importEdmx(EDMX_STR_KEY, 'q15');
  // synthesizeRows generates Code = 'Code-1', 'Code-2', … 'Code-5'
  const { db, entities } = await createMockStore(csn, 5);
  const entity = findEntity(entities, '.Widgets');

  const row = (await db.run(
    SELECT.one.from(entity).where({ Code: 'Code-3' }),
  )) as { Code: string; qty: number };

  assert.ok(row, 'a row with Code="Code-3" should be found');
  assert.equal(row.Code, 'Code-3', 'returned Code must equal the queried key "Code-3"');
  // qty for i=2 (0-indexed): (2+1)*10 = 30
  assert.equal(row.qty, 30, 'qty for the third row should be 30');
});

// ---------------------------------------------------------------------------
// TEST 16 — Empty entity (rowsPerEntity = 0) → SELECT returns []
// ---------------------------------------------------------------------------
test('empty entity (rowsPerEntity=0): SELECT returns an empty array', async () => {
  const csn = await importEdmx(EDMX_QUERY, 'q16');
  const { db, entities } = await createMockStore(csn, 0);
  const entity = findEntity(entities, '.Records');

  const rows = (await db.run(SELECT.from(entity))) as unknown[];

  assert.equal(rows.length, 0, 'a store seeded with 0 rows must return an empty array');
});
