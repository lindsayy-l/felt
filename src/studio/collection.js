/**
 * src/studio/collection.js
 * Saves, lists, and removes shapes in localStorage under key "felt.collection".
 * Section 9 of SPEC.md — Part B.
 */

const KEY = 'felt.collection';

/** @param {object} shape */
export function save(shape) {
  const all = list();
  const idx = all.findIndex((s) => s.id === shape.id);
  if (idx >= 0) all[idx] = shape; else all.push(shape);
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** @returns {object[]} sorted newest first by date */
export function list() {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) || '[]');
    // Sort newest first by date string (YYYY-MM-DD sorts correctly lexicographically)
    return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch {
    return [];
  }
}

/**
 * Remove a shape from the collection by id.
 * @param {string} id
 */
export function remove(id) {
  const all = list();
  const filtered = all.filter((s) => s.id !== id);
  localStorage.setItem(KEY, JSON.stringify(filtered));
}
