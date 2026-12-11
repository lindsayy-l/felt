/**
 * server/llm.js
 * Exposes one function: complete(system, user) → string
 *
 * LLM_PROVIDER selects the backend:
 *   "watsonx"  – IBM watsonx Granite (default)
 *   "openai"   – OpenAI-compatible backup
 *
 * Required env vars:
 *   LLM_API_KEY      – watsonx IAM key, or OpenAI API key
 *   LLM_PROJECT_ID   – watsonx project id (watsonx only)
 *   LLM_PROVIDER     – "watsonx" | "openai"  (default: "watsonx")
 */

const provider   = process.env.LLM_PROVIDER   || 'watsonx';
const apiKey     = process.env.LLM_API_KEY     || '';
const projectId  = process.env.LLM_PROJECT_ID  || '';

// ── watsonx constants ────────────────────────────────────────────────────────
const WATSONX_BASE    = process.env.WATSONX_URL   || 'https://us-south.ml.cloud.ibm.com';
const WATSONX_VERSION = '2023-05-29';
// granite-13b-instruct-v2 was withdrawn in Oct 2025; Granite 3.3 is current.
const WATSONX_MODEL   = process.env.WATSONX_MODEL || 'ibm/granite-3-3-8b-instruct';
const IAM_TOKEN_URL   = 'https://iam.cloud.ibm.com/identity/token';

// ── IAM token cache ──────────────────────────────────────────────────────────
let _iamToken    = '';
let _iamExpiry   = 0;

async function getIamToken() {
  if (_iamToken && Date.now() < _iamExpiry - 60_000) return _iamToken;

  const body = new URLSearchParams({
    grant_type: 'urn:ibm:params:oauth:grant-type:apikey',
    apikey: apiKey,
  });

  const res = await fetch(IAM_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`IAM token error ${res.status}: ${text}`);
  }

  const data = await res.json();
  _iamToken  = data.access_token;
  _iamExpiry = Date.now() + data.expires_in * 1000;
  return _iamToken;
}

// ── watsonx provider ─────────────────────────────────────────────────────────
async function completeWatsonx(system, user) {
  if (!apiKey)    throw new Error('LLM_API_KEY is not set');
  if (!projectId) throw new Error('LLM_PROJECT_ID is not set');

  const token = await getIamToken();

  // Granite uses a prompt string rather than a messages array.
  const prompt = `System: ${system}\n\nUser: ${user}\n\nAssistant:`;

  const url = `${WATSONX_BASE}/ml/v1/text/generation?version=${WATSONX_VERSION}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      model_id:   WATSONX_MODEL,
      project_id: projectId,
      input:      prompt,
      parameters: {
        decoding_method: 'greedy',
        max_new_tokens:  512,
        stop_sequences:  ['\n\nUser:', '\n\nSystem:'],
        repetition_penalty: 1.05,
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`watsonx ${res.status}: ${text}`);
  }

  const data = await res.json();
  return data.results[0].generated_text.trim();
}

// ── OpenAI-compatible backup ─────────────────────────────────────────────────
const OPENAI_BASE  = process.env.OPENAI_BASE_URL || 'https://api.openai.com';
const OPENAI_MODEL = process.env.OPENAI_MODEL    || 'gpt-4o-mini';

async function completeOpenAI(system, user) {
  if (!apiKey) throw new Error('LLM_API_KEY is not set');

  const res = await fetch(`${OPENAI_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: 'system',  content: system },
        { role: 'user',    content: user   },
      ],
      temperature:       0.4,
      max_completion_tokens: 4096,
      reasoning_effort:  'low',
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI ${res.status}: ${text}`);
  }

  const data = await res.json();
  return data.choices[0].message.content.trim();
}

// ── public API ───────────────────────────────────────────────────────────────
/**
 * @param {string} system  – system prompt
 * @param {string} user    – user message
 * @returns {Promise<string>} raw LLM text
 */
export async function complete(system, user) {
  if (provider === 'openai') return completeOpenAI(system, user);
  return completeWatsonx(system, user);
}
