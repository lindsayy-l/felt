/**
 * src/studio/geometry.js
 * buildGeometry(traits, seed) → THREE.BufferGeometry
 * Section 5 of SPEC.md — Part B.
 */

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TRAITS } from '../shared/schema.js';

/** Canonical region labels — indices 0-5 match TRAITS, index 6 is 'body'. */
export const REGIONS = [...TRAITS, 'body'];

// ---------------------------------------------------------------------------
// Seeded PRNG: mulberry32
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Seeded 3-D value noise (smooth tricubic interpolation)
// ---------------------------------------------------------------------------
function makeNoise3D(seed) {
  const rng = mulberry32(seed);
  const SIZE = 64;
  const perm = new Uint8Array(SIZE * SIZE * SIZE);
  // Fill with random values
  for (let i = 0; i < perm.length; i++) perm[i] = (rng() * 256) | 0;

  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function lerp(a, b, t) { return a + (fade(t)) * (b - a); }

  function idx(x, y, z) {
    const xi = ((x % SIZE) + SIZE) % SIZE;
    const yi = ((y % SIZE) + SIZE) % SIZE;
    const zi = ((z % SIZE) + SIZE) % SIZE;
    return perm[(xi + perm[(yi + perm[zi % SIZE]) % SIZE]) % SIZE] / 255;
  }

  return function noise(x, y, z) {
    const X = Math.floor(x); const fx = x - X;
    const Y = Math.floor(y); const fy = y - Y;
    const Z = Math.floor(z); const fz = z - Z;
    return lerp(
      lerp(lerp(idx(X,Y,Z), idx(X+1,Y,Z), fx), lerp(idx(X,Y+1,Z), idx(X+1,Y+1,Z), fx), fy),
      lerp(lerp(idx(X,Y,Z+1), idx(X+1,Y,Z+1), fx), lerp(idx(X,Y+1,Z+1), idx(X+1,Y+1,Z+1), fx), fy),
      fz
    );
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function seededDirection(rng) {
  // Uniform sphere sampling
  const theta = rng() * Math.PI * 2;
  const phi = Math.acos(2 * rng() - 1);
  return new THREE.Vector3(
    Math.sin(phi) * Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
    Math.cos(phi)
  );
}

function extractValue(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'value' in v) return v.value;
  return 0;
}

// ---------------------------------------------------------------------------
// Individual trait displacement functions
// Each returns a scalar displacement along the vertex's outward normal.
// Positive = outward, negative = inward.
// ---------------------------------------------------------------------------

function applySpikes(pos, traitVal, rng, noise) {
  if (traitVal <= 0) return 0;
  const count = 3 + Math.round(9 * traitVal);
  let totalDisp = 0;
  for (let i = 0; i < count; i++) {
    const centre = seededDirection(rng);
    const dot = pos.dot(centre); // -1 to 1
    const t = (dot + 1) * 0.5; // 0 to 1
    // Sharp falloff: only the top ~20% of dot product
    const influence = Math.max(0, (t - 0.8) / 0.2);
    const sharpness = influence * influence * influence; // very sharp
    totalDisp += sharpness * traitVal * 0.6;
  }
  return totalDisp;
}

function applyWeight(pos, traitVal) {
  // Weight: scale up to 1.35x, squash vertically to 0.7x, flatten bottom
  // Applied to XYZ directly (not displacement along normal), but we
  // compute the effective displacement for the region attribution.
  // The actual transformation is applied to the vertex directly.
  return 0; // handled separately in buildGeometry
}

function applyHollow(pos, traitVal, hollowDir) {
  if (traitVal <= 0) return 0;
  // Bell-shaped inward dent: strongest at the direction, falls off
  const dot = pos.dot(hollowDir); // -1 to 1
  const t = (dot + 1) * 0.5; // 0 to 1
  // Bell shape: peaks at t=1 (the direction)
  const bell = t * t * t * t; // very concentrated at the direction
  return -bell * traitVal * 0.45;
}

function applyCrack(pos, traitVal, crackNormal, noise) {
  if (traitVal <= 0) return 0;
  // Plane through origin with crackNormal
  const dist = Math.abs(pos.dot(crackNormal));
  // Noise-wobble the groove width
  const nv = noise(pos.x * 3, pos.y * 3, pos.z * 3);
  const width = 0.05 + nv * 0.08;
  if (dist > width) return 0;
  const t = 1 - dist / width;
  return -t * t * traitVal * 0.3;
}

function applyLean(pos, traitVal, leanDir) {
  // Lean: shift the top sideways in a seeded direction and scale one side
  // Returns displacement along the lean direction (applied separately)
  return 0; // handled separately in buildGeometry
}

function applyRoughness(pos, traitVal, noise) {
  if (traitVal <= 0) return 0;
  // High-frequency noise along the normal
  const nv = noise(pos.x * 8 + 100, pos.y * 8 + 200, pos.z * 8 + 300);
  return (nv - 0.5) * 2 * traitVal * 0.12;
}

// ---------------------------------------------------------------------------
// Main: buildGeometry
// ---------------------------------------------------------------------------

/**
 * Build a 3D shape geometry from trait values and a seed.
 *
 * @param {Record<string, number|{value:number}>} traits  trait name → 0–1
 * @param {number} seed  integer seed
 * @returns {THREE.BufferGeometry}
 */
export function buildGeometry(traits, seed) {
  // Extract plain numbers
  const tv = {};
  for (const name of TRAITS) {
    tv[name] = extractValue(traits[name]);
  }

  // --- Base geometry ---
  let geo = new THREE.IcosahedronGeometry(1, 48);

  // Delete normal and uv attributes before mergeVertices to prevent UV-seam splits
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');

  geo = mergeVertices(geo);

  const posAttr = geo.getAttribute('position');
  const count = posAttr.count;

  // Clone original positions (we need them for displacement functions)
  const origPos = new Float32Array(posAttr.array.length);
  origPos.set(posAttr.array);

  // --- Seeded per-shape RNG ---
  const rng = mulberry32(seed);
  const noise = makeNoise3D(seed ^ 0xdeadbeef);

  // Pre-compute seeded parameters for traits that need them
  // Spikes: spike centres generated during displacement per vertex
  // We need to pre-generate them so they're consistent
  const spikeCount = 3 + Math.round(9 * tv.spikes);
  const spikeCentres = [];
  const rngSpikes = mulberry32(seed ^ 0x12345678);
  for (let i = 0; i < spikeCount; i++) {
    spikeCentres.push(seededDirection(rngSpikes));
  }

  // Hollow direction
  const rngHollow = mulberry32(seed ^ 0xabcdef01);
  const hollowDir = seededDirection(rngHollow);

  // Crack normal
  const rngCrack = mulberry32(seed ^ 0x11223344);
  const crackNormal = seededDirection(rngCrack);

  // Lean direction
  const rngLean = mulberry32(seed ^ 0x55667788);
  const leanDir = seededDirection(rngLean);
  // Also pick a "right" direction perpendicular to leanDir
  const leanRight = new THREE.Vector3(1, 0, 0);
  if (Math.abs(leanDir.dot(leanRight)) > 0.9) leanRight.set(0, 1, 0);
  leanRight.crossVectors(leanDir, leanRight).normalize();

  // Roughness noise uses a different octave
  const noiseRough = makeNoise3D(seed ^ 0x99aabbcc);

  // --- Per-vertex displacement ---
  const regionArr = new Float32Array(count);
  const pos = new THREE.Vector3();
  const origVec = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    pos.fromArray(origPos, i * 3);
    origVec.copy(pos);
    const r = origVec.length();
    const normalDir = origVec.clone().normalize();

    // Track displacement per trait
    const displacements = new Float32Array(6); // indices match TRAITS

    // 0: spikes
    if (tv.spikes > 0) {
      let spikeDisp = 0;
      for (const centre of spikeCentres) {
        const dot = normalDir.dot(centre);
        const t = (dot + 1) * 0.5;
        const influence = Math.max(0, (t - 0.8) / 0.2);
        spikeDisp += influence * influence * influence * tv.spikes * 0.6;
      }
      displacements[0] = spikeDisp;
    }

    // 1: weight — scale + squash + flatten bottom (applied to XYZ directly)
    // We store magnitude of weight displacement for region attribution
    if (tv.weight > 0) {
      // Scale up
      const scaleFactor = 1 + tv.weight * 0.35;
      // Squash vertically
      const squashY = 1 - tv.weight * 0.3;
      // Flatten bottom: if y < 0, push it up
      const flattenedY = pos.y < 0 ? pos.y * (1 - tv.weight * 0.4) : pos.y;
      const weightedPos = new THREE.Vector3(
        pos.x * scaleFactor,
        flattenedY * squashY * scaleFactor,
        pos.z * scaleFactor
      );
      displacements[1] = weightedPos.distanceTo(pos);
    }

    // 2: hollow
    if (tv.hollow > 0) {
      const hollowDisp = applyHollow(normalDir, tv.hollow, hollowDir);
      displacements[2] = Math.abs(hollowDisp);
    }

    // 3: crack
    if (tv.crack > 0) {
      const crackDisp = applyCrack(normalDir, tv.crack, crackNormal, noise);
      displacements[3] = Math.abs(crackDisp);
    }

    // 4: lean
    if (tv.lean > 0) {
      const heightFactor = (pos.y + 1) * 0.5; // 0 at bottom, 1 at top
      const leanAmt = heightFactor * tv.lean * 0.3;
      displacements[4] = Math.abs(leanAmt);
    }

    // 5: roughness
    if (tv.roughness > 0) {
      const roughDisp = applyRoughness(pos, tv.roughness, noiseRough);
      displacements[5] = Math.abs(roughDisp);
    }

    // --- Apply all displacements ---

    // Weight: scale + squash + flatten
    const scaleFactor = 1 + tv.weight * 0.35;
    const squashY = 1 - tv.weight * 0.3;
    pos.x *= scaleFactor;
    pos.z *= scaleFactor;
    if (pos.y < 0) {
      pos.y = pos.y * (1 - tv.weight * 0.4) * squashY * scaleFactor;
    } else {
      pos.y *= squashY * scaleFactor;
    }

    // Spikes: push outward along normal
    pos.addScaledVector(normalDir, displacements[0]);

    // Hollow: push inward along normal
    pos.addScaledVector(normalDir, applyHollow(normalDir, tv.hollow, hollowDir));

    // Crack: push inward along normal
    pos.addScaledVector(normalDir, applyCrack(normalDir, tv.crack, crackNormal, noise));

    // Lean: shift top sideways + scale one side
    if (tv.lean > 0) {
      const heightFactor = (origVec.y + 1) * 0.5;
      pos.addScaledVector(leanDir, heightFactor * tv.lean * 0.3);
      // Scale one side differently
      const sideDot = normalDir.dot(leanRight);
      const sideScale = 1 + sideDot * tv.lean * 0.2;
      pos.x *= sideScale;
      pos.z *= sideScale;
    }

    // Roughness: displacement along original normal
    pos.addScaledVector(normalDir, applyRoughness(origVec, tv.roughness, noiseRough));

    // --- Clamp to at least 0.35 of base radius ---
    const dist = pos.length();
    if (dist < 0.35) {
      pos.normalize().multiplyScalar(0.35);
    }

    posAttr.setXYZ(i, pos.x, pos.y, pos.z);

    // --- Region attribution ---
    // Find the trait that displaced this vertex the most
    let maxDisp = 0.02; // threshold
    let region = 6; // body
    for (let t = 0; t < 6; t++) {
      if (displacements[t] > maxDisp) {
        maxDisp = displacements[t];
        region = t;
      }
    }
    regionArr[i] = region;
  }

  posAttr.needsUpdate = true;

  // Add region attribute
  geo.setAttribute('region', new THREE.BufferAttribute(regionArr, 1));

  // Recompute normals
  geo.computeVertexNormals();

  return geo;
}

/**
 * Returns shadow parameters for the viewer's ground shadow.
 * @param {number} value  weight trait value 0–1
 * @returns {{ opacity: number, scale: number }}
 */
export function weightShadow(value) {
  return {
    opacity: 0.15 + value * 0.4,
    scale: 1 + value * 0.5,
  };
}
