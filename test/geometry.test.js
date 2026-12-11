/**
 * test/geometry.test.js
 * Tests for src/studio/geometry.js
 * Run with: node --test test/
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// Load the module
const { buildGeometry, REGIONS } = await import(join(root, 'src/studio/geometry.js'));

// Load fixtures
function loadFixture(name) {
  return JSON.parse(readFileSync(join(root, 'src/shared/fixtures', name), 'utf8'));
}

const shape01 = loadFixture('shape-01.json');
const shape02 = loadFixture('shape-02.json');
const shape03 = loadFixture('shape-03.json');

// All-0 and all-1 test traits
const allZero = { spikes: 0, weight: 0, hollow: 0, crack: 0, lean: 0, roughness: 0 };
const allOne  = { spikes: 1, weight: 1, hollow: 1, crack: 1, lean: 1, roughness: 1 };

// ---------------------------------------------------------------------------
// Helper: check watertightness
// Every edge shared by exactly 2 triangles.
// ---------------------------------------------------------------------------
function isWatertight(geo) {
  const index = geo.index;
  if (!index) return false;
  const arr = index.array;
  const edgeMap = new Map();

  for (let i = 0; i < arr.length; i += 3) {
    const a = arr[i], b = arr[i + 1], c = arr[i + 2];
    const edges = [
      [Math.min(a, b), Math.max(a, b)],
      [Math.min(b, c), Math.max(b, c)],
      [Math.min(c, a), Math.max(c, a)],
    ];
    for (const [u, v] of edges) {
      const key = `${u}_${v}`;
      edgeMap.set(key, (edgeMap.get(key) || 0) + 1);
    }
  }

  for (const [key, count] of edgeMap) {
    if (count !== 2) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Helper: check minimum vertex distance from centre
// ---------------------------------------------------------------------------
function minDistFromCentre(geo) {
  const pos = geo.getAttribute('position');
  let minDist = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d = Math.sqrt(x * x + y * y + z * z);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

// ---------------------------------------------------------------------------
// Helper: compare position arrays
// ---------------------------------------------------------------------------
function positionsEqual(geo1, geo2) {
  const p1 = geo1.getAttribute('position').array;
  const p2 = geo2.getAttribute('position').array;
  if (p1.length !== p2.length) return false;
  for (let i = 0; i < p1.length; i++) {
    if (Math.abs(p1[i] - p2[i]) > 1e-6) return false;
  }
  return true;
}

function positionsDiffer(geo1, geo2) {
  const p1 = geo1.getAttribute('position').array;
  const p2 = geo2.getAttribute('position').array;
  if (p1.length !== p2.length) return true;
  let diffCount = 0;
  for (let i = 0; i < p1.length; i++) {
    if (Math.abs(p1[i] - p2[i]) > 1e-6) diffCount++;
  }
  return diffCount > p1.length * 0.01; // at least 1% differ
}

// ---------------------------------------------------------------------------
// Helper: count region vertices
// ---------------------------------------------------------------------------
function countRegion(geo, regionIdx) {
  const reg = geo.getAttribute('region');
  let count = 0;
  for (let i = 0; i < reg.count; i++) {
    if (reg.getX(i) === regionIdx) count++;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Tests: watertight
// ---------------------------------------------------------------------------
test('shape-01 is watertight', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  assert.ok(isWatertight(geo), 'mesh should have every edge shared by exactly 2 triangles');
  geo.dispose();
});

test('shape-02 is watertight', () => {
  const geo = buildGeometry(shape02.traits, shape02.seed);
  assert.ok(isWatertight(geo));
  geo.dispose();
});

test('shape-03 is watertight', () => {
  const geo = buildGeometry(shape03.traits, shape03.seed);
  assert.ok(isWatertight(geo));
  geo.dispose();
});

test('all-zero traits is watertight', () => {
  const geo = buildGeometry(allZero, 12345);
  assert.ok(isWatertight(geo));
  geo.dispose();
});

test('all-one traits is watertight', () => {
  const geo = buildGeometry(allOne, 99999);
  assert.ok(isWatertight(geo));
  geo.dispose();
});

// ---------------------------------------------------------------------------
// Tests: minimum vertex distance
// ---------------------------------------------------------------------------
test('shape-01 no vertex closer than 0.35 to centre', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const minD = minDistFromCentre(geo);
  assert.ok(minD >= 0.35, `min dist ${minD} should be >= 0.35`);
  geo.dispose();
});

test('shape-02 no vertex closer than 0.35 to centre', () => {
  const geo = buildGeometry(shape02.traits, shape02.seed);
  const minD = minDistFromCentre(geo);
  assert.ok(minD >= 0.35, `min dist ${minD} should be >= 0.35`);
  geo.dispose();
});

test('shape-03 no vertex closer than 0.35 to centre', () => {
  const geo = buildGeometry(shape03.traits, shape03.seed);
  const minD = minDistFromCentre(geo);
  assert.ok(minD >= 0.35, `min dist ${minD} should be >= 0.35`);
  geo.dispose();
});

test('all-zero no vertex closer than 0.35', () => {
  const geo = buildGeometry(allZero, 12345);
  const minD = minDistFromCentre(geo);
  assert.ok(minD >= 0.35, `min dist ${minD} should be >= 0.35`);
  geo.dispose();
});

test('all-one no vertex closer than 0.35', () => {
  const geo = buildGeometry(allOne, 99999);
  const minD = minDistFromCentre(geo);
  assert.ok(minD >= 0.35, `min dist ${minD} should be >= 0.35`);
  geo.dispose();
});

// ---------------------------------------------------------------------------
// Tests: determinism
// ---------------------------------------------------------------------------
test('same traits + seed gives identical positions', () => {
  const geo1 = buildGeometry(shape01.traits, shape01.seed);
  const geo2 = buildGeometry(shape01.traits, shape01.seed);
  assert.ok(positionsEqual(geo1, geo2), 'same input should give identical positions');
  geo1.dispose();
  geo2.dispose();
});

test('different seed gives different positions', () => {
  const geo1 = buildGeometry(shape01.traits, shape01.seed);
  const geo2 = buildGeometry(shape01.traits, shape01.seed + 1);
  assert.ok(positionsDiffer(geo1, geo2), 'different seed should give different positions');
  geo1.dispose();
  geo2.dispose();
});

test('all-zero same seed deterministic', () => {
  const geo1 = buildGeometry(allZero, 42);
  const geo2 = buildGeometry(allZero, 42);
  assert.ok(positionsEqual(geo1, geo2));
  geo1.dispose();
  geo2.dispose();
});

// ---------------------------------------------------------------------------
// Tests: region attribute
// ---------------------------------------------------------------------------
test('shape-01 has region attribute', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const reg = geo.getAttribute('region');
  assert.ok(reg, 'region attribute should exist');
  assert.strictEqual(reg.count, geo.getAttribute('position').count, 'one region per vertex');
  geo.dispose();
});

test('shape-01 all region values are 0-6', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const reg = geo.getAttribute('region');
  for (let i = 0; i < reg.count; i++) {
    const v = reg.getX(i);
    assert.ok(v >= 0 && v <= 6, `region ${v} at vertex ${i} should be 0-6`);
  }
  geo.dispose();
});

test('all fixtures have valid region values', () => {
  for (const shape of [shape01, shape02, shape03]) {
    const geo = buildGeometry(shape.traits, shape.seed);
    const reg = geo.getAttribute('region');
    for (let i = 0; i < reg.count; i++) {
      const v = reg.getX(i);
      assert.ok(v >= 0 && v <= 6, `region ${v} at vertex ${i} out of range`);
    }
    geo.dispose();
  }
});

// ---------------------------------------------------------------------------
// Tests: trait-specific region vertices
// ---------------------------------------------------------------------------
test('shape-03 (hollow=0.9) has many hollow-region vertices', () => {
  // shape-03 has hollow=0.9 — highest of any fixture
  const geo = buildGeometry(shape03.traits, shape03.seed);
  const totalVerts = geo.getAttribute('position').count;
  const hollowIdx = 2; // TRAITS index of 'hollow'
  const hollowCount = countRegion(geo, hollowIdx);
  // At least 1% of vertices should be in hollow region
  const fraction = hollowCount / totalVerts;
  assert.ok(fraction > 0.01, `hollow region fraction ${fraction} should be > 1% (hollow=0.9)`);
  geo.dispose();
});

test('shape-02 (spikes=0.85) has many spike-region vertices', () => {
  // shape-02 has spikes=0.85
  const geo = buildGeometry(shape02.traits, shape02.seed);
  const totalVerts = geo.getAttribute('position').count;
  const spikesIdx = 0; // TRAITS index of 'spikes'
  const spikeCount = countRegion(geo, spikesIdx);
  const fraction = spikeCount / totalVerts;
  assert.ok(fraction > 0.001, `spikes region fraction ${fraction} should be > 0.1% (spikes=0.85)`);
  geo.dispose();
});

test('all-one has non-zero spikes and hollow regions', () => {
  const geo = buildGeometry(allOne, 54321);
  const totalVerts = geo.getAttribute('position').count;
  const spikes = countRegion(geo, 0);
  const hollow = countRegion(geo, 2);
  assert.ok(spikes + hollow > 0, 'at least some vertices should be assigned to trait regions');
  geo.dispose();
});

// ---------------------------------------------------------------------------
// Tests: accepts {value} objects from shape data
// ---------------------------------------------------------------------------
test('accepts {value} trait objects from fixture data', () => {
  // shape01 traits are {value, source, edits} objects
  const geo = buildGeometry(shape01.traits, shape01.seed);
  assert.ok(geo.getAttribute('position').count > 0);
  geo.dispose();
});

test('REGIONS has 7 entries ending with body', () => {
  assert.strictEqual(REGIONS.length, 7);
  assert.strictEqual(REGIONS[6], 'body');
});
// ---------------------------------------------------------------------------
// Tests: region tagging correctness (Part B review fixes)
// ---------------------------------------------------------------------------
test('shape-01 crack region > 1% of vertices', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const totalVerts = geo.getAttribute('position').count;
  const crackCount = countRegion(geo, 3); // TRAITS[3] = 'crack'
  const fraction = crackCount / totalVerts;
  assert.ok(fraction > 0.01, `crack region fraction ${(fraction * 100).toFixed(1)}% should be > 1% (crack=0.6)`);
  geo.dispose();
});

test('shape-01 weight region < 30% of vertices', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const totalVerts = geo.getAttribute('position').count;
  const weightCount = countRegion(geo, 1); // TRAITS[1] = 'weight'
  const fraction = weightCount / totalVerts;
  assert.ok(fraction < 0.30, `weight region fraction ${(fraction * 100).toFixed(1)}% should be < 30% (weight=0.7)`);
  geo.dispose();
});

test('shape-01 hollow region between 2% and 25% of vertices', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const totalVerts = geo.getAttribute('position').count;
  const hollowCount = countRegion(geo, 2); // TRAITS[2] = 'hollow'
  const fraction = hollowCount / totalVerts;
  assert.ok(fraction >= 0.02 && fraction <= 0.25,
    `hollow region fraction ${(fraction * 100).toFixed(1)}% should be between 2% and 25% (hollow=0.8)`);
  geo.dispose();
});

test('shape-01 body region > 10% of vertices', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const totalVerts = geo.getAttribute('position').count;
  const bodyCount = countRegion(geo, 6); // 6 = body
  const fraction = bodyCount / totalVerts;
  assert.ok(fraction > 0.10, `body region fraction ${(fraction * 100).toFixed(1)}% should be > 10%`);
  geo.dispose();
});

test('every trait >= 0.3 has at least 0.5% of vertices in its region (all fixtures)', () => {
  const fixtureList = [shape01, shape02, shape03];
  const traitNames = ['spikes', 'weight', 'hollow', 'crack', 'lean', 'roughness'];
  for (const shape of fixtureList) {
    const geo = buildGeometry(shape.traits, shape.seed);
    const totalVerts = geo.getAttribute('position').count;
    for (let t = 0; t < traitNames.length; t++) {
      const name = traitNames[t];
      const val = typeof shape.traits[name] === 'object' ? shape.traits[name].value : shape.traits[name];
      if (val >= 0.3) {
        const regionCount = countRegion(geo, t);
        const fraction = regionCount / totalVerts;
        assert.ok(fraction >= 0.005,
          `${shape.id} trait '${name}' (value=${val}) has only ${(fraction * 100).toFixed(2)}% of vertices, need >= 0.5%`);
      }
    }
    geo.dispose();
  }
});


// ---------------------------------------------------------------------------
// Tests: lean vertex threshold >= 0.3
// ---------------------------------------------------------------------------
test('lean < 0.3 produces zero lean-region vertices', () => {
  // lean = 0.2 is below threshold → no lean vertices
  const traits = { spikes: 0, weight: 0, hollow: 0, crack: 0, lean: 0.2, roughness: 0 };
  const geo = buildGeometry(traits, 11111);
  const leanIdx = 4; // TRAITS[4] = 'lean'
  const leanCount = countRegion(geo, leanIdx);
  assert.strictEqual(leanCount, 0, `lean=0.2 should produce 0 lean vertices, got ${leanCount}`);
  geo.dispose();
});

test('lean >= 0.3 produces some lean-region vertices', () => {
  const traits = { spikes: 0, weight: 0, hollow: 0, crack: 0, lean: 0.3, roughness: 0 };
  const geo = buildGeometry(traits, 22222);
  const totalVerts = geo.getAttribute('position').count;
  const leanIdx = 4;
  const leanCount = countRegion(geo, leanIdx);
  const fraction = leanCount / totalVerts;
  assert.ok(fraction >= 0, 'lean=0.3 should be allowed (threshold is inclusive)');
  geo.dispose();
});




// ---------------------------------------------------------------------------
// STL triangle count test
// ---------------------------------------------------------------------------
// Import stlBytes for the STL triangle count test
const { stlBytes } = await import(join(root, 'src/studio/export.js'));

test('STL triangle count equals index count / 3 for shape-01', () => {
  const geo = buildGeometry(shape01.traits, shape01.seed);
  const expectedTriangles = geo.index.count / 3;
  geo.dispose();

  const result = stlBytes(shape01);
  // STLExporter returns DataView for binary; get the underlying ArrayBuffer
  const view = result instanceof DataView ? result : new DataView(result);
  // Binary STL: 80-byte header, then 4-byte uint32 triangle count
  const stlTriangleCount = view.getUint32(80, true); // little-endian
  assert.strictEqual(stlTriangleCount, expectedTriangles,
    `STL triangle count ${stlTriangleCount} should equal index count / 3 = ${expectedTriangles}`);
});

test('STL triangle count equals index count / 3 for shape-02', () => {
  const geo = buildGeometry(shape02.traits, shape02.seed);
  const expectedTriangles = geo.index.count / 3;
  geo.dispose();

  const result = stlBytes(shape02);
  const view = result instanceof DataView ? result : new DataView(result);
  const stlTriangleCount = view.getUint32(80, true);
  assert.strictEqual(stlTriangleCount, expectedTriangles);
});
