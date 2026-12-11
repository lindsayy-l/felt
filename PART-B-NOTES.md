# Part B Notes

## What was built

Part B implements the **Shape + Studio** half of Felt (SPEC.md sections 4 steps 2–4, section 5, section 9).

### Files created

| File | What it does |
|---|---|
| `src/studio/geometry.js` | `buildGeometry(traits, seed)` — mulberry32 PRNG + 3D value noise, 6 trait displacements, per-vertex `region` attribute, watertight icosphere. `weightShadow(value)` for the shadow plane. |
| `src/studio/export.js` | `exportSTL(shape)` — browser download. `stlBytes(shape)` — returns DataView (also works in Node). Scales to 60 mm, centres at origin, +Z up for slicers. |
| `src/studio/collection.js` | `save(shape)`, `list()` (newest first), `remove(id)` — localStorage key `felt.collection`. |
| `src/studio/viewer.js` | Three.js renderer with OrbitControls + damping, warm clay material, soft shadow, `update(traits)` to rebuild geometry live. Ground plane follows bounding box. |
| `src/studio/radar.js` | SVG hexagon radar chart, 6 axes matching TRAITS order, updates live. |
| `src/studio/sliders.js` | 6 range sliders with rAF-throttled updates, animated `setValues(values, animate, onAnimate)` with ease-out cubic (600 ms) and per-frame onAnimate callback. |
| `src/studio/why.js` | Raycast on click (< 5 px movement), region → source card built with createElement/textContent only (no innerHTML), vertex tinting, re-added outside-click listener (not {once:true}), closes on Escape. |
| `src/studio/index.js` | `openStudio(container, shape, opts)` and `openCollection(container, opts)`. Typed-request box, Undo (also removes edits text), Keep it, Download, My shapes (with onBack). Collection has Remove buttons. Single shared WebGL renderer for thumbnails. Studio/collection use height: 100dvh for integration safety. |
| `test/geometry.test.js` | 28 tests: watertight, min-distance, determinism, region attribute, STL triangle count, region tagging correctness. |
| `scripts/export-fixtures.mjs` | Writes `exports/felt-<id>.stl` for all 3 fixtures. |
| `dev/geometry.html` | All 3 fixture shapes side by side, auto-rotating. |
| `dev/studio.html` | Studio with shape-01, links to shape-02/03 and collection. |
| `dev/studio-real.html` | Mimics index.html exactly (body + #app with min-height only, no explicit height). Shape-01 must be visible. |

## How to run

```bash
# Tests (28 pass)
npm test

# Export 3 fixture STL files to exports/
npm run export:fixtures

# Dev server (Vite + Node server)
npm run dev
# then open:
#   http://localhost:5173/dev/geometry.html   — 3 shapes side by side
#   http://localhost:5173/dev/studio.html     — full studio
#   http://localhost:5173/dev/studio-real.html — integration safety test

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

## Part B review fixes (December 2026)

### #1 Region tagging
- Weight no longer competes per-vertex. It only tags the flat-clamped bottom band.
- Crack gets priority inside its groove (crack > 0.1 and groove hit).
- Lean only tags the top 25% of the shape (y > 0.5 on unit sphere).
- Roughness wins where it beats the threshold and no other local trait is stronger.
- Body fraction is now ~30-45% for typical shapes.
- 5 new region correctness tests added (crack > 1%, weight < 30%, hollow 2-25%, body > 10%, every trait ≥ 0.3 has ≥ 0.5% vertices).

**Region percentages per fixture:**

| shape-01 (a stone with a hollow in it) | | shape-02 (a thorn pressed under skin) | | shape-03 (shell with something missing inside) |
|---|---|---|---|---|
| spikes: 7.7% | | spikes: 14.7% | | spikes: 1.8% |
| weight: 18.4% | | weight: 7.6% | | weight: 12.7% |
| hollow: 15.5% | | hollow: 8.6% | | hollow: 15.0% |
| crack: 6.1% | | crack: 7.5% | | crack: 8.4% |
| lean: 22.4% | | lean: 19.3% | | lean: 14.9% |
| roughness: 0.0% | | roughness: 22.9% | | roughness: 2.5% |
| body: 30.0% | | body: 19.4% | | body: 44.7% |

### #2 Shape fidelity
- **Spikes**: replaced broad bump profile with `pow(dot, 60)` — needle-sharp points.
- **Hollow**: replaced t^4 hemisphere with localized Gaussian dent (σ=0.4 rad, zero beyond 1.2 rad).
- **Crack**: noise now offsets the _plane distance_ (makes the groove line wobble) instead of just the width.
- **Lean**: `leanDir` is projected onto the horizontal plane (y=0) before use — no more vertical stretching.
- **Weight flat base**: real flat-disc floor via y-clamping at a computed floor threshold; clamped vertices are the weight region.
- **Roughness**: second octave at 3× frequency + smaller amplitude for a gritty look.
- Removed dead helper functions `applySpikes`, `applyWeight`, `applyLean`.
- Eliminated per-vertex allocations (no `clone()`, `new Vector3`, `new Float32Array` in loop).
- Dropped detail from 48 → 32 for build time; warm average: **34.8 ms** (target: < 40 ms).

### #3 Ground / shadow
- Ground plane Y now tracks `boundingBox.min.y` after each `viewer.update()` call.
- Shadow opacity range increased (0.25–0.75), scale range increased (1.2–2.0) for more visible weight effect.

### #4 Collection dead end
- "My shapes" button now passes `onBack` that reopens the studio with the current shape and current slider values.
- Collection cards have a "Remove" button (uses `collection.remove(id)`, stops event propagation).

### #5 Thumbnails
- Single shared `WebGLRenderer` (module-level, lazily created) renders all thumbnails to data URLs.
- No animation loop started for thumbnails.
- Returns `<img>` with `src` set after async render (no WebGL context leak).

### #6 Text injection
- `why.js` cards built with `createElement` + `textContent` only. No `innerHTML` from user data.

### #7 Typed requests
- Shape + radar rebuild on every animation frame during the 600 ms slider animation (via `onAnimate` callback).
- Undo removes the request text from each trait's `edits` array (`lastIndexOf` + `splice`).
- Incoming change values clamped to 0–1; unknown trait keys ignored.
- Input disabled + "…" state shown while waiting for response.

### #8 Highlight edge case
- `viewer.update()` clears `vertexColors` and deletes the `color` attribute before swapping geometry.
- Outside-click listener is re-added on every card open (not `{once: true}`), removed when card closes.

### #9 Integration safety
- Studio and collection root elements use `height: 100dvh` (with `min-height: 100dvh` fallback) to avoid depending on parent height.
- Viewer area has `min-height: 60vh`.
- `dev/studio-real.html` added: mimics index.html exactly (body + `#app` with only `min-height: 100dvh`).

## Checks passed

- `npm test`: 28/28 pass
- `npm run export:fixtures`: all 3 STLs watertight, 60 mm largest dimension
- `npx vite build`: no errors
- Dev server: `/dev/geometry.html`, `/dev/studio.html`, `/dev/studio-real.html` all serve HTTP 200

## Anything not finished

- **Roughness region for shape-01**: roughness=0.1, below the 0.3 threshold → shows 0%. This is correct (the threshold prevents noise from winning on nearly-smooth shapes). Shape-02 (roughness=0.7) shows 22.9% roughness region.
- **Material look** (stone, clay, glass) is noted as a stretch goal in the SPEC and is not built.
