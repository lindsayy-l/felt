/**
 * src/screens/choose.js
 * Screen 2 — Choose.
 * "How would you like to start?" with 4 method cards.
 * Methods: questions, write, voice, pick.
 */

const METHODS = [
  {
    id: 'questions',
    label: 'Answer questions',
    desc: 'A few gentle ones, one at a time.',
  },
  {
    id: 'write',
    label: 'Write it out',
    desc: 'Freely, or as an unsent message.',
  },
  {
    id: 'voice',
    label: 'Say it out loud',
    desc: 'Just talk. The words go into the shape.',
  },
  {
    id: 'pick',
    label: 'Pick what feels like it',
    desc: 'Objects and textures.',
  },
];

export function buildChooseScreen({ onMethod, onBack }) {
  const screen = document.createElement('div');
  screen.className = 'felt-screen';
  screen.style.cssText = `
    align-items: center;
    justify-content: center;
    padding: var(--felt-space-7) var(--felt-space-5);
  `;

  const inner = document.createElement('div');
  inner.style.cssText = `
    width: 100%;
    max-width: 540px;
    display: flex;
    flex-direction: column;
    gap: var(--felt-space-5);
  `;

  // Title
  const title = document.createElement('h2');
  title.style.cssText = `
    font-family: var(--felt-font-display);
    font-weight: 500;
    font-size: var(--felt-text-title);
    line-height: 1.1;
    color: var(--felt-fog);
  `;
  title.textContent = 'How would you like to start?';

  const sub = document.createElement('p');
  sub.style.cssText = `
    font-size: var(--felt-text-body);
    color: var(--felt-fog-muted);
    margin-top: calc(-1 * var(--felt-space-3));
  `;
  sub.textContent = 'You can mix these. There\u2019s no wrong way.';

  // Method grid
  const grid = document.createElement('div');
  grid.style.cssText = `
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--felt-space-3);
  `;

  for (const method of METHODS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.style.cssText = `
      border: 1px solid var(--felt-line);
      border-radius: var(--felt-radius-card);
      padding: var(--felt-space-4);
      background: var(--felt-slate-2);
      color: var(--felt-fog);
      font-family: var(--felt-font-ui);
      font-size: var(--felt-text-ui);
      font-weight: 500;
      text-align: left;
      cursor: pointer;
      transition: border-color var(--felt-dur-fast) var(--felt-ease),
                  background var(--felt-dur-fast) var(--felt-ease);
      line-height: 1.3;
    `;

    const label = document.createElement('div');
    label.textContent = method.label;

    const desc = document.createElement('div');
    desc.style.cssText = `
      display: block;
      font-size: var(--felt-text-small);
      color: var(--felt-fog-muted);
      font-weight: 400;
      margin-top: 4px;
    `;
    desc.textContent = method.desc;

    card.append(label, desc);

    card.addEventListener('mouseenter', () => {
      card.style.borderColor = 'var(--felt-fog-faint)';
      card.style.background = 'var(--felt-slate)';
    });
    card.addEventListener('mouseleave', () => {
      card.style.borderColor = 'var(--felt-line)';
      card.style.background = 'var(--felt-slate-2)';
    });
    card.addEventListener('click', () => onMethod(method.id));

    grid.appendChild(card);
  }

  // Back
  const backBtn = document.createElement('button');
  backBtn.className = 'felt-btn ghost';
  backBtn.style.alignSelf = 'flex-start';
  backBtn.style.paddingLeft = '0';
  backBtn.textContent = '\u2190 Back';
  backBtn.type = 'button';
  backBtn.addEventListener('click', onBack);

  inner.append(title, sub, grid, backBtn);
  screen.appendChild(inner);
  return screen;
}
