/**
 * src/express/safety.js
 * Pre-flight crisis check. Runs before every API call.
 * Section 10 of SPEC.md — Part A builds this out.
 */

// TODO (Part A): expand keyword list per SPEC section 10.
const CRISIS_KEYWORDS = [];

/**
 * Returns true if the text contains a crisis signal.
 * @param {string} text
 */
export function isCrisis(text) {
  const lower = text.toLowerCase();
  return CRISIS_KEYWORDS.some((kw) => lower.includes(kw));
}
