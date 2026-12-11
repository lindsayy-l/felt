/**
 * src/studio/viewer.js
 * Three.js renderer with OrbitControls.
 *
 * Material spec (brand kit §05):
 *   - Matte river stone: base #AEB8B2, roughness 0.85, metalness 0
 *   - Warm key light #F6DCC8 from the upper LEFT
 *   - Low sage fill #7E9483 from the RIGHT
 *   - Soft peach-glow ground shadow, darker with Weight
 *   - Tapped region tinted peach #F2B48C (handled in why.js)
 * Background: dark radial gradient (set by parent container or the screen).
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildGeometry, weightShadow } from './geometry.js';
import { TRAITS } from '../shared/schema.js';

/**
 * Create the 3D viewer inside `container`.
 *
 * @param {HTMLElement} container
 * @param {object} shape  initial shape data
 * @returns {{ update(traits: object): void, dispose(): void, mesh, scene, camera, renderer }}
 */
export function createViewer(container, shape) {
  // --- Renderer ---
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0); // transparent — background comes from CSS
  container.appendChild(renderer.domElement);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  // --- Scene ---
  const scene = new THREE.Scene();

  // --- Camera ---
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 1.5, 4);

  // --- Controls ---
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.5;
  controls.maxDistance = 10;
  controls.target.set(0, 0, 0);
  controls.update();

  // --- Lighting — brand-kit §05 ---
  // Warm ambient
  const ambientLight = new THREE.AmbientLight(0xECEFEA, 0.3);
  scene.add(ambientLight);

  // Key light: warm peach-ish (#F6DCC8), from the UPPER LEFT
  const keyLight = new THREE.DirectionalLight(0xF6DCC8, 1.5);
  keyLight.position.set(-3, 5, 2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width  = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near   = 0.1;
  keyLight.shadow.camera.far    = 20;
  keyLight.shadow.camera.left   = -4;
  keyLight.shadow.camera.right  = 4;
  keyLight.shadow.camera.top    = 4;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.001;
  scene.add(keyLight);

  // Fill light: low sage (#7E9483), from the RIGHT
  const fillLight = new THREE.DirectionalLight(0x7E9483, 0.6);
  fillLight.position.set(3, 0, -1);
  scene.add(fillLight);

  // Subtle rim
  const rimLight = new THREE.DirectionalLight(0xAEB8B2, 0.2);
  rimLight.position.set(0, -2, 3);
  scene.add(rimLight);

  // --- Material: matte river stone ---
  const material = new THREE.MeshStandardMaterial({
    color: 0xAEB8B2,  // --felt-stone
    roughness: 0.85,
    metalness: 0.0,
    flatShading: false,
  });

  // --- Mesh ---
  let currentGeo = buildGeometry(shape.traits, shape.seed);
  const mesh = new THREE.Mesh(currentGeo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  scene.add(mesh);

  // --- Ground shadow (peach glow, darkens with Weight) ---
  const weightVal = extractValue(shape.traits.weight);
  const shadow = weightShadow(weightVal);
  const groundGeo = new THREE.CircleGeometry(3, 32);
  // Use a custom shader-based glow: MeshBasicMaterial with peach colour + opacity
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0xF2B48C,  // --felt-peach
    transparent: true,
    opacity: shadow.opacity * 0.5,
    depthWrite: false,
  });
  const ground = new THREE.Mesh(groundGeo, shadowMat);
  ground.rotation.x = -Math.PI / 2;
  ground.scale.setScalar(shadow.scale);
  scene.add(ground);

  function updateGroundY() {
    const box = new THREE.Box3().setFromObject(mesh);
    ground.position.y = box.min.y - 0.02;
  }
  updateGroundY();

  // --- Size to container ---
  function resize() {
    const w = container.clientWidth  || 400;
    const h = container.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  // --- Animation loop ---
  let rafId = null;
  function animate() {
    rafId = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  // --- Public API ---
  function update(traits, seed) {
    const useSeed = seed !== undefined ? seed : shape.seed;

    // Clear vertex-color highlight before swapping geometry
    if (mesh.material.vertexColors) {
      mesh.geometry.deleteAttribute('color');
      mesh.material.vertexColors = false;
      mesh.material.needsUpdate = true;
    }

    const newGeo = buildGeometry(traits, useSeed);
    mesh.geometry.dispose();
    mesh.geometry = newGeo;
    currentGeo = newGeo;

    // Update shadow
    const wv = extractValue(traits.weight);
    const s = weightShadow(wv);
    shadowMat.opacity = s.opacity * 0.5;
    ground.scale.setScalar(s.scale);
    updateGroundY();
  }

  function dispose() {
    cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    controls.dispose();
    currentGeo.dispose();
    material.dispose();
    shadowMat.dispose();
    groundGeo.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  }

  return { update, dispose, mesh, scene, camera, renderer };
}

function extractValue(v) {
  if (!v && v !== 0) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && 'value' in v) return v.value;
  return 0;
}
