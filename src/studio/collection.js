/**
 * src/studio/collection.js
 * Saves and lists shapes in localStorage under key "felt.collection".
 * Section 9 of SPEC.md — Part B builds this out.
 */

const KEY = 'felt.collection';

/** @param {object} shape */
export function save(shape) {
  const all = list();
  const idx = all.findIndex((s) => s.id === shape.id);
  if (idx >= 0) all[idx] = shape; else all.push(shape);
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** @returns {object[]} sorted newest first */
export function list() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}
