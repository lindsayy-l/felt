/**
 * src/screens/shape.js
 * Screen 4 — Shape reveal.
 * "Your shape" eyebrow, metaphor in Cormorant italic, the 3D shape and
 * trait map side by side, and a "Sculpt it" primary button.
 * While /api/translate runs (the shape arrives pre-built), just show it.
 */

import { createViewer } from '../studio/viewer.js';
import { createRadar }  from '../studio/radar.js';
import { TRAITS }       from '../shared/schema.js';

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

export function buildShapeScreen({ shape, onSculpt }) {
  const screen = document.createElement('div');
  screen.className = 'felt-screen';

  // Progress bar: Shape is step 3
  const progressBar = buildProgressBar(3);
  screen.appendChild(progressBar);

  const content = document.createElement('div');
  content.style.cssText = `
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: var(--felt-space-5);
    max-width: 800px;
    width: 100%;
    margin: 0 auto;
    gap: var(--felt-space-5);
  `;

  // Eyebrow + metaphor
  const eyebrow = document.createElement('div');
  eyebrow.className = 'felt-eyebrow';
  eyebrow.textContent = 'Your shape';

  const metaphorEl = document.createElement('h2');
  metaphorEl.style.cssText = `
    font-family: var(--felt-font-display);
    font-style: italic;
    font-size: var(--felt-text-title);
    font-weight: 400;
    color: var(--felt-fog);
    line-height: 1.2;
  `;
  // Capitalise first letter
  const m = shape.metaphor || '';
  metaphorEl.textContent = m.charAt(0).toUpperCase() + m.slice(1);

  // Stage: viewer + radar side by side
  const stage = document.createElement('div');
  stage.style.cssText = `
    display: grid;
    grid-template-columns: 1fr 240px;
    gap: var(--felt-space-5);
    flex: 1;
    min-height: 300px;
  `;

  const viewerEl = document.createElement('div');
  viewerEl.style.cssText = `
    border-radius: var(--felt-radius-screen);
    overflow: hidden;
    background: radial-gradient(ellipse at 50% 35%, #283234, var(--felt-night) 72%);
    min-height: 260px;
    position: relative;
  `;

  const radarWrap = document.createElement('div');
  radarWrap.style.cssText = `
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--felt-space-3);
  `;

  const radarLabel = document.createElement('div');
  radarLabel.className = 'felt-eyebrow';
  radarLabel.textContent = 'Trait map';

  const radarContainer = document.createElement('div');
  radarContainer.style.cssText = 'width: 200px; height: 200px;';

  radarWrap.append(radarLabel, radarContainer);
  stage.append(viewerEl, radarWrap);

  // Sculpt button
  const sculptBtn = document.createElement('button');
  sculptBtn.className = 'felt-btn primary';
  sculptBtn.type = 'button';
  sculptBtn.textContent = 'Sculpt it';
  sculptBtn.style.alignSelf = 'flex-start';

  content.append(eyebrow, metaphorEl, stage, sculptBtn);
  screen.appendChild(content);

  // Spin up viewer and radar
  const viewer = createViewer(viewerEl, shape);
  createRadar(radarContainer, plainTraits(shape));

  sculptBtn.addEventListener('click', () => {
    viewer.dispose();
    onSculpt();
  });

  // Responsive: on narrow screens, stack stage
  const mq = window.matchMedia('(max-width: 600px)');
  function applyLayout(e) {
    if (e.matches) {
      stage.style.gridTemplateColumns = '1fr';
    } else {
      stage.style.gridTemplateColumns = '1fr 240px';
    }
  }
  applyLayout(mq);
  mq.addEventListener('change', applyLayout);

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
