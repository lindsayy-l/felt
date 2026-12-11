/**
 * src/studio/why.js
 * Tap-to-see-why: raycast → region → show source card.
 *
 * Fix (lean tap): when a tapped trait has no source, show the whole-shape card
 * (metaphor + all inputs) instead of a generic "this area reflects..." message.
 *
 * Highlight: region vertices tinted peach (#F2B48C) per brand-kit §05.
 */

import * as THREE from 'three';
import { TRAITS } from '../shared/schema.js';
import { REGIONS } from './geometry.js';

/** Capitalised trait labels for the why card. */
const TRAIT_LABELS = {
  spikes:    'Spikes',
  weight:    'Weight',
  hollow:    'Hollow',
  crack:     'Crack',
  lean:      'Lean',
  roughness: 'Roughness',
};

/**
 * Attach tap-to-see-why behaviour to the viewer.
 *
 * @param {object} opts
 * @param {THREE.Mesh} opts.mesh
 * @param {THREE.Camera} opts.camera
 * @param {HTMLElement} opts.rendererElement  the canvas
 * @param {object} opts.shape  current shape data
 * @param {HTMLElement} opts.cardContainer  where to show the card
 * @returns {{ update(shape: object): void, dispose(): void }}
 */
export function attachWhyBehaviour({ mesh, camera, rendererElement, shape: initialShape, cardContainer }) {
  let currentShape = initialShape;
  let pointerDownPos = null;
  let card = null;
  let highlightAttr = null;

  const raycaster = new THREE.Raycaster();

  function onPointerDown(e) {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  function onPointerUp(e) {
    if (!pointerDownPos) return;
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    pointerDownPos = null;
    if (Math.sqrt(dx * dx + dy * dy) > 5) return; // was a drag

    const rect = rendererElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width)  * 2 - 1,
      -((e.clientY - rect.top)  / rect.height) * 2 + 1
    );

    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(mesh, false);
    if (!hits.length) { closeCard(); return; }

    const hit = hits[0];
    if (!hit.face)    { closeCard(); return; }

    const regionAttr = mesh.geometry.getAttribute('region');
    if (!regionAttr) { showBodyCard(); return; }

    const regions = [
      regionAttr.getX(hit.face.a),
      regionAttr.getX(hit.face.b),
      regionAttr.getX(hit.face.c),
    ];

    const count = new Array(7).fill(0);
    for (const r of regions) count[r]++;
    let region = 6;
    let maxCount = 0;
    for (let i = 0; i < 7; i++) {
      if (count[i] > maxCount) { maxCount = count[i]; region = i; }
    }

    if (region === 6) {
      showBodyCard();
    } else {
      showTraitCard(region);
    }

    highlightRegion(region);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') closeCard();
  }

  function buildCard(buildFn) {
    const div = document.createElement('div');
    div.className = 'why-card';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'why-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeCard);
    div.appendChild(closeBtn);

    buildFn(div);
    return div;
  }

  function showTraitCard(regionIdx) {
    const traitName = TRAITS[regionIdx];
    const traitData = currentShape.traits?.[traitName];
    const source = traitData?.source;

    // Find the quote text
    let quoteText = null;
    let fromText   = null;

    if (source?.quote) {
      const input = currentShape.inputs?.find((inp) => inp.id === source.inputId);
      if (input && input.text.includes(source.quote)) {
        quoteText = source.quote;
        fromText  = input.type === 'pick' ? 'From a tile you picked' : 'From what you wrote';
      } else if (input) {
        quoteText = input.text;
        fromText  = 'From what you wrote';
      } else {
        quoteText = source.quote;
        fromText  = 'From what you wrote';
      }
    }

    // If no source: fall back to the whole-shape card (task §6 — lean fix)
    if (!quoteText) {
      showBodyCard();
      return;
    }

    const newCard = buildCard((div) => {
      const traitEl = document.createElement('div');
      traitEl.className = 'why-trait';
      traitEl.textContent = TRAIT_LABELS[traitName] || traitName;
      div.appendChild(traitEl);

      const bq = document.createElement('blockquote');
      bq.className = 'why-quote';
      bq.textContent = quoteText;
      div.appendChild(bq);

      if (fromText) {
        const from = document.createElement('div');
        from.className = 'why-from';
        from.textContent = fromText;
        div.appendChild(from);
      }
    });

    openCard(newCard);
  }

  function showBodyCard() {
    const metaphor = currentShape.metaphor || '';
    const inputs   = currentShape.inputs   || [];

    const m = metaphor.charAt(0).toUpperCase() + metaphor.slice(1);

    const newCard = buildCard((div) => {
      const traitEl = document.createElement('div');
      traitEl.className = 'why-trait';
      traitEl.textContent = 'The whole shape';
      div.appendChild(traitEl);

      const metaEl = document.createElement('div');
      metaEl.className = 'why-metaphor';
      metaEl.textContent = m;
      div.appendChild(metaEl);

      if (inputs.length) {
        const from = document.createElement('div');
        from.className = 'why-from';
        from.textContent = `Made from ${inputs.length} thing${inputs.length !== 1 ? 's' : ''} you shared`;
        div.appendChild(from);

        const wrap = document.createElement('div');
        wrap.className = 'why-inputs';
        for (const inp of inputs) {
          const inpEl = document.createElement('div');
          inpEl.className = 'why-input';
          inpEl.textContent = `\u201c${inp.text}\u201d`;
          wrap.appendChild(inpEl);
        }
        div.appendChild(wrap);
      }
    });

    openCard(newCard);
  }

  function openCard(newCard) {
    closeCard();
    card = newCard;
    cardContainer.appendChild(card);
    setTimeout(() => {
      document.addEventListener('pointerdown', onOutsideClick);
    }, 0);
  }

  function onOutsideClick(e) {
    if (card && !card.contains(e.target)) {
      document.removeEventListener('pointerdown', onOutsideClick);
      closeCard();
    }
  }

  function closeCard() {
    document.removeEventListener('pointerdown', onOutsideClick);
    if (card) { card.remove(); card = null; }
    clearHighlight();
  }

  function highlightRegion(regionIdx) {
    clearHighlight();
    const geo = mesh.geometry;
    const posAttr    = geo.getAttribute('position');
    const regionAttr = geo.getAttribute('region');
    if (!regionAttr) return;

    const colorArr = new Float32Array(posAttr.count * 3);
    // Default: neutral (white = no colour change with multiply)
    for (let i = 0; i < posAttr.count; i++) {
      colorArr[i * 3 + 0] = 1.0;
      colorArr[i * 3 + 1] = 1.0;
      colorArr[i * 3 + 2] = 1.0;
    }
    // Peach tint on the tapped region: #F2B48C = (242,180,140)/255
    for (let i = 0; i < posAttr.count; i++) {
      if (regionAttr.getX(i) === regionIdx) {
        colorArr[i * 3 + 0] = 242 / 255;
        colorArr[i * 3 + 1] = 180 / 255;
        colorArr[i * 3 + 2] = 140 / 255;
      }
    }

    highlightAttr = new THREE.BufferAttribute(colorArr, 3);
    geo.setAttribute('color', highlightAttr);
    mesh.material.vertexColors = true;
    mesh.material.needsUpdate  = true;
  }

  function clearHighlight() {
    if (highlightAttr) {
      mesh.geometry.deleteAttribute('color');
      mesh.material.vertexColors = false;
      mesh.material.needsUpdate  = true;
      highlightAttr = null;
    }
  }

  rendererElement.addEventListener('pointerdown', onPointerDown);
  rendererElement.addEventListener('pointerup',   onPointerUp);
  document.addEventListener('keydown', onKeyDown);

  function update(shape) { currentShape = shape; }

  function dispose() {
    rendererElement.removeEventListener('pointerdown', onPointerDown);
    rendererElement.removeEventListener('pointerup',   onPointerUp);
    document.removeEventListener('keydown',       onKeyDown);
    document.removeEventListener('pointerdown',   onOutsideClick);
    closeCard();
  }

  return { update, dispose };
}
