/**
 * src/main.js
 * Top-level screen switcher.
 * Connects Part A (startExpress) and Part B (openStudio).
 */

import { startExpress } from './express/index.js';
import { openStudio } from './studio/index.js';

const app = document.getElementById('app');
startExpress(app, (shape) => openStudio(app, shape));
