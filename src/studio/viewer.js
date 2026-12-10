/**
 * src/studio/viewer.js
 * Three.js renderer with OrbitControls, soft lighting, clay material, and shadow.
 * Part B — Studio screen.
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
 * @returns {{ update(traits: object): void, dispose(): void }}
 */
export function createViewer(container, shape) {
  // --- Renderer ---
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x111111);
  container.appendChild(renderer.domElement);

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

  // --- Lighting ---
  const ambientLight = new THREE.AmbientLight(0xfff4e0, 0.6);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfff0d0, 1.4);
  keyLight.position.set(3, 5, 4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 0.1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.001;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xd0e8ff, 0.4);
  fillLight.position.set(-3, 2, -2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffeedd, 0.3);
  rimLight.position.set(0, -2, -4);
  scene.add(rimLight);

  // --- Material ---
  const material = new THREE.MeshStandardMaterial({
    color: 0xc8beb0,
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

  // --- Ground shadow ---
  const weightVal = extractValue(shape.traits.weight);
  const shadow = weightShadow(weightVal);
  const groundGeo = new THREE.CircleGeometry(3, 32);
  const shadowMat = new THREE.ShadowMaterial({ opacity: shadow.opacity });
  const ground = new THREE.Mesh(groundGeo, shadowMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.scale.setScalar(shadow.scale);
  scene.add(ground);

  // Position ground at the bottom of the mesh
  function updateGroundY() {
    const box = new THREE.Box3().setFromObject(mesh);
    ground.position.y = box.min.y;
  }
  updateGroundY();

  // --- Size to container ---
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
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

  /**
   * Rebuild the geometry for new trait values.
   * Closes any open why-card highlight to avoid vertexColors mismatch.
   * @param {object} traits
   * @param {number} [seed]
   */
  function update(traits, seed) {
    const useSeed = seed !== undefined ? seed : shape.seed;

    // Clear vertex-color highlight before swapping geometry (#8)
    if (mesh.material.vertexColors) {
      mesh.geometry.deleteAttribute('color');
      mesh.material.vertexColors = false;
      mesh.material.needsUpdate = true;
    }

    const newGeo = buildGeometry(traits, useSeed);
    mesh.geometry.dispose();
    mesh.geometry = newGeo;
    currentGeo = newGeo;

    // Update shadow opacity/scale
    const wv = extractValue(traits.weight);
    const s = weightShadow(wv);
    shadowMat.opacity = s.opacity;
    ground.scale.setScalar(s.scale);

    // Reposition ground at new bounding box bottom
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
