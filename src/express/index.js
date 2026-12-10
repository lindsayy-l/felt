/**
 * src/express/index.js
 * Step 1 — Express screen.
 *
 * Four ways to express a feeling:
 *   1. Question flow  — /api/listen drives 3–5 questions, one at a time
 *   2. Free-write box — anything the user types
 *   3. Mic button     — Web Speech API transcribes into whichever text box is active
 *   4. Pick grid      — 8-tile grid returned by the Listener (from the 24-tile library)
 *
 * Every action appends an Input (section 9 contract).
 * "Make my shape" calls /api/translate and passes the validated shape to onShapeReady.
 *
 * Safety (section 10): isCrisis() runs before every API call and on the
 * Listener's flag. Either triggers showCrisisCard().
 */

import { TILES, getTile }             from './tiles.js';
import { listen, translate }          from './api.js';
import { isCrisis, showCrisisCard }   from './safety.js';
import { validateShape }              from '../shared/schema.js';

// ── input counter ─────────────────────────────────────────────────────────────
let _inputCounter = 0;
function nextId() { return `in${++_inputCounter}`; }

// ── styles ────────────────────────────────────────────────────────────────────
const CSS = `
  .express {
    max-width: 540px;
    margin: 0 auto;
    padding: 2rem 1rem 4rem;
    font-family: system-ui, sans-serif;
    color: #eee;
  }

  .express__not-therapy {
    font-size: 0.75rem;
    color: #888;
    margin-bottom: 2rem;
    text-align: center;
  }

  /* Safety card */
  .safety-card {
    background: #1a1a2e;
    border: 1px solid #444;
    border-radius: 10px;
    padding: 1.25rem 1.5rem;
    margin-bottom: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .safety-card__message {
    margin: 0;
    line-height: 1.6;
    font-size: 0.95rem;
  }
  .safety-card__continue {
    align-self: flex-start;
    background: transparent;
    border: 1px solid #888;
    border-radius: 6px;
    color: #ccc;
    cursor: pointer;
    font-size: 0.85rem;
    padding: 0.4rem 0.9rem;
  }
  .safety-card__continue:hover { border-color: #bbb; color: #fff; }

  /* Question section */
  .express__question-section { margin-bottom: 2rem; }

  .express__question {
    font-size: 1.1rem;
    font-weight: 400;
    margin-bottom: 0.75rem;
    line-height: 1.5;
    color: #ddd;
  }

  .express__answer-row {
    display: flex;
    gap: 0.5rem;
  }

  .express__answer-input {
    flex: 1;
    background: #1e1e1e;
    border: 1px solid #444;
    border-radius: 8px;
    color: #eee;
    font-size: 0.95rem;
    padding: 0.6rem 0.8rem;
    resize: none;
    min-height: 48px;
    max-height: 120px;
    outline: none;
  }
  .express__answer-input:focus { border-color: #888; }

  .express__mic-btn {
    background: transparent;
    border: 1px solid #444;
    border-radius: 8px;
    color: #aaa;
    cursor: pointer;
    font-size: 1.1rem;
    padding: 0 0.75rem;
    flex-shrink: 0;
    transition: color 0.15s, border-color 0.15s;
  }
  .express__mic-btn:hover { color: #eee; border-color: #aaa; }
  .express__mic-btn.listening { color: #e06060; border-color: #e06060; }

  .express__send-btn {
    background: #2a2a2a;
    border: 1px solid #555;
    border-radius: 8px;
    color: #ccc;
    cursor: pointer;
    font-size: 0.85rem;
    padding: 0.5rem 1rem;
    margin-top: 0.5rem;
  }
  .express__send-btn:hover { background: #333; color: #fff; }

  /* Free-write section */
  .express__write-section { margin-bottom: 2rem; }

  .express__write-label {
    font-size: 0.8rem;
    color: #888;
    margin-bottom: 0.4rem;
    display: block;
  }

  .express__write-row {
    display: flex;
    gap: 0.5rem;
  }

  .express__write-input {
    flex: 1;
    background: #1e1e1e;
    border: 1px solid #333;
    border-radius: 8px;
    color: #eee;
    font-size: 0.95rem;
    padding: 0.75rem;
    resize: vertical;
    min-height: 90px;
    outline: none;
  }
  .express__write-input:focus { border-color: #666; }

  .express__write-add {
    background: #2a2a2a;
    border: 1px solid #555;
    border-radius: 8px;
    color: #ccc;
    cursor: pointer;
    font-size: 0.8rem;
    padding: 0.4rem 0.8rem;
    margin-top: 0.4rem;
    display: block;
  }
  .express__write-add:hover { background: #333; color: #fff; }

  /* Tile pick grid */
  .express__pick-section { margin-bottom: 2rem; }

  .express__pick-label {
    font-size: 0.8rem;
    color: #888;
    margin-bottom: 0.6rem;
    display: block;
  }

  .express__pick-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.5rem;
  }

  @media (max-width: 400px) {
    .express__pick-grid { grid-template-columns: repeat(2, 1fr); }
  }

  .express__tile {
    background: #1e1e1e;
    border: 1px solid #333;
    border-radius: 8px;
    color: #ccc;
    cursor: pointer;
    font-size: 0.75rem;
    line-height: 1.3;
    padding: 0.65rem 0.5rem;
    text-align: center;
    transition: background 0.1s, border-color 0.1s, color 0.1s;
  }
  .express__tile:hover { background: #2a2a2a; border-color: #666; color: #eee; }
  .express__tile.selected {
    background: #252535;
    border-color: #7c8ff0;
    color: #c8cfff;
  }

  /* Log of inputs */
  .express__log {
    margin-bottom: 2rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .express__log-item {
    font-size: 0.78rem;
    color: #666;
    padding: 0.25rem 0;
    border-bottom: 1px solid #222;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .express__log-item::before {
    content: attr(data-type);
    display: inline-block;
    width: 3.5rem;
    color: #444;
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  /* Make my shape button */
  .express__make-btn {
    background: #3b4fc8;
    border: none;
    border-radius: 10px;
    color: #fff;
    cursor: pointer;
    font-size: 1rem;
    padding: 0.85rem 2rem;
    width: 100%;
    transition: background 0.15s;
    display: none;
  }
  .express__make-btn:hover { background: #4a5fdb; }
  .express__make-btn.visible { display: block; }

  /* Loading / status */
  .express__status {
    font-size: 0.8rem;
    color: #666;
    min-height: 1.2rem;
    margin-bottom: 0.5rem;
  }
`;

// ── helpers ───────────────────────────────────────────────────────────────────
function injectStyles() {
  if (document.getElementById('felt-express-styles')) return;
  const el = document.createElement('style');
  el.id = 'felt-express-styles';
  el.textContent = CSS;
  document.head.appendChild(el);
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') node.className = v;
    else if (k.startsWith('data-')) node.setAttribute(k, v);
    else node[k] = v;
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

// ── speech recognition ────────────────────────────────────────────────────────
let recognition = null;
let activeTextbox = null;

function initSpeech(micBtn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    micBtn.title = 'Speech recognition is not supported in this browser.';
    micBtn.disabled = true;
    micBtn.style.opacity = '0.4';
    return;
  }

  recognition = new SR();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-US';

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    if (activeTextbox) {
      activeTextbox.value += (activeTextbox.value ? ' ' : '') + transcript;
      activeTextbox.dispatchEvent(new Event('input'));
    }
  };

  recognition.onend = () => {
    micBtn.classList.remove('listening');
    micBtn.title = 'Start speaking';
  };

  recognition.onerror = (e) => {
    console.warn('[felt-speech] error:', e.error);
    micBtn.classList.remove('listening');
  };

  micBtn.addEventListener('click', () => {
    if (micBtn.classList.contains('listening')) {
      recognition.stop();
      micBtn.classList.remove('listening');
    } else {
      recognition.start();
      micBtn.classList.add('listening');
      micBtn.title = 'Listening… click to stop';
    }
  });
}

// ── Express screen ────────────────────────────────────────────────────────────
/**
 * Mount the Express screen into `container`.
 * @param {HTMLElement} container
 * @param {function(object): void} onShapeReady
 */
export function startExpress(container, onShapeReady) {
  injectStyles();
  container.innerHTML = '';

  const inputs        = [];          // Input[] — section 9
  let currentTileIds  = [            // ids shown in the pick grid
    'wet-stone', 'frayed-rope', 'shell-with-something-inside', 'thorn',
    'leaning-fence', 'rough-patch', 'closed-fist', 'cracked-bowl',
  ];
  let selectedTileIds = new Set();   // tiles the user has tapped this question
  let questionDone    = false;

  // ── layout ──────────────────────────────────────────────────────────────────
  const root = el('div', { className: 'express' });

  const notTherapy = el('p', { className: 'express__not-therapy' },
    'Felt is a reflection tool, not therapy.');

  const statusLine = el('div', { className: 'express__status' });

  // Question section
  const qSection  = el('section', { className: 'express__question-section' });
  const qText     = el('p',       { className: 'express__question' }, 'What would you like to get out of your head today?');
  const answerRow = el('div',     { className: 'express__answer-row' });
  const answerIn  = el('textarea', {
    className: 'express__answer-input',
    placeholder: 'Type your answer…',
    rows: 2,
  });
  const micBtnQ   = el('button', { className: 'express__mic-btn', title: 'Start speaking', type: 'button' }, '🎙');
  const sendBtn   = el('button', { className: 'express__send-btn', type: 'button' }, 'Send →');

  answerIn.addEventListener('focus', () => { activeTextbox = answerIn; });
  answerRow.append(answerIn, micBtnQ);
  qSection.append(qText, answerRow, sendBtn);

  // Free-write section
  const writeSection = el('section', { className: 'express__write-section' });
  const writeLabel   = el('span', { className: 'express__write-label' },
    'Write it out — anything, or an unsent message:');
  const writeRow     = el('div', { className: 'express__write-row' });
  const writeIn      = el('textarea', {
    className: 'express__write-input',
    placeholder: 'Write freely, or start with "I want to say to you…"',
    rows: 4,
  });
  const micBtnW = el('button', { className: 'express__mic-btn', title: 'Start speaking', type: 'button' }, '🎙');
  const writeAdd = el('button', { className: 'express__write-add', type: 'button' }, 'Add this ＋');

  writeIn.addEventListener('focus', () => { activeTextbox = writeIn; });
  writeRow.append(writeIn, micBtnW);
  writeSection.append(writeLabel, writeRow, writeAdd);

  // Pick grid
  const pickSection = el('section', { className: 'express__pick-section' });
  const pickLabel   = el('span', { className: 'express__pick-label' },
    'Or tap what feels like it:');
  const pickGrid    = el('div', { className: 'express__pick-grid' });
  pickSection.append(pickLabel, pickGrid);

  // Input log
  const log = el('div', { className: 'express__log' });

  // Make my shape button
  const makeBtn = el('button', { className: 'express__make-btn', type: 'button' }, 'Make my shape');

  root.append(notTherapy, statusLine, qSection, writeSection, pickSection, log, makeBtn);
  container.appendChild(root);

  // ── pick grid rendering ────────────────────────────────────────────────────
  function renderGrid() {
    pickGrid.innerHTML = '';
    for (const id of currentTileIds) {
      const tile = getTile(id);
      if (!tile) continue;
      const btn = el('button', {
        className: 'express__tile' + (selectedTileIds.has(id) ? ' selected' : ''),
        type: 'button',
        'data-tile-id': id,
      }, tile.label);
      btn.addEventListener('click', () => onTilePick(id, btn));
      pickGrid.appendChild(btn);
    }
  }

  // ── input log ──────────────────────────────────────────────────────────────
  function appendToLog(input) {
    const item = el('div', {
      className: 'express__log-item',
      'data-type': input.type,
    }, input.text);
    log.appendChild(item);
    // Show Make my shape once we have at least one input.
    makeBtn.classList.add('visible');
  }

  function pushInput(input) {
    inputs.push(input);
    appendToLog(input);
  }

  // ── safety guard ──────────────────────────────────────────────────────────
  async function safetyCheck(text) {
    if (isCrisis(text)) {
      await showCrisisCard(root);
    }
  }

  // ── Listener call ─────────────────────────────────────────────────────────
  async function fetchNextQuestion() {
    statusLine.textContent = 'Thinking…';
    try {
      await safetyCheck(inputs.map((i) => i.text).join(' '));
      const reply = await listen(inputs);

      // Check Listener flag
      if (reply.flag) {
        await showCrisisCard(root);
      }

      // Update tile grid
      if (Array.isArray(reply.tiles) && reply.tiles.length > 0) {
        currentTileIds = reply.tiles;
        selectedTileIds.clear();
        renderGrid();
      }

      if (reply.done) {
        questionDone = true;
        qSection.style.display = 'none';
      } else {
        qText.textContent = reply.question;
        answerIn.value = '';
        answerIn.focus();
      }
      statusLine.textContent = '';
    } catch (err) {
      console.error('[express] listen error:', err);
      statusLine.textContent = '';
    }
  }

  // ── answer handler ────────────────────────────────────────────────────────
  sendBtn.addEventListener('click', async () => {
    const text = answerIn.value.trim();
    if (!text) return;
    await safetyCheck(text);
    pushInput({
      id:     nextId(),
      type:   'answer',
      prompt: qText.textContent,
      text,
    });
    answerIn.value = '';
    if (!questionDone) await fetchNextQuestion();
  });

  // Allow Enter (without shift) to send
  answerIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendBtn.click();
    }
  });

  // ── free-write handler ────────────────────────────────────────────────────
  writeAdd.addEventListener('click', async () => {
    const text = writeIn.value.trim();
    if (!text) return;
    await safetyCheck(text);
    pushInput({ id: nextId(), type: 'text', prompt: null, text });
    writeIn.value = '';
  });

  // ── tile pick handler ──────────────────────────────────────────────────────
  async function onTilePick(id, btn) {
    const tile = getTile(id);
    if (!tile) return;

    if (selectedTileIds.has(id)) {
      // Deselect
      selectedTileIds.delete(id);
      btn.classList.remove('selected');
      // Remove from inputs
      const idx = inputs.findLastIndex((i) => i.type === 'pick' && i.tileId === id);
      if (idx !== -1) {
        inputs.splice(idx, 1);
        // Rebuild log
        log.innerHTML = '';
        for (const inp of inputs) appendToLog(inp);
        if (inputs.length === 0) makeBtn.classList.remove('visible');
      }
      return;
    }

    selectedTileIds.add(id);
    btn.classList.add('selected');
    await safetyCheck(tile.label);
    pushInput({ id: nextId(), type: 'pick', prompt: null, text: tile.label, tileId: id });
  }

  // ── mic buttons ───────────────────────────────────────────────────────────
  // Both mic buttons share one SR instance. We track activeTextbox to know where to put the transcript.
  const sharedMicState = { listening: false };

  function setupMicBtn(btn) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      btn.disabled = true;
      btn.style.opacity = '0.35';
      btn.title = 'Speech not supported in this browser';
      return;
    }
    btn.addEventListener('click', () => {
      if (!recognition) return;
      if (sharedMicState.listening) {
        recognition.stop();
      } else {
        // Set the active textbox to the sibling textarea
        const sibling = btn.closest('.express__answer-row, .express__write-row')?.querySelector('textarea');
        if (sibling) activeTextbox = sibling;
        recognition.start();
      }
    });
  }

  // Create a single recognition instance and wire both buttons.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (activeTextbox) {
        activeTextbox.value += (activeTextbox.value ? ' ' : '') + transcript;
        activeTextbox.dispatchEvent(new Event('input'));
      }
    };

    recognition.onstart = () => {
      sharedMicState.listening = true;
      [micBtnQ, micBtnW].forEach((b) => b.classList.add('listening'));
    };

    recognition.onend = () => {
      sharedMicState.listening = false;
      [micBtnQ, micBtnW].forEach((b) => b.classList.remove('listening'));
    };

    recognition.onerror = (e) => {
      console.warn('[felt-speech] error:', e.error);
      sharedMicState.listening = false;
      [micBtnQ, micBtnW].forEach((b) => b.classList.remove('listening'));
    };

    setupMicBtn(micBtnQ);
    setupMicBtn(micBtnW);
  } else {
    [micBtnQ, micBtnW].forEach((b) => {
      b.disabled = true;
      b.style.opacity = '0.35';
      b.title = 'Speech not supported in this browser';
    });
  }

  // ── Make my shape ─────────────────────────────────────────────────────────
  makeBtn.addEventListener('click', async () => {
    if (inputs.length === 0) return;
    makeBtn.disabled = true;
    makeBtn.textContent = 'Working…';
    statusLine.textContent = 'Translating your inputs into a shape…';

    try {
      // Safety: check all input text before calling the API
      for (const inp of inputs) {
        if (isCrisis(inp.text)) {
          await showCrisisCard(root);
          break;
        }
      }

      const shapeData = await translate(inputs);

      // Build the full shape object (client adds id, date, seed, inputs).
      const seed = Math.floor(Math.random() * 100_000);
      const dateStr = new Date().toISOString().slice(0, 10);
      const id = `f_${dateStr.replace(/-/g, '')}_${Math.random().toString(36).slice(2, 6)}`;

      const shape = {
        id,
        date:   dateStr,
        seed,
        metaphor: shapeData.metaphor,
        traits:   shapeData.traits,
        inputs:   [...inputs],
      };

      // Validate quotes — if a quote isn't found in its input, replace with full input text.
      for (const [traitName, entry] of Object.entries(shape.traits)) {
        if (entry.source) {
          const src = inputs.find((i) => i.id === entry.source.inputId);
          if (src && !src.text.includes(entry.source.quote)) {
            console.warn(`[express] quote not found for ${traitName}, using full input`);
            entry.source.quote = src.text;
          }
        }
      }

      const { ok, errors } = validateShape(shape);
      if (!ok) {
        console.error('[express] shape validation failed:', errors);
        statusLine.textContent = 'Something went wrong building the shape. Please try again.';
        makeBtn.disabled = false;
        makeBtn.textContent = 'Make my shape';
        return;
      }

      onShapeReady(shape);
    } catch (err) {
      console.error('[express] translate error:', err);
      statusLine.textContent = 'Could not build the shape. Please try again.';
      makeBtn.disabled = false;
      makeBtn.textContent = 'Make my shape';
    }
  });

  // ── kick off the first question ───────────────────────────────────────────
  renderGrid();
  fetchNextQuestion();
}
