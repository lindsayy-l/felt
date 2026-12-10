/**
 * src/shared/schema.js
 * Shared data contracts for the Felt shape system.
 * Section 9 of SPEC.md.
 */

/** Canonical ordered list of the six shape traits. */
export const TRAITS = ['spikes', 'weight', 'hollow', 'crack', 'lean', 'roughness'];

/**
 * Validate a single trait entry.
 * @param {unknown} entry
 * @returns {{ ok: boolean, errors: string[] }}
 */
function validateTraitEntry(name, entry) {
  const errors = [];
  if (typeof entry !== 'object' || entry === null) {
    return { ok: false, errors: [`traits.${name} must be an object`] };
  }
  if (typeof entry.value !== 'number' || entry.value < 0 || entry.value > 1) {
    errors.push(`traits.${name}.value must be a number in [0, 1]`);
  }
  if (entry.source !== null) {
    if (typeof entry.source !== 'object') {
      errors.push(`traits.${name}.source must be null or an object`);
    } else {
      if (typeof entry.source.inputId !== 'string') {
        errors.push(`traits.${name}.source.inputId must be a string`);
      }
      if (typeof entry.source.quote !== 'string') {
        errors.push(`traits.${name}.source.quote must be a string`);
      }
    }
  }
  if (!Array.isArray(entry.edits)) {
    errors.push(`traits.${name}.edits must be an array`);
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Validate a shape object against the section-9 contract.
 *
 * @param {unknown} shape  – the object to validate
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateShape(shape) {
  const errors = [];

  if (typeof shape !== 'object' || shape === null) {
    return { ok: false, errors: ['shape must be an object'] };
  }

  // --- top-level fields ----
  if (typeof shape.id !== 'string' || shape.id.trim() === '') {
    errors.push('shape.id must be a non-empty string');
  }
  if (typeof shape.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(shape.date)) {
    errors.push('shape.date must be a YYYY-MM-DD string');
  }
  if (typeof shape.seed !== 'number' || !Number.isInteger(shape.seed) || shape.seed < 0) {
    errors.push('shape.seed must be a non-negative integer');
  }
  if (typeof shape.metaphor !== 'string' || shape.metaphor.trim() === '') {
    errors.push('shape.metaphor must be a non-empty string');
  }
  if (!Array.isArray(shape.inputs)) {
    errors.push('shape.inputs must be an array');
  }

  // --- traits block ----
  if (typeof shape.traits !== 'object' || shape.traits === null) {
    errors.push('shape.traits must be an object');
  } else {
    for (const name of TRAITS) {
      if (!(name in shape.traits)) {
        errors.push(`shape.traits.${name} is missing`);
      } else {
        const { errors: te } = validateTraitEntry(name, shape.traits[name]);
        errors.push(...te);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Validate an input object against the section-9 contract.
 *
 * @param {unknown} input
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateInput(input) {
  const errors = [];
  const TYPES = ['answer', 'text', 'voice', 'pick'];

  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: ['input must be an object'] };
  }
  if (typeof input.id !== 'string' || input.id.trim() === '') {
    errors.push('input.id must be a non-empty string');
  }
  if (!TYPES.includes(input.type)) {
    errors.push(`input.type must be one of: ${TYPES.join(', ')}`);
  }
  if (typeof input.text !== 'string') {
    errors.push('input.text must be a string');
  }
  if (input.type === 'pick' && typeof input.tileId !== 'string') {
    errors.push('input.tileId must be a string when type is "pick"');
  }

  return { ok: errors.length === 0, errors };
}
