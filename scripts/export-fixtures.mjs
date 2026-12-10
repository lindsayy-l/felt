#!/usr/bin/env node
/**
 * scripts/export-fixtures.mjs
 * Write exports/felt-<fixture-id>.stl for all 3 fixtures.
 * Run with: node scripts/export-fixtures.mjs  (or npm run export:fixtures)
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// Import stlBytes from the studio export module
const { stlBytes } = await import(join(root, 'src/studio/export.js'));

const fixtureNames = ['shape-01.json', 'shape-02.json', 'shape-03.json'];
const outDir = join(root, 'exports');
mkdirSync(outDir, { recursive: true });

for (const name of fixtureNames) {
  const shape = JSON.parse(readFileSync(join(root, 'src/shared/fixtures', name), 'utf8'));
  const result = stlBytes(shape);
  // STLExporter returns a DataView for binary; extract the underlying buffer
  const buffer = result instanceof DataView ? result.buffer : result;
  const outName = `felt-${shape.id}.stl`;
  const outPath = join(outDir, outName);
  writeFileSync(outPath, Buffer.from(buffer));
  const kb = (buffer.byteLength / 1024).toFixed(1);
  console.log(`✓ ${outName}  (${kb} KB)`);
}

console.log('Done — 3 STL files written to exports/');
