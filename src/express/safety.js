/**
 * src/express/safety.js
 * Pre-flight crisis check. Runs before every API call.
 * Section 10 of SPEC.md.
 *
 * Either a keyword match in the user's text, or flag: true from the Listener,
 * pauses the flow and shows the crisis card.
 */

/**
 * Short keyword list covering direct self-harm and crisis language.
 * Kept deliberately narrow — this is a reflection tool, not a clinical screener.
 * Words that commonly appear in ordinary grief expressions (die, hurt, etc.)
 * are intentionally excluded to avoid false positives for the target user.
 */
const CRISIS_KEYWORDS = [
  'kill myself',
  'killing myself',
  'end my life',
  'ending my life',
  'want to die',
  'want to be dead',
  'suicide',
  'suicidal',
  'self-harm',
  'self harm',
  'cutting myself',
  'hurt myself',
  'hurting myself',
  'not want to be here',
  'don\'t want to be here',
  'dont want to be here',
  'no reason to live',
];

/**
 * Returns true if the text contains a crisis signal.
 * @param {string} text
 * @returns {boolean}
 */
export function isCrisis(text) {
  if (typeof text !== 'string') return false;
  const lower = text.toLowerCase();
  return CRISIS_KEYWORDS.some((kw) => lower.includes(kw));
}

/**
 * Show the crisis card and pause the flow.
 * Returns a Promise that resolves when the user clicks "Keep going."
 *
 * @param {HTMLElement} container – element to render the card into
 * @returns {Promise<void>}
 */
export function showCrisisCard(container) {
  return new Promise((resolve) => {
    const card = document.createElement('div');
    card.className = 'safety-card';
    card.innerHTML = `
      <p class="safety-card__message">
        It sounds like a lot right now.<br>
        You can call or text <strong>988</strong> (Canada and US) any time.
      </p>
      <button class="safety-card__continue" type="button">Keep going</button>
    `;

    // Prepend so it's always visible at the top.
    container.prepend(card);

    card.querySelector('.safety-card__continue').addEventListener('click', () => {
      card.remove();
      resolve();
    }, { once: true });
  });
}
