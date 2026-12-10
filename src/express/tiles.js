/**
 * src/express/tiles.js
 * 24 fixed pick tiles. Each tile has an id, label, and preset trait values.
 * The AI picks 8 from this list; it cannot invent new ones.
 * Section 5 of SPEC.md.
 *
 * TODO (Part A): fill in all 24 tiles per SPEC section 5.
 */

export const TILES = [
  { id: 'wet-stone',                 label: 'wet stone',                  traits: { weight: 0.7, roughness: 0.2 } },
  { id: 'frayed-rope',               label: 'frayed rope',                traits: { crack: 0.5, roughness: 0.6 } },
  { id: 'shell-with-something-inside', label: 'shell with something inside', traits: { hollow: 0.6 } },
  { id: 'thorn',                     label: 'thorn',                      traits: { spikes: 0.8 } },
  { id: 'leaning-fence',             label: 'leaning fence',              traits: { lean: 0.7 } },
  { id: 'rough-patch',               label: 'rough patch',                traits: { roughness: 0.7, weight: 0.3 } },
  { id: 'closed-fist',               label: 'closed fist',                traits: { spikes: 0.5, weight: 0.6 } },
  { id: 'cracked-bowl',              label: 'cracked bowl',               traits: { crack: 0.7, hollow: 0.4 } },
  // Remaining 16 tiles to be added in Part A.
];
