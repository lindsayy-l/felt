/**
 * server/index.js
 * Node server for Felt. Three routes:
 *   POST /api/listen    – Listener (returns next question + tile ids)
 *   POST /api/translate – Translator (returns shape traits + metaphor)
 *   POST /api/edit      – Editor (returns trait changes)
 *
 * During development each route returns fixture data so Part B can
 * work immediately without a live LLM key.
 */

import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;

// ── fixture shapes (returned by /api/translate) ─────────────────────────────
const fixtureShapes = [
  JSON.parse(readFileSync(path.join(__dirname, '../src/shared/fixtures/shape-01.json'), 'utf8')),
  JSON.parse(readFileSync(path.join(__dirname, '../src/shared/fixtures/shape-02.json'), 'utf8')),
  JSON.parse(readFileSync(path.join(__dirname, '../src/shared/fixtures/shape-03.json'), 'utf8')),
];
let fixtureIndex = 0;

// ── helpers ──────────────────────────────────────────────────────────────────
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

// ── route handlers ────────────────────────────────────────────────────────────

/**
 * POST /api/listen
 * Input:  { inputs: Input[] }
 * Output: { done, question, kind, tiles, flag }
 */
async function handleListen(req, res) {
  const { inputs = [] } = await readBody(req);
  const count = inputs.length;

  // Stub: cycle through a fixed question sequence.
  const questions = [
    { question: "Where do you feel it in your body?",          kind: "body" },
    { question: "If it were an object, what would it be?",     kind: "metaphor" },
    { question: "Heavy or sharp?",                             kind: "either_or" },
    { question: "Is there a moment you keep coming back to?",  kind: "open" },
    { question: "If it had a sound, what would it be?",        kind: "metaphor" },
  ];

  const done = count >= 5;
  const q = done ? questions[4] : questions[Math.min(count, questions.length - 1)];

  json(res, 200, {
    done,
    question: q.question,
    kind:     q.kind,
    tiles:    ['wet-stone', 'frayed-rope', 'shell-with-something-inside',
               'thorn', 'leaning-fence', 'rough-patch', 'closed-fist', 'cracked-bowl'],
    flag:     false,
  });
}

/**
 * POST /api/translate
 * Input:  { inputs: Input[] }
 * Output: shape data (without id, date, seed, inputs — client adds those)
 */
async function handleTranslate(req, res) {
  // Return fixture shapes in rotation so both parts can be developed offline.
  const shape = fixtureShapes[fixtureIndex % fixtureShapes.length];
  fixtureIndex++;

  // Strip fields the client adds.
  const { id: _id, date: _date, seed: _seed, inputs: _inputs, ...shapeData } = shape;
  json(res, 200, shapeData);
}

/**
 * POST /api/edit
 * Input:  { shape, text }
 * Output: { changes, reply }
 */
async function handleEdit(req, res) {
  // Stub: acknowledge but change nothing.
  json(res, 200, {
    changes: {},
    reply: "Try the sliders for that one.",
  });
}

// ── router ────────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  try {
    if (req.method === 'POST' && req.url === '/api/listen')    return await handleListen(req, res);
    if (req.method === 'POST' && req.url === '/api/translate') return await handleTranslate(req, res);
    if (req.method === 'POST' && req.url === '/api/edit')      return await handleEdit(req, res);

    json(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error(err);
    json(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`[felt-server] listening on http://localhost:${PORT}`);
});
