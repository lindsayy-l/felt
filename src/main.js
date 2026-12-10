/**
 * src/main.js
 * Top-level screen switcher.
 * Connects Part A (startExpress) and Part B (openStudio).
 */

// Stubs – will be replaced when each part is built.
export function startExpress(onShapeReady) {
  console.log('[main] startExpress – stub');
  // onShapeReady will be called with a valid shape object when Part A is ready.
}

export function openStudio(shape) {
  console.log('[main] openStudio – stub', shape);
}

// Wire them together.
startExpress((shape) => openStudio(shape));
