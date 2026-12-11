/**
 * src/screens/sculpt.js
 * Screen 5 — Sculpt (the Studio).
 * Classic brand-kit layout:
 *   - Metaphor top left
 *   - 3D shape + trait map side by side on the stage
 *   - Why card bottom left (from tapping the shape)
 *   - 290px sculpt panel on the right: 6 sliders, typed request, Done button
 * On screens narrower than 900px, the panel moves below the stage.
 */

import { TRAITS }              from '../shared/schema.js';
import { createViewer }        from '../studio/viewer.js';
import { createRadar }         from '../studio/radar.js';
import { createSliders }       from '../studio/sliders.js';
import { attachWhyBehaviour }  from '../studio/why.js';
import { edit }                from '../express/api.js';

// ── Trait display names (capitalised per brand-kit) ───────────────────────────
const TRAIT_LABELS = {
  spikes:    'Spikes',
  weight:    'Weight',
  hollow:    'Hollow',
  crack:     'Crack',
  lean:      'Lean',
  roughness: 'Roughness',
};

function extractValue(v) {
  if (!v && v !== 0) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'value' in v) return v.value;
  return 0;
}

function plainTraits(shape) {
  const out = {};
  for (const name of TRAITS) out[name] = extractValue(shape.traits[name]);
  return out;
}

function micSVG() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
}

/** Inject sculpt-specific styles once. */
function injectSculptStyles() {
  if (document.getElementById('felt-sculpt-styles')) return;
  const style = document.createElement('style');
  style.id = 'felt-sculpt-styles';
  style.textContent = `
    /* Slider row */
    .sculpt-row {
      font-family: var(--felt-font-ui);
      font-size: var(--felt-text-ui);
      color: var(--felt-fog);
    }
    .sculpt-row__top {
      display: flex;
      justify-content: space-between;
      margin-bottom: 6px;
    }
    .sculpt-row__top span:last-child {
      color: var(--felt-fog-muted);
      font-variant-numeric: tabular-nums;
    }
    .sculpt-row.hl .sculpt-row__top span:first-child { color: var(--felt-peach); }
    .sculpt-track {
      height: 10px;
      border-radius: 10px;
      background: var(--felt-line);
      position: relative;
      cursor: pointer;
    }
    /* Native range input styled to match */
    .sculpt-track input[type="range"] {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      cursor: pointer;
      margin: 0;
      z-index: 2;
    }
    .sculpt-fill {
      position: absolute;
      left: 0; top: 0; bottom: 0;
      border-radius: 10px;
      background: var(--felt-sage);
      pointer-events: none;
    }
    .sculpt-knob {
      position: absolute;
      top: 50%;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--felt-peach);
      border: 3px solid var(--felt-slate);
      transform: translate(-50%, -50%);
      box-shadow: 0 0 10px var(--felt-peach-glow);
      pointer-events: none;
      transition: left var(--felt-dur-slow) var(--felt-ease);
    }
    @media (prefers-reduced-motion: reduce) {
      .sculpt-knob { transition: none; }
    }

    /* Why card */
    .why-card {
      background: var(--felt-slate-2);
      border: 1px solid var(--felt-line);
      border-radius: var(--felt-radius-card);
      padding: 14px 16px;
      color: var(--felt-fog);
      font-family: var(--felt-font-ui);
      position: relative;
      box-shadow: var(--felt-shadow-card);
    }
    .why-close {
      position: absolute; top: 8px; right: 10px;
      background: none; border: none;
      color: var(--felt-fog-faint); font-size: 18px;
      cursor: pointer; line-height: 1; padding: 2px 6px;
    }
    .why-close:hover { color: var(--felt-fog); }
    .why-trait {
      font-size: var(--felt-text-eyebrow);
      letter-spacing: .12em;
      text-transform: uppercase;
      color: var(--felt-peach);
      font-weight: 500;
      margin-bottom: 6px;
    }
    .why-quote {
      margin: 0;
      font-family: var(--felt-font-display);
      font-size: var(--felt-text-quote);
      font-style: italic;
      color: var(--felt-fog);
      line-height: 1.3;
    }
    .why-metaphor {
      font-family: var(--felt-font-display);
      font-style: italic;
      font-size: var(--felt-text-quote);
      color: var(--felt-fog);
      margin-bottom: 8px;
      line-height: 1.3;
    }
    .why-from {
      font-size: var(--felt-text-small);
      color: var(--felt-fog-muted);
      margin-top: 4px;
    }
    .why-inputs { margin-top: 8px; }
    .why-input {
      font-size: var(--felt-text-small);
      color: var(--felt-fog-muted);
      margin-bottom: 3px;
      font-style: italic;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Build a branded slider row.
 * Returns { rowEl, fill, knob, input, valueLabel } and links them together.
 */
function buildSliderRow(name, value, disabled) {
  const row = document.createElement('div');
  row.className = 'sculpt-row';

  const top = document.createElement('div');
  top.className = 'sculpt-row__top';

  const nameEl = document.createElement('span');
  nameEl.textContent = TRAIT_LABELS[name] || name;

  const valEl = document.createElement('span');
  valEl.textContent = value.toFixed(2);

  top.append(nameEl, valEl);

  const track = document.createElement('div');
  track.className = 'sculpt-track';

  const fill = document.createElement('div');
  fill.className = 'sculpt-fill';
  fill.style.width = `${value * 100}%`;

  const knob = document.createElement('div');
  knob.className = 'sculpt-knob';
  knob.style.left = `${value * 100}%`;

  const input = document.createElement('input');
  input.type = 'range';
  input.min = '0';
  input.max = '1';
  input.step = '0.01';
  input.value = String(value);
  input.disabled = disabled;
  input.setAttribute('aria-label', TRAIT_LABELS[name] || name);

  track.append(fill, knob, input);
  row.append(top, track);

  return { rowEl: row, fill, knob, input, valEl, nameEl };
}

export function buildSculptScreen({ shape, readOnly = false, onKeep, onBack }) {
  injectSculptStyles();

  const screen = document.createElement('div');
  screen.className = 'felt-screen';
  screen.style.height = '100dvh';
  screen.style.overflow = 'hidden';

  // Progress bar: Sculpt is step 4
  const progressBar = buildProgressBar(4);
  screen.appendChild(progressBar);

  // ── Layout wrapper ─────────────────────────────────────────────────────────
  const layout = document.createElement('div');
  layout.style.cssText = `
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 290px;
    gap: 0;
    min-height: 0;
    overflow: hidden;
  `;

  // ── LEFT: stage (viewer + radar + why card) ────────────────────────────────
  const leftCol = document.createElement('div');
  leftCol.style.cssText = `
    display: flex;
    flex-direction: column;
    padding: var(--felt-space-4) var(--felt-space-5);
    gap: var(--felt-space-4);
    overflow: hidden;
    min-height: 0;
  `;

  // Metaphor top left
  const m = shape.metaphor || '';
  const metaphorEl = document.createElement('div');
  metaphorEl.style.cssText = `
    font-family: var(--felt-font-display);
    font-style: italic;
    font-size: 22px;
    color: var(--felt-fog-muted);
    line-height: 1.3;
    flex-shrink: 0;
  `;
  metaphorEl.textContent = m.charAt(0).toUpperCase() + m.slice(1);

  // Stage row: viewer left, radar right
  const stageRow = document.createElement('div');
  stageRow.style.cssText = `
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 200px;
    gap: var(--felt-space-4);
    min-height: 0;
  `;

  const viewerEl = document.createElement('div');
  viewerEl.style.cssText = `
    border-radius: var(--felt-radius-screen);
    overflow: hidden;
    background: radial-gradient(ellipse at 50% 35%, #283234, var(--felt-night) 72%);
    position: relative;
    min-height: 220px;
  `;

  // Why card container (overlays viewer bottom-left)
  const cardContainer = document.createElement('div');
  cardContainer.style.cssText = `
    position: absolute;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    pointer-events: auto;
    max-width: 300px;
    width: 90%;
  `;
  viewerEl.appendChild(cardContainer);

  const radarWrap = document.createElement('div');
  radarWrap.style.cssText = `
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--felt-space-3);
    flex-shrink: 0;
  `;

  const radarLabel = document.createElement('div');
  radarLabel.className = 'felt-eyebrow';
  radarLabel.textContent = 'Trait map';

  const radarContainer = document.createElement('div');
  radarContainer.style.cssText = 'width: 180px; height: 180px;';

  radarWrap.append(radarLabel, radarContainer);
  stageRow.append(viewerEl, radarWrap);
  leftCol.append(metaphorEl, stageRow);

  // ── RIGHT: sculpt panel ────────────────────────────────────────────────────
  const panel = document.createElement('div');
  panel.style.cssText = `
    border-left: 1px solid var(--felt-line);
    background: var(--felt-slate);
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    padding: var(--felt-space-4) var(--felt-space-4) 0;
    gap: var(--felt-space-4);
  `;

  // Panel title
  const panelTitle = document.createElement('div');
  panelTitle.className = 'felt-eyebrow';
  panelTitle.textContent = 'Sculpt';
  panel.appendChild(panelTitle);

  // Sliders
  const startValues = plainTraits(shape);
  let currentValues = { ...startValues };
  let previousValues = { ...currentValues };

  const slidersWrap = document.createElement('div');
  slidersWrap.style.cssText = `display: flex; flex-direction: column; gap: var(--felt-space-3);`;

  const sliderRefs = {};

  for (const name of TRAITS) {
    const { rowEl, fill, knob, input, valEl, nameEl } = buildSliderRow(name, currentValues[name], readOnly);
    sliderRefs[name] = { fill, knob, input, valEl, nameEl, rowEl };

    if (!readOnly) {
      let pendingRaf = null;
      input.addEventListener('input', () => {
        const v = parseFloat(input.value);
        currentValues[name] = v;
        fill.style.width = `${v * 100}%`;
        knob.style.left = `${v * 100}%`;
        valEl.textContent = v.toFixed(2);
        if (pendingRaf) cancelAnimationFrame(pendingRaf);
        pendingRaf = requestAnimationFrame(() => {
          pendingRaf = null;
          viewer.update(currentValues);
          radar.update(currentValues);
        });
      });
    }

    slidersWrap.appendChild(rowEl);
  }

  panel.appendChild(slidersWrap);

  // Typed request (only if not readOnly)
  let replyEl = null;
  if (!readOnly) {
    const reqSection = document.createElement('div');
    reqSection.style.cssText = `
      border-top: 1px solid var(--felt-line);
      padding-top: var(--felt-space-4);
      display: flex;
      flex-direction: column;
      gap: var(--felt-space-2);
    `;

    const reqInput = document.createElement('input');
    reqInput.className = 'felt-input';
    reqInput.type = 'text';
    reqInput.placeholder = 'Make it heavier\u2026';

    const reqBtns = document.createElement('div');
    reqBtns.style.cssText = 'display: flex; gap: var(--felt-space-2);';

    const submitBtn = document.createElement('button');
    submitBtn.className = 'felt-btn';
    submitBtn.style.flex = '1';
    submitBtn.type = 'button';
    submitBtn.textContent = 'Apply';

    const undoBtn = document.createElement('button');
    undoBtn.className = 'felt-btn ghost';
    undoBtn.type = 'button';
    undoBtn.textContent = 'Undo';
    undoBtn.style.display = 'none';

    replyEl = document.createElement('p');
    replyEl.style.cssText = `
      font-size: var(--felt-text-small);
      color: var(--felt-fog-muted);
      min-height: 1em;
    `;

    reqBtns.append(submitBtn, undoBtn);
    reqSection.append(reqInput, reqBtns, replyEl);
    panel.appendChild(reqSection);

    let lastReqText = '';

    async function handleRequest() {
      const text = reqInput.value.trim();
      if (!text) return;

      submitBtn.disabled = true;
      reqInput.disabled = true;
      submitBtn.textContent = '\u2026';
      replyEl.textContent = '\u2026';

      try {
        const shapeForEdit = { ...shape, traits: currentTraitsObj() };
        const result = await edit(shapeForEdit, text);
        replyEl.textContent = '';

        if (result?.changes && Object.keys(result.changes).length > 0) {
          previousValues = { ...currentValues };
          lastReqText = text;

          const safeChanges = {};
          for (const name of TRAITS) {
            if (name in result.changes) {
              safeChanges[name] = Math.max(0, Math.min(1, Number(result.changes[name]) || 0));
            }
          }

          // Animate sliders
          animateSliders(safeChanges);

          // Push edits
          for (const name of TRAITS) {
            if (name in safeChanges && shape.traits[name] && typeof shape.traits[name] === 'object') {
              shape.traits[name].edits = shape.traits[name].edits || [];
              shape.traits[name].edits.push(text);
            }
          }

          replyEl.textContent = result.reply || '';
          undoBtn.style.display = '';
          reqInput.value = '';
        } else {
          replyEl.textContent = 'Try the sliders for that one.';
        }
      } catch {
        replyEl.textContent = 'Try the sliders for that one.';
      }

      submitBtn.disabled = false;
      reqInput.disabled = false;
      submitBtn.textContent = 'Apply';
    }

    submitBtn.addEventListener('click', handleRequest);
    reqInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleRequest(); });

    undoBtn.addEventListener('click', () => {
      setSliderValues(previousValues, false);
      currentValues = { ...previousValues };
      viewer.update(currentValues);
      radar.update(currentValues);
      undoBtn.style.display = 'none';
      replyEl.textContent = '';

      if (lastReqText) {
        for (const name of TRAITS) {
          if (shape.traits[name]?.edits) {
            const idx = shape.traits[name].edits.lastIndexOf(lastReqText);
            if (idx >= 0) shape.traits[name].edits.splice(idx, 1);
          }
        }
        lastReqText = '';
      }
    });
  }

  // Panel footer: Done (primary) and Back
  const panelFooter = document.createElement('div');
  panelFooter.style.cssText = `
    border-top: 1px solid var(--felt-line);
    padding: var(--felt-space-4) 0 var(--felt-space-5);
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: var(--felt-space-3);
  `;

  if (!readOnly && onKeep) {
    const doneBtn = document.createElement('button');
    doneBtn.className = 'felt-btn primary';
    doneBtn.type = 'button';
    doneBtn.textContent = 'Done';
    doneBtn.addEventListener('click', () => {
      viewer.dispose();
      onKeep({ ...shape, traits: currentTraitsObj() });
    });
    panelFooter.appendChild(doneBtn);
  }

  if (onBack) {
    const backBtn = document.createElement('button');
    backBtn.className = 'felt-btn ghost';
    backBtn.type = 'button';
    backBtn.textContent = readOnly ? '\u2190 Back' : '\u2190 Back to shape';
    backBtn.style.paddingLeft = '0';
    backBtn.addEventListener('click', () => {
      viewer.dispose();
      onBack();
    });
    panelFooter.appendChild(backBtn);
  }

  panel.appendChild(panelFooter);

  layout.append(leftCol, panel);
  screen.appendChild(layout);

  // ── Init viewer, radar, why ────────────────────────────────────────────────
  const viewer = createViewer(viewerEl, shape);
  const radar  = createRadar(radarContainer, startValues);

  const why = attachWhyBehaviour({
    mesh:            viewer.mesh,
    camera:          viewer.camera,
    rendererElement: viewer.renderer.domElement,
    shape,
    cardContainer,
  });

  // ── Slider helpers ─────────────────────────────────────────────────────────
  function setSliderValues(vals, animate) {
    if (!animate) {
      for (const name of TRAITS) {
        if (name in vals) {
          const v = Math.max(0, Math.min(1, vals[name]));
          currentValues[name] = v;
          sliderRefs[name].input.value = String(v);
          sliderRefs[name].fill.style.width = `${v * 100}%`;
          sliderRefs[name].knob.style.left = `${v * 100}%`;
          sliderRefs[name].valEl.textContent = v.toFixed(2);
        }
      }
      viewer.update(currentValues);
      radar.update(currentValues);
    }
  }

  function animateSliders(newVals) {
    const toAnimate = [];
    for (const name of TRAITS) {
      if (name in newVals) {
        toAnimate.push({ name, from: currentValues[name], to: newVals[name] });
      }
    }
    const start    = performance.now();
    const duration = 600;

    function step(now) {
      const t     = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      for (const { name, from, to } of toAnimate) {
        const v = from + (to - from) * eased;
        currentValues[name] = v;
        sliderRefs[name].input.value = String(v);
        sliderRefs[name].fill.style.width = `${v * 100}%`;
        sliderRefs[name].knob.style.left = `${v * 100}%`;
        sliderRefs[name].valEl.textContent = v.toFixed(2);
      }
      viewer.update(currentValues);
      radar.update(currentValues);
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function currentTraitsObj() {
    const out = {};
    for (const name of TRAITS) {
      const orig = shape.traits[name];
      out[name] = {
        value:  currentValues[name],
        source: (orig && typeof orig === 'object') ? orig.source : null,
        edits:  (orig && typeof orig === 'object') ? orig.edits || [] : [],
      };
    }
    return out;
  }

  // ── Responsive: narrow screens → panel below stage ─────────────────────────
  const mq900 = window.matchMedia('(max-width: 900px)');
  function applyLayout(e) {
    if (e.matches) {
      layout.style.gridTemplateColumns = '1fr';
      layout.style.overflow = 'auto';
      screen.style.overflow = 'auto';
      screen.style.height = 'auto';
      panel.style.borderLeft = 'none';
      panel.style.borderTop = `1px solid var(--felt-line)`;
      stageRow.style.gridTemplateColumns = '1fr';
    } else {
      layout.style.gridTemplateColumns = '1fr 290px';
      layout.style.overflow = 'hidden';
      screen.style.overflow = 'hidden';
      screen.style.height = '100dvh';
      panel.style.borderLeft = `1px solid var(--felt-line)`;
      panel.style.borderTop = 'none';
      stageRow.style.gridTemplateColumns = '1fr 200px';
    }
  }
  applyLayout(mq900);
  mq900.addEventListener('change', applyLayout);

  return screen;
}

// Local progress bar helper
function buildProgressBar(step) {
  const bar = document.createElement('div');
  bar.className = 'felt-progress';
  bar.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 5; i++) {
    const seg = document.createElement('span');
    seg.className = 'felt-progress__seg';
    if (i < step)  seg.classList.add('done');
    if (i === step) seg.classList.add('now');
    bar.appendChild(seg);
  }
  return bar;
}
