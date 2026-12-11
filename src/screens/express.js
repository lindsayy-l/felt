/**
 * src/screens/express.js
 * Screen 3 — Express (four sub-methods: questions, write, voice, pick).
 * Reuses the API and safety logic from src/express/.
 * Each method shows "Try another way" (back to Choose) and,
 * once there is at least one input, the primary "Make my shape" button.
 */

import { TILES, getTile }           from '../express/tiles.js';
import { listen, translate }        from '../express/api.js';
import { isCrisis, showCrisisCard } from '../express/safety.js';
import { validateShape }            from '../shared/schema.js';

// ── input counter ──────────────────────────────────────────────────────────────
let _inputCounter = 0;
function nextId() { return `in${++_inputCounter}`; }

// ── mic SVG ────────────────────────────────────────────────────────────────────
function micSVG() {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
}

// ── speech recognition setup ───────────────────────────────────────────────────
function setupSpeech(micBtns, getActiveTextbox) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    for (const btn of micBtns) {
      btn.disabled = true;
      btn.style.opacity = '0.35';
      btn.title = 'Speech recognition is not supported in this browser.';
    }
    return null;
  }

  const rec = new SR();
  rec.continuous = false;
  rec.interimResults = false;
  rec.lang = 'en-US';

  let listening = false;

  rec.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    const tb = getActiveTextbox();
    if (tb) {
      tb.value += (tb.value ? ' ' : '') + transcript;
      tb.dispatchEvent(new Event('input'));
    }
  };

  rec.onstart  = () => {
    listening = true;
    for (const btn of micBtns) btn.classList.add('listening');
  };
  rec.onend    = () => {
    listening = false;
    for (const btn of micBtns) btn.classList.remove('listening');
  };
  rec.onerror  = (e) => {
    console.warn('[felt-speech] error:', e.error);
    listening = false;
    for (const btn of micBtns) btn.classList.remove('listening');
  };

  for (const btn of micBtns) {
    btn.addEventListener('click', () => {
      if (listening) rec.stop();
      else           rec.start();
    });
  }

  return rec;
}

// ── safety card uses brand-kit cream style ─────────────────────────────────────
async function safetyCheck(text, container) {
  if (isCrisis(text)) {
    await showBrandedCrisisCard(container);
  }
}

function showBrandedCrisisCard(container) {
  return new Promise((resolve) => {
    const card = document.createElement('div');
    card.className = 'felt-support';
    card.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 100;
      max-width: 400px;
      width: 90%;
      box-shadow: var(--felt-shadow-card);
    `;

    const h4 = document.createElement('h4');
    h4.textContent = 'It sounds like a lot right now.';
    const p = document.createElement('p');
    p.innerHTML = 'You can call or text <strong>988</strong> (Canada and US) any time.';

    const keepBtn = document.createElement('button');
    keepBtn.className = 'felt-btn';
    keepBtn.style.cssText = 'color: #2A2622; border-color: #C9B9A3; margin-top: 14px;';
    keepBtn.type = 'button';
    keepBtn.textContent = 'Keep going';

    card.append(h4, p, keepBtn);
    container.appendChild(card);

    keepBtn.addEventListener('click', () => {
      card.remove();
      resolve();
    }, { once: true });
  });
}

// ── tile icon swatch ───────────────────────────────────────────────────────────
const TILE_SWATCHES = {
  'wet-stone':                  'radial-gradient(circle at 30% 30%, #B9C3BE, #5D6A68)',
  'frayed-rope':                'repeating-linear-gradient(45deg,#A9B3AE 0 3px,#5D6A68 3px 6px)',
  'shell-with-something-inside':'radial-gradient(circle at 50% 60%, #2E393C 30%, #AEB8B2 32%)',
  'thorn':                      'conic-gradient(from 0deg,#AEB8B2 0 10%,transparent 10% 25%,#AEB8B2 25% 35%,transparent 35% 50%,#AEB8B2 50% 60%,transparent 60% 75%,#AEB8B2 75% 85%,transparent 85%)',
  'hollow-log':                 'radial-gradient(circle at 50% 50%, #2E393C 35%, #5D6A68 36%, #AEB8B2)',
  'chipped-mug':                'linear-gradient(135deg, #AEB8B2 70%, #5D6A68 70%)',
  'still-water':                'linear-gradient(to bottom, #232E31, #AEB8B2)',
  'cracked-bowl':               'radial-gradient(circle at 50% 50%, #AEB8B2, #5D6A68 90%)',
  'leaning-fence':              'repeating-linear-gradient(80deg, #5D6A68 0 4px, transparent 4px 10px)',
  'rough-patch':                'radial-gradient(ellipse, #7E9483 0%, #5D6A68 100%)',
  'closed-fist':                'radial-gradient(circle at 40% 35%, #AEB8B2, #5D6A68)',
};

function tileIcon(id) {
  const bg = TILE_SWATCHES[id] || `radial-gradient(circle, #A9B3AE, #5D6A68)`;
  const ic = document.createElement('div');
  ic.style.cssText = `
    width: 34px; height: 34px; border-radius: 50%;
    background: ${bg}; margin: 0 auto var(--felt-space-2);
    flex-shrink: 0;
  `;
  return ic;
}

// ── Main Express screen ────────────────────────────────────────────────────────

/**
 * @param {object} opts
 * @param {string} opts.method  'questions' | 'write' | 'voice' | 'pick'
 * @param {object[]} opts.inputs  existing inputs (may be empty)
 * @param {function(object): void} opts.onMakeShape
 * @param {function(): void} opts.onTryAnother
 */
export function buildExpressScreen({ method, inputs: existingInputs, onMakeShape, onTryAnother }) {
  const screen = document.createElement('div');
  screen.className = 'felt-screen';

  // Progress bar: Express is step 2
  const progressBar = buildProgressBar(2);
  screen.appendChild(progressBar);

  // Content area
  const content = document.createElement('div');
  content.style.cssText = `
    flex: 1;
    max-width: 600px;
    width: 100%;
    margin: 0 auto;
    padding: var(--felt-space-5) var(--felt-space-5) var(--felt-space-7);
    display: flex;
    flex-direction: column;
    gap: var(--felt-space-5);
  `;

  const inputs = [...existingInputs];

  // ── Bottom action bar ──────────────────────────────────────────────────────
  const actionBar = document.createElement('div');
  actionBar.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: var(--felt-space-4);
    border-top: 1px solid var(--felt-line);
    margin-top: auto;
  `;

  const tryAnotherBtn = document.createElement('button');
  tryAnotherBtn.className = 'felt-btn ghost';
  tryAnotherBtn.style.paddingLeft = '0';
  tryAnotherBtn.type = 'button';
  tryAnotherBtn.textContent = 'Try another way';
  tryAnotherBtn.addEventListener('click', onTryAnother);

  const makeBtn = document.createElement('button');
  makeBtn.className = 'felt-btn primary';
  makeBtn.type = 'button';
  makeBtn.textContent = 'Make my shape';
  makeBtn.disabled = true;
  makeBtn.setAttribute('aria-disabled', 'true');

  actionBar.append(tryAnotherBtn, makeBtn);

  function refreshMakeBtn() {
    const hasInputs = inputs.length > 0;
    makeBtn.disabled = !hasInputs;
    makeBtn.setAttribute('aria-disabled', String(!hasInputs));
  }

  // ── Status line ───────────────────────────────────────────────────────────
  const statusLine = document.createElement('p');
  statusLine.style.cssText = `
    font-size: var(--felt-text-small);
    color: var(--felt-fog-faint);
    min-height: 1.2em;
  `;

  // ── Build the method-specific UI ───────────────────────────────────────────
  if (method === 'questions') {
    buildQuestionsUI(content, inputs, screen, refreshMakeBtn, statusLine);
  } else if (method === 'write') {
    buildWriteUI(content, inputs, screen, refreshMakeBtn);
  } else if (method === 'voice') {
    buildVoiceUI(content, inputs, screen, refreshMakeBtn);
  } else if (method === 'pick') {
    buildPickUI(content, inputs, screen, refreshMakeBtn, statusLine);
  }

  content.append(statusLine, actionBar);
  screen.appendChild(content);

  // ── Make my shape handler ────────────────────────────────────────────────
  makeBtn.addEventListener('click', async () => {
    if (inputs.length === 0) return;
    makeBtn.disabled = true;
    makeBtn.textContent = 'Giving it a shape\u2026';
    statusLine.textContent = 'Translating your inputs into a shape\u2026';

    try {
      for (const inp of inputs) {
        if (isCrisis(inp.text)) {
          await showBrandedCrisisCard(screen);
          break;
        }
      }

      const shapeData = await translate(inputs);
      const seed    = Math.floor(Math.random() * 100_000);
      const dateStr = new Date().toISOString().slice(0, 10);
      const id      = `f_${dateStr.replace(/-/g, '')}_${Math.random().toString(36).slice(2, 6)}`;

      const shape = {
        id,
        date: dateStr,
        seed,
        metaphor: shapeData.metaphor,
        traits:   shapeData.traits,
        inputs:   [...inputs],
      };

      // Validate quotes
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
        statusLine.textContent = 'Something went wrong. Please try again.';
        makeBtn.disabled = false;
        makeBtn.textContent = 'Make my shape';
        return;
      }

      onMakeShape(shape);
    } catch (err) {
      console.error('[express] translate error:', err);
      statusLine.textContent = 'Could not build the shape. Please try again.';
      makeBtn.disabled = false;
      makeBtn.textContent = 'Make my shape';
    }
  });

  refreshMakeBtn();
  return screen;
}

// ── progress bar helper (defined here, not imported, to avoid circular deps) ──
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

// ── QUESTIONS ──────────────────────────────────────────────────────────────────
function buildQuestionsUI(content, inputs, screen, refreshMakeBtn, statusLine) {
  let questionDone = false;

  const qCard = document.createElement('div');
  qCard.style.cssText = `
    border-radius: var(--felt-radius-screen);
    background: var(--felt-slate);
    border: 1px solid var(--felt-line);
    padding: var(--felt-space-6);
    display: flex;
    flex-direction: column;
    gap: var(--felt-space-4);
  `;

  const eyebrow = document.createElement('div');
  eyebrow.className = 'felt-eyebrow';
  eyebrow.textContent = 'A gentle question';

  const qText = document.createElement('p');
  qText.style.cssText = `
    font-family: var(--felt-font-display);
    font-size: 30px;
    font-weight: 500;
    line-height: 1.15;
    color: var(--felt-fog);
  `;
  qText.textContent = 'What would you like to get out of your head?';

  const inputRow = document.createElement('div');
  inputRow.style.cssText = 'display: flex; gap: var(--felt-space-2);';

  const answerIn = document.createElement('textarea');
  answerIn.className = 'felt-textarea';
  answerIn.placeholder = 'Type, or tap the mic\u2026';
  answerIn.rows = 2;
  answerIn.style.minHeight = '48px';

  const micBtn = document.createElement('button');
  micBtn.className = 'felt-mic';
  micBtn.type = 'button';
  micBtn.setAttribute('aria-label', 'Start speaking');
  micBtn.innerHTML = micSVG();

  inputRow.append(answerIn, micBtn);

  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display: flex; gap: var(--felt-space-3);';

  const nextBtn = document.createElement('button');
  nextBtn.className = 'felt-btn';
  nextBtn.type = 'button';
  nextBtn.textContent = 'Next';

  const skipBtn = document.createElement('button');
  skipBtn.className = 'felt-btn ghost';
  skipBtn.type = 'button';
  skipBtn.textContent = 'Skip this one';

  btnRow.append(nextBtn, skipBtn);
  qCard.append(eyebrow, qText, inputRow, btnRow);
  content.appendChild(qCard);

  let activeTextbox = answerIn;
  answerIn.addEventListener('focus', () => { activeTextbox = answerIn; });
  setupSpeech([micBtn], () => activeTextbox);

  async function sendAnswer() {
    const text = answerIn.value.trim();
    if (!text) return;
    await safetyCheck(text, screen);
    inputs.push({ id: nextId(), type: 'answer', prompt: qText.textContent, text });
    answerIn.value = '';
    refreshMakeBtn();
    if (!questionDone) await fetchNextQuestion();
  }

  nextBtn.addEventListener('click', sendAnswer);
  answerIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAnswer(); }
  });

  skipBtn.addEventListener('click', async () => {
    if (!questionDone) await fetchNextQuestion();
  });

  async function fetchNextQuestion() {
    statusLine.textContent = 'Thinking\u2026';
    try {
      await safetyCheck(inputs.map((i) => i.text).join(' '), screen);
      const reply = await listen(inputs);
      if (reply.flag) await showBrandedCrisisCard(screen);
      if (reply.done) {
        questionDone = true;
        qCard.style.display = 'none';
      } else {
        qText.textContent = reply.question || qText.textContent;
        answerIn.value = '';
        answerIn.focus();
      }
      statusLine.textContent = '';
    } catch (err) {
      console.error('[express] listen error:', err);
      statusLine.textContent = '';
    }
  }

  fetchNextQuestion();
}

// ── WRITE ──────────────────────────────────────────────────────────────────────
function buildWriteUI(content, inputs, screen, refreshMakeBtn) {
  const title = document.createElement('h2');
  title.style.cssText = `
    font-family: var(--felt-font-display);
    font-weight: 500;
    font-size: var(--felt-text-title);
    color: var(--felt-fog);
    line-height: 1.1;
  `;
  title.textContent = 'Write it out.';

  const sub = document.createElement('p');
  sub.style.cssText = `font-size: var(--felt-text-body); color: var(--felt-fog-muted);`;
  sub.textContent = 'Freely, or start with \u201cI want to say to you\u2026\u201d';

  const inputRow = document.createElement('div');
  inputRow.style.cssText = 'display: flex; gap: var(--felt-space-2); align-items: flex-start;';

  const writeIn = document.createElement('textarea');
  writeIn.className = 'felt-textarea';
  writeIn.placeholder = 'Write freely, or start with \u201cI want to say to you\u2026\u201d';
  writeIn.rows = 6;
  writeIn.style.minHeight = '140px';

  const micBtn = document.createElement('button');
  micBtn.className = 'felt-mic';
  micBtn.type = 'button';
  micBtn.setAttribute('aria-label', 'Start speaking');
  micBtn.innerHTML = micSVG();

  inputRow.append(writeIn, micBtn);

  const addBtn = document.createElement('button');
  addBtn.className = 'felt-btn';
  addBtn.type = 'button';
  addBtn.textContent = 'Add this';
  addBtn.style.alignSelf = 'flex-start';

  let activeTextbox = writeIn;
  writeIn.addEventListener('focus', () => { activeTextbox = writeIn; });
  setupSpeech([micBtn], () => activeTextbox);

  addBtn.addEventListener('click', async () => {
    const text = writeIn.value.trim();
    if (!text) return;
    await safetyCheck(text, screen);
    inputs.push({ id: nextId(), type: 'text', prompt: null, text });
    writeIn.value = '';
    refreshMakeBtn();
  });

  content.append(title, sub, inputRow, addBtn);
}

// ── VOICE ──────────────────────────────────────────────────────────────────────
function buildVoiceUI(content, inputs, screen, refreshMakeBtn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  const title = document.createElement('h2');
  title.style.cssText = `
    font-family: var(--felt-font-display);
    font-weight: 500;
    font-size: var(--felt-text-title);
    color: var(--felt-fog);
    line-height: 1.1;
  `;
  title.textContent = 'Say it out loud.';

  if (!SR) {
    // No speech recognition — offer write instead
    const notice = document.createElement('p');
    notice.style.cssText = `
      font-size: var(--felt-text-body);
      color: var(--felt-fog-muted);
      line-height: 1.6;
    `;
    notice.textContent = 'Your browser doesn\u2019t support speech recognition. You could write it out instead \u2014 the effect is the same.';

    const goWriteBtn = document.createElement('button');
    goWriteBtn.className = 'felt-btn';
    goWriteBtn.type = 'button';
    goWriteBtn.textContent = 'Write it out';
    goWriteBtn.style.alignSelf = 'flex-start';
    // The parent router handles method switching; we just show write UI inline
    goWriteBtn.addEventListener('click', () => {
      content.innerHTML = '';
      buildWriteUI(content, inputs, screen, refreshMakeBtn);
    });

    content.append(title, notice, goWriteBtn);
    return;
  }

  const sub = document.createElement('p');
  sub.style.cssText = `font-size: var(--felt-text-body); color: var(--felt-fog-muted);`;
  sub.textContent = 'Tap the mic and talk. Tap again when you\u2019re done.';

  // Big round mic button
  const bigMic = document.createElement('button');
  bigMic.type = 'button';
  bigMic.setAttribute('aria-label', 'Start speaking');
  bigMic.style.cssText = `
    width: 80px;
    height: 80px;
    border-radius: 50%;
    border: 2px solid var(--felt-line);
    background: var(--felt-slate-2);
    color: var(--felt-fog);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    align-self: center;
    transition: all var(--felt-dur-fast) var(--felt-ease);
  `;
  bigMic.innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;

  const transcript = document.createElement('textarea');
  transcript.className = 'felt-textarea';
  transcript.placeholder = 'Your words will appear here\u2026';
  transcript.rows = 4;
  transcript.style.minHeight = '100px';

  const addBtn = document.createElement('button');
  addBtn.className = 'felt-btn';
  addBtn.type = 'button';
  addBtn.textContent = 'Add this';
  addBtn.style.alignSelf = 'flex-start';

  let activeTextbox = transcript;
  transcript.addEventListener('focus', () => { activeTextbox = transcript; });
  setupSpeech([bigMic], () => activeTextbox);

  // Extra styling for big mic listening state
  const origBigMicStyle = bigMic.style.cssText;
  bigMic.addEventListener('mouseenter', () => {
    if (!bigMic.classList.contains('listening')) {
      bigMic.style.borderColor = 'var(--felt-fog-faint)';
    }
  });
  bigMic.addEventListener('mouseleave', () => {
    if (!bigMic.classList.contains('listening')) {
      bigMic.style.borderColor = 'var(--felt-line)';
    }
  });

  // Watch for listening class changes on bigMic
  const micObs = new MutationObserver(() => {
    if (bigMic.classList.contains('listening')) {
      bigMic.style.borderColor = 'var(--felt-peach)';
      bigMic.style.boxShadow = '0 0 0 3px var(--felt-peach-glow)';
    } else {
      bigMic.style.borderColor = 'var(--felt-line)';
      bigMic.style.boxShadow = 'none';
    }
  });
  micObs.observe(bigMic, { attributes: true, attributeFilter: ['class'] });

  addBtn.addEventListener('click', async () => {
    const text = transcript.value.trim();
    if (!text) return;
    await safetyCheck(text, screen);
    inputs.push({ id: nextId(), type: 'voice', prompt: null, text });
    transcript.value = '';
    refreshMakeBtn();
  });

  content.append(title, sub, bigMic, transcript, addBtn);
}

// ── PICK ──────────────────────────────────────────────────────────────────────
function buildPickUI(content, inputs, screen, refreshMakeBtn, statusLine) {
  const title = document.createElement('h2');
  title.style.cssText = `
    font-family: var(--felt-font-display);
    font-weight: 500;
    font-size: var(--felt-text-title);
    color: var(--felt-fog);
    line-height: 1.1;
  `;
  title.textContent = 'Pick what feels like it.';

  const sub = document.createElement('p');
  sub.style.cssText = `font-size: var(--felt-text-body); color: var(--felt-fog-muted);`;
  sub.textContent = 'Tap anything that feels right. You can pick more than one.';

  // Default 8 tiles; Listener will update them
  let currentTileIds = [
    'wet-stone', 'frayed-rope', 'shell-with-something-inside', 'thorn',
    'leaning-fence', 'rough-patch', 'closed-fist', 'cracked-bowl',
  ];
  const selectedTileIds = new Set();

  const grid = document.createElement('div');
  grid.style.cssText = `
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--felt-space-2);
  `;

  function renderGrid() {
    grid.innerHTML = '';
    for (const id of currentTileIds) {
      const tile = getTile(id);
      if (!tile) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = `
        border-radius: var(--felt-radius-card);
        border: 1px solid ${selectedTileIds.has(id) ? 'var(--felt-peach)' : 'var(--felt-line)'};
        background: var(--felt-slate-2);
        color: var(--felt-fog);
        font-family: var(--felt-font-ui);
        font-size: 13px;
        padding: 14px 10px;
        text-align: center;
        cursor: pointer;
        line-height: 1.3;
        transition: all var(--felt-dur-fast) var(--felt-ease);
        display: flex;
        flex-direction: column;
        align-items: center;
        ${selectedTileIds.has(id) ? 'box-shadow: 0 0 0 1px var(--felt-peach), var(--felt-glow-peach);' : ''}
      `;

      btn.appendChild(tileIcon(id));

      const label = document.createElement('span');
      label.textContent = tile.label;
      btn.appendChild(label);

      btn.addEventListener('click', () => onTilePick(id));
      grid.appendChild(btn);
    }
  }

  async function onTilePick(id) {
    const tile = getTile(id);
    if (!tile) return;

    if (selectedTileIds.has(id)) {
      selectedTileIds.delete(id);
      const idx = inputs.findLastIndex((i) => i.type === 'pick' && i.tileId === id);
      if (idx !== -1) inputs.splice(idx, 1);
    } else {
      selectedTileIds.add(id);
      await safetyCheck(tile.label, screen);
      inputs.push({ id: nextId(), type: 'pick', prompt: null, text: tile.label, tileId: id });
    }

    renderGrid();
    refreshMakeBtn();
  }

  content.append(title, sub, grid);
  renderGrid();

  // Fetch tile suggestions from Listener
  async function fetchTiles() {
    statusLine.textContent = 'Choosing tiles for you\u2026';
    try {
      const reply = await listen(inputs);
      if (Array.isArray(reply.tiles) && reply.tiles.length > 0) {
        currentTileIds = reply.tiles;
        renderGrid();
      }
      statusLine.textContent = '';
    } catch {
      statusLine.textContent = '';
    }
  }
  fetchTiles();
}
