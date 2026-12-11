/**
 * src/studio/export.js
 * exportSTL(shape) — build geometry, scale to 60 mm, export binary STL, download.
 * stlBytes(shape)  — same but returns ArrayBuffer without downloading (for Node).
 * Section 5 of SPEC.md — Part B.
 */

import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { buildGeometry } from './geometry.js';

const EXPORTER = new STLExporter();

/**
 * Build geometry, scale to 60 mm bounding-box, orient so Y+ is up for the
 * shape but export so the bottom is at z=0 and +Z is up (slicer convention).
 *
 * @param {object} shape
 * @returns {ArrayBuffer}
 */
export function stlBytes(shape) {
  const geo = buildGeometry(shape.traits, shape.seed);

  // Create a temporary mesh (required by STLExporter)
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial());

  // Compute bounding box in world space
  geo.computeBoundingBox();
  const bbox = geo.boundingBox;
  const size = new THREE.Vector3();
  bbox.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z);

  // Scale so largest dimension = 60 mm
  const scale = 60 / maxDim;
  mesh.scale.setScalar(scale);

  // Centre the mesh horizontally, bottom at z=0
  // Three.js uses Y-up; slicers expect Z-up.
  // We rotate -90° around X so Y becomes Z (up in slicers).
  mesh.rotation.x = -Math.PI / 2;

  // Update world matrix
  mesh.updateMatrixWorld(true);

  // After rotation the bounding box changes — recompute in world space
  const tempGeo = geo.clone();
  tempGeo.applyMatrix4(mesh.matrixWorld);
  tempGeo.computeBoundingBox();
  const worldBbox = tempGeo.boundingBox;
  const worldSize = new THREE.Vector3();
  worldBbox.getSize(worldSize);

  // Translate so bottom (minZ) is at 0 and centre XY is at origin
  mesh.position.set(
    -(worldBbox.min.x + worldSize.x / 2),
    -(worldBbox.min.y + worldSize.y / 2),
    -worldBbox.min.z
  );
  mesh.updateMatrixWorld(true);
  tempGeo.dispose();

  // Export binary STL
  const result = EXPORTER.parse(mesh, { binary: true });

  // Dispose temporary objects
  geo.dispose();
  mesh.geometry.dispose();

  return result;
}

/**
 * Build geometry, export as binary STL, and trigger a browser download.
 *
 * @param {object} shape
 */
export function exportSTL(shape) {
  const bytes = stlBytes(shape);

  // Build filename: felt-YYYY-MM-DD.stl using shape.date
  const date = shape.date || new Date().toISOString().slice(0, 10);
  const filename = `felt-${date}.stl`;

  // Create blob and download
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
