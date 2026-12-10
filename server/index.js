/**
 * server/index.js
 * Node server for Felt. Three routes:
 *   POST /api/listen    – Listener (returns next question + tile ids)
 *   POST /api/translate – Translator (returns shape traits + metaphor)
 *   POST /api/edit      – Editor (returns trait changes)
 *
 * Each route:
 *  1. Calls the LLM via server/llm.js
 *  2. Validates the JSON response against the section-9 schema
 *  3. Retries once on failure
 *  4. Falls back to a safe default if the retry also fails
 *
 * When LLM_PROVIDER / LLM_API_KEY are unset the LLM throws, which
 * triggers the fallback immediately — so development without a key
 * still works.
 */

import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { complete } from './llm.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;

// ── load prompts ─────────────────────────────────────────────────────────────
const PROMPT = {
  listener:   readFileSync(path.join(__dirname, 'prompts/listener.txt'),   'utf8'),
  translator: readFileSync(path.join(__dirname, 'prompts/translator.txt'), 'utf8'),
  editor:     readFileSync(path.join(__dirname, 'prompts/editor.txt'),     'utf8'),
};

// ── tile library (server copy, to validate Listener output) ──────────────────
const VALID_TILE_IDS = new Set([
  'wet-stone', 'frayed-rope', 'shell-with-something-inside', 'thorn', 'leaning-fence',
  'rough-patch', 'closed-fist', 'cracked-bowl', 'knotted-thread', 'pressed-flower',
  'hollow-log', 'blunt-edge', 'wire-mesh', 'pebble-in-shoe', 'tangled-roots',
  'paper-folded-wrong', 'tide-pool', 'chipped-mug', 'uneven-ground', 'stretched-elastic',
  'rusted-hinge', 'fogged-glass', 'clenched-jaw', 'still-water',
]);

const TRAITS = ['spikes', 'weight', 'hollow', 'crack', 'lean', 'roughness'];

const DEFAULT_TILES = [
  'wet-stone', 'frayed-rope', 'shell-with-something-inside', 'thorn',
  'leaning-fence', 'rough-patch', 'closed-fist', 'cracked-bowl',
];

// Fixed fallback question sequence (section 6)
const FALLBACK_QUESTIONS = [
  { question: 'Where do you feel it in your body?',           kind: 'body' },
  { question: 'If it were an object, what would it be?',      kind: 'metaphor' },
  { question: 'Heavy or sharp?',                              kind: 'either_or' },
  { question: 'Is there a moment you keep coming back to?',   kind: 'open' },
  { question: 'If it had a sound, what would it be?',         kind: 'metaphor' },
];

// ── helpers ───────────────────────────────────────────────────────────────────
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); }
      catch { reject(new Error('Invalid JSON in request body')); }
    });
    req.on('error', reject);
  });
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** Strip markdown code fences and trim, then parse JSON. */
function parseJSON(text) {
  const stripped = text
    .replace(/^```[a-z]*\n?/i, '')
    .replace(/\n?```$/,        '')
    .trim();
  return JSON.parse(stripped);
}

/** Call complete() and parse JSON; throws on parse failure. */
async function callLLM(systemPrompt, userMessage) {
  const text = await complete(systemPrompt, userMessage);
  return parseJSON(text);
}

/** Call the LLM once; on any error retry once; return null on second failure. */
async function callWithRetry(systemPrompt, userMessage) {
  try {
    return await callLLM(systemPrompt, userMessage);
  } catch (err) {
    console.warn('[felt-server] LLM first attempt failed, retrying:', err.message);
    try {
      return await callLLM(systemPrompt, userMessage);
    } catch (err2) {
      console.warn('[felt-server] LLM retry failed, using fallback:', err2.message);
      return null;
    }
  }
}

// ── Listener validation ───────────────────────────────────────────────────────
function validateListenerReply(data) {
  if (typeof data !== 'object' || data === null) return false;
  if (typeof data.done !== 'boolean')             return false;
  if (typeof data.question !== 'string')          return false;
  if (!['body', 'metaphor', 'either_or', 'open'].includes(data.kind)) return false;
  if (!Array.isArray(data.tiles) || data.tiles.length !== 8) return false;
  if (data.tiles.some((id) => !VALID_TILE_IDS.has(id)))      return false;
  if (typeof data.flag !== 'boolean')             return false;
  return true;
}

// ── Translator validation ─────────────────────────────────────────────────────
function validateTranslatorReply(data) {
  if (typeof data !== 'object' || data === null) return false;
  if (typeof data.metaphor !== 'string' || !data.metaphor.trim()) return false;
  if (typeof data.traits !== 'object' || data.traits === null)    return false;
  for (const t of TRAITS) {
    const entry = data.traits[t];
    if (!entry || typeof entry !== 'object')           return false;
    if (typeof entry.value !== 'number')               return false;
    if (entry.value < 0 || entry.value > 1)            return false;
    if (!Array.isArray(entry.edits))                   return false;
    if (entry.source !== null && entry.source !== undefined) {
      if (typeof entry.source.inputId !== 'string')    return false;
      if (typeof entry.source.quote   !== 'string')    return false;
    }
  }
  return true;
}

// ── Editor validation ─────────────────────────────────────────────────────────
function validateEditorReply(data) {
  if (typeof data !== 'object' || data === null) return false;
  if (typeof data.changes !== 'object')          return false;
  if (typeof data.reply   !== 'string')          return false;
  for (const [key, val] of Object.entries(data.changes)) {
    if (!TRAITS.includes(key))          return false;
    if (typeof val !== 'number')        return false;
    if (val < 0 || val > 1)            return false;
  }
  return true;
}

// ── Fallbacks ─────────────────────────────────────────────────────────────────
function listenerFallback(inputCount) {
  const done = inputCount >= 5;
  const q    = FALLBACK_QUESTIONS[Math.min(inputCount, FALLBACK_QUESTIONS.length - 1)];
  return { done, question: q.question, kind: q.kind, tiles: DEFAULT_TILES, flag: false };
}

function translatorFallback(inputs) {
  // Average picked tiles' values; fall back to 0.3 if nothing was picked.
  const picks = inputs.filter((i) => i.type === 'pick' && i.tileId);

  // We don't have access to the tile library here, so use the SPEC fallback.
  const base = { spikes: 0.3, weight: 0.3, hollow: 0.3, crack: 0.3, lean: 0.3, roughness: 0.3 };

  const traits = {};
  for (const t of TRAITS) {
    traits[t] = { value: base[t], source: null, edits: [] };
  }

  return {
    metaphor: 'a stone with a hollow in it',
    traits,
  };
}

const EDITOR_FALLBACK = { changes: {}, reply: 'Try the sliders for that one.' };

// ── route handlers ────────────────────────────────────────────────────────────

/**
 * POST /api/listen
 * Input:  { inputs: Input[] }
 * Output: { done, question, kind, tiles, flag }
 */
async function handleListen(req, res) {
  const { inputs = [] } = await readBody(req);

  // Build a concise user message so the prompt isn't enormous.
  const userMsg = inputs.length === 0
    ? 'This is the first question. The user has not said anything yet.'
    : `Here are all the user inputs so far (most recent last):\n${
        inputs.map((inp) => `[${inp.id}] (${inp.type}): ${inp.text}`).join('\n')
      }`;

  const data = await callWithRetry(PROMPT.listener, userMsg);

  // Validate; fall back if invalid.
  if (data && validateListenerReply(data)) {
    // Sanitise tiles to only valid ids (extra safety).
    data.tiles = data.tiles.filter((id) => VALID_TILE_IDS.has(id)).slice(0, 8);
    if (data.tiles.length < 8) data.tiles = DEFAULT_TILES;
    return json(res, 200, data);
  }

  console.warn('[felt-server] /api/listen using fallback');
  return json(res, 200, listenerFallback(inputs.length));
}

/**
 * POST /api/translate
 * Input:  { inputs: Input[] }
 * Output: shape data (without id, date, seed, inputs — client adds those)
 */
async function handleTranslate(req, res) {
  const { inputs = [] } = await readBody(req);

  const userMsg = `Here are all the user inputs:\n${
    inputs.map((inp) => {
      const tileNote = inp.tileId ? ` [tile id: ${inp.tileId}]` : '';
      return `[${inp.id}] (${inp.type}): ${inp.text}${tileNote}`;
    }).join('\n')
  }`;

  const data = await callWithRetry(PROMPT.translator, userMsg);

  if (data && validateTranslatorReply(data)) {
    // Normalise: ensure edits arrays exist and source nulls are clean.
    for (const t of TRAITS) {
      data.traits[t].edits = data.traits[t].edits || [];
      if (!data.traits[t].source) data.traits[t].source = null;
    }
    return json(res, 200, data);
  }

  console.warn('[felt-server] /api/translate using fallback');
  return json(res, 200, translatorFallback(inputs));
}

/**
 * POST /api/edit
 * Input:  { shape, text }
 * Output: { changes, reply }
 */
async function handleEdit(req, res) {
  const { shape = {}, text = '' } = await readBody(req);

  const traitsDesc = TRAITS.map((t) => {
    const entry = shape.traits?.[t];
    return `${t}: ${entry?.value ?? 0}`;
  }).join(', ');

  const userMsg = `Request: "${text}"\nCurrent traits: { ${traitsDesc} }\nMetaphor: "${shape.metaphor || ''}"`;

  const data = await callWithRetry(PROMPT.editor, userMsg);

  if (data && validateEditorReply(data)) {
    return json(res, 200, data);
  }

  console.warn('[felt-server] /api/edit using fallback');
  return json(res, 200, EDITOR_FALLBACK);
}

// ── router ────────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  try {
    if (req.method === 'POST' && req.url === '/api/listen')    return await handleListen(req, res);
    if (req.method === 'POST' && req.url === '/api/translate') return await handleTranslate(req, res);
    if (req.method === 'POST' && req.url === '/api/edit')      return await handleEdit(req, res);

    json(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('[felt-server] unhandled error:', err);
    json(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`[felt-server] listening on http://localhost:${PORT}`);
  console.log(`[felt-server] LLM provider: ${process.env.LLM_PROVIDER || 'watsonx'}`);
});
