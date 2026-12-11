/**
 * src/studio/radar.js
 * SVG hexagon radar chart — one axis per trait.
 * Updates live as trait values change.
 * Part B — Studio screen.
 */

import { TRAITS } from '../shared/schema.js';

const NS = 'http://www.w3.org/2000/svg';
const N = TRAITS.length; // 6

/**
 * Create a radar chart SVG inside `container`.
 *
 * @param {HTMLElement} container
 * @param {Record<string, number>} traits  initial trait values (plain numbers)
 * @returns {{ update(traits: Record<string, number>): void, element: SVGElement }}
 */
export function createRadar(container, traits) {
  const SIZE = 200;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R = 80; // max radius
  const LABEL_R = R + 18;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  svg.style.display = 'block';

  // Background rings
  for (let i = 1; i <= 4; i++) {
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', hexPoints(CX, CY, R * i / 4));
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', 'rgba(255,255,255,0.08)');
    poly.setAttribute('stroke-width', '1');
    svg.appendChild(poly);
  }

  // Axis lines
  for (let i = 0; i < N; i++) {
    const angle = (Math.PI * 2 * i / N) - Math.PI / 2;
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', CX);
    line.setAttribute('y1', CY);
    line.setAttribute('x2', CX + R * Math.cos(angle));
    line.setAttribute('y2', CY + R * Math.sin(angle));
    line.setAttribute('stroke', 'rgba(255,255,255,0.12)');
    line.setAttribute('stroke-width', '1');
    svg.appendChild(line);
  }

  // Data polygon
  const dataPath = document.createElementNS(NS, 'polygon');
  dataPath.setAttribute('fill', 'rgba(200,180,160,0.25)');
  dataPath.setAttribute('stroke', '#c8b4a0');
  dataPath.setAttribute('stroke-width', '1.5');
  svg.appendChild(dataPath);

  // Data dots
  const dots = [];
  for (let i = 0; i < N; i++) {
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '3');
    dot.setAttribute('fill', '#c8b4a0');
    svg.appendChild(dot);
    dots.push(dot);
  }

  // Labels
  for (let i = 0; i < N; i++) {
    const angle = (Math.PI * 2 * i / N) - Math.PI / 2;
    const label = document.createElementNS(NS, 'text');
    const lx = CX + LABEL_R * Math.cos(angle);
    const ly = CY + LABEL_R * Math.sin(angle);
    label.setAttribute('x', lx);
    label.setAttribute('y', ly);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'middle');
    label.setAttribute('fill', 'rgba(255,255,255,0.5)');
    label.setAttribute('font-size', '9');
    label.setAttribute('font-family', 'sans-serif');
    label.textContent = TRAITS[i];
    svg.appendChild(label);
  }

  container.appendChild(svg);

  function update(values) {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const v = extractValue(values[TRAITS[i]]);
      const angle = (Math.PI * 2 * i / N) - Math.PI / 2;
      const r = R * Math.max(0, Math.min(1, v));
      const x = CX + r * Math.cos(angle);
      const y = CY + r * Math.sin(angle);
      pts.push(`${x},${y}`);
      dots[i].setAttribute('cx', x);
      dots[i].setAttribute('cy', y);
    }
    dataPath.setAttribute('points', pts.join(' '));
  }

  update(traits);

  return { update, element: svg };
}

function hexPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const angle = (Math.PI * 2 * i / N) - Math.PI / 2;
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
