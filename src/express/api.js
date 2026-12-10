/**
 * src/express/api.js
 * Client-side wrappers for the three server routes.
 * Section 9 of SPEC.md — Part A builds these out.
 */

/** @param {import('../shared/schema.js').Input[]} inputs */
export async function listen(inputs) {
  const res = await fetch('/api/listen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs }),
  });
  if (!res.ok) throw new Error(`/api/listen ${res.status}`);
  return res.json();
}

/** @param {import('../shared/schema.js').Input[]} inputs */
export async function translate(inputs) {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs }),
  });
  if (!res.ok) throw new Error(`/api/translate ${res.status}`);
  return res.json();
}

/**
 * @param {object} shape
 * @param {string} text
 */
export async function edit(shape, text) {
  const res = await fetch('/api/edit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shape, text }),
  });
  if (!res.ok) throw new Error(`/api/edit ${res.status}`);
  return res.json();
}
