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

const POOL_COLORS = ['#e8b800', '#1f4fa3', '#c62828', '#5b2a86', '#e06a00', '#1b6b3a', '#7b1e1e', '#161616'];

export function billiardTexture(number) {
  const size = 128;
  const r = size / 2;
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const color = POOL_COLORS[(number - 1) % 8];
  g.beginPath();
  g.arc(r, r, r - 1, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = number > 8 ? '#f6f1e4' : color;
  g.fillRect(0, 0, size, size);
  g.fillStyle = color;
  if (number > 8) g.fillRect(0, size * 0.2, size, size * 0.6); // a striped ball
  g.beginPath();
  g.arc(r, r, size * 0.25, 0, Math.PI * 2);
  g.fillStyle = '#f6f1e4';
  g.fill();
  g.fillStyle = '#161616';
  g.font = `bold ${size * 0.32}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(number, r, r + size * 0.02);
  return c;
}
