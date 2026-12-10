/**
 * src/main.js
 * Top-level screen switcher.
 * Connects Part A (startExpress) and Part B (openStudio).
 */

import { startExpress } from './express/index.js';

// Part B stub — will be replaced when Part B is ready.
function openStudio(shape) {
  console.log('[main] openStudio – stub, shape:', shape);
  // Temporary: show shape data until Part B is wired in.
  const app = document.getElementById('app');
  if (app) {
    app.innerHTML = `
      <div style="max-width:540px;margin:2rem auto;padding:1rem;font-family:system-ui;color:#eee">
        <h2 style="font-weight:400;font-size:1.1rem;margin-bottom:1rem">${shape.metaphor}</h2>
        <pre style="font-size:0.75rem;color:#888;white-space:pre-wrap">${JSON.stringify(shape, null, 2)}</pre>
      </div>
    `;
  }
}

// Wire them together.
const app = document.getElementById('app');
startExpress(app, (shape) => openStudio(shape));
