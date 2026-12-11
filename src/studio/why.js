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

  /**
   * Build a card element using DOM, NOT innerHTML, to prevent text injection (#6).
   */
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

    let quoteText = null;
    if (source?.quote) {
      const input = currentShape.inputs?.find((inp) => inp.id === source.inputId);
      if (input && input.text.includes(source.quote)) {
        quoteText = source.quote;
      } else if (input) {
        quoteText = input.text;
      } else {
        quoteText = source.quote;
      }
    }

    const newCard = buildCard((div) => {
      const traitEl = document.createElement('div');
      traitEl.className = 'why-trait';
      traitEl.textContent = traitName; // safe: traitName is from TRAITS constant
      div.appendChild(traitEl);

      if (quoteText) {
        const bq = document.createElement('blockquote');
        bq.className = 'why-quote';
        bq.textContent = quoteText; // textContent prevents injection
        div.appendChild(bq);
      } else {
        const p = document.createElement('p');
        p.className = 'why-body';
        p.textContent = `This area reflects the ${traitName} of the shape.`;
        div.appendChild(p);
      }
    });

    openCard(newCard);
  }

  function showBodyCard() {
    const metaphor = currentShape.metaphor || '';
    const inputs = currentShape.inputs || [];

    const newCard = buildCard((div) => {
      const metaEl = document.createElement('div');
      metaEl.className = 'why-metaphor';
      metaEl.textContent = metaphor; // textContent prevents injection
      div.appendChild(metaEl);

      if (inputs.length) {
        const wrap = document.createElement('div');
        wrap.className = 'why-inputs';
        for (const inp of inputs) {
          const inpEl = document.createElement('div');
          inpEl.className = 'why-input';
          inpEl.textContent = `"${inp.text}"`; // textContent prevents injection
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

    // #8: Re-add the outside-click listener each time (not {once: true})
    // so tapping inside the card doesn't consume it.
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
        colorArr[i * 3 + 1] = 0.75; // G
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
    document.removeEventListener('pointerdown', onOutsideClick);
    closeCard();
  }

  return { update, dispose };
}
