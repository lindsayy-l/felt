/**
 * src/screens/keep.js
 * Screen 6 — Keep.
 * The finished shape, "It's yours now." in Cormorant, buttons:
 * Keep it (primary), Download for 3D printing, My shapes, and "Start again".
 * Tap to see why still works here (via shape tap on a small viewer).
 */

import { createViewer }   from '../studio/viewer.js';
import { exportSTL }      from '../studio/export.js';
import * as collection    from '../studio/collection.js';
import { attachWhyBehaviour } from '../studio/why.js';
import { TRAITS }         from '../shared/schema.js';

function extractValue(v) {
  if (!v && v !== 0) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'value' in v) return v.value;
  return 0;
}

export function buildKeepScreen({ shape, onMyShapes, onStartAgain }) {
  const screen = document.createElement('div');
  screen.className = 'felt-screen';
  screen.style.cssText = `
    align-items: center;
    justify-content: center;
    padding: var(--felt-space-7) var(--felt-space-5);
  `;

  const inner = document.createElement('div');
  inner.style.cssText = `
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--felt-space-5);
    max-width: 480px;
    width: 100%;
  `;

  // Viewer (small, centred)
  const viewerEl = document.createElement('div');
  viewerEl.style.cssText = `
    width: 100%;
    max-width: 300px;
    height: 260px;
    border-radius: var(--felt-radius-screen);
    overflow: hidden;
    background: radial-gradient(ellipse at 50% 35%, #283234, var(--felt-night) 72%);
    position: relative;
  `;

  const cardContainer = document.createElement('div');
  cardContainer.style.cssText = `
    position: absolute;
    bottom: 12px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    pointer-events: auto;
    max-width: 260px;
    width: 90%;
  `;
  viewerEl.appendChild(cardContainer);

  // "It's yours now."
  const tagline = document.createElement('p');
  tagline.style.cssText = `
    font-family: var(--felt-font-display);
    font-style: italic;
    font-size: 26px;
    color: var(--felt-fog);
    line-height: 1.3;
  `;
  tagline.textContent = 'It\u2019s yours now.';

  // Buttons row
  const btnRow = document.createElement('div');
  btnRow.style.cssText = `
    display: flex;
    flex-wrap: wrap;
    gap: var(--felt-space-3);
    justify-content: center;
  `;

  const keepBtn = document.createElement('button');
  keepBtn.className = 'felt-btn primary';
  keepBtn.type = 'button';
  keepBtn.textContent = 'Keep it';

  const toastWrap = document.createElement('div');
  toastWrap.style.cssText = `min-height: 36px; display: flex; align-items: center; justify-content: center;`;

  keepBtn.addEventListener('click', () => {
    const dateStr = shape.date || new Date().toISOString().slice(0, 10);
    collection.save({ ...shape, date: dateStr });

    keepBtn.disabled = true;
    const toast = document.createElement('div');
    toast.className = 'felt-toast';
    const dot = document.createElement('i');
    toast.appendChild(dot);
    toast.appendChild(document.createTextNode('Saved to your shapes'));
    toastWrap.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = `opacity var(--felt-dur-base) var(--felt-ease)`;
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 2000);
  });

  const dlBtn = document.createElement('button');
  dlBtn.className = 'felt-btn';
  dlBtn.type = 'button';
  dlBtn.textContent = 'Download for 3D printing';
  dlBtn.addEventListener('click', () => exportSTL(shape));

  const myShapesBtn = document.createElement('button');
  myShapesBtn.className = 'felt-btn';
  myShapesBtn.type = 'button';
  myShapesBtn.textContent = 'My shapes';
  myShapesBtn.addEventListener('click', () => {
    viewer.dispose();
    why.dispose();
    onMyShapes();
  });

  btnRow.append(keepBtn, dlBtn, myShapesBtn);

  // Start again (quiet link)
  const startAgainBtn = document.createElement('button');
  startAgainBtn.className = 'felt-btn ghost';
  startAgainBtn.type = 'button';
  startAgainBtn.textContent = 'Start again';
  startAgainBtn.style.fontSize = 'var(--felt-text-small)';
  startAgainBtn.addEventListener('click', () => {
    viewer.dispose();
    why.dispose();
    onStartAgain();
  });

  inner.append(viewerEl, tagline, btnRow, toastWrap, startAgainBtn);
  screen.appendChild(inner);

  // Inject why-card styles if not already present (also done in sculpt)
  if (!document.getElementById('felt-sculpt-styles')) {
    const style = document.createElement('style');
    style.id = 'felt-sculpt-styles';
    style.textContent = `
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
      .why-close { position:absolute;top:8px;right:10px;background:none;border:none;color:var(--felt-fog-faint);font-size:18px;cursor:pointer;line-height:1;padding:2px 6px; }
      .why-close:hover { color: var(--felt-fog); }
      .why-trait { font-size:var(--felt-text-eyebrow);letter-spacing:.12em;text-transform:uppercase;color:var(--felt-peach);font-weight:500;margin-bottom:6px; }
      .why-quote { margin:0;font-family:var(--felt-font-display);font-size:var(--felt-text-quote);font-style:italic;color:var(--felt-fog);line-height:1.3; }
      .why-metaphor { font-family:var(--felt-font-display);font-style:italic;font-size:var(--felt-text-quote);color:var(--felt-fog);margin-bottom:8px;line-height:1.3; }
      .why-from { font-size:var(--felt-text-small);color:var(--felt-fog-muted);margin-top:4px; }
      .why-inputs { margin-top:8px; }
      .why-input { font-size:var(--felt-text-small);color:var(--felt-fog-muted);margin-bottom:3px;font-style:italic; }
    `;
    document.head.appendChild(style);
  }

  const viewer = createViewer(viewerEl, shape);
  const why = attachWhyBehaviour({
    mesh:            viewer.mesh,
    camera:          viewer.camera,
    rendererElement: viewer.renderer.domElement,
    shape,
    cardContainer,
  });

  return screen;
}
