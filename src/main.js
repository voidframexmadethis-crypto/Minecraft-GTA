import './style.css';
import { Game } from './game.js';

const game = new Game();
window.__blockCity = game;

game.boot().catch((err) => {
  console.error('[Block City] boot failed', err);
  const status = document.getElementById('overlay-status');
  if (status) status.textContent = 'Failed to start: ' + (err && err.message ? err.message : err);
});
