/**
 * src/main.js
 * Screen router: fade transitions (300ms ease-out) + thin progress bar.
 * Screens: welcome → choose → express (method) → shape → sculpt → keep
 * Collection is reachable from welcome and keep.
 */

import { buildExpressScreen } from './screens/express.js';
import { buildShapeScreen }   from './screens/shape.js';
import { buildSculptScreen }  from './screens/sculpt.js';
import { buildKeepScreen }    from './screens/keep.js';
import { buildWelcomeScreen } from './screens/welcome.js';
import { buildChooseScreen }  from './screens/choose.js';
import { openCollection }     from './studio/collection.js';

const app = document.getElementById('app');

// ── Global styles injected once ───────────────────────────────────────────────
const GLOBAL_CSS = `
  /* Screen wrapper */
  .felt-screen {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    background: radial-gradient(ellipse at 50% 35%, #283234, var(--felt-night) 72%);
    opacity: 0;
    transition: opacity var(--felt-dur-base) var(--felt-ease);
  }
  .felt-screen.visible { opacity: 1; }

  /* Progress bar */
  .felt-progress {
    display: flex;
    gap: var(--felt-space-2);
    padding: var(--felt-space-4) var(--felt-space-5);
    flex-shrink: 0;
  }
  .felt-progress__seg {
    height: 4px;
    flex: 1;
    border-radius: 4px;
    background: var(--felt-line);
    transition: background var(--felt-dur-base) var(--felt-ease);
  }
  .felt-progress__seg.done { background: var(--felt-sage); }
  .felt-progress__seg.now  { background: var(--felt-peach); }

  /* Shared button base */
  .felt-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--felt-font-ui);
    font-size: var(--felt-text-ui);
    font-weight: 500;
    padding: 10px 22px;
    border-radius: var(--felt-radius-pill);
    border: 1px solid var(--felt-line);
    color: var(--felt-fog);
    background: transparent;
    cursor: pointer;
    transition: all var(--felt-dur-fast) var(--felt-ease);
    text-decoration: none;
  }
  .felt-btn:hover { border-color: var(--felt-fog-faint); }
  .felt-btn:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--felt-sage-soft);
  }
  .felt-btn.primary {
    background: var(--felt-peach);
    color: var(--felt-on-peach);
    border-color: transparent;
    box-shadow: var(--felt-glow-peach);
  }
  .felt-btn.primary:hover {
    filter: brightness(1.05);
    transform: translateY(-1px);
  }
  .felt-btn.ghost {
    border-color: transparent;
    color: var(--felt-fog-muted);
  }
  .felt-btn.ghost:hover { color: var(--felt-fog); }
  .felt-btn[disabled] {
    opacity: 0.4;
    cursor: not-allowed;
    box-shadow: none;
    transform: none;
    pointer-events: none;
  }

  /* Shared input base */
  .felt-input {
    font-family: var(--felt-font-ui);
    font-size: var(--felt-text-ui);
    padding: 11px 16px;
    border-radius: var(--felt-radius-pill);
    border: 1px solid var(--felt-line);
    background: var(--felt-slate-2);
    color: var(--felt-fog);
    width: 100%;
    outline: none;
    transition: border-color var(--felt-dur-fast) var(--felt-ease),
                box-shadow var(--felt-dur-fast) var(--felt-ease);
  }
  .felt-input::placeholder { color: var(--felt-fog-faint); }
  .felt-input:focus {
    border-color: var(--felt-sage);
    box-shadow: 0 0 0 3px var(--felt-sage-soft);
  }

  .felt-textarea {
    font-family: var(--felt-font-ui);
    font-size: var(--felt-text-ui);
    padding: 11px 16px;
    border-radius: var(--felt-radius-card);
    border: 1px solid var(--felt-line);
    background: var(--felt-slate-2);
    color: var(--felt-fog);
    width: 100%;
    min-height: 96px;
    resize: none;
    outline: none;
    line-height: 1.5;
    transition: border-color var(--felt-dur-fast) var(--felt-ease),
                box-shadow var(--felt-dur-fast) var(--felt-ease);
  }
  .felt-textarea::placeholder { color: var(--felt-fog-faint); }
  .felt-textarea:focus {
    border-color: var(--felt-sage);
    box-shadow: 0 0 0 3px var(--felt-sage-soft);
  }

  /* Shared eyebrow */
  .felt-eyebrow {
    font-size: var(--felt-text-eyebrow);
    letter-spacing: .12em;
    text-transform: uppercase;
    color: var(--felt-fog-faint);
    font-weight: 500;
  }

  /* Card */
  .felt-card {
    padding: 14px 16px;
    border-radius: var(--felt-radius-card);
    background: var(--felt-slate-2);
    border: 1px solid var(--felt-line);
    box-shadow: var(--felt-shadow-card);
  }
  .felt-card__trait {
    font-size: var(--felt-text-eyebrow);
    letter-spacing: .12em;
    text-transform: uppercase;
    color: var(--felt-peach);
    font-weight: 500;
  }
  .felt-card__quote {
    font-family: var(--felt-font-display);
    font-size: var(--felt-text-quote);
    font-style: italic;
    margin-top: 3px;
    line-height: 1.25;
  }
  .felt-card__from {
    font-size: var(--felt-text-small);
    color: var(--felt-fog-muted);
    margin-top: 6px;
  }

  /* Support card */
  .felt-support {
    border-radius: var(--felt-radius-screen);
    background: var(--felt-support);
    color: #2A2622;
    padding: 24px;
  }
  .felt-support h4 {
    font-family: var(--felt-font-display);
    font-size: 26px;
    font-weight: 500;
  }
  .felt-support p { margin-top: 6px; font-size: 15px; }

  /* Mic button */
  .felt-mic {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 1px solid var(--felt-line);
    background: transparent;
    color: var(--felt-fog);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    cursor: pointer;
    transition: all var(--felt-dur-fast) var(--felt-ease);
  }
  .felt-mic:hover { border-color: var(--felt-fog-faint); }
  .felt-mic:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--felt-sage-soft);
  }
  .felt-mic.listening {
    border-color: var(--felt-peach);
    box-shadow: 0 0 0 3px var(--felt-peach-glow);
  }

  /* Toast */
  .felt-toast {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    padding: 9px 16px;
    border-radius: var(--felt-radius-pill);
    background: var(--felt-slate-2);
    border: 1px solid var(--felt-line);
    font-size: 14px;
    animation: toast-in var(--felt-dur-base) var(--felt-ease);
  }
  .felt-toast i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--felt-sage);
    flex-shrink: 0;
  }
  @keyframes toast-in {
    from { opacity: 0; transform: translateY(6px); }
    to   { opacity: 1; transform: translateY(0); }
  }
`;

function injectGlobalStyles() {
  if (document.getElementById('felt-global-styles')) return;
  const el = document.createElement('style');
  el.id = 'felt-global-styles';
  el.textContent = GLOBAL_CSS;
  document.head.appendChild(el);
}

// ── Progress steps ─────────────────────────────────────────────────────────────
// Steps: 0=welcome, 1=choose, 2=express, 3=shape, 4=sculpt, 5=keep
const TOTAL_STEPS = 5;

function buildProgressBar(currentStep) {
  // currentStep is 0-based index of the visible step (0=welcome has no bar)
  const bar = document.createElement('div');
  bar.className = 'felt-progress';
  bar.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < TOTAL_STEPS; i++) {
    const seg = document.createElement('span');
    seg.className = 'felt-progress__seg';
    if (i < currentStep)  seg.classList.add('done');
    if (i === currentStep) seg.classList.add('now');
    bar.appendChild(seg);
  }
  return bar;
}

// ── Fade transition ────────────────────────────────────────────────────────────
function fadeTo(buildFn) {
  // Fade out current content
  const current = app.firstElementChild;
  if (current && current.classList.contains('felt-screen')) {
    current.style.transition = `opacity var(--felt-dur-base) var(--felt-ease)`;
    current.style.opacity = '0';
    setTimeout(() => {
      app.innerHTML = '';
      const next = buildFn();
      app.appendChild(next);
      requestAnimationFrame(() => next.classList.add('visible'));
    }, 300);
  } else {
    app.innerHTML = '';
    const next = buildFn();
    app.appendChild(next);
    requestAnimationFrame(() => next.classList.add('visible'));
  }
}

// ── Screen builders ────────────────────────────────────────────────────────────

function goToWelcome() {
  fadeTo(() => buildWelcomeScreen({
    onBegin: goToChoose,
    onMyShapes: goToCollection,
  }));
}

function goToChoose() {
  fadeTo(() => buildChooseScreen({
    onMethod: (method) => goToExpress(method, []),
    onBack: goToWelcome,
  }));
}

function goToExpress(method, inputs) {
  fadeTo(() => buildExpressScreen({
    method,
    inputs,
    onMakeShape: goToShape,
    onTryAnother: goToChoose,
  }));
}

function goToShape(shape) {
  fadeTo(() => buildShapeScreen({
    shape,
    onSculpt: () => goToSculpt(shape),
  }));
}

function goToSculpt(shape) {
  fadeTo(() => buildSculptScreen({
    shape,
    onKeep: (finalShape) => goToKeep(finalShape),
    onBack: () => goToShape(shape),
  }));
}

function goToKeep(shape) {
  fadeTo(() => buildKeepScreen({
    shape,
    onMyShapes: goToCollection,
    onStartAgain: goToWelcome,
  }));
}

function goToCollection() {
  fadeTo(() => {
    // openCollection returns an HTMLElement (the screen)
    return openCollection({
      onBack: goToWelcome,
      onOpenShape: (savedShape) => {
        fadeTo(() => buildSculptScreen({
          shape: savedShape,
          readOnly: true,
          onBack: goToCollection,
        }));
      },
    });
  });
}

// ── Boot ──────────────────────────────────────────────────────────────────────
injectGlobalStyles();
goToWelcome();

// Export helpers for screens to call
export { fadeTo, buildProgressBar, goToWelcome, goToChoose, goToExpress,
         goToShape, goToSculpt, goToKeep, goToCollection };
