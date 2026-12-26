// Textures are painted in code at startup, so the page needs no image files.
import { Rng } from '../rng.js';

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

export const WOOD_PIXELS_PER_UNIT = 100;

export function woodTexture() {
  const c = canvas(512, 256);
  const g = c.getContext('2d');
  const rng = new Rng('wood');
  g.fillStyle = '#c98f52';
  g.fillRect(0, 0, c.width, c.height);
  // Grain lines complete whole waves across the tile, so it repeats seamlessly.
  for (let i = 0; i < 90; i++) {
    const y = rng.range(0, c.height);
    const amp = rng.range(1, 5);
    const waves = rng.pick([1, 2, 3]);
    const phase = rng.range(0, Math.PI * 2);
    g.strokeStyle = rng.pick(['#a86f38', '#b67c42', '#dba869', '#94602f']);
    g.globalAlpha = rng.range(0.25, 0.7);
    g.lineWidth = rng.range(0.6, 2.4);
    g.beginPath();
    for (let x = 0; x <= c.width; x += 8) {
      g.lineTo(x, y + amp * Math.sin((x / c.width) * waves * Math.PI * 2 + phase));
    }
    g.stroke();
  }
  return c;
}

export function marbleTexture(color) {
  const size = 128;
  const r = size / 2;
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const rng = new Rng(`marble-${color}`);
  g.beginPath();
  g.arc(r, r, r - 1, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  // Veins: these also make the rolling visible.
  for (let i = 0; i < 5; i++) {
    g.strokeStyle = i % 3 === 0 ? '#2b2b2b' : '#ffffff';
    g.globalAlpha = rng.range(0.25, 0.75);
    g.lineWidth = rng.range(5, 14);
    const p = () => rng.range(-10, size + 10);
    g.beginPath();
    g.moveTo(p(), p());
    g.bezierCurveTo(p(), p(), p(), p(), p(), p());
    g.stroke();
  }
  return c;
}
