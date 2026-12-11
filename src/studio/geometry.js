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

/** Narrow pointed spikes: pow(dot, 60) profile */
function spikeDisplacement(normalDir, spikeCentres, traitVal) {
  if (traitVal <= 0) return 0;
  let total = 0;
  for (let i = 0; i < spikeCentres.length; i++) {
    const d = normalDir.dot(spikeCentres[i]);
    if (d <= 0) continue;
    // pow(d, 60) → near-zero everywhere except close to the spike tip
    const influence = Math.pow(d, 60);
    total += influence * traitVal * 0.6;
  }
  return total;
}

/** Localized Gaussian hollow dent; zero beyond ~1.2 rad */
function hollowDisplacement(normalDir, traitVal, hollowDir) {
  if (traitVal <= 0) return 0;
  const dot = normalDir.dot(hollowDir);
  // angle from hollowDir
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
  if (angle > 1.2) return 0;
  const sigma = 0.4; // angular sigma ~0.4 rad
  const gaussian = Math.exp(-(angle * angle) / (2 * sigma * sigma));
  return -gaussian * traitVal * 0.45;
}

/**
 * Crack groove: plane distance with low-frequency noise offset on the plane
 * so the groove line wobbles rather than staying a perfect great circle.
 */
function crackDisplacement(normalDir, traitVal, crackNormal, noise) {
  if (traitVal <= 0) return 0;
  // Offset the plane distance with low-freq noise to make the line wobble
  const nv = noise(normalDir.x * 1.5, normalDir.y * 1.5, normalDir.z * 1.5);
  const wobble = (nv - 0.5) * 0.15; // ±0.075 offset
  const dist = Math.abs(normalDir.dot(crackNormal) + wobble);
  const width = 0.08;
  if (dist > width) return 0;
  const t = 1 - dist / width;
  return -t * t * traitVal * 0.3;
}

/** Roughness: two octaves for a gritty look */
function roughnessDisplacement(origPos, traitVal, noise) {
  if (traitVal <= 0) return 0;
  const nv1 = noise(origPos.x * 8 + 100, origPos.y * 8 + 200, origPos.z * 8 + 300);
  // Second higher-frequency octave
  const nv2 = noise(origPos.x * 24 + 400, origPos.y * 24 + 500, origPos.z * 24 + 600);
  return ((nv1 - 0.5) * 2 * 0.75 + (nv2 - 0.5) * 2 * 0.25) * traitVal * 0.12;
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

  // --- Base geometry (detail 32 for ≤40 ms build time, still watertight) ---
  let geo = new THREE.IcosahedronGeometry(1, 32);

  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');

  geo = mergeVertices(geo);

  const posAttr = geo.getAttribute('position');
  const count = posAttr.count;

  // Clone original positions
  const origPos = new Float32Array(posAttr.array.length);
  origPos.set(posAttr.array);

  // --- Seeded per-shape RNG ---
  const noise = makeNoise3D(seed ^ 0xdeadbeef);

  // Pre-compute seeded parameters
  const spikeCount = 3 + Math.round(9 * tv.spikes);
  const spikeCentres = [];
  const rngSpikes = mulberry32(seed ^ 0x12345678);
  for (let i = 0; i < spikeCount; i++) {
    spikeCentres.push(seededDirection(rngSpikes));
  }

  const rngHollow = mulberry32(seed ^ 0xabcdef01);
  const hollowDir = seededDirection(rngHollow);

  const rngCrack = mulberry32(seed ^ 0x11223344);
  const crackNormal = seededDirection(rngCrack);

  // Lean: project onto horizontal plane so it only tips the shape, not stretches it vertically
  const rngLean = mulberry32(seed ^ 0x55667788);
  const rawLeanDir = seededDirection(rngLean);
  const leanDir = new THREE.Vector3(rawLeanDir.x, 0, rawLeanDir.z).normalize();
  // If leanDir is degenerate (rawLean was near vertical), pick a fixed horizontal
  if (leanDir.length() < 0.1) leanDir.set(1, 0, 0);

  const noiseRough = makeNoise3D(seed ^ 0x99aabbcc);

  // --- Scratch vectors (reused per vertex, no allocations in loop) ---
  const pos = new THREE.Vector3();
  const normalDir = new THREE.Vector3();
  const origVec = new THREE.Vector3();

  // --- Region attribution array ---
  const regionArr = new Float32Array(count);

  // Weight: scale + squash pre-computed constants
  const scaleFactor = 1 + tv.weight * 0.35;
  const squashY = 1 - tv.weight * 0.3;
  // Flat base depth: how much to lift the bottom
  const flatDepth = tv.weight * 0.4;

  for (let i = 0; i < count; i++) {
    pos.fromArray(origPos, i * 3);
    origVec.copy(pos);
    normalDir.copy(pos).normalize(); // unit normal on unit sphere

    // ---- Displacement per local trait (not weight) ----

    // 0: spikes — narrow pow(dot,60) profile
    const dSpike = tv.spikes > 0 ? spikeDisplacement(normalDir, spikeCentres, tv.spikes) : 0;

    // 2: hollow — localized Gaussian dent
    const dHollow = tv.hollow > 0 ? hollowDisplacement(normalDir, tv.hollow, hollowDir) : 0;

    // 3: crack — wobbling groove
    const dCrack = tv.crack > 0 ? crackDisplacement(normalDir, tv.crack, crackNormal, noise) : 0;

    // 4: lean — horizontal tilt only
    const dLean = tv.lean > 0 ? (origVec.y + 1) * 0.5 * tv.lean * 0.3 : 0;

    // 5: roughness — two octave noise
    const dRough = tv.roughness > 0 ? roughnessDisplacement(origVec, tv.roughness, noiseRough) : 0;

    // ---- Apply displacements ----

    // Weight: global scale + squash
    pos.x *= scaleFactor;
    pos.z *= scaleFactor;
    if (pos.y < 0) {
      pos.y = pos.y * (1 - tv.weight * 0.4) * squashY * scaleFactor;
    } else {
      pos.y *= squashY * scaleFactor;
    }

    // Spikes: push outward
    pos.x += normalDir.x * dSpike;
    pos.y += normalDir.y * dSpike;
    pos.z += normalDir.z * dSpike;

    // Hollow: push inward along normal
    pos.x += normalDir.x * dHollow;
    pos.y += normalDir.y * dHollow;
    pos.z += normalDir.z * dHollow;

    // Crack: push inward along normal
    pos.x += normalDir.x * dCrack;
    pos.y += normalDir.y * dCrack;
    pos.z += normalDir.z * dCrack;

    // Lean: shift top in horizontal direction
    if (tv.lean > 0) {
      pos.x += leanDir.x * dLean;
      pos.z += leanDir.z * dLean;
    }

    // Roughness: displacement along original normal
    pos.x += normalDir.x * dRough;
    pos.y += normalDir.y * dRough;
    pos.z += normalDir.z * dRough;

    // Weight flat base: clamp y to minY + flatDepth
    // We determine this per-vertex: for vertices in the bottom band,
    // apply a flat floor. We track which are clamped for the region.
    let isClamped = false;
    if (tv.weight > 0) {
      // After all transforms, the natural minimum y for a unit sphere scaled by weight is roughly:
      // -(1 * squashY * scaleFactor * (1 - weight*0.4))
      // We use a threshold: the bottom flatDepth fraction of the shape's height
      const weightedMinY = -squashY * scaleFactor * (1 - tv.weight * 0.4);
      const flatFloor = weightedMinY + flatDepth * squashY * scaleFactor;
      if (pos.y < flatFloor) {
        pos.y = flatFloor;
        isClamped = true;
      }
    }

    // --- Clamp to at least 0.35 of base radius (use 0.3501 to avoid FP rounding below 0.35) ---
    const dist = Math.sqrt(pos.x * pos.x + pos.y * pos.y + pos.z * pos.z);
    if (dist < 0.3501) {
      const inv = 0.3501 / dist;
      pos.x *= inv;
      pos.y *= inv;
      pos.z *= inv;
    }

    posAttr.setXYZ(i, pos.x, pos.y, pos.z);

    // ---- Region attribution ----
    // Weight region: only vertices clamped to the flat base.
    // Lean region: only the top 25% of the shape (lean tilts the top).
    // Crack priority inside its groove.
    // Roughness: only where no stronger local trait wins.
    // Weight/lean contribute 0 to general competition (whole-shape transforms).

    let region = 6; // body default

    if (isClamped) {
      // Bottom flat band → weight region
      region = 1; // TRAITS index 1 = 'weight'
    } else {
      // Crack priority inside groove
      const crackAbs = Math.abs(dCrack);
      if (crackAbs > 0 && tv.crack > 0.1) {
        region = 3; // crack
      } else {
        const spikeAbs = Math.abs(dSpike);
        const hollowAbs = Math.abs(dHollow);
        const roughAbs = Math.abs(dRough);

        // Lean only applies to the top quarter (origVec.y > 0.5 on unit sphere)
        // Only tag lean region vertices when lean >= 0.3 (task §6)
        const leanAbs = (tv.lean >= 0.3 && origVec.y > 0.5) ? dLean : 0;

        const threshold = 0.02;
        let maxDisp = threshold;

        if (spikeAbs > maxDisp) { maxDisp = spikeAbs; region = 0; }
        if (hollowAbs > maxDisp) { maxDisp = hollowAbs; region = 2; }
        if (crackAbs > maxDisp) { maxDisp = crackAbs; region = 3; }
        if (leanAbs > maxDisp) { maxDisp = leanAbs; region = 4; }
        // Roughness wins where it beats the threshold and no other local trait is stronger
        if (roughAbs > threshold && roughAbs > maxDisp) {
          region = 5;
        }
      }
    }

    regionArr[i] = region;
  }

  posAttr.needsUpdate = true;

  geo.setAttribute('region', new THREE.BufferAttribute(regionArr, 1));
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
    opacity: 0.25 + value * 0.5,
    scale: 1.2 + value * 0.8,
  };
}
