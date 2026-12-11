/**
 * src/studio/radar.js
 * SVG hexagon trait map — one axis per trait.
 * Uses brand-kit colours: sage fill/stroke, peach dots for the highest axis.
 */

import { TRAITS } from '../shared/schema.js';

const NS = 'http://www.w3.org/2000/svg';
const N  = TRAITS.length; // 6

const TRAIT_LABELS = {
  spikes:    'Spikes',
  weight:    'Weight',
  hollow:    'Hollow',
  crack:     'Crack',
  lean:      'Lean',
  roughness: 'Roughness',
};

/**
 * Create a radar chart SVG inside `container`.
 *
 * @param {HTMLElement} container
 * @param {Record<string, number>} traits  initial trait values (plain numbers)
 * @returns {{ update(traits: Record<string, number>): void, element: SVGElement }}
 */
export function createRadar(container, traits) {
  const SIZE    = 200;
  const CX      = SIZE / 2;
  const CY      = SIZE / 2;
  const R       = 72;
  const LABEL_R = R + 20;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
  svg.setAttribute('width',  '100%');
  svg.setAttribute('height', '100%');
  svg.style.display = 'block';
  svg.setAttribute('overflow', 'visible');

  // Grid rings (3)
  for (let i = 1; i <= 3; i++) {
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', hexPoints(CX, CY, R * i / 3));
    poly.setAttribute('fill',         'none');
    poly.setAttribute('stroke',       '#ECEFEA');
    poly.setAttribute('stroke-opacity', '0.1');
    poly.setAttribute('stroke-width', '1');
    svg.appendChild(poly);
  }

  // Axis lines
  for (let i = 0; i < N; i++) {
    const angle = axisAngle(i);
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', CX);
    line.setAttribute('y1', CY);
    line.setAttribute('x2', CX + R * Math.cos(angle));
    line.setAttribute('y2', CY + R * Math.sin(angle));
    line.setAttribute('stroke', '#ECEFEA');
    line.setAttribute('stroke-opacity', '0.12');
    line.setAttribute('stroke-width', '1');
    svg.appendChild(line);
  }

  // Data polygon (sage)
  const dataPath = document.createElementNS(NS, 'polygon');
  dataPath.setAttribute('fill',         '#7E9483');
  dataPath.setAttribute('fill-opacity', '0.32');
  dataPath.setAttribute('stroke',       '#7E9483');
  dataPath.setAttribute('stroke-width', '1.5');
  svg.appendChild(dataPath);

  // Data dots
  const dots = [];
  for (let i = 0; i < N; i++) {
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r',    '3');
    dot.setAttribute('fill', '#7E9483');
    svg.appendChild(dot);
    dots.push(dot);
  }

  // Labels
  for (let i = 0; i < N; i++) {
    const angle = axisAngle(i);
    const lx = CX + LABEL_R * Math.cos(angle);
    const ly = CY + LABEL_R * Math.sin(angle);
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('x',                lx);
    label.setAttribute('y',                ly);
    label.setAttribute('text-anchor',      'middle');
    label.setAttribute('dominant-baseline','middle');
    label.setAttribute('fill',             '#ECEFEA');
    label.setAttribute('fill-opacity',     '0.7');
    label.setAttribute('font-size',        '10');
    label.setAttribute('font-family',      'Alegreya Sans, sans-serif');
    label.setAttribute('font-weight',      '500');
    label.textContent = TRAIT_LABELS[TRAITS[i]] || TRAITS[i];
    svg.appendChild(label);
  }

  container.appendChild(svg);

  function update(values) {
    const pts  = [];
    // Find max value to colour that dot peach
    let maxVal = 0;
    let maxIdx = 0;
    for (let i = 0; i < N; i++) {
      const v = extractValue(values[TRAITS[i]]);
      if (v > maxVal) { maxVal = v; maxIdx = i; }
    }

    for (let i = 0; i < N; i++) {
      const v     = extractValue(values[TRAITS[i]]);
      const angle = axisAngle(i);
      const r     = R * Math.max(0, Math.min(1, v));
      const x     = CX + r * Math.cos(angle);
      const y     = CY + r * Math.sin(angle);
      pts.push(`${x},${y}`);
      dots[i].setAttribute('cx', x);
      dots[i].setAttribute('cy', y);
      // Peach dot for the highest axis (from your words)
      dots[i].setAttribute('fill', i === maxIdx && maxVal > 0.1 ? '#F2B48C' : '#7E9483');
      dots[i].setAttribute('r',    i === maxIdx && maxVal > 0.1 ? '4.5' : '3');
    }
    dataPath.setAttribute('points', pts.join(' '));
  }

  update(traits);
  return { update, element: svg };
}

function axisAngle(i) {
  return (Math.PI * 2 * i / N) - Math.PI / 2;
}

function hexPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const angle = axisAngle(i);
    pts.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
  }
  return pts.join(' ');
}

function extractValue(v) {
  if (!v && v !== 0) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'value' in v) return v.value;
  return 0;
}
