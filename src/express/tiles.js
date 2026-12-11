/**
 * src/express/tiles.js
 * 24 fixed pick tiles. Each tile has an id, label, and preset trait values.
 * The AI picks 8 from this list; it cannot invent new ones.
 * Section 6 of SPEC.md.
 *
 * Trait values are on [0, 1]. Omitted traits are treated as 0.
 */

export const TILES = [
  // ── heavy / burdened ────────────────────────────────────────────────────────
  { id: 'wet-stone',
    label: 'wet stone',
    traits: { weight: 0.7, roughness: 0.2 } },

  { id: 'hollow-log',
    label: 'hollow log',
    traits: { hollow: 0.7, weight: 0.5, roughness: 0.3 } },

  { id: 'chipped-mug',
    label: 'chipped mug',
    traits: { hollow: 0.5, crack: 0.4, weight: 0.3 } },

  { id: 'still-water',
    label: 'still water',
    traits: { weight: 0.5, hollow: 0.4 } },

  // ── frayed / cracked ─────────────────────────────────────────────────────────
  { id: 'frayed-rope',
    label: 'frayed rope',
    traits: { crack: 0.5, roughness: 0.6 } },

  { id: 'cracked-bowl',
    label: 'cracked bowl',
    traits: { crack: 0.7, hollow: 0.4 } },

  { id: 'rusted-hinge',
    label: 'rusted hinge',
    traits: { crack: 0.5, roughness: 0.5, lean: 0.3 } },

  { id: 'paper-folded-wrong',
    label: 'paper folded wrong',
    traits: { crack: 0.6, lean: 0.4 } },

  // ── hollow / empty ────────────────────────────────────────────────────────────
  { id: 'shell-with-something-inside',
    label: 'shell with something inside',
    traits: { hollow: 0.6 } },

  { id: 'tide-pool',
    label: 'tide pool',
    traits: { hollow: 0.6, weight: 0.3, roughness: 0.2 } },

  { id: 'fogged-glass',
    label: 'fogged glass',
    traits: { hollow: 0.5, lean: 0.2 } },

  { id: 'pressed-flower',
    label: 'pressed flower',
    traits: { hollow: 0.4, weight: 0.4, crack: 0.3 } },

  // ── sharp / tense ─────────────────────────────────────────────────────────────
  { id: 'thorn',
    label: 'thorn',
    traits: { spikes: 0.8 } },

  { id: 'closed-fist',
    label: 'closed fist',
    traits: { spikes: 0.5, weight: 0.6 } },

  { id: 'clenched-jaw',
    label: 'clenched jaw',
    traits: { spikes: 0.6, weight: 0.4, roughness: 0.3 } },

  { id: 'wire-mesh',
    label: 'wire mesh',
    traits: { spikes: 0.4, roughness: 0.5, lean: 0.2 } },

  // ── off-balance / uncertain ───────────────────────────────────────────────────
  { id: 'leaning-fence',
    label: 'leaning fence',
    traits: { lean: 0.7 } },

  { id: 'uneven-ground',
    label: 'uneven ground',
    traits: { lean: 0.6, roughness: 0.4 } },

  { id: 'knotted-thread',
    label: 'knotted thread',
    traits: { lean: 0.4, crack: 0.3, roughness: 0.4 } },

  { id: 'tangled-roots',
    label: 'tangled roots',
    traits: { lean: 0.5, roughness: 0.5, weight: 0.3 } },

  // ── rough / raw ───────────────────────────────────────────────────────────────
  { id: 'rough-patch',
    label: 'rough patch',
    traits: { roughness: 0.7, weight: 0.3 } },

  { id: 'blunt-edge',
    label: 'blunt edge',
    traits: { roughness: 0.4, weight: 0.5, spikes: 0.2 } },

  { id: 'stretched-elastic',
    label: 'stretched elastic',
    traits: { roughness: 0.3, lean: 0.5, spikes: 0.3 } },

  { id: 'pebble-in-shoe',
    label: 'pebble in shoe',
    traits: { roughness: 0.6, spikes: 0.3, weight: 0.2 } },
];

/** Look up a tile by id. Returns undefined if not found. */
export function getTile(id) {
  return TILES.find((t) => t.id === id);
}
