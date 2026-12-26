import { generateMachine } from './generator/index.js';
import { Camera } from './render/camera.js';
import { Renderer } from './render/renderer.js';
import { Playback } from './sim/playback.js';
import { attachViewControls } from './ui/view-controls.js';

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const camera = new Camera();
const renderer = new Renderer(canvas, camera);
let playback;

function fitView() {
  const headerBottom = document.querySelector('header').getBoundingClientRect().bottom;
  camera.fit(playback.machine.bounds, headerBottom);
}

function generate(seed) {
  playback = new Playback(generateMachine(seed), seed);
  fitView();
}

$('seed-form').addEventListener('submit', (e) => {
  e.preventDefault();
  generate(String($('seed').valueAsNumber));
  $('seed').blur();
});

const actions = {
  play: () => playback.toggle(),
  reset: () => playback.reset(),
  back: () => playback.skip(-5),
  forward: () => playback.skip(5),
  fit: fitView,
};
for (const [id, action] of Object.entries(actions)) $(id).addEventListener('click', action);

const shortcuts = { ' ': 'play', r: 'reset', ArrowLeft: 'back', ArrowRight: 'forward', f: 'fit' };
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
  const id = shortcuts[e.key];
  if (!id) return;
  e.preventDefault(); // also stops space from pressing a focused button
  actions[id]();
});

attachViewControls(canvas, camera);
window.addEventListener('resize', () => renderer.resize());

const OUTCOMES = { finish: 'Finished', stall: 'Stalled' };

function updateStatus() {
  $('play').textContent = playback.playing ? 'Pause' : 'Start';
  $('play').disabled = playback.atEnd;
  $('time').textContent = `${playback.time.toFixed(1)} s`;
  $('attempt').textContent = `Attempt ${playback.attempt}`;
  $('outcome').textContent = OUTCOMES[playback.outcome] ?? '';
  $('outcome').dataset.outcome = playback.outcome ?? '';
}

let last = performance.now();
function frame(now) {
  // Cap long gaps (such as a hidden tab) so the run doesn't jump ahead.
  playback.tick(Math.min(Math.max(now - last, 0) / 1000, 0.1));
  last = now;
  renderer.draw(playback.sim, playback.frame);
  updateStatus();
  requestAnimationFrame(frame);
}

renderer.resize();
generate(String($('seed').valueAsNumber));
requestAnimationFrame(frame);
