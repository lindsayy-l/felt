/**
 * src/screens/welcome.js
 * Screen 1 — Welcome.
 * "Felt" wordmark, tagline, Begin button, "not therapy" note.
 * Also shows a quiet "My shapes" link if the collection has items.
 */

import * as collection from '../studio/collection.js';

export function buildWelcomeScreen({ onBegin, onMyShapes }) {
  const screen = document.createElement('div');
  screen.className = 'felt-screen';
  screen.style.cssText = `
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: var(--felt-space-7) var(--felt-space-5);
  `;

  const inner = document.createElement('div');
  inner.style.cssText = `
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--felt-space-5);
    max-width: 480px;
    width: 100%;
  `;

  // Wordmark
  const wordmark = document.createElement('h1');
  wordmark.style.cssText = `
    font-family: var(--felt-font-display);
    font-weight: 500;
    font-size: var(--felt-text-hero);
    line-height: 1;
    color: var(--felt-fog);
    letter-spacing: -0.01em;
  `;
  wordmark.textContent = 'Felt';

  // Tagline
  const tagline = document.createElement('p');
  tagline.style.cssText = `
    font-family: var(--felt-font-display);
    font-style: italic;
    font-size: 22px;
    color: var(--felt-fog-muted);
    line-height: 1.4;
    max-width: 340px;
  `;
  tagline.textContent = 'Some feelings don\u2019t fit into words.';

  // Begin button
  const beginBtn = document.createElement('button');
  beginBtn.className = 'felt-btn primary';
  beginBtn.textContent = 'Begin';
  beginBtn.type = 'button';
  beginBtn.addEventListener('click', onBegin);

  // My shapes link (quiet, only if collection has items)
  const shapes = collection.list();
  const footer = document.createElement('div');
  footer.style.cssText = `
    position: absolute;
    bottom: var(--felt-space-5);
    left: 0;
    right: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--felt-space-3);
  `;

  const notTherapy = document.createElement('p');
  notTherapy.style.cssText = `
    font-size: var(--felt-text-small);
    color: var(--felt-fog-faint);
  `;
  notTherapy.textContent = 'Felt is a reflection tool, not therapy.';
  footer.appendChild(notTherapy);

  if (shapes.length > 0) {
    const myShapesLink = document.createElement('button');
    myShapesLink.className = 'felt-btn ghost';
    myShapesLink.style.fontSize = 'var(--felt-text-small)';
    myShapesLink.textContent = 'My shapes';
    myShapesLink.type = 'button';
    myShapesLink.addEventListener('click', onMyShapes);
    footer.appendChild(myShapesLink);
  }

  inner.append(wordmark, tagline, beginBtn);
  screen.style.position = 'relative';
  screen.append(inner, footer);

  return screen;
}
