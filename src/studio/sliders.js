/**
 * src/studio/sliders.js
 * Six range sliders, one per trait. Updates shape + radar live with rAF throttle.
 * Part B — Studio screen.
 */

import { TRAITS } from '../shared/schema.js';

/**
 * Create the trait sliders panel.
 *
 * @param {HTMLElement} container
 * @param {Record<string, number>} initialValues  plain number 0–1 per trait
 * @param {(values: Record<string, number>) => void} onChange  called on each change
 * @param {boolean} [disabled]
 * @returns {{
 *   getValues(): Record<string, number>,
 *   setValues(values: Record<string, number>, animate?: boolean): void,
 *   setDisabled(disabled: boolean): void,
 *   element: HTMLElement
 * }}
 */
export function createSliders(container, initialValues, onChange, disabled = false) {
  const values = {};
  const inputs = {};

  for (const name of TRAITS) {
    values[name] = extractValue(initialValues[name]);
  }

  const panel = document.createElement('div');
  panel.className = 'sliders-panel';
  panel.style.cssText = `
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 16px;
  `;

  let pendingRaf = null;

  for (const name of TRAITS) {
    const row = document.createElement('div');
    row.style.cssText = 'display: flex; align-items: center; gap: 10px;';

    const label = document.createElement('label');
    label.textContent = name;
    label.style.cssText = `
      width: 70px;
      font-size: 12px;
      color: rgba(255,255,255,0.6);
      text-align: right;
      flex-shrink: 0;
    `;

    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '1';
    input.step = '0.01';
    input.value = String(values[name]);
    input.disabled = disabled;
    input.style.cssText = `
      flex: 1;
      cursor: pointer;
      accent-color: #c8b4a0;
    `;

    const valueLabel = document.createElement('span');
    valueLabel.textContent = values[name].toFixed(2);
    valueLabel.style.cssText = `
      width: 32px;
      font-size: 11px;
      color: rgba(255,255,255,0.4);
      text-align: right;
      flex-shrink: 0;
    `;

    input.addEventListener('input', () => {
      values[name] = parseFloat(input.value);
      valueLabel.textContent = values[name].toFixed(2);
      // Throttle rebuilds with rAF
      if (pendingRaf !== null) cancelAnimationFrame(pendingRaf);
      pendingRaf = requestAnimationFrame(() => {
        pendingRaf = null;
        onChange({ ...values });
      });
    });

    inputs[name] = { input, valueLabel };
    row.appendChild(label);
    row.appendChild(input);
    row.appendChild(valueLabel);
    panel.appendChild(row);
  }

  container.appendChild(panel);

  /**
   * Set slider values, optionally animating them.
   * @param {Record<string, number>} newValues
   * @param {boolean} [animate]
   * @param {(values: Record<string, number>) => void} [onAnimate]
   *   Called on every animation frame with the current intermediate values.
   *   If provided, the onChange callback is NOT called during animation (caller handles it).
   */
  function setValues(newValues, animate = false, onAnimate = null) {
    // Collect which sliders need animating
    const toAnimate = [];
    for (const name of TRAITS) {
      if (newValues[name] !== undefined) {
        const v = extractValue(newValues[name]);
        if (animate) {
          toAnimate.push({ name, from: values[name], to: v });
        } else {
          values[name] = v;
          inputs[name].input.value = String(v);
          inputs[name].valueLabel.textContent = v.toFixed(2);
        }
      }
    }
    if (!animate) {
      onChange({ ...values });
      return;
    }

    // Animate all changed sliders together, one rAF loop
    const start = performance.now();
    const duration = 600;

    function step(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      for (const { name, from, to } of toAnimate) {
        const current = from + (to - from) * eased;
        values[name] = current;
        inputs[name].input.value = String(current);
        inputs[name].valueLabel.textContent = current.toFixed(2);
      }
      if (onAnimate) {
        onAnimate({ ...values });
      }
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        // Final: call onChange once at the end
        onChange({ ...values });
      }
    }
    requestAnimationFrame(step);
  }

  function getValues() {
    return { ...values };
  }

  function setDisabled(isDisabled) {
    for (const name of TRAITS) {
      inputs[name].input.disabled = isDisabled;
    }
  }

  return { getValues, setValues, setDisabled, element: panel };
}

function extractValue(v) {
  if (!v && v !== 0) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'value' in v) return v.value;
  return 0;
}
