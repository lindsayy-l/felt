/**
 * src/studio/index.js
 * openStudio(container, shape) and openCollection(container).
 * Part B — Studio screen.
 */

import { TRAITS } from '../shared/schema.js';
import { createViewer } from './viewer.js';
import { createSliders } from './sliders.js';
import { createRadar } from './radar.js';
import { attachWhyBehaviour } from './why.js';
import { exportSTL } from './export.js';
import { buildGeometry } from './geometry.js';
import * as collection from './collection.js';
import { edit } from '../express/api.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function extractValue(v) {
  if (!v && v !== 0) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'value' in v) return v.value;
  return 0;
}

function plainTraits(shape) {
  const out = {};
  for (const name of TRAITS) {
    out[name] = extractValue(shape.traits[name]);
  }
  return out;
}

function el(tag, css, attrs = {}) {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

// ---------------------------------------------------------------------------
// openStudio
// ---------------------------------------------------------------------------

/**
 * Open the studio screen.
 *
 * @param {HTMLElement} container
 * @param {object} shape  shape data from section 9
 * @param {{ readOnly?: boolean, onBack?: () => void }} [opts]
 */
export function openStudio(container, shape, opts = {}) {
  const { readOnly = false, onBack } = opts;

  // Clear container
  container.innerHTML = '';
  container.style.cssText = `
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #111111;
    color: #fff;
    font-family: system-ui, sans-serif;
  `;

  // --- Layout ---
  const header = el('div', `
    display: flex; align-items: center; justify-content: space-between;
    padding: 12px 20px;
    flex-shrink: 0;
  `);

  const metaphorEl = el('div', `
    font-size: 20px;
    font-weight: 400;
    color: rgba(255,255,255,0.85);
    letter-spacing: 0.01em;
  `);
  metaphorEl.textContent = shape.metaphor || '';

  const headerRight = el('div', `display: flex; gap: 10px; align-items: center;`);

  if (onBack) {
    const backBtn = el('button', `
      background: none; border: 1px solid rgba(255,255,255,0.2);
      color: rgba(255,255,255,0.6); border-radius: 6px;
      padding: 6px 14px; cursor: pointer; font-size: 13px;
    `);
    backBtn.textContent = '← Back';
    backBtn.addEventListener('click', () => { dispose(); onBack(); });
    headerRight.appendChild(backBtn);
  }

  if (!readOnly) {
    const keepBtn = el('button', `
      background: rgba(200,180,160,0.15); border: 1px solid rgba(200,180,160,0.4);
      color: rgba(255,255,255,0.8); border-radius: 6px;
      padding: 6px 14px; cursor: pointer; font-size: 13px;
    `);
    keepBtn.textContent = 'Keep it';

    const saveMsg = el('span', `
      font-size: 12px; color: rgba(200,180,160,0.7);
      opacity: 0; transition: opacity 0.3s;
    `);
    saveMsg.textContent = 'Saved';

    keepBtn.addEventListener('click', () => {
      const dateStr = shape.date || new Date().toISOString().slice(0, 10);
      collection.save({ ...shape, date: dateStr, traits: currentTraitsObj() });
      saveMsg.style.opacity = '1';
      setTimeout(() => { saveMsg.style.opacity = '0'; }, 2000);
    });

    headerRight.appendChild(keepBtn);
    headerRight.appendChild(saveMsg);
  }

  const dlBtn = el('button', `
    background: rgba(200,180,160,0.15); border: 1px solid rgba(200,180,160,0.4);
    color: rgba(255,255,255,0.8); border-radius: 6px;
    padding: 6px 14px; cursor: pointer; font-size: 13px;
  `);
  dlBtn.textContent = 'Download for 3D printing';
  dlBtn.addEventListener('click', () => {
    exportSTL({ ...shape, traits: currentTraitsObj() });
  });
  headerRight.appendChild(dlBtn);

  if (!readOnly) {
    const collBtn = el('button', `
      background: none; border: 1px solid rgba(255,255,255,0.2);
      color: rgba(255,255,255,0.6); border-radius: 6px;
      padding: 6px 14px; cursor: pointer; font-size: 13px;
    `);
    collBtn.textContent = 'My shapes';
    collBtn.addEventListener('click', () => { dispose(); openCollection(container); });
    headerRight.appendChild(collBtn);
  }

  header.appendChild(metaphorEl);
  header.appendChild(headerRight);

  // Main body: viewer left, controls right
  const body = el('div', `
    display: flex;
    flex: 1;
    overflow: hidden;
  `);

  const viewerEl = el('div', `
    flex: 1;
    position: relative;
    overflow: hidden;
  `);

  const sidebar = el('div', `
    width: 280px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    border-left: 1px solid rgba(255,255,255,0.08);
    padding: 12px 0;
  `);

  // Radar container
  const radarContainer = el('div', `
    width: 160px;
    height: 160px;
    margin: 0 auto 12px;
  `);

  // Why card container (overlays viewer)
  const cardContainer = el('div', `
    position: absolute;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    pointer-events: auto;
    max-width: 300px;
    width: 90%;
  `);
  viewerEl.appendChild(cardContainer);

  // --- Style for why cards ---
  if (!document.getElementById('felt-why-styles')) {
    const style = document.createElement('style');
    style.id = 'felt-why-styles';
    style.textContent = `
      .why-card {
        background: rgba(30,27,24,0.95);
        border: 1px solid rgba(200,180,160,0.3);
        border-radius: 10px;
        padding: 16px;
        color: rgba(255,255,255,0.85);
        font-family: system-ui, sans-serif;
        position: relative;
        backdrop-filter: blur(8px);
      }
      .why-close {
        position: absolute; top: 8px; right: 10px;
        background: none; border: none;
        color: rgba(255,255,255,0.4); font-size: 18px;
        cursor: pointer; line-height: 1; padding: 2px 6px;
      }
      .why-trait {
        font-size: 11px; text-transform: uppercase;
        letter-spacing: 0.08em; color: rgba(200,180,160,0.7);
        margin-bottom: 8px;
      }
      .why-quote {
        margin: 0; font-size: 15px; font-style: italic;
        color: rgba(255,255,255,0.9); line-height: 1.5;
        border-left: 2px solid rgba(200,180,160,0.4);
        padding-left: 10px;
      }
      .why-metaphor {
        font-size: 15px; color: rgba(255,255,255,0.9);
        margin-bottom: 10px;
      }
      .why-input {
        font-size: 12px; color: rgba(255,255,255,0.5);
        margin-bottom: 4px; font-style: italic;
      }
      .why-body { font-size: 13px; color: rgba(255,255,255,0.6); margin: 0; }
      .why-inputs { margin-top: 8px; }
    `;
    document.head.appendChild(style);
  }

  body.appendChild(viewerEl);
  body.appendChild(sidebar);
  container.appendChild(header);
  container.appendChild(body);

  // --- Initialize viewer ---
  const viewer = createViewer(viewerEl, shape);

  // --- Initialize radar ---
  const radar = createRadar(radarContainer, plainTraits(shape));
  sidebar.appendChild(radarContainer);

  // --- Initialize sliders ---
  let currentValues = plainTraits(shape);
  let previousValues = { ...currentValues }; // for undo

  const sliders = createSliders(
    sidebar,
    currentValues,
    (newValues) => {
      currentValues = newValues;
      viewer.update(newValues);
      radar.update(newValues);
    },
    readOnly
  );

  // --- Typed request box ---
  if (!readOnly) {
    const reqSection = el('div', `padding: 12px 16px; border-top: 1px solid rgba(255,255,255,0.08); margin-top: 8px;`);

    const reqInput = el('input', `
      width: 100%; box-sizing: border-box;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15);
      border-radius: 6px; padding: 8px 10px; font-size: 13px;
      color: rgba(255,255,255,0.85); outline: none;
    `, { type: 'text', placeholder: 'make it heavier…' });

    const reqActions = el('div', `display: flex; gap: 8px; margin-top: 8px;`);

    const submitBtn = el('button', `
      flex: 1; background: rgba(200,180,160,0.15);
      border: 1px solid rgba(200,180,160,0.3);
      color: rgba(255,255,255,0.8); border-radius: 6px;
      padding: 7px 10px; cursor: pointer; font-size: 12px;
    `);
    submitBtn.textContent = 'Submit';

    const undoBtn = el('button', `
      background: none; border: 1px solid rgba(255,255,255,0.15);
      color: rgba(255,255,255,0.4); border-radius: 6px;
      padding: 7px 10px; cursor: pointer; font-size: 12px;
    `);
    undoBtn.textContent = 'Undo';
    undoBtn.style.display = 'none';

    const replyEl = el('div', `
      font-size: 12px; color: rgba(200,180,160,0.7); margin-top: 8px;
      min-height: 16px;
    `);

    async function handleSubmit() {
      const text = reqInput.value.trim();
      if (!text) return;
      submitBtn.disabled = true;
      submitBtn.textContent = '…';
      replyEl.textContent = '';

      try {
        const shapeForEdit = { ...shape, traits: currentTraitsObj() };
        const result = await edit(shapeForEdit, text);
        if (result?.changes && Object.keys(result.changes).length > 0) {
          previousValues = { ...currentValues };
          // Animate sliders to new values
          sliders.setValues(result.changes, true);
          // Push edits to trait objects
          for (const [traitName, newVal] of Object.entries(result.changes)) {
            if (shape.traits[traitName]) {
              shape.traits[traitName].edits = shape.traits[traitName].edits || [];
              shape.traits[traitName].edits.push(text);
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
      submitBtn.textContent = 'Submit';
    }

    submitBtn.addEventListener('click', handleSubmit);
    reqInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSubmit();
    });

    undoBtn.addEventListener('click', () => {
      sliders.setValues(previousValues, false);
      currentValues = { ...previousValues };
      viewer.update(currentValues);
      radar.update(currentValues);
      undoBtn.style.display = 'none';
      replyEl.textContent = '';
    });

    reqActions.appendChild(submitBtn);
    reqActions.appendChild(undoBtn);
    reqSection.appendChild(reqInput);
    reqSection.appendChild(reqActions);
    reqSection.appendChild(replyEl);
    sidebar.appendChild(reqSection);
  }

  // --- Why behaviour ---
  const why = attachWhyBehaviour({
    mesh: viewer.mesh,
    camera: viewer.camera,
    rendererElement: viewer.renderer.domElement,
    shape,
    cardContainer,
  });

  function currentTraitsObj() {
    const out = {};
    for (const name of TRAITS) {
      const orig = shape.traits[name];
      out[name] = {
        value: currentValues[name],
        source: (orig && typeof orig === 'object') ? orig.source : null,
        edits: (orig && typeof orig === 'object') ? orig.edits || [] : [],
      };
    }
    return out;
  }

  function dispose() {
    viewer.dispose();
    why.dispose();
    container.innerHTML = '';
  }

  return { dispose };
}

// ---------------------------------------------------------------------------
// openCollection
// ---------------------------------------------------------------------------

/**
 * Open the collection screen.
 *
 * @param {HTMLElement} container
 * @param {{ onBack?: () => void }} [opts]
 */
export function openCollection(container, opts = {}) {
  const { onBack } = opts;

  container.innerHTML = '';
  container.style.cssText = `
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #111111;
    color: #fff;
    font-family: system-ui, sans-serif;
  `;

  const header = el('div', `
    display: flex; align-items: center; justify-content: space-between;
    padding: 16px 24px; border-bottom: 1px solid rgba(255,255,255,0.08);
    flex-shrink: 0;
  `);
  const title = el('h2', `margin: 0; font-size: 20px; font-weight: 400;`);
  title.textContent = 'My shapes';

  const headerRight = el('div', `display: flex; gap: 10px;`);
  if (onBack) {
    const backBtn = el('button', `
      background: none; border: 1px solid rgba(255,255,255,0.2);
      color: rgba(255,255,255,0.6); border-radius: 6px;
      padding: 6px 14px; cursor: pointer; font-size: 13px;
    `);
    backBtn.textContent = '← Back';
    backBtn.addEventListener('click', onBack);
    headerRight.appendChild(backBtn);
  }
  header.appendChild(title);
  header.appendChild(headerRight);

  const listEl = el('div', `
    flex: 1; overflow-y: auto; padding: 24px;
    display: flex; flex-direction: column; gap: 16px;
  `);

  const shapes = collection.list();

  if (!shapes.length) {
    const empty = el('div', `
      color: rgba(255,255,255,0.3); font-size: 15px;
      text-align: center; padding: 60px 20px;
    `);
    empty.textContent = 'No saved shapes yet.';
    listEl.appendChild(empty);
  } else {
    for (const savedShape of shapes) {
      const card = el('div', `
        display: flex; gap: 16px; align-items: center;
        background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
        border-radius: 10px; padding: 14px 18px; cursor: pointer;
        transition: background 0.15s;
      `);
      card.addEventListener('mouseenter', () => { card.style.background = 'rgba(255,255,255,0.07)'; });
      card.addEventListener('mouseleave', () => { card.style.background = 'rgba(255,255,255,0.04)'; });

      // Thumbnail
      const thumb = renderThumbnail(savedShape);
      card.appendChild(thumb);

      const info = el('div', `flex: 1;`);
      const dateEl = el('div', `font-size: 11px; color: rgba(255,255,255,0.3); margin-bottom: 4px;`);
      dateEl.textContent = savedShape.date || '';
      const metaEl = el('div', `font-size: 15px; color: rgba(255,255,255,0.8);`);
      metaEl.textContent = savedShape.metaphor || '';
      info.appendChild(dateEl);
      info.appendChild(metaEl);
      card.appendChild(info);

      card.addEventListener('click', () => {
        openStudio(container, savedShape, {
          readOnly: true,
          onBack: () => openCollection(container, opts),
        });
      });

      listEl.appendChild(card);
    }
  }

  container.appendChild(header);
  container.appendChild(listEl);
}

/**
 * Render a small static thumbnail of a shape onto a canvas.
 * @param {object} shape
 * @returns {HTMLCanvasElement}
 */
function renderThumbnail(shape) {
  const canvas = document.createElement('canvas');
  canvas.width = 60;
  canvas.height = 60;
  canvas.style.cssText = `
    width: 60px; height: 60px; border-radius: 6px;
    background: #1a1a1a; flex-shrink: 0;
  `;

  // Render async so we don't block
  import('./viewer.js').then(({ createViewer }) => {
    // Create an offscreen container
    const offscreen = document.createElement('div');
    offscreen.style.cssText = `width: 60px; height: 60px; position: fixed; left: -1000px; top: -1000px;`;
    document.body.appendChild(offscreen);

    const v = createViewer(offscreen, shape);
    v.renderer.render(v.scene, v.camera);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(v.renderer.domElement, 0, 0, 60, 60);
    v.dispose();
    document.body.removeChild(offscreen);
  });

  return canvas;
}
