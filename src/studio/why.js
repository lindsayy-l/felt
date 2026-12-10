/**
 * src/studio/why.js
 * Tap-to-see-why: raycast → region → show source card.
 * Part B — Studio screen.
 */

import * as THREE from 'three';
import { TRAITS } from '../shared/schema.js';
import { REGIONS } from './geometry.js';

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
    const dist = Math.sqrt(dx * dx + dy * dy);
    pointerDownPos = null;

    if (dist > 5) return; // was a drag, not a tap

    // Compute NDC coordinates
    const rect = rendererElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );

    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(mesh, false);
    if (!hits.length) {
      closeCard();
      return;
    }

    const hit = hits[0];
    const faceIdx = hit.face ? hit.face : null;
    if (!faceIdx) {
      closeCard();
      return;
    }

    // Get region of the 3 vertices of the hit face
    const regionAttr = mesh.geometry.getAttribute('region');
    if (!regionAttr) {
      showBodyCard();
      return;
    }

    const regions = [
      regionAttr.getX(faceIdx.a),
      regionAttr.getX(faceIdx.b),
      regionAttr.getX(faceIdx.c),
    ];

    // Most common region among the 3 vertices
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

    // Brief vertex highlight
    highlightRegion(region);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') closeCard();
  }

  function showTraitCard(regionIdx) {
    const traitName = TRAITS[regionIdx];
    const traitData = currentShape.traits?.[traitName];
    const source = traitData?.source;

    let quoteText = null;
    if (source?.quote) {
      // Verify the quote exists in its input's text
      const input = currentShape.inputs?.find((inp) => inp.id === source.inputId);
      if (input && input.text.includes(source.quote)) {
        quoteText = source.quote;
      } else if (input) {
        quoteText = input.text; // show whole input text
      } else {
        quoteText = source.quote; // fallback
      }
    }

    const content = quoteText
      ? `<div class="why-trait">${traitName}</div>
         <blockquote class="why-quote">"${quoteText}"</blockquote>`
      : `<div class="why-trait">${traitName}</div>
         <p class="why-body">This area reflects the ${traitName} of the shape.</p>`;

    openCard(content);
  }

  function showBodyCard() {
    const metaphor = currentShape.metaphor || '';
    const inputs = currentShape.inputs || [];

    const inputsHTML = inputs.map((inp) =>
      `<div class="why-input">"${inp.text}"</div>`
    ).join('');

    const content = `
      <div class="why-metaphor">${metaphor}</div>
      ${inputsHTML ? `<div class="why-inputs">${inputsHTML}</div>` : ''}
    `;

    openCard(content);
  }

  function openCard(content) {
    closeCard();
    card = document.createElement('div');
    card.className = 'why-card';
    card.innerHTML = `
      <button class="why-close" aria-label="Close">×</button>
      ${content}
    `;
    card.querySelector('.why-close').addEventListener('click', closeCard);
    // Tap elsewhere closes
    setTimeout(() => {
      document.addEventListener('pointerdown', onOutsideClick, { once: true });
    }, 0);
    cardContainer.appendChild(card);
  }

  function onOutsideClick(e) {
    if (card && !card.contains(e.target)) closeCard();
  }

  function closeCard() {
    if (card) {
      card.remove();
      card = null;
    }
    clearHighlight();
  }

  function highlightRegion(regionIdx) {
    clearHighlight();
    const geo = mesh.geometry;
    const posAttr = geo.getAttribute('position');
    const regionAttr = geo.getAttribute('region');
    if (!regionAttr) return;

    const colorArr = new Float32Array(posAttr.count * 3);
    // Default: neutral
    for (let i = 0; i < posAttr.count; i++) {
      colorArr[i * 3 + 0] = 1.0;
      colorArr[i * 3 + 1] = 1.0;
      colorArr[i * 3 + 2] = 1.0;
    }
    // Tint the region
    for (let i = 0; i < posAttr.count; i++) {
      if (regionAttr.getX(i) === regionIdx) {
        colorArr[i * 3 + 0] = 1.0;  // R
        colorArr[i * 3 + 1] = 0.75; // G (slight warmth)
        colorArr[i * 3 + 2] = 0.5;  // B — warm tint
      }
    }

    highlightAttr = new THREE.BufferAttribute(colorArr, 3);
    geo.setAttribute('color', highlightAttr);
    mesh.material.vertexColors = true;
    mesh.material.needsUpdate = true;
  }

  function clearHighlight() {
    if (highlightAttr) {
      mesh.geometry.deleteAttribute('color');
      mesh.material.vertexColors = false;
      mesh.material.needsUpdate = true;
      highlightAttr = null;
    }
  }

  rendererElement.addEventListener('pointerdown', onPointerDown);
  rendererElement.addEventListener('pointerup', onPointerUp);
  document.addEventListener('keydown', onKeyDown);

  function update(shape) {
    currentShape = shape;
  }

  function dispose() {
    rendererElement.removeEventListener('pointerdown', onPointerDown);
    rendererElement.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('keydown', onKeyDown);
    closeCard();
  }

  return { update, dispose };
}
