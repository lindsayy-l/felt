# Part B Notes

## What was built

Part B implements the **Shape + Studio** half of Felt (SPEC.md sections 4 steps 2–4, section 5, section 9).

### Files created

| File | What it does |
|---|---|
| `src/studio/geometry.js` | `buildGeometry(traits, seed)` — mulberry32 PRNG + 3D value noise, 6 trait displacements, per-vertex `region` attribute, watertight icosphere. `weightShadow(value)` for the shadow plane. |
| `src/studio/export.js` | `exportSTL(shape)` — browser download. `stlBytes(shape)` — returns DataView (also works in Node). Scales to 60 mm, centres at origin, +Z up for slicers. |
| `src/studio/collection.js` | `save(shape)`, `list()` (newest first), `remove(id)` — localStorage key `felt.collection`. |
| `src/studio/viewer.js` | Three.js renderer with OrbitControls + damping, warm clay material, soft shadow, `update(traits)` to rebuild geometry live. |
| `src/studio/radar.js` | SVG hexagon radar chart, 6 axes matching TRAITS order, updates live. |
| `src/studio/sliders.js` | 6 range sliders with rAF-throttled updates, animated `setValues(values, animate)` with ease-out cubic (600 ms). |
| `src/studio/why.js` | Raycast on click (< 5 px movement), region → source card, vertex tinting for the tapped region, closes on Escape or tap outside. |
| `src/studio/index.js` | `openStudio(container, shape, opts)` and `openCollection(container, opts)`. Typed-request box calling `api.edit`, Undo button, Keep it, Download, My shapes. Collection screen with static thumbnails. |
| `test/geometry.test.js` | 23 tests: watertight, min-distance, determinism, region attribute, STL triangle count. |
| `scripts/export-fixtures.mjs` | Writes `exports/felt-<id>.stl` for all 3 fixtures. |
| `dev/geometry.html` | All 3 fixture shapes side by side, auto-rotating. |
| `dev/studio.html` | Studio with shape-01, links to shape-02/03 and collection. |

## How to run

```bash
# Tests (23 pass)
npm test

# Export 3 fixture STL files to exports/
npm run export:fixtures

# Dev server (Vite + Node server)
npm run dev
# then open:
#   http://localhost:5173/dev/geometry.html   — 3 shapes side by side
#   http://localhost:5173/dev/studio.html     — full studio

# Production build
npm run build
```

## How Part A connects

In `src/main.js`, replace the stubs:

```js
import { startExpress } from './express/index.js';  // Part A
import { openStudio } from './studio/index.js';      // Part B

const app = document.getElementById('app');
startExpress((shape) => openStudio(app, shape));
```

The `openStudio` signature is `(container: HTMLElement, shape: object, opts?: { readOnly?: boolean, onBack?: () => void })`.

## Anything not finished

- **STL file size** is ~2.3 MB per shape (IcosahedronGeometry detail=48 produces ~46k triangles). This is large for printing but opens fine in PrusaSlicer/Bambu Studio. Reduce `IcosahedronGeometry(1, 32)` for smaller files if needed.
- **Typed-request box** works but requires the Node server (`npm run dev`) to be running and Part A's `/api/edit` to return valid JSON `{ changes, reply }`.
- **Collection thumbnails** render asynchronously via an offscreen canvas; on very fast machines the first paint may show a black square for a frame.
- **Material look** (stone, clay, glass) is noted as a stretch goal in the SPEC and is not built.
