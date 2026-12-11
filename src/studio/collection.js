/**
 * src/studio/collection.js
 * Saves, lists, and removes shapes in localStorage under key "felt.collection".
 * Also exports openCollection(opts) → HTMLElement (the branded screen).
 * Section 9 of SPEC.md — Part B.
 */

const KEY = 'felt.collection';

/** @param {object} shape */
export function save(shape) {
  const all = list();
  const idx = all.findIndex((s) => s.id === shape.id);
  if (idx >= 0) all[idx] = shape; else all.push(shape);
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** @returns {object[]} sorted newest first by date */
export function list() {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) || '[]');
    return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch {
    return [];
  }
}

/**
 * Remove a shape from the collection by id.
 * @param {string} id
 */
export function remove(id) {
  const all = list();
  const filtered = all.filter((s) => s.id !== id);
  localStorage.setItem(KEY, JSON.stringify(filtered));
}

// ── Collection screen renderer ────────────────────────────────────────────────

/** Shared offscreen renderer for thumbnails. */
let _thumbRenderer = null;
let _thumbScene    = null;
let _thumbCamera   = null;

function renderThumbnail(shape) {
  const img = document.createElement('img');
  img.width  = 56;
  img.height = 56;
  img.style.cssText = `
    width: 56px; height: 56px; border-radius: var(--felt-radius-card);
    background: var(--felt-slate); flex-shrink: 0; display: block;
    object-fit: cover;
  `;
  img.alt = shape.metaphor || '';

  import('three').then(({ WebGLRenderer, PerspectiveCamera, Scene, Mesh,
    MeshStandardMaterial, AmbientLight, DirectionalLight }) => {
    import('./geometry.js').then(({ buildGeometry }) => {
      if (!_thumbRenderer) {
        _thumbRenderer = new WebGLRenderer({ antialias: false, alpha: false });
        _thumbRenderer.setPixelRatio(1);
        _thumbRenderer.setClearColor(0x1C2528);
        _thumbRenderer.setSize(56, 56, false);

        _thumbScene = new Scene();
        _thumbScene.add(new AmbientLight(0xfff4e0, 0.6));
        // Warm key light from upper left (brand-kit spec)
        const key = new DirectionalLight(0xF6DCC8, 1.4);
        key.position.set(-2, 3, 2);
        _thumbScene.add(key);
        // Sage fill from right
        const fill = new DirectionalLight(0x7E9483, 0.5);
        fill.position.set(3, 0, -1);
        _thumbScene.add(fill);

        _thumbCamera = new PerspectiveCamera(45, 1, 0.1, 50);
        _thumbCamera.position.set(0, 1.2, 3.5);
        _thumbCamera.lookAt(0, 0, 0);
      }

      const geo = buildGeometry(shape.traits, shape.seed);
      const mat = new MeshStandardMaterial({ color: 0xAEB8B2, roughness: 0.85, metalness: 0 });
      const mesh = new Mesh(geo, mat);

      _thumbScene.add(mesh);
      _thumbRenderer.render(_thumbScene, _thumbCamera);
      img.src = _thumbRenderer.domElement.toDataURL();
      _thumbScene.remove(mesh);

      geo.dispose();
      mat.dispose();
    });
  }).catch(() => {});

  return img;
}

/**
 * Build the collection screen as an HTMLElement.
 * @param {object} opts
 * @param {function(): void} [opts.onBack]
 * @param {function(object): void} [opts.onOpenShape]  called when a shape is tapped
 * @returns {HTMLElement}
 */
export function openCollection({ onBack, onOpenShape } = {}) {
  const screen = document.createElement('div');
  screen.className = 'felt-screen';
  screen.style.cssText = `
    min-height: 100dvh;
    padding: 0;
  `;

  // Header
  const header = document.createElement('div');
  header.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--felt-space-5) var(--felt-space-5) var(--felt-space-4);
    border-bottom: 1px solid var(--felt-line);
    flex-shrink: 0;
  `;

  const title = document.createElement('h2');
  title.style.cssText = `
    font-family: var(--felt-font-display);
    font-weight: 500;
    font-size: 28px;
    color: var(--felt-fog);
  `;
  title.textContent = 'My shapes';

  const headerRight = document.createElement('div');
  headerRight.style.cssText = 'display: flex; gap: 10px;';

  if (onBack) {
    const backBtn = document.createElement('button');
    backBtn.className = 'felt-btn ghost';
    backBtn.type = 'button';
    backBtn.textContent = '\u2190 Back';
    backBtn.style.paddingLeft = '0';
    backBtn.addEventListener('click', onBack);
    headerRight.appendChild(backBtn);
  }

  header.append(title, headerRight);

  // List
  const listEl = document.createElement('div');
  listEl.style.cssText = `
    flex: 1;
    overflow-y: auto;
    padding: var(--felt-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--felt-space-3);
    max-width: 640px;
    width: 100%;
    margin: 0 auto;
  `;

  const shapes = list();

  if (!shapes.length) {
    const empty = document.createElement('div');
    empty.style.cssText = `
      color: var(--felt-fog-faint);
      font-size: var(--felt-text-body);
      text-align: center;
      padding: 60px 20px;
      font-family: var(--felt-font-display);
      font-style: italic;
    `;
    empty.textContent = 'No saved shapes yet.';
    listEl.appendChild(empty);
  } else {
    for (const savedShape of shapes) {
      const card = document.createElement('div');
      card.style.cssText = `
        display: flex;
        gap: var(--felt-space-4);
        align-items: center;
        padding: 14px 16px;
        border-radius: var(--felt-radius-card);
        background: var(--felt-slate-2);
        border: 1px solid var(--felt-line);
        cursor: pointer;
        transition: background var(--felt-dur-fast) var(--felt-ease),
                    border-color var(--felt-dur-fast) var(--felt-ease);
      `;
      card.addEventListener('mouseenter', () => {
        card.style.background = 'var(--felt-slate)';
        card.style.borderColor = 'var(--felt-fog-faint)';
      });
      card.addEventListener('mouseleave', () => {
        card.style.background = 'var(--felt-slate-2)';
        card.style.borderColor = 'var(--felt-line)';
      });

      // Thumbnail
      const thumb = renderThumbnail(savedShape);
      card.appendChild(thumb);

      // Info
      const info = document.createElement('div');
      info.style.flex = '1';

      const dateEl = document.createElement('div');
      dateEl.style.cssText = `
        font-size: var(--felt-text-small);
        color: var(--felt-fog-faint);
        margin-bottom: 2px;
      `;
      // Format date nicely
      dateEl.textContent = savedShape.date
        ? formatDate(savedShape.date)
        : '';

      const metaEl = document.createElement('div');
      metaEl.style.cssText = `
        font-family: var(--felt-font-display);
        font-style: italic;
        font-size: 20px;
        color: var(--felt-fog);
        line-height: 1.2;
      `;
      const meta = savedShape.metaphor || '';
      metaEl.textContent = meta.charAt(0).toUpperCase() + meta.slice(1);

      info.append(dateEl, metaEl);
      card.appendChild(info);

      // Remove button
      const removeBtn = document.createElement('button');
      removeBtn.className = 'felt-btn ghost';
      removeBtn.type = 'button';
      removeBtn.style.cssText = `
        font-size: var(--felt-text-small);
        color: var(--felt-fog-faint);
        padding: 4px 10px;
        flex-shrink: 0;
      `;
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        remove(savedShape.id);
        card.remove();
      });
      card.appendChild(removeBtn);

      card.addEventListener('click', () => {
        if (onOpenShape) onOpenShape(savedShape);
      });

      listEl.appendChild(card);
    }
  }

  screen.append(header, listEl);
  return screen;
}

/** Format "2026-12-10" → "December 10, 2026" */
function formatDate(str) {
  try {
    return new Date(str + 'T12:00:00').toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });
  } catch {
    return str;
  }
}
