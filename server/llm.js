/**
 * server/llm.js
 * Exposes one function: complete(system, user) → string
 *
 * The environment variable LLM_PROVIDER selects the backend:
 *   "watsonx"  – IBM watsonx Granite (default)
 *   "openai"   – OpenAI-compatible backup
 *
 * Both branches are stubs until a real key is added to .env.
 */

const provider = process.env.LLM_PROVIDER || 'watsonx';

/**
 * @param {string} system  – system prompt text
 * @param {string} user    – user message text
 * @returns {Promise<string>} – raw LLM text response
 */
export async function complete(system, user) {
  if (provider === 'watsonx') {
    return completeWatsonx(system, user);
  }
  return completeOpenAI(system, user);
}

async function completeWatsonx(system, user) {
  // TODO: implement when LLM_API_KEY and LLM_PROJECT_ID are set.
  // POST https://us-south.ml.cloud.ibm.com/ml/v1/text/generation?version=2023-05-29
  throw new Error('watsonx not yet implemented — set LLM_PROVIDER=openai or add watsonx credentials');
}

async function completeOpenAI(system, user) {
  // TODO: implement when LLM_API_KEY is set.
  // POST https://api.openai.com/v1/chat/completions
  throw new Error('OpenAI not yet implemented — add LLM_API_KEY to .env');
}
